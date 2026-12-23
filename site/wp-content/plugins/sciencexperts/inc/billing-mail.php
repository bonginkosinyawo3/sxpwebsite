<?php
/**
 * The emails about a package: to the account holder (paid, receipt, a payment that failed, classes closed,
 * cancelled) and to staff (a new package, and money that needs a person's hand).
 *
 * The wording is Claude's (17 Dec 2026, Proposed): context/tone-of-voice.md. Every date and amount in an
 * email is worked out from the subscription, never typed here.
 *
 * The email after the first payment is the welcome email (the owner, 23 Dec 2026): it has a design
 * (inc/mail-design.php) and goes with a plain text copy. The others are plain text.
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
 * What the welcome email says after a package's first payment (the owner, 23 Dec 2026: thank them, welcome
 * them, and above all explain how they are charged, with the charge day that follows their pay day as the
 * highlight). Worked out once here and written out twice: as the designed email and as its plain text copy.
 *
 * @param int[] $made The accounts made now (each gets its own email with a link to choose a password).
 * @return array to, subject, preview, heading, hello, intro, package, start, payday and failed (null when no
 *               more payments are taken this year), steps, after, change, cancel, foot.
 */
function sxp_mail_package_parts( $sub, $payment, $made ) {
	$p       = sxp_mail_sub_people( $sub );
	$own     = $p['own'];
	$amount  = sxp_bill_money( $payment['cents'] );
	$price   = sxp_bill_money( 100 * (int) $sub['price'] );
	$plan    = sxp_sub_plan_name( $sub['curric'], count( $sub['subject_list'] ) );
	$label   = function_exists( 'sxp_curric_label' ) ? sxp_curric_label( $sub['curric'] ) : strtoupper( $sub['curric'] );
	$paid_on = substr( $payment['paid_at'], 0, 10 );
	$paid    = sxp_bill_long( $paid_on );
	$nth     = sxp_bill_nth( $sub['day'] );
	$phone   = function_exists( 'sxp_fact' ) ? sxp_fact( 'phone' ) : '';
	$last    = sxp_sub_is_last_month( $sub );
	$span    = $last ? null : sxp_sub_part_span( $sub );
	$carded  = '' !== $sub['card'];
	$options = sxp_charge_options();
	$pick    = ( isset( $options[ (string) $sub['pick'] ] ) && 'own' !== (string) $sub['pick'] ) ? $options[ (string) $sub['pick'] ] : null;

	// Who was sent a link to choose a password: each account made now.
	$made       = array_map( 'intval', $made );
	$for_holder = in_array( (int) $sub['holder'], $made, true );
	$for_child  = ! $own && in_array( (int) $sub['learner'], $made, true );
	$log_in     = '';
	if ( $for_holder && $for_child ) {
		$log_in = 'We have sent you and ' . $p['learner'] . ' each a separate email with a link to choose a password.';
	} elseif ( $for_holder ) {
		$log_in = 'We have sent you a separate email with a link to choose your password.';
	} elseif ( $for_child ) {
		$log_in = 'We have sent ' . $p['learner'] . ' an email with a link to choose a password.';
	}
	// The learner filled in the form and their parent's account was made with it (inc/family.php).
	if ( $own && array_diff( $made, array( (int) $sub['holder'], (int) $sub['learner'] ) ) ) {
		$log_in = trim( $log_in . ' Your parent has an account too, to follow your progress: we have sent them an email with a link to choose a password.' );
	}

	// The payments, one after the other. With a chosen charge day the second payment covers only the days up to
	// that day a month on (sxp_bill_first_terms(), inc/billing-do.php).
	$early = $payment['period'] > $paid_on ? 'Lessons start on ' . sxp_bill_long( $payment['period'] ) . '. ' : '';
	$cover = sxp_bill_span( $payment['period'], $sub['paid_until'] );
	$steps = array();
	$after = array();
	if ( $span ) {
		$days    = sxp_sub_part_days( $sub );
		$then    = sxp_bill_add_days( $span[1], 1 );
		$more    = $then <= sxp_billing_last_date( $sub['year'] );
		$steps[] = array(
			'when'   => 'Paid on ' . $paid,
			'amount' => $amount,
			'about'  => $early . 'Your first payment is always the full monthly price. It covers 30 days of classes, ' . $cover . '.',
		);
		$steps[] = array(
			'when'   => sxp_bill_long( $sub['next'] ),
			'amount' => sxp_bill_money( sxp_sub_next_cents( $sub ) ),
			'about'  => 'A smaller, once-off payment that moves you onto your pay day. It covers only ' . sxp_bill_span( $span[0], $span[1] )
				. ( $more ? ', ' . ( 1 === $days ? 'the day' : 'the ' . $days . ' days' ) . ' between your first 30 days and your first full payment on the ' . $nth : '' )
				. '. It is your monthly price divided by 30, for each of those days, to the nearest rand.'
				. ( $more ? '' : ' It is the last payment of the year.' ),
		);
		if ( $more ) {
			$steps[] = array(
				'when'   => sxp_bill_long( $then ) . ', and then the ' . $nth . ' of each month',
				'amount' => $price,
				'about'  => 'From here every payment is the full monthly price, and covers the month of classes that starts on that day. The last payment of the year is in November.',
			);
		}
		$after[] = 'No day is paid for twice.';
	} else {
		$steps[] = array(
			'when'   => 'Paid on ' . $paid,
			'amount' => $amount,
			'about'  => $early . 'It covers a month of classes, ' . $cover . '.',
		);
		if ( $last ) {
			$after[] = 'This is the last payment of the year: nothing more is taken.';
		} else {
			$steps[] = array(
				'when'   => sxp_bill_long( $sub['next'] ) . ', and then the ' . $nth . ' of each month',
				'amount' => $price,
				'about'  => 'Each payment covers the month of classes that starts on that day.' . ( (int) $sub['day'] > 28 ? ' In a shorter month it is taken on the last day.' : '' ) . ' The last payment of the year is in November.',
			);
		}
	}
	if ( ! $last ) {
		$after[] = $carded
			? 'Every payment is taken from the same card, the ' . $sub['card'] . ', and we email you a receipt each time.'
			: 'No card was saved with this payment. Please add one under Subscription, with Edit Payment Method, so that the next payment can be taken by itself.';
	}

	// The highlight: the charge day follows the family's pay day (the plan form's "When would you like to be
	// charged?"; moving it later is the Cancellation Policy's 3.3).
	$payday = null;
	$failed = null;
	if ( ! $last ) {
		$others = array();
		foreach ( $options as $option ) {
			if ( $option['day'] ) {
				$others[] = 'the ' . sxp_bill_nth( $option['day'] );
			}
		}
		$lead   = 'Families are paid on different days of the month, so we let you choose when your payment is taken. ';
		$payday = array(
			'title' => 'You Are Charged When You Get Paid',
			'line'  => $pick
				? $lead . 'You chose ' . lcfirst( preg_replace( '/^On /', '', $pick['label'] ) ) . ', so we charge you on the ' . $nth . ' of each month, when the money is in your account.'
				: $lead . 'You chose the day you bought your package, so we charge you on the ' . $nth . ' of each month.',
			'day'   => 'The ' . $nth . ' Of Each Month',
			'under' => 'Your charge day',
			'fact'  => 'Your charge day is the ' . $nth . ' of each month.',
			'more'  => $pick
				? 'If your pay day changes, WhatsApp us on ' . $phone . ' and we will move your charge day.'
				: 'If another day lines up better with when you get paid, WhatsApp us on ' . $phone . ' and we will move it to ' . implode( ', ', array_slice( $others, 0, -1 ) ) . ' or ' . end( $others ) . '.',
		);
		$tries  = sxp_billing_retry_days();
		$failed = array(
			'title' => 'If A Payment Does Not Go Through',
			'lines' => array(
				( $carded && 2 === count( $tries ) )
					? 'We email you, and we try the card again ' . (int) $tries[0] . ' days and ' . (int) $tries[1] . ' days later. You can also pay straight away with Retry Payment under Subscription.'
					: 'We email you, and you pay with Retry Payment under Subscription.',
				ucfirst( $p['whose'] ) . ' classes stay open for ' . sxp_billing_grace_days() . ' days from the day the payment was due, so there is time to sort it out.',
				'A payment still unpaid at the end of the day it was due carries a once-off late payment fee of ' . sxp_bill_money( 100 * sxp_late_fee_rand() ) . '.',
			),
		);
	}

	return array(
		'to'      => $p['to'],
		'subject' => 'You are enrolled: ' . $plan . ' at ScienceXperts eTutoring',
		'preview' => $last ? 'Thank you for joining us.' : 'Thank you for joining us. Here is how your payments work.',
		'heading' => 'Welcome To ScienceXperts eTutoring',
		'hello'   => $p['hello'],
		'intro'   => array_values(
			array_filter(
				array(
					'Thank you. We received ' . $amount . ' for ' . $p['whose'] . ' package, and ' . ( $own ? 'you are' : $p['learner'] . ' is' ) . ' enrolled.',
					'Welcome to ScienceXperts eTutoring. We are glad to have ' . ( $own ? 'you' : 'you and ' . $p['learner'] ) . ' with us for ' . (int) $sub['year'] . '.',
					$last ? '' : ( $pick ? 'Our payments work a little differently from most, so this email explains them step by step. It is worth keeping.' : 'This email explains how your payments work, step by step. It is worth keeping.' ),
				)
			)
		),
		'package' => array(
			'title' => 'Your Package',
			'lines' => array(
				$plan . ', ' . sxp_price_words( $sub['price'] ),
				$label . ' Grade ' . (int) $sub['grade'] . ' ' . sxp_mail_list( $sub['subject_list'] ),
				'Paid on ' . $paid . ( '' !== $payment['card'] ? ', ' . $payment['card'] : '' ) . '.',
				'Your receipt reference is ' . sxp_payment_number( $payment ) . '.',
			),
		),
		'start'   => array(
			'title'  => 'Getting Started',
			'lines'  => array_values(
				array_filter(
					array(
						$log_in,
						$own ? 'Your live lessons, recordings and resources are in your dashboard.' : $p['learner'] . "'s live lessons, recordings and resources are in the dashboard, and you can follow them from yours.",
					)
				)
			),
			'button' => array( 'Log In', sxp_page_url( 'login' ) ),
		),
		'payday'  => $payday,
		'steps'   => array(
			'title' => $last ? 'Your Payment' : 'Your Payments, Step By Step',
			'steps' => $steps,
			'after' => $after,
		),
		'failed'  => $failed,
		'change'  => array(
			'title'  => 'What You Can Change',
			'rows'   => array_values(
				array_filter(
					array(
						array( 'Your Package', 'Add or drop a subject under Subscription, with Change Package. The page shows what the change costs before you confirm.' ),
						array( 'Your Card', 'Use another card under Subscription, with Edit Payment Method.' ),
						$last ? null : array( 'Your Charge Day', 'WhatsApp us at least 5 days before your next payment and we move it to another pay day. If that leaves a few days in between, you pay for just those days, once. It can be moved once every 3 months.' ),
					)
				)
			),
			'button' => array( 'Open Subscription', $p['page'] ),
		),
		'cancel'  => array(
			'title' => 'Cancelling, In Short',
			'lines' => array(
				'You can cancel at any time under Subscription in your dashboard. There is no cancellation fee.',
				'Once you cancel, no more payments are taken. ' . $p['keeps'] . ' access to classes and recordings until the end of the days already paid for, and you can resume later.',
				'You have 7 days to change your mind and get your money back in full, as long as ' . $p['who'] . ( $own ? ' have' : ' has' ) . ' not attended a live lesson or watched a recording. To use this, WhatsApp us on ' . $phone . ' within those 7 days.',
			),
			'more'  => 'The full details are in our two policies.',
			'links' => array(
				array( 'Cancellation Policy', sxp_page_url( 'cancellation' ) ),
				array( 'Refund Policy', sxp_page_url( 'refund' ) ),
			),
		),
		'foot'    => sxp_mail_foot(),
	);
}

/**
 * The welcome email as plain text, for a mail app that shows no design.
 */
function sxp_mail_package_text( $parts ) {
	$lines = array_merge( array( $parts['hello'], '' ), $parts['intro'], array( '', $parts['package']['title'] ), $parts['package']['lines'] );
	if ( $parts['payday'] ) {
		$lines = array_merge( $lines, array( '', $parts['payday']['title'], $parts['payday']['line'], $parts['payday']['fact'], $parts['payday']['more'] ) );
	}
	$lines[] = '';
	$lines[] = $parts['steps']['title'];
	foreach ( $parts['steps']['steps'] as $at => $step ) {
		$lines[] = ( $at + 1 ) . '. ' . $step['when'] . ': ' . $step['amount'];
		$lines[] = '   ' . $step['about'];
	}
	$lines = array_merge( $lines, $parts['steps']['after'] );
	if ( $parts['failed'] ) {
		$lines = array_merge( $lines, array( '', $parts['failed']['title'] ), $parts['failed']['lines'] );
	}
	$lines[] = '';
	$lines[] = $parts['change']['title'];
	foreach ( $parts['change']['rows'] as $row ) {
		$lines[] = $row[0] . '. ' . $row[1];
	}
	$lines[] = $parts['change']['button'][0] . ': ' . $parts['change']['button'][1];
	$lines   = array_merge( $lines, array( '', $parts['cancel']['title'] ), $parts['cancel']['lines'], array( $parts['cancel']['more'] ) );
	foreach ( $parts['cancel']['links'] as $link ) {
		$lines[] = $link[0] . ': ' . $link[1];
	}
	$lines = array_merge( $lines, array( '', $parts['start']['title'] ), $parts['start']['lines'], array( $parts['start']['button'][0] . ': ' . $parts['start']['button'][1] ) );
	return implode( "\n", array_merge( $lines, $parts['foot'] ) );
}

/**
 * The welcome email with its design (inc/mail-design.php): the package, the charge day as the one highlighted
 * box, the payments as numbered steps, then what happens when one fails, what can be changed, cancelling and
 * how to start.
 */
function sxp_mail_package_html( $parts ) {
	$look = sxp_mail_look();
	$soft = 'color:' . $look['soft'] . ';';
	$open = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"';
	$out  = array();

	// Hello, thank you and welcome.
	$html = sxp_mail_p( $parts['hello'] );
	foreach ( $parts['intro'] as $at => $line ) {
		$html .= sxp_mail_p( $line, $at === count( $parts['intro'] ) - 1 ? 'margin-bottom:0;' : '' );
	}
	$out[] = $html;

	// The package, as a quiet box.
	$html = '';
	foreach ( $parts['package']['lines'] as $at => $line ) {
		$html .= '<p style="margin:0 0 ' . ( $at === count( $parts['package']['lines'] ) - 1 ? '0' : '6px' ) . ';font-size:' . ( 0 === $at ? '17px' : '15px' ) . ';line-height:1.55;'
			. ( 0 === $at ? 'font-weight:bold;color:' . $look['ink'] . ';' : $soft ) . '">' . esc_html( $line ) . '</p>';
	}
	$out[] = sxp_mail_h2( $parts['package']['title'] ) . $open . ' style="background-color:' . $look['pale'] . ';border-radius:16px;"><tr><td style="padding:20px 22px;">' . $html . '</td></tr></table>';

	// The one highlighted box: the charge day.
	if ( $parts['payday'] ) {
		$white = 'color:#ffffff;';
		$out[] = $open . ' style="background-color:' . $look['box'] . ';background-image:' . $look['box_to'] . ';border-radius:18px;"><tr><td style="padding:28px 24px;">'
			. '<h2 style="margin:0 0 12px;font-size:23px;line-height:1.3;font-weight:bold;' . $white . '">' . esc_html( $parts['payday']['title'] ) . '</h2>'
			. sxp_mail_p( $parts['payday']['line'], $white . 'margin-bottom:18px;' )
			. $open . ' style="background-color:#ffffff;border-radius:14px;"><tr><td align="center" style="padding:16px 14px;">'
			. '<div style="font-size:22px;line-height:1.3;font-weight:bold;color:' . $look['deep'] . ';">' . esc_html( $parts['payday']['day'] ) . '</div>'
			. '<div style="font-size:14px;line-height:1.5;padding-top:2px;' . $soft . '">' . esc_html( $parts['payday']['under'] ) . '</div>'
			. '</td></tr></table>'
			. sxp_mail_p( $parts['payday']['more'], $white . 'margin:18px 0 0;' )
			. '</td></tr></table>';
	}

	// The payments, as numbered steps.
	$html = sxp_mail_h2( $parts['steps']['title'] ) . $open . '>';
	foreach ( $parts['steps']['steps'] as $at => $step ) {
		$line  = $at ? 'border-top:1px solid ' . $look['line'] . ';' : '';
		$html .= '<tr><td width="38" valign="top" style="width:38px;padding:' . ( $at ? '16px' : '2px' ) . ' 0 16px;' . $line . '">'
			. '<div style="width:36px;height:36px;line-height:36px;border-radius:10px;background-color:' . $look['tint'] . ';color:' . $look['deep'] . ';font-size:16px;font-weight:bold;text-align:center;">' . ( $at + 1 ) . '</div></td>'
			. '<td valign="top" style="padding:' . ( $at ? '16px' : '2px' ) . ' 0 16px 14px;' . $line . '">'
			. $open . '><tr><td valign="top" style="font-size:17px;line-height:1.4;font-weight:bold;color:' . $look['ink'] . ';">' . esc_html( $step['when'] ) . '</td>'
			. '<td align="right" valign="top" style="padding-left:12px;font-size:18px;line-height:1.35;font-weight:bold;white-space:nowrap;color:' . $look['deep'] . ';">' . esc_html( $step['amount'] ) . '</td></tr></table>'
			. '<p style="margin:6px 0 0;font-size:15px;line-height:1.6;' . $soft . '">' . esc_html( $step['about'] ) . '</p></td></tr>';
	}
	$html .= '</table>';
	foreach ( $parts['steps']['after'] as $at => $line ) {
		$html .= sxp_mail_p( $line, ( 0 === $at ? 'margin-top:4px;' : '' ) . ( $at === count( $parts['steps']['after'] ) - 1 ? 'margin-bottom:0;' : '' ) );
	}
	$out[] = $html;

	// A payment that fails.
	if ( $parts['failed'] ) {
		$html = sxp_mail_h2( $parts['failed']['title'] );
		foreach ( $parts['failed']['lines'] as $at => $line ) {
			$html .= sxp_mail_p( $line, $at === count( $parts['failed']['lines'] ) - 1 ? 'margin-bottom:0;' : '' );
		}
		$out[] = $html;
	}

	// What can be changed.
	$html = sxp_mail_h2( $parts['change']['title'] ) . $open . '>';
	foreach ( $parts['change']['rows'] as $at => $row ) {
		$html .= '<tr><td style="padding:' . ( $at ? '14px' : '0' ) . ' 0 14px;' . ( $at ? 'border-top:1px solid ' . $look['line'] . ';' : '' ) . '">'
			. '<p style="margin:0 0 4px;font-size:16px;line-height:1.5;font-weight:bold;color:' . $look['ink'] . ';">' . esc_html( $row[0] ) . '</p>'
			. '<p style="margin:0;font-size:15px;line-height:1.6;' . $soft . '">' . esc_html( $row[1] ) . '</p></td></tr>';
	}
	$out[] = $html . '</table><div style="padding-top:6px;">' . sxp_mail_button( $parts['change']['button'][0], $parts['change']['button'][1], true ) . '</div>';

	// Cancelling.
	$html = sxp_mail_h2( $parts['cancel']['title'] );
	foreach ( $parts['cancel']['lines'] as $line ) {
		$html .= sxp_mail_p( $line );
	}
	$links = array();
	foreach ( $parts['cancel']['links'] as $link ) {
		$links[] = '<a href="' . esc_url( $link[1] ) . '" style="color:' . $look['blue'] . ';font-weight:bold;text-decoration:underline;">' . esc_html( $link[0] ) . '</a>';
	}
	$out[] = $html . '<p style="margin:0;font-size:16px;line-height:1.6;color:' . $look['ink'] . ';">' . esc_html( $parts['cancel']['more'] ) . ' ' . implode( ' and ', $links ) . '.</p>';

	// Getting started: the last thing, and the email's main button.
	$html = sxp_mail_h2( $parts['start']['title'] );
	foreach ( $parts['start']['lines'] as $line ) {
		$html .= sxp_mail_p( $line );
	}
	$out[] = $html . '<div style="padding-top:4px;">' . sxp_mail_button( $parts['start']['button'][0], $parts['start']['button'][1] ) . '</div>';

	return sxp_mail_frame( $parts['subject'], $parts['preview'], $parts['heading'], $out, $parts['foot'] );
}

/**
 * The first payment is in: the account holder gets the welcome email (what was paid, what it covers and how
 * every later payment goes), and staff hear of the new package.
 *
 * @param int[] $made   The accounts made now (each gets its own email with a link to choose a password).
 * @param array $report From sxp_family_sync(): the subjects whose course is not published yet.
 */
function sxp_mail_package_paid( $sub, $payment, $made, $report ) {
	$amount = sxp_bill_money( $payment['cents'] );
	$plan   = sxp_sub_plan_name( $sub['curric'], count( $sub['subject_list'] ) );
	$label  = function_exists( 'sxp_curric_label' ) ? sxp_curric_label( $sub['curric'] ) : strtoupper( $sub['curric'] );
	$parts  = sxp_mail_package_parts( $sub, $payment, $made );
	if ( '' !== $parts['to'] ) {
		sxp_mail_designed( $parts['to'], $parts['subject'], sxp_mail_package_html( $parts ), sxp_mail_package_text( $parts ) );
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
