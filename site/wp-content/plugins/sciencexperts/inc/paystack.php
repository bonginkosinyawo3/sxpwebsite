<?php
/**
 * Paystack, for the once-off registration fee.
 *
 * How a payment goes:
 *   1. sxp_paystack_start() asks Paystack for a payment page and the person is sent to it.
 *   2. Paystack sends the person back to our page.
 *   3. sxp_paystack_check() asks Paystack what happened. Only Paystack's own answer counts:
 *      a registration is marked as paid when Paystack says "success", for the full amount, in rand.
 *      Nothing in the address the person comes back with is trusted.
 *
 * Written on 10 Dec 2026 from the shape of Paystack's Transaction API (initialize, verify); its documentation
 * could not be opened from where this was written. To be proven with a Test key before real payments.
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
		return new WP_Error( 'sxp_paystack', 'Paystack answered ' . $code . '.' );
	}
	return $answer['data'];
}

/**
 * Starts a payment and returns the address of Paystack's payment page, or a WP_Error.
 *
 * @param string $reference Our own name for this payment. Letters, digits and hyphens.
 * @param string $email     The payer's email address (Paystack sends its receipt there).
 * @param int    $cents     The amount in cents.
 * @param string $back      Where Paystack sends the person afterwards.
 * @param array  $about     Notes shown with the payment in the Paystack dashboard.
 */
function sxp_paystack_start( $reference, $email, $cents, $back, $about = array() ) {
	$data = sxp_paystack_call(
		'POST',
		'/transaction/initialize',
		array(
			'email'        => $email,
			'amount'       => (int) $cents,
			'currency'     => 'ZAR',
			'reference'    => $reference,
			'callback_url' => $back,
			'metadata'     => $about,
		)
	);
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
 * Asks Paystack what happened to a payment.
 *
 * @return array|WP_Error 'result' is 'paid', 'failed' or 'pending'; with 'paid' come 'amount' (cents) and 'paid_at'.
 *                        A WP_Error means Paystack could not be asked, so nothing is known yet.
 */
function sxp_paystack_check( $reference, $cents ) {
	$data = sxp_paystack_call( 'GET', '/transaction/verify/' . rawurlencode( $reference ) );
	if ( is_wp_error( $data ) ) {
		return $data;
	}
	$status = isset( $data['status'] ) ? (string) $data['status'] : '';
	if ( 'success' === $status ) {
		$same_payment = isset( $data['reference'] ) && (string) $data['reference'] === $reference;
		$enough       = isset( $data['amount'] ) && (int) $data['amount'] >= (int) $cents;
		$in_rand      = isset( $data['currency'] ) && 'ZAR' === strtoupper( (string) $data['currency'] );
		if ( $same_payment && $enough && $in_rand ) {
			return array(
				'result'  => 'paid',
				'amount'  => (int) $data['amount'],
				'paid_at' => isset( $data['paid_at'] ) ? sanitize_text_field( (string) $data['paid_at'] ) : '',
			);
		}
		return array( 'result' => 'failed' );
	}
	return array( 'result' => in_array( $status, array( 'failed', 'abandoned', 'reversed' ), true ) ? 'failed' : 'pending' );
}
