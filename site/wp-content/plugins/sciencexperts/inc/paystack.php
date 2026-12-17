<?php
/**
 * Paystack: the once-off registration fee, and the monthly payments for a package.
 *
 * How a payment on Paystack's own page goes (the fee, a package's first payment, a payment tried again):
 *   1. sxp_paystack_start() asks Paystack for a payment page and the person is sent to it.
 *   2. Paystack sends the person back to our page.
 *   3. sxp_paystack_check() asks Paystack what happened. Only Paystack's own answer counts:
 *      a payment is marked as paid when Paystack says "success", for the full amount, in rand.
 *      Nothing in the address the person comes back with is trusted.
 *
 * How a saved card is charged (a package's monthly payment):
 *   With a paid card payment Paystack hands back a code that stands for the card (an "authorization"). The
 *   card's number never reaches this site. sxp_paystack_charge() asks Paystack to charge that code again.
 *   When the answer does not arrive, the payment is looked up by its reference before anything else is done,
 *   so a card is never charged twice for one payment.
 *
 * The fee's two calls were written on 10 Dec 2026 and proven by the owner's test payment. The others were
 * written on 17 Dec 2026 from Paystack's own published description of its API (its OpenAPI file):
 * transaction/charge_authorization, the card details in transaction/verify, and refund. To be proven with a
 * Test key before real payments (site/README.md, "To try").
 */

defined( 'ABSPATH' ) || exit;

/**
 * Can a payment be started? True when a key is saved.
 */
function sxp_paystack_ready() {
	return '' !== sxp_paystack_mode();
}

/**
 * One call to Paystack. Returns the "data" part of its answer, or a WP_Error.
 * The error says how Paystack answered ('http' => 400) when it did answer; without it, Paystack was not reached.
 */
function sxp_paystack_call( $method, $path, $body = null ) {
	$secret = sxp_paystack_secret();
	if ( '' === $secret ) {
		return new WP_Error( 'sxp_no_key', 'No Paystack key is saved.' );
	}
	$args = array(
		'method'  => $method,
		'timeout' => 20,
		'headers' => array(
			'Authorization' => 'Bearer ' . $secret,
			'Content-Type'  => 'application/json',
			'Accept'        => 'application/json',
		),
	);
	if ( null !== $body ) {
		$args['body'] = wp_json_encode( $body );
	}
	$response = wp_remote_request( 'https://api.paystack.co' . $path, $args );
	if ( is_wp_error( $response ) ) {
		return $response;
	}
	$code   = (int) wp_remote_retrieve_response_code( $response );
	$answer = json_decode( (string) wp_remote_retrieve_body( $response ), true );
	if ( $code < 200 || $code >= 300 || ! is_array( $answer ) || empty( $answer['status'] ) || ! isset( $answer['data'] ) || ! is_array( $answer['data'] ) ) {
		return new WP_Error( 'sxp_paystack', 'Paystack answered ' . $code . '.', array( 'http' => $code ) );
	}
	return $answer['data'];
}

/**
 * Did Paystack itself say no to a call (an answer in the 400s), as it does for a payment it does not know?
 * False when Paystack was not reached or had trouble of its own, which says nothing about the payment.
 */
function sxp_paystack_said_no( $error ) {
	$data = is_wp_error( $error ) ? $error->get_error_data() : null;
	$http = is_array( $data ) ? (int) ( $data['http'] ?? 0 ) : 0;
	// 401 and 403 are about our key, not about the payment.
	return $http >= 400 && $http < 500 && ! in_array( $http, array( 401, 403, 408, 429 ), true );
}

/**
 * Starts a payment and returns the address of Paystack's payment page, or a WP_Error.
 *
 * @param string   $reference Our own name for this payment. Letters, digits and hyphens.
 * @param string   $email     The payer's email address (Paystack sends its receipt there).
 * @param int      $cents     The amount in cents.
 * @param string   $back      Where Paystack sends the person afterwards.
 * @param array    $about     Notes shown with the payment in the Paystack dashboard.
 * @param string[] $channels  The ways to pay that Paystack offers: array( 'card' ) for a package, since only a
 *                            card can be charged again. Empty for every way the account has switched on.
 */
function sxp_paystack_start( $reference, $email, $cents, $back, $about = array(), $channels = array() ) {
	$ask = array(
		'email'        => $email,
		'amount'       => (int) $cents,
		'currency'     => 'ZAR',
		'reference'    => $reference,
		'callback_url' => $back,
		'metadata'     => $about,
	);
	if ( $channels ) {
		$ask['channels'] = array_values( $channels );
	}
	$data = sxp_paystack_call( 'POST', '/transaction/initialize', $ask );
	if ( is_wp_error( $data ) ) {
		return $data;
	}
	$url = isset( $data['authorization_url'] ) ? (string) $data['authorization_url'] : '';
	// Only ever send a person on to Paystack itself.
	$host = (string) wp_parse_url( $url, PHP_URL_HOST );
	if ( 'https' !== wp_parse_url( $url, PHP_URL_SCHEME ) || ! preg_match( '/(^|\.)paystack\.(com|co)$/', $host ) ) {
		return new WP_Error( 'sxp_paystack', 'Paystack gave no payment page.' );
	}
	return $url;
}

/**
 * Reads what Paystack says about one payment (the answer of transaction/verify or of charge_authorization).
 *
 * @return array 'result' is 'paid', 'failed' or 'pending'. With 'paid' come 'amount' (cents), 'paid_at' and
 *               'card': the card it was paid with (code, brand, last4, exp as 2028-09, email, reusable), or
 *               null when it was not paid by card. 'why' is Paystack's own word for a failure.
 */
function sxp_paystack_read( $data, $reference, $cents ) {
	$status = isset( $data['status'] ) ? (string) $data['status'] : '';
	$why    = isset( $data['gateway_response'] ) ? sanitize_text_field( (string) $data['gateway_response'] ) : '';
	if ( 'success' === $status ) {
		$same_payment = isset( $data['reference'] ) && (string) $data['reference'] === $reference;
		$enough       = isset( $data['amount'] ) && (int) $data['amount'] >= (int) $cents;
		$in_rand      = isset( $data['currency'] ) && 'ZAR' === strtoupper( (string) $data['currency'] );
		if ( $same_payment && $enough && $in_rand ) {
			return array(
				'result'  => 'paid',
				'amount'  => (int) $data['amount'],
				'paid_at' => isset( $data['paid_at'] ) ? sanitize_text_field( (string) $data['paid_at'] ) : '',
				'card'    => sxp_paystack_card( $data ),
			);
		}
		return array(
			'result' => 'failed',
			'why'    => 'not the payment asked for',
		);
	}
	// A charge the bank wants the cardholder to approve in person cannot be finished from here: it counts as failed.
	if ( ! empty( $data['paused'] ) || in_array( $status, array( 'failed', 'abandoned', 'reversed' ), true ) ) {
		return array(
			'result' => 'failed',
			'why'    => $why,
		);
	}
	return array( 'result' => 'pending' );
}

/**
 * The card in Paystack's answer about a payment, or null when there is none.
 */
function sxp_paystack_card( $data ) {
	$card = isset( $data['authorization'] ) && is_array( $data['authorization'] ) ? $data['authorization'] : array();
	$code = isset( $card['authorization_code'] ) ? (string) $card['authorization_code'] : '';
	if ( ! preg_match( '/^[A-Za-z0-9_\-]{6,100}$/', $code ) || 'card' !== strtolower( (string) ( $card['channel'] ?? '' ) ) ) {
		return null;
	}
	$month = (int) ( $card['exp_month'] ?? 0 );
	$year  = (int) ( $card['exp_year'] ?? 0 );
	$brand = sanitize_text_field( (string) ( $card['brand'] ?? ( $card['card_type'] ?? '' ) ) );
	return array(
		'code'     => $code,
		'brand'    => trim( (string) preg_replace( '/\s+(debit|credit|prepaid)$/i', '', $brand ) ),
		'last4'    => substr( (string) preg_replace( '/\D/', '', (string) ( $card['last4'] ?? '' ) ), -4 ),
		'exp'      => ( $month >= 1 && $month <= 12 && $year > 2000 ) ? sprintf( '%04d-%02d', $year, $month ) : '',
		'email'    => isset( $data['customer']['email'] ) ? sanitize_email( (string) $data['customer']['email'] ) : '',
		'reusable' => ! empty( $card['reusable'] ),
	);
}

/**
 * Asks Paystack what happened to a payment.
 *
 * @return array|WP_Error As sxp_paystack_read(). A WP_Error means Paystack could not be asked, or does not
 *                        know the payment (see sxp_paystack_said_no()).
 */
function sxp_paystack_check( $reference, $cents ) {
	$data = sxp_paystack_call( 'GET', '/transaction/verify/' . rawurlencode( $reference ) );
	if ( is_wp_error( $data ) ) {
		return $data;
	}
	return sxp_paystack_read( $data, $reference, $cents );
}

/**
 * Charges a saved card.
 *
 * @param string $reference Our own name for this try. Paystack takes one payment for a reference, never two.
 * @param string $email     The email Paystack knows the card by.
 * @param int    $cents     The amount in cents.
 * @param string $code      The card's code from an earlier payment.
 * @param array  $about     Notes shown with the payment in the Paystack dashboard.
 * @return array|WP_Error As sxp_paystack_read(). A WP_Error means the outcome is not known yet: the charge
 *                        may or may not have been made, and only sxp_paystack_check() can tell.
 */
function sxp_paystack_charge( $reference, $email, $cents, $code, $about = array() ) {
	$data = sxp_paystack_call(
		'POST',
		'/transaction/charge_authorization',
		array(
			'email'              => $email,
			'amount'             => (int) $cents,
			'currency'           => 'ZAR',
			'authorization_code' => $code,
			'reference'          => $reference,
			'metadata'           => $about,
		)
	);
	if ( ! is_wp_error( $data ) ) {
		return sxp_paystack_read( $data, $reference, $cents );
	}
	// No clear answer. Paystack is asked about the payment itself: it may have gone through all the same
	// (a reference sent twice is refused the second time), or never have been started.
	$check = sxp_paystack_check( $reference, $cents );
	if ( is_wp_error( $check ) ) {
		// Paystack refused the charge and knows no such payment: nothing was taken.
		if ( sxp_paystack_said_no( $data ) && sxp_paystack_said_no( $check ) ) {
			return array(
				'result' => 'failed',
				'why'    => 'refused',
			);
		}
		return $check;
	}
	return $check;
}

/**
 * Pays a payment back in full.
 *
 * @return true|WP_Error
 */
function sxp_paystack_refund( $reference, $note = '' ) {
	$ask = array( 'transaction' => $reference );
	if ( '' !== $note ) {
		$ask['merchant_note'] = $note;
	}
	$data = sxp_paystack_call( 'POST', '/refund', $ask );
	return is_wp_error( $data ) ? $data : true;
}
