<?php
/**
 * The emails about a package: to the account holder (paid, receipt, a payment that failed, classes closed,
 * cancelled) and to staff (a new package, and money that needs a person's hand).
 *
 * The wording is Claude's (17 Dec 2026, Proposed): context/tone-of-voice.md. Every date and amount in an
 * email is worked out from the subscription, never typed here.
 */

defined( 'ABSPATH' ) || exit;

/**
 * Who an email about a subscription goes to and how it speaks: the holder's email and first name, the
 * learner's first name, "Thabo's" or "your", and the address of the page where the holder manages it.
 */
function sxp_mail_sub_people( $sub ) {
	$holder  = get_userdata( (int) $sub['holder'] );
	$learner = get_userdata( (int) $sub['learner'] );
	$first   = function ( $user ) {
		if ( ! $user ) {
			return '';
		}
		$name = trim( (string) $user->first_name );
		return '' !== $name ? $name : trim( (string) $user->display_name );
	};
	$own     = (int) $sub['holder'] === (int) $sub['learner'];
	return array(
		'to'      => $holder ? (string) $holder->user_email : '',
		'hello'   => 'Hello ' . $first( $holder ) . ',',
		'learner' => $first( $learner ),
		'whose'   => $own ? 'your' : $first( $learner ) . "'s",
		'who'     => $own ? 'you' : $first( $learner ),
		'keeps'   => $own ? 'You keep' : $first( $learner ) . ' keeps',
		'page'    => $own ? sxp_page_url( 'account', array( 'tab' => 'subscription' ) ) : sxp_page_url( 'subscription' ),
		'own'     => $own,
	);
}

/**
 * The last lines of every email to a family.
 */
function sxp_mail_foot() {
	$phone = function_exists( 'sxp_fact' ) ? sxp_fact( 'phone' ) : '';
	return array(
		'',
		'If you have a question, WhatsApp us on ' . $phone . '.',
		'',
		'ScienceXperts eTutoring',
	);
}

/**
 * "Mathematics", "Mathematics and Life Sciences", "Mathematics, Life Sciences and Geography".
 */
function sxp_mail_list( $words ) {
	$words = array_values( $words );
	return count( $words ) < 2 ? implode( '', $words ) : implode( ', ', array_slice( $words, 0, -1 ) ) . ' and ' . end( $words );
}

/**
 * The first payment is in: the account holder hears what was paid, what it covers and when the next one is,
 * and staff hear of the new package.
 *
 * @param int[] $made   The accounts made now (each gets its own email with a link to choose a password).
 * @param array $report From sxp_family_sync(): the subjects whose course is not published yet.
 */
function sxp_mail_package_paid( $sub, $payment, $made, $report ) {
	$p      = sxp_mail_sub_people( $sub );
	$amount = sxp_bill_money( $payment['cents'] );
	$plan   = sxp_sub_plan_name( $sub['curric'], count( $sub['subject_list'] ) );
	$label  = function_exists( 'sxp_curric_label' ) ? sxp_curric_label( $sub['curric'] ) : strtoupper( $sub['curric'] );
	$cover  = sxp_bill_long( $payment['period'] ) . ' to ' . sxp_bill_long( $sub['paid_until'] );
	$next   = sxp_sub_is_last_month( $sub )
		? 'This is the last payment of the year: nothing more is taken.'
		: 'The next payment of ' . sxp_bill_money( 100 * (int) $sub['price'] ) . ' is taken ' . ( '' !== $sub['card'] ? 'from the same card ' : '' ) . 'on ' . sxp_bill_long( $sub['next'] ) . ', and then on the ' . sxp_bill_nth( $sub['day'] ) . ' of each month. The last payment of the year is in November.';
	// With a chosen charge day the second payment covers only the days up to that day a month on.
	$span = sxp_sub_part_span( $sub );
	if ( $span && ! sxp_sub_is_last_month( $sub ) ) {
		$then = sxp_bill_add_days( $span[1], 1 );
		$next = 'The second payment is ' . sxp_bill_money( sxp_sub_next_cents( $sub ) ) . ' on ' . sxp_bill_long( $sub['next'] ) . ( '' !== $sub['card'] ? ', from the same card' : '' ) . ', for ' . sxp_bill_span( $span[0], $span[1] ) . '. '
			. ( $then > sxp_billing_last_date( $sub['year'] )
				? 'It is the last payment of the year.'
				: 'From ' . sxp_bill_long( $then ) . ', ' . sxp_bill_money( 100 * (int) $sub['price'] ) . ' is taken on the ' . sxp_bill_nth( $sub['day'] ) . ' of each month. The last payment of the year is in November.' );
	}
	// Who was sent a link to choose a password: each account made now.
	$made       = array_map( 'intval', $made );
	$for_holder = in_array( (int) $sub['holder'], $made, true );
	$for_child  = ! $p['own'] && in_array( (int) $sub['learner'], $made, true );
	$log_in     = '';
	if ( $for_holder && $for_child ) {
		$log_in = 'We have sent you and ' . $p['learner'] . ' each a separate email with a link to choose a password.';
	} elseif ( $for_holder ) {
		$log_in = 'We have sent you a separate email with a link to choose your password.';
	} elseif ( $for_child ) {
		$log_in = 'We have sent ' . $p['learner'] . ' an email with a link to choose a password.';
	}
	// The learner filled in the form and their parent's account was made with it (inc/family.php).
	if ( $p['own'] && array_diff( $made, array( (int) $sub['holder'], (int) $sub['learner'] ) ) ) {
		$log_in = trim( $log_in . ' Your parent has an account too, to follow your progress: we have sent them an email with a link to choose a password.' );
	}
	$lines = array_merge(
		array(
			$p['hello'],
			'',
			'Thank you. We received ' . $amount . ' for ' . $p['whose'] . ' package, and ' . ( $p['own'] ? 'you are' : $p['learner'] . ' is' ) . ' enrolled.',
			'',
			'Package: ' . $plan . ', ' . sxp_price_words( $sub['price'] ),
			$label . ' Grade ' . (int) $sub['grade'] . ': ' . sxp_mail_list( $sub['subject_list'] ),
			'Paid: ' . sxp_bill_long( substr( $payment['paid_at'], 0, 10 ) ) . ( '' !== $payment['card'] ? ', ' . $payment['card'] : '' ),
			'Receipt reference: ' . sxp_payment_number( $payment ),
			'',
			'This payment covers ' . $cover . '. ' . $next,
			'',
		),
		array_filter( array( $log_in ) ),
		array(
			'Log in here: ' . sxp_page_url( 'login' ),
			'',
			'You can change the package, change the card or cancel at any time under Subscription in your dashboard.',
		),
		sxp_mail_foot()
	);
	if ( '' !== $p['to'] ) {
		wp_mail( $p['to'], 'You are enrolled: ' . $plan . ' at ScienceXperts eTutoring', implode( "\n", $lines ) );
	}

	$learner = get_userdata( (int) $sub['learner'] );
	$holder  = get_userdata( (int) $sub['holder'] );
	$staff   = array(
		'New package paid.',
		'',
		'Learner: ' . ( $learner ? $learner->display_name . ', ' . $learner->user_email : '' ),
		'Account holder: ' . ( $holder ? $holder->display_name . ', ' . $holder->user_email : '' ),
		'Package: ' . $plan . ', ' . sxp_price_words( $sub['price'] ),
		$label . ' Grade ' . (int) $sub['grade'] . ': ' . sxp_mail_list( $sub['subject_list'] ),
		'Paid: ' . $amount . ' on ' . sxp_bill_long( substr( $payment['paid_at'], 0, 10 ) ) . '. Paystack reference: ' . $payment['reference'],
		'Next payment: ' . sxp_bill_money( sxp_sub_next_cents( $sub ) ) . ' on ' . sxp_bill_long( $sub['next'] ),
	);
	if ( '' === $sub['card'] ) {
		$staff[] = '';
		$staff[] = 'No card was saved with this payment, so next month cannot be taken by itself. The account holder will be asked to pay from the Subscription page.';
	}
	if ( ! empty( $report['waiting'] ) ) {
		$staff[] = '';
		$staff[] = 'Not enrolled yet, because the course is not published: ' . sxp_mail_list( $report['waiting'] ) . '. The learner is enrolled by itself within an hour of the course being published.';
	}
	$staff[] = '';
	$staff[] = 'Open it: ' . admin_url( 'post.php?post=' . (int) $sub['id'] . '&action=edit' );
	wp_mail( sxp_setting( 'notify_email' ), 'New package: ' . ( $learner ? $learner->display_name : '' ) . ', ' . $plan, implode( "\n", $staff ) );
}

/**
 * A receipt: a month's payment, or the once-off for a bigger package.
 */
function sxp_mail_receipt( $sub, $payment ) {
	$p = sxp_mail_sub_people( $sub );
	if ( '' === $p['to'] || ! $payment ) {
		return;
	}
	$amount = sxp_bill_money( $payment['cents'] );
	$plan   = sxp_sub_plan_name( $sub['curric'], count( $sub['subject_list'] ) );
	$next   = ( '' !== $sub['cancelled'] || sxp_sub_is_last_month( $sub ) )
		? 'No more payments will be taken. ' . $p['keeps'] . ' access to classes and recordings until ' . sxp_bill_long( $sub['paid_until'] ) . '.'
		: 'The next payment of ' . sxp_bill_money( sxp_sub_next_cents( $sub ) ) . ' is on ' . sxp_bill_long( $sub['next'] ) . '.';
	$lines  = array_merge(
		array(
			$p['hello'],
			'',
			'We received ' . $amount . ' for ' . $p['whose'] . ' package on ' . sxp_bill_long( substr( $payment['paid_at'], 0, 10 ) ) . ( '' !== $payment['card'] ? ', from your ' . $payment['card'] : '' ) . '.',
			'',
			'For: ' . $payment['what'] . ( 'month' === $payment['kind'] ? ', ' . $plan : '' ) . ( (int) $payment['fee'] > 0 ? ', and the once-off late payment fee of ' . sxp_bill_money( $payment['fee'] ) : '' ),
			'Receipt reference: ' . sxp_payment_number( $payment ),
			'',
			$next,
		),
		sxp_mail_foot()
	);
	wp_mail( $p['to'], 'Receipt: ' . $payment['what'] . ', ScienceXperts eTutoring', implode( "\n", $lines ) );
}

/**
 * A month's payment failed. This is the written notice the Terms promise before classes are closed.
 */
function sxp_mail_payment_failed( $sub, $payment ) {
	$p = sxp_mail_sub_people( $sub );
	if ( '' === $p['to'] ) {
		return;
	}
	$month  = sxp_bill_month_name( $payment );
	$fee    = (int) $payment['fee'];
	$amount = sxp_bill_money( (int) $payment['cents'] - $fee );
	$from   = '' !== $sub['card'] ? ' from your card ending ' . $sub['card_last4'] : '';
	$days   = sxp_billing_retry_days();
	// The late payment fee (Terms and Conditions, 4): said before it is added, or named once it has been.
	$late   = $fee > 0
		? 'A once-off late payment fee of ' . sxp_bill_money( $fee ) . ' has been added, so ' . sxp_bill_money( $payment['cents'] ) . ' is now due.'
		: 'If the payment has not been made by the end of ' . sxp_bill_long( $sub['next'] ) . ', a once-off late payment fee of ' . sxp_bill_money( 100 * sxp_late_fee_rand() ) . ' is added to it.';
	$again  = ( '' !== $sub['card'] && 2 === count( $days ) )
		? ' We also try the card again on ' . sxp_bill_long( sxp_bill_add_days( $sub['next'], $days[0] ), false ) . ' and ' . sxp_bill_long( sxp_bill_add_days( $sub['next'], $days[1] ), false ) . '.'
		: '';
	$lines  = array_merge(
		array(
			$p['hello'],
			'',
			'We could not take ' . $amount . $from . ' on ' . sxp_bill_long( $payment['due'] ) . ' for ' . $p['whose'] . ' package.',
			'',
			'To pay, log in and choose Retry Payment under Subscription. You can also change the card there.' . $again,
			$p['page'],
			'',
			$late,
			'',
			ucfirst( $p['whose'] ) . ' classes stay open until ' . sxp_bill_long( sxp_sub_open_until( $sub ) ) . '. If the payment has not been made by then, the classes close until it is.',
		),
		sxp_mail_foot()
	);
	wp_mail( $p['to'], $month . "'s payment did not go through", implode( "\n", $lines ) );
}

/**
 * The days of grace are over and the month is still unpaid: the classes are closed.
 */
function sxp_mail_classes_closed( $sub, $payment ) {
	$p = sxp_mail_sub_people( $sub );
	if ( '' === $p['to'] ) {
		return;
	}
	$month = sxp_bill_month_name( $payment );
	$lines = array_merge(
		array(
			$p['hello'],
			'',
			$month . "'s payment of " . sxp_bill_money( $payment['cents'] ) . ( (int) $payment['fee'] > 0 ? ', which includes the once-off late payment fee of ' . sxp_bill_money( $payment['fee'] ) . ',' : '' ) . ' for ' . $p['whose'] . ' package has not been made, so ' . $p['whose'] . ' classes are closed from today.',
			'',
			'They open again as soon as the payment is made. Log in and choose Retry Payment under Subscription.',
			$p['page'],
			'',
			'No further payments are taken while the classes are closed.',
		),
		sxp_mail_foot()
	);
	wp_mail( $p['to'], ucfirst( $p['whose'] ) . ' classes are closed until ' . $month . "'s payment is made", implode( "\n", $lines ) );
}

/**
 * The subscription was cancelled from the dashboard: the written confirmation.
 */
function sxp_mail_cancelled( $sub ) {
	$p = sxp_mail_sub_people( $sub );
	if ( '' === $p['to'] ) {
		return;
	}
	$today = sxp_bill_today();
	$lines = array_merge(
		array(
			$p['hello'],
			'',
			ucfirst( $p['whose'] ) . ' subscription was cancelled on ' . sxp_bill_long( $today ) . ', as you asked. No more payments will be taken.',
			'',
			$sub['paid_until'] >= $today
				? $p['keeps'] . ' access to classes and recordings until ' . sxp_bill_long( $sub['paid_until'] ) . '.'
				: ucfirst( $p['whose'] ) . ' classes closed today, because the last payment had not been made.',
			'',
			'You can resume at any time under Subscription in your dashboard.',
			$p['page'],
		),
		sxp_mail_foot()
	);
	wp_mail( $p['to'], 'Your subscription is cancelled', implode( "\n", $lines ) );
}

/**
 * The year's last paid month is over and the subscription ended by itself: the account holder is told, so that
 * closed classes are no surprise and nobody wonders about the card (22 Dec, Proposed).
 */
function sxp_mail_year_over( $sub ) {
	$p = sxp_mail_sub_people( $sub );
	if ( '' === $p['to'] ) {
		return;
	}
	$lines = array_merge(
		array(
			$p['hello'],
			'',
			ucfirst( $p['whose'] ) . ' ' . $sub['year'] . ' subscription at ScienceXperts eTutoring has ended: the last month of the year is over. No more payments will be taken from your card.',
			'',
			'Thank you for learning with us this year. When registration for next year opens, you will find it on our website:',
			home_url( '/' ),
		),
		sxp_mail_foot()
	);
	wp_mail( $p['to'], 'Your ' . $sub['year'] . ' subscription has ended', implode( "\n", $lines ) );
}

/**
 * Staff: money that must go back by hand, from the Paystack dashboard. A payment paid twice, a payment made
 * for something no longer owed (the price changed, or staff ended the subscription), or a card check whose refund
 * Paystack did not take.
 *
 * @param string $why 'has_package' when a second package was paid for a learner who has one already.
 */
function sxp_mail_staff_refund( $payment, $reference, $why = '' ) {
	$sub     = '' !== $payment['sub'] ? sxp_sub_get( (int) $payment['sub'] ) : null;
	$learner = $sub ? get_userdata( (int) $sub['learner'] ) : null;
	$order   = ( ! $learner && '' !== $payment['order'] ) ? sxp_order_get( (int) $payment['order'] ) : null;
	$name    = $learner ? (string) $learner->display_name : ( $order ? trim( $order['learner_first'] . ' ' . $order['learner_last'] ) : '' );
	if ( 'has_package' === $why ) {
		$reason = 'Why: this learner already has a package, paid for under another order, so this one was not set up.';
	} elseif ( 'card' === $payment['kind'] ) {
		$reason = 'Why: this small payment only checked a new card, and the website could not refund it by itself.';
	} elseif ( 'dropped' === $payment['status'] && $sub && '1' === $sub['stopped'] ) {
		$reason = 'Why: the subscription was ended in WP Admin before this payment came in, so it does not count.';
	} elseif ( 'dropped' === $payment['status'] ) {
		$reason = 'Why: it was paid at an earlier price of the package, so it does not count. If the family has not paid at the new price yet, ask them to pay again from Checkout.';
	} else {
		$reason = 'Why: the same payment was already paid under reference ' . $payment['reference'] . '.';
	}
	$lines = array(
		'A payment needs to be refunded from the Paystack dashboard.',
		'',
		'Learner: ' . $name,
		'What: ' . $payment['what'] . ', ' . sxp_bill_money( $payment['cents'] ),
		'Paystack reference to refund: ' . $reference,
		$reason,
		'',
		'Open it: ' . admin_url( 'post.php?post=' . (int) $payment['id'] . '&action=edit' ),
	);
	wp_mail( sxp_setting( 'notify_email' ), 'Refund needed: ' . $payment['what'], implode( "\n", $lines ) );
}

/**
 * Staff: a package was paid but the learner's account could not be made.
 */
function sxp_mail_staff_stuck( $order, $payment ) {
	$lines = array(
		'A package was paid, but the website could not make the learner\'s account, so nothing is set up yet.',
		'',
		'Learner: ' . trim( $order['learner_first'] . ' ' . $order['learner_last'] ) . ', ' . $order['learner_email'],
		'Paid: ' . sxp_bill_money( $payment['cents'] ) . '. Paystack reference: ' . $payment['reference'],
		'',
		'The website tries again every hour. If this email\'s reason is an account that already uses the learner\'s email, change that account\'s email and it will go through.',
		'',
		'Open the order: ' . admin_url( 'post.php?post=' . (int) $order['id'] . '&action=edit' ),
	);
	wp_mail( sxp_setting( 'notify_email' ), 'Package paid but not set up: ' . trim( $order['learner_first'] . ' ' . $order['learner_last'] ), implode( "\n", $lines ) );
}
