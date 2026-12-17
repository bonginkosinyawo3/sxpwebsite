<?php
/**
 * What people do about a package's money: pay for it at Checkout, and, from the Subscription page, retry a
 * payment, cancel, resume, change the subjects or change the card. The rules and the charging are in
 * inc/subs.php and inc/billing.php; the pages are the theme's (page-package-checkout.php, inc/sub.php).
 *
 * Every action is a form sent to the page it is on, checked here before the page is drawn, and answered by
 * sending the person back to the page with one word in the address (?did=cancelled) that the page turns into
 * its short line. Only the account holder may pay, cancel, resume or change the package; the learner on the
 * subscription may also put in a new card, as in the mock.
 */

defined( 'ABSPATH' ) || exit;

// ---------- Checkout: a package's first payment ----------

/**
 * The lines Checkout shows under its button: the word in the address => the line.
 */
function sxp_checkout_lines() {
	$phone = function_exists( 'sxp_fact' ) ? sxp_fact( 'phone' ) : '';
	return array(
		'failed'      => 'The payment did not go through. Please try again.',
		'checking'    => 'We are still waiting for Paystack to confirm the payment. If you have paid, you do not need to pay again: we will email you as soon as it is confirmed.',
		'unavailable' => 'We could not start the payment just now. Please try again in a few minutes.',
		'setting_up'  => 'We have your payment and are setting up your package. We will email you as soon as it is ready.',
		'has_package' => 'This learner already has a package. Log in to see it or change it.',
		'account'     => sxp_family_help_line(),
		'closed'      => 'This package can no longer be paid for online. Please WhatsApp us on ' . $phone . '.',
	);
}

/**
 * The record of an order's first payment: the one already made for it, or a new one.
 * A record made for another amount, before the package's price changed, is no longer owed.
 *
 * @param bool $make False to only look.
 * @return array|null
 */
function sxp_bill_first_payment( $order, $make = true ) {
	$cents = 100 * (int) $order['price'];
	foreach ( array_reverse( sxp_bill_record_find( 'sxp_payment', 'order', (int) $order['id'] ) ) as $id ) {
		$payment = sxp_payment_get( $id );
		if ( ! $payment || 'dropped' === $payment['status'] ) {
			continue;
		}
		if ( 'paid' === $payment['status'] || (int) $payment['cents'] === $cents ) {
			return $payment;
		}
		sxp_claim( $id, 'status', array( 'pending', 'failed' ), 'dropped' );
	}
	if ( ! $make || $cents <= 0 ) {
		return null;
	}
	$id = sxp_payment_create(
		array(
			'sub'     => '',
			'order'   => (int) $order['id'],
			'kind'    => 'month',
			'what'    => $order['year'] . ' package: ' . sxp_sub_plan_name( $order['curric'], count( $order['subject_list'] ) ),
			'period'  => '',
			'cents'   => $cents,
			'status'  => 'failed',
			'due'     => sxp_bill_today(),
			'tries'   => '0',
			'applied' => '0',
			'watch'   => '0',
		)
	);
	return $id ? sxp_payment_get( $id ) : null;
}

/**
 * What Checkout tells the person about the dates before they pay: when the billing month starts and when the
 * next payment is. Worked out as it will be if they pay today.
 */
function sxp_checkout_dates_line( $order ) {
	$today = sxp_bill_today();
	$start = sxp_bill_first_start( $today, $order['year'] );
	$day   = (int) substr( $start, 8, 2 );
	$next  = sxp_bill_after( $start, $day );
	if ( $next > sxp_billing_last_date( $order['year'] ) ) {
		return 'This payment covers ' . sxp_bill_long( $start ) . ' to ' . sxp_bill_long( sxp_bill_add_days( $next, -1 ) ) . '. It is the last payment of the year.';
	}
	$first = $start > $today ? 'Lessons start on ' . sxp_bill_long( $start ) . ', and this payment covers the first month from that day. ' : '';
	return $first . 'The next payment is taken from the same card on ' . sxp_bill_long( $next ) . ', and then on the ' . sxp_bill_nth( $day ) . ' of each month.';
}

/**
 * "Pay with Paystack" was pressed on Checkout.
 */
function sxp_bill_checkout_pay( $order ) {
	$go = function ( $word = '' ) use ( $order ) {
		sxp_choose_leave( 'checkout', array( 'o' => $order['token'] ) + ( '' !== $word ? array( 'pay' => $word ) : array() ) );
	};
	if ( 'awaiting_payment' !== $order['status'] ) {
		$go();
	}
	if ( ! sxp_form_ok() || ! sxp_checkout_ready() || ! sxp_within_limit( 'checkout', 12 ) ) {
		$go( 'unavailable' );
	}
	if ( sxp_bill_today() > sxp_billing_last_date( $order['year'] ) || ( function_exists( 'sxp_fact' ) && sxp_fact( 'year' ) !== $order['year'] ) ) {
		$go( 'closed' );
	}
	$problem = sxp_family_problem( $order );
	if ( '' !== $problem ) {
		$go( $problem );
	}
	$payment = sxp_bill_first_payment( $order );
	if ( ! $payment ) {
		$go( 'unavailable' );
	}
	if ( 'paid' === $payment['status'] ) {
		$go();
	}
	// A try left open earlier may have been paid meanwhile: nobody is sent to pay twice.
	$before = sxp_bill_settle_tries( $payment['id'] );
	if ( 'paid' === $before ) {
		$go();
	}
	if ( 'pending' === $before ) {
		$go( 'checking' );
	}
	list( , $email ) = sxp_order_holder( $order );
	sxp_bill_send_to_paystack(
		sxp_payment_get( $payment['id'] ),
		$email,
		sxp_page_url(
			'checkout',
			array(
				'o'    => $order['token'],
				'back' => '1',
			)
		)
	);
	$go( 'unavailable' );
}

/**
 * The person is back on Checkout from Paystack's page.
 */
function sxp_bill_checkout_back( $order ) {
	$payment = sxp_bill_first_payment( $order, false );
	$result  = 'failed';
	if ( $payment ) {
		$result = 'paid' === $payment['status'] ? 'paid' : sxp_bill_back_settle( $payment['id'] );
	}
	$word = array(
		'paid'   => '',
		'failed' => 'failed',
	);
	sxp_choose_leave( 'checkout', array( 'o' => $order['token'] ) + ( '' !== ( $word[ $result ] ?? 'checking' ) ? array( 'pay' => $word[ $result ] ?? 'checking' ) : array() ) );
}

/**
 * Sends the person to Paystack's own page to pay a payment by card. Comes back only when the page could not
 * be had; otherwise the visit ends here.
 *
 * @param array  $payment From sxp_payment_get().
 * @param string $email   The payer's email.
 * @param string $back    Where Paystack sends the person afterwards.
 */
function sxp_bill_send_to_paystack( $payment, $email, $back ) {
	$reference = sxp_bill_reference( $payment['id'] );
	sxp_bill_try_note( $payment['id'], $reference );
	$page = sxp_paystack_start( $reference, $email, (int) $payment['cents'], $back, sxp_bill_about( $payment ), array( 'card' ) );
	if ( is_wp_error( $page ) ) {
		sxp_bill_try_close( $payment['id'], $reference );
		sxp_bill_watch( $payment['id'] );
		return;
	}
	// If the person pays and then closes the page before coming back, the payment is still picked up.
	if ( ! wp_next_scheduled( 'sxp_recheck_payment', array( (int) $payment['id'] ) ) ) {
		wp_schedule_single_event( time() + 15 * MINUTE_IN_SECONDS, 'sxp_recheck_payment', array( (int) $payment['id'] ) );
	}
	// phpcs:ignore WordPress.Security.SafeRedirect -- Paystack's own payment page; sxp_paystack_start() checked the address.
	wp_redirect( $page );
	exit;
}

// ---------- The Subscription page and the Subscription tab ----------

/**
 * What the Subscription page shows about the visit: the word that came back in the address ('did'), and, when
 * Change Package was sent with something to fix or an amount to agree to, that its sheet is open ('open'),
 * with the line ('error') and the subjects that were ticked ('sent').
 */
function sxp_sub_state( $set = null ) {
	static $state = array(
		'did'   => '',
		'open'  => '',
		'error' => '',
		'sent'  => array(),
	);
	if ( is_array( $set ) ) {
		$state = array_merge( $state, $set );
	}
	return $state;
}

/**
 * The short line for each word that comes back in the address.
 */
function sxp_sub_lines() {
	return array(
		'paid'        => 'Payment received. Thank you.',
		'cancelled'   => 'Subscription cancelled.',
		'resumed'     => 'Subscription resumed.',
		'changed'     => 'Package updated.',
		'card'        => 'Payment method updated.',
		'cardno'      => 'This card cannot be saved for monthly payments. Please use another card.',
		'notpaid'     => 'The payment did not go through.',
		'busy'        => 'The bank is still busy with this payment. Please try again in a few minutes.',
		'wait'        => 'This month\'s payment is still being confirmed. You can change the package once it is.',
		'unavailable' => 'We could not start the payment just now. Please try again in a few minutes.',
		'again'       => 'Something went wrong. Please try again.',
	);
}

/**
 * The address of the page where a person sees their subscription: the Subscription page for a parent, the
 * Subscription tab of Account Settings for a learner.
 */
function sxp_sub_page_url( $user_id, $args = array() ) {
	if ( function_exists( 'sxp_is_parent' ) && sxp_is_parent( (int) $user_id ) ) {
		return sxp_page_url( 'subscription', $args );
	}
	return sxp_page_url( 'account', array( 'tab' => 'subscription' ) + $args );
}

add_action( 'template_redirect', 'sxp_sub_handle', 15 );

/**
 * Runs before the Subscription page or Account Settings is drawn.
 */
function sxp_sub_handle() {
	if ( ! is_user_logged_in() || ( ! is_page( 'subscription' ) && ! is_page( 'account-settings' ) ) ) {
		return;
	}
	$me  = get_current_user_id();
	$sub = sxp_sub_of_viewer( $me );
	if ( ! $sub ) {
		return;
	}
	$leave = function ( $word ) use ( $me ) {
		wp_safe_redirect( sxp_sub_page_url( $me, '' !== $word ? array( 'did' => $word ) : array() ) );
		exit;
	};

	// Back from Paystack's page: only Paystack's own answer about the payment counts.
	$back = (int) sxp_asked( 'back' );
	if ( $back ) {
		$payment = sxp_payment_get( $back );
		$word    = 'notpaid';
		if ( $payment && (int) $payment['sub'] === (int) $sub['id'] ) {
			$result = 'paid' === $payment['status'] ? 'paid' : sxp_bill_back_settle( $back );
			$after  = sxp_sub_get( $sub['id'] );
			if ( 'paid' === $result ) {
				$kinds = array(
					'month'  => '1' === $payment['resume'] ? 'resumed' : 'paid',
					'change' => 'changed',
					'card'   => ( '' !== $after['auth'] && $after['auth'] !== $sub['auth'] ) ? 'card' : 'cardno',
				);
				$word  = $kinds[ $payment['kind'] ] ?? 'paid';
			} elseif ( 'failed' !== $result ) {
				$word = 'busy';
			}
		}
		$leave( $word );
	}

	$form = sxp_is_post() ? sxp_posted( 'sxp_form' ) : '';
	if ( 0 !== strpos( $form, 'sub-' ) ) {
		$did = sxp_asked( 'did' );
		sxp_sub_state( array( 'did' => isset( sxp_sub_lines()[ $did ] ) ? $did : '' ) );
		return;
	}
	nocache_headers();
	if ( ! wp_verify_nonce( sxp_posted( 'sxp_sub_nonce' ), 'sxp_sub_' . $me ) ) {
		$leave( 'again' );
	}
	if ( ! sxp_within_limit( 'sub-' . $me, 30 ) ) {
		$leave( 'unavailable' );
	}
	$view    = sxp_sub_view( $sub, $me );
	$actions = array(
		'sub-retry'  => 'sxp_sub_do_retry',
		'sub-cancel' => 'sxp_sub_do_cancel',
		'sub-resume' => 'sxp_sub_do_resume',
		'sub-change' => 'sxp_sub_do_change',
		'sub-card'   => 'sxp_sub_do_card',
	);
	if ( ! isset( $actions[ $form ] ) ) {
		$leave( '' );
	}
	$word = call_user_func( $actions[ $form ], $view, $me );
	if ( null === $word ) {
		return; // the page is drawn again with the sheet open and a line about what to fix
	}
	$leave( $word );
}

/**
 * Sends the person to Paystack's page for one of the subscription's payments. Returns only when it could not.
 */
function sxp_sub_to_paystack( $payment_id, $me ) {
	$user = get_userdata( (int) $me );
	if ( ! sxp_paystack_ready() || ! $user ) {
		return 'unavailable';
	}
	sxp_bill_send_to_paystack( sxp_payment_get( $payment_id ), (string) $user->user_email, sxp_sub_page_url( $me, array( 'back' => (int) $payment_id ) ) );
	return 'unavailable';
}

/**
 * Tries a payment with the saved card and, when the card cannot pay it, sends the person on to Paystack's page.
 *
 * @param string $paid The word for the page when it is paid.
 */
function sxp_sub_pay_now( $payment_id, $me, $paid ) {
	$before = sxp_bill_settle_tries( $payment_id );
	if ( 'paid' === $before ) {
		return $paid;
	}
	if ( 'failed' !== $before ) {
		return 'busy';
	}
	$result = sxp_paystack_ready() ? sxp_bill_charge_saved( $payment_id ) : 'failed';
	if ( 'paid' === $result ) {
		return $paid;
	}
	if ( 'pending' === $result || 'unknown' === $result ) {
		return 'busy';
	}
	return sxp_sub_to_paystack( $payment_id, $me );
}

/**
 * An unpaid payment of one kind made earlier for the same thing, to be used again instead of making another.
 */
function sxp_sub_unpaid_like( $sub_id, $match ) {
	foreach ( array_reverse( sxp_sub_payments( $sub_id ) ) as $payment ) {
		if ( ! in_array( $payment['status'], array( 'pending', 'failed' ), true ) ) {
			continue;
		}
		foreach ( $match as $field => $value ) {
			if ( (string) $payment[ $field ] !== (string) $value ) {
				continue 2;
			}
		}
		return $payment;
	}
	return null;
}

/**
 * Retry Payment: the month that is still unpaid.
 */
function sxp_sub_do_retry( $view, $me ) {
	$due = sxp_sub_due_payment( $view['sub'] );
	if ( ! $view['can_manage'] || $view['cancelled'] || ! $due ) {
		return '';
	}
	return sxp_sub_pay_now( $due['id'], $me, 'paid' );
}

/**
 * Cancel Subscription: no more payments. Classes stay open to the end of the paid days.
 */
function sxp_sub_do_cancel( $view, $me ) {
	$sub = $view['sub'];
	if ( ! $view['can_manage'] || $view['cancelled'] ) {
		return '';
	}
	sxp_sub_set( $sub['id'], array( 'cancelled' => sxp_now()->format( 'Y-m-d H:i' ) ) );
	$sub = sxp_sub_get( $sub['id'] );
	sxp_family_sync( $sub );
	sxp_mail_cancelled( $sub );
	return 'cancelled';
}

/**
 * Resume Subscription. While paid days are left, or a month is waiting to be paid, it simply carries on.
 * Once the paid days have run out it takes a month's payment first, and nothing changes until that is paid.
 *
 * @return string|null Null when the sheet that names the amount is to be shown first.
 */
function sxp_sub_do_resume( $view, $me ) {
	$sub = $view['sub'];
	if ( ! $view['can_manage'] || ! $view['cancelled'] || ! $view['can_resume'] ) {
		return '';
	}
	if ( $view['resume_pays'] ) {
		// Nobody is charged an amount they were not shown: the page comes back with the sheet that says it.
		if ( (int) sxp_posted( 'sxp_once' ) !== (int) $sub['price'] ) {
			sxp_sub_state( array( 'open' => 'resume' ) );
			return null;
		}
		$cents   = 100 * (int) $sub['price'];
		$payment = sxp_sub_unpaid_like(
			$sub['id'],
			array(
				'kind'   => 'month',
				'resume' => '1',
				'cents'  => $cents,
			)
		);
		$id      = $payment ? (int) $payment['id'] : sxp_payment_create(
			array(
				'sub'     => (int) $sub['id'],
				'order'   => '',
				'kind'    => 'month',
				'what'    => sxp_bill_month( sxp_bill_today() ),
				'period'  => '',
				'cents'   => $cents,
				'status'  => 'failed',
				'due'     => sxp_bill_today(),
				'resume'  => '1',
				'tries'   => '0',
				'applied' => '0',
				'watch'   => '0',
			)
		);
		return $id ? sxp_sub_pay_now( $id, $me, 'resumed' ) : 'again';
	}
	sxp_sub_set(
		$sub['id'],
		array(
			'cancelled' => '',
			'state'     => 'running',
			'ended'     => '',
		)
	);
	sxp_family_sync( sxp_sub_get( $sub['id'] ) );
	return 'resumed';
}

/**
 * Change Package: the subjects ticked in the sheet.
 *
 * @return string|null Null when the sheet is to be shown again with a line.
 */
function sxp_sub_do_change( $view, $me ) {
	$sub = $view['sub'];
	if ( ! $view['can_manage'] || $view['cancelled'] ) {
		return '';
	}
	$sent  = sxp_posted_list( 'sxp_subjects' );
	$quote = sxp_sub_change_quote( $view, $sent );
	if ( ! $quote['ok'] ) {
		if ( $quote['same'] && '' === $quote['error'] ) {
			return '';
		}
		sxp_sub_state(
			array(
				'open'  => 'change',
				'error' => $quote['error'],
				'sent'  => $quote['subjects'],
			)
		);
		return null;
	}
	if ( 'pending' === $view['pay'] ) {
		return 'wait';
	}
	$subjects = implode( '|', $quote['subjects'] );
	if ( $quote['once'] > 0 && (int) sxp_posted( 'sxp_once' ) !== (int) $quote['once'] ) {
		// Nobody is charged an amount they were not shown: the sheet comes back with it on its button.
		sxp_sub_state(
			array(
				'open'  => 'change',
				'error' => '',
				'sent'  => $quote['subjects'],
			)
		);
		return null;
	}
	if ( $quote['once'] > 0 ) {
		// A bigger package: the difference is paid now, and the change follows the payment.
		$match   = array(
			'kind'   => 'change',
			'change' => $subjects,
			'cents'  => 100 * $quote['once'],
		);
		$payment = sxp_sub_unpaid_like( $sub['id'], $match );
		$id      = $payment ? (int) $payment['id'] : sxp_payment_create(
			$match + array(
				'sub'     => (int) $sub['id'],
				'order'   => '',
				'what'    => 'Change to ' . $quote['plan_name'],
				'period'  => '',
				'status'  => 'failed',
				'due'     => sxp_bill_today(),
				'tries'   => '0',
				'applied' => '0',
				'watch'   => '0',
			)
		);
		return $id ? sxp_sub_pay_now( $id, $me, 'changed' ) : 'again';
	}
	$due = sxp_sub_due_payment( $sub );
	if ( null !== $quote['due_becomes'] && $due ) {
		// The unpaid month takes the new price. Not while a try at the old price could still be finished.
		if ( '' !== $due['open'] ) {
			return 'wait';
		}
		sxp_payment_set( $due['id'], array( 'cents' => 100 * (int) $quote['due_becomes'] ) );
	}
	sxp_sub_set(
		$sub['id'],
		array(
			'subjects' => $subjects,
			'price'    => (int) $quote['price'],
		)
	);
	sxp_family_sync( sxp_sub_get( $sub['id'] ) );
	return 'changed';
}

/**
 * Edit Payment Method: a new card, typed in on Paystack's page. With a month unpaid, the new card pays it.
 * Otherwise Paystack checks the card with a small payment, which is refunded straight away.
 */
function sxp_sub_do_card( $view, $me ) {
	$sub = $view['sub'];
	if ( $view['ended'] ) {
		return '';
	}
	$due = sxp_sub_due_payment( $sub );
	if ( $due && ! $view['cancelled'] ) {
		$before = sxp_bill_settle_tries( $due['id'] );
		if ( 'paid' === $before ) {
			return 'paid';
		}
		return 'failed' === $before ? sxp_sub_to_paystack( $due['id'], $me ) : 'busy';
	}
	$match   = array(
		'kind'  => 'card',
		'cents' => sxp_card_check_cents(),
	);
	$payment = sxp_sub_unpaid_like( $sub['id'], $match );
	$id      = $payment ? (int) $payment['id'] : sxp_payment_create(
		$match + array(
			'sub'     => (int) $sub['id'],
			'order'   => '',
			'what'    => 'Card check',
			'period'  => '',
			'status'  => 'failed',
			'due'     => sxp_bill_today(),
			'tries'   => '0',
			'applied' => '0',
			'watch'   => '0',
		)
	);
	return $id ? sxp_sub_to_paystack( $id, $me ) : 'again';
}
