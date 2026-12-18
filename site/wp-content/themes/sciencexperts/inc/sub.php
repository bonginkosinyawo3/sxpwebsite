<?php
/**
 * The Subscription page (page-subscription.php, a parent's) and the Subscription tab of Account Settings (a
 * learner's): the payment notice, the package, the payment method and the payments, with their sheets.
 * A parent's Home shows the same notice and a short card (dash-parent.php).
 * The mock: mock/partials/dash-sub.html. The words are the mock's. A line the mock has no case for is marked
 * "not in the mock" here and listed as Proposed in context/tone-of-voice.md.
 *
 * The figures and the rules come from the plugin (inc/subs.php, sxp_sub_view()), and so does what each button
 * does (inc/billing-do.php). A button sends a small form to the page. assets/js/sub.js opens the sheets, keeps
 * the Change Package summary current and makes the receipt's PDF. Without JavaScript a button asks for the page
 * again with its sheet open (?sheet=cancel), and Close asks for the page without it.
 *
 * The card itself is never typed on this site: Edit Payment Method sends the person to Paystack's own page.
 */

defined( 'ABSPATH' ) || exit;

/**
 * The subscription this person's dashboard shows, worked out for them, or null when there is none.
 */
function sxp_sub_current() {
	static $view = false;
	if ( false === $view ) {
		$view = null;
		if ( is_user_logged_in() && function_exists( 'sxp_sub_view' ) ) {
			$sub  = sxp_sub_of_viewer( get_current_user_id() );
			$view = $sub ? sxp_sub_view( $sub, get_current_user_id() ) : null;
		}
	}
	return $view;
}

/**
 * One of the section's icons, as the mock draws them.
 */
function sxp_sub_icon( $key ) {
	if ( 'tick' === $key ) {
		return '<svg class="tick" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
	}
	$paths = array(
		'alert' => '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5h.01"/>',
		'clock' => '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
		'ok'    => '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
		'stop'  => '<circle cx="12" cy="12" r="9"/><path d="M8.5 12h7"/>',
		'user'  => '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
		'video' => '<path d="M15 10l5-3v10l-5-3z"/><rect x="3" y="6" width="12" height="12" rx="2"/>',
		'cal'   => '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
		'card'  => '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18M7 15h3"/>',
		'lock'  => '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
	);
	return '<svg viewBox="0 0 24 24">' . ( $paths[ $key ] ?? '' ) . '</svg>';
}

/**
 * A small word in a rounded box: Active, Paid, Pending, Failed, Cancelled.
 *
 * @param string $kind ok, wait, bad or off.
 */
function sxp_sub_chip( $kind, $label ) {
	return '<span class="state ' . esc_attr( $kind ) . '">' . ( 'ok' === $kind ? sxp_sub_icon( 'tick' ) : '' ) . esc_html( $label ) . '</span>';
}

/**
 * How the lines speak of the learner: by first name to a parent, as "you" to the learner.
 */
function sxp_sub_who( $view ) {
	$first = $view['learner_first'];
	$third = $view['is_parent'] && '' !== $first;
	return array(
		'whose' => $third ? $first . "'s" : 'your',
		'keeps' => $third ? $first . ' keeps' : 'You keep',
		'takes' => $third ? $first . ' takes' : 'you take',
	);
}

/**
 * Did the subscription run to the end of its year, without being cancelled? The mock has no such case.
 */
function sxp_sub_ran_out( $view ) {
	return $view['ended'] && '' === $view['sub']['cancelled'];
}

/**
 * The address of the page the subscription is on for this person, with nothing asked of it.
 */
function sxp_sub_here() {
	return sxp_dash_is_parent() ? sxp_url( 'subscription' ) : sxp_url( 'account', array( 'tab' => 'subscription' ) );
}

/**
 * The sheet that is open as the page is drawn: one the plugin sent back with something to fix or to agree to,
 * or one the address asks for (the buttons, with JavaScript off). '' for none. A receipt is "receipt-" and the
 * number of its row.
 */
function sxp_sub_open_sheet( $view ) {
	$state = sxp_sub_state();
	$asked = '' !== $state['open'] ? $state['open'] : sxp_asked( 'sheet' );
	$can   = $view['can_manage'];
	$may   = array(
		'change' => $can && ! $view['cancelled'],
		'cancel' => $can && ! $view['cancelled'],
		'resume' => $can && $view['can_resume'] && $view['resume_pays'],
		'card'   => ! $view['ended'],
	);
	if ( ! empty( $may[ $asked ] ) ) {
		return $asked;
	}
	if ( 1 === preg_match( '/^receipt-(\d{1,3})$/', $asked, $found ) && isset( $view['rows'][ (int) $found[1] ] ) && 'paid' === $view['rows'][ (int) $found[1] ]['status'] ) {
		return 'receipt-' . (int) $found[1];
	}
	return '';
}

// ---------- The payment notice ----------

/**
 * The notice about the month's payment, or '' when there is nothing to say.
 *
 * @param array  $view  From sxp_sub_current().
 * @param string $flash 'paid' straight after a payment went through.
 */
function sxp_sub_notice( $view, $flash = '' ) {
	$who    = sxp_sub_who( $view );
	$due    = $view['due'];
	$can    = $view['can_manage'];
	$amount = $due ? sxp_bill_money( $due['cents'] ) : '';
	$on     = $due ? sxp_bill_long( $due['date'], false ) : '';
	$month  = $due ? $due['month'] : '';
	$card   = '' !== $view['card_last4'] ? 'card ending ' . $view['card_last4'] : '';
	$holder = $view['holder_name'];
	$box    = function ( $kind, $icon, $title, $text, $act = '', $label = '', $sheet = '' ) use ( $can ) {
		$button = '';
		if ( $can && '' !== $act ) {
			// A button that takes money at once is a form of its own; one that first asks opens its sheet.
			$button = '' !== $sheet
				? '<button class="btn" type="submit" form="sub-open" name="sheet" value="' . esc_attr( $sheet ) . '" data-act="' . esc_attr( $sheet ) . '">' . esc_html( $label ) . '</button>'
				: '<button class="btn" type="submit" form="sub-' . esc_attr( $act ) . '" data-act="' . esc_attr( $act ) . '">' . esc_html( $label ) . '</button>';
		}
		return '<div class="card notice ' . esc_attr( $kind ) . '"><div class="n-ic">' . sxp_sub_icon( $icon ) . '</div><div class="n-txt"><h3>' . esc_html( $title ) . '</h3><p>' . esc_html( $text ) . '</p></div>' . $button . '</div>';
	};

	if ( 'paid' === $flash && $due && 'paid' === $view['pay'] ) {
		return $box( 'ok', 'ok', $month . "'s Payment Was Received", 'Thank you. ' . $amount . ' was paid' . ( '' !== $card ? ' with your ' . $card : '' ) . '.' );
	}
	if ( sxp_sub_ran_out( $view ) ) {
		// Not in the mock: the year's last paid month is over.
		return $box( 'off', 'stop', 'Your ' . $view['sub']['year'] . ' Subscription Has Ended', 'No more payments will be taken.' );
	}
	if ( $view['cancelled'] ) {
		// Paid days can still be running while a payment is unpaid: the second payment after a charge day was
		// chosen falls due inside the first payment's 30 days.
		$days = $view['period_end'] >= sxp_bill_today();
		$text = $days
			? $who['keeps'] . ' access to classes and recordings until ' . sxp_bill_long( $view['period_end'] ) . '. No more payments will be taken.'
			: 'No more payments will be taken, and ' . $who['whose'] . ' classes are closed.';
		if ( ! $can && $view['can_resume'] && '' !== $holder ) {
			$text .= ' ' . $holder . ' can resume it from the parent dashboard.';
		}
		if ( ! $view['can_resume'] ) {
			return $box( 'off', 'stop', 'Your Subscription Is Cancelled', $text );
		}
		return $box( 'off', 'stop', 'Your Subscription Is Cancelled', $text, 'resume', 'Resume Subscription', $view['resume_pays'] ? 'resume' : '' );
	}
	if ( 'failed' === $view['pay'] ) {
		// "to open ... again", once the days of grace are over, is not in the mock.
		$goal = $view['open'] ? 'to keep %s classes open' : 'to open %s classes again';
		// The late payment fee, once it has joined the month's payment (18 Dec; not in the mock's first notice).
		$fee   = $due ? (int) $due['fee'] : 0;
		$month_amount = $due ? sxp_bill_money( $due['cents'] - $fee ) : '';
		$late  = $fee > 0 ? ' A once-off late payment fee of ' . sxp_bill_money( $fee ) . ' has been added, so ' . $amount . ' is now due.' : '';
		$text = $can
			? 'We could not take ' . $month_amount . ( '' !== $card ? ' from your ' . $card : '' ) . ' on ' . $on . '.' . $late . ' Retry the payment ' . sprintf( $goal, $who['whose'] ) . '.'
			: 'We could not take ' . $month_amount . ( '' !== $card ? ' from the ' . $card : '' ) . ' on ' . $on . '.' . $late . ( '' !== $holder ? ' ' . $holder . ' can retry the payment from the parent dashboard ' . sprintf( $goal, 'your' ) . '.' : '' );
		return $box( 'bad', 'alert', $month . "'s Payment Did Not Go Through", $text, 'retry', 'Retry Payment' );
	}
	if ( 'pending' === $view['pay'] ) {
		$text = $can
			? 'We are waiting for your bank to confirm the ' . $amount . ' payment from ' . $on . '. If it has not gone through, you can retry it.'
			: 'We are waiting for the bank to confirm the ' . $amount . ' payment from ' . $on . '.';
		return $box( 'wait', 'clock', $month . "'s Payment Is Pending", $text, 'retry', 'Retry Payment' );
	}
	return '';
}

/**
 * Prints the small forms the section's buttons send. A page that shows the notice or the section prints them once.
 * Retry and Resume are sent as they are; "sub-open" and "sub-shut" ask for the page with or without a sheet.
 */
function sxp_sub_forms() {
	static $printed = false;
	if ( $printed ) {
		return;
	}
	$printed = true;
	$me      = get_current_user_id();
	$code    = wp_create_nonce( 'sxp_sub_' . $me );
	// A learner's subscription is a tab of Account Settings, so the address carries the tab.
	$tab  = ! sxp_dash_is_parent();
	$page = $tab ? sxp_url( 'account' ) : sxp_url( 'subscription' );
	foreach ( array( 'retry', 'resume' ) as $act ) {
		echo '  <form id="sub-' . esc_attr( $act ) . '" method="post" action="' . esc_url( sxp_sub_here() ) . '" hidden><input type="hidden" name="sxp_form" value="sub-' . esc_attr( $act ) . '"><input type="hidden" name="sxp_sub_nonce" value="' . esc_attr( $code ) . '"></form>' . "\n";
	}
	foreach ( array( 'sub-open', 'sub-shut' ) as $id ) {
		echo '  <form id="' . esc_attr( $id ) . '" method="get" action="' . esc_url( $page ) . '" hidden>' . ( $tab ? '<input type="hidden" name="tab" value="subscription">' : '' ) . '</form>' . "\n";
	}
}

// ---------- The section: Package, Payment Method, Payments ----------

/**
 * The line beside the calendar in the Package card, with its bold part.
 */
function sxp_sub_next_line( $view ) {
	$due    = $view['due'];
	$owed   = $due ? '<b>' . esc_html( sxp_bill_money( $due['cents'] ) . ' for ' . $due['month'] ) . '</b>' : '';
	$until  = '<b>' . esc_html( sxp_bill_long( $view['period_end'] ) ) . '</b>';
	$has    = $view['period_end'] >= sxp_bill_today();
	if ( sxp_sub_ran_out( $view ) ) {
		return 'Ended on ' . $until; // not in the mock
	}
	if ( $view['cancelled'] ) {
		if ( 'paid' === $view['pay'] || $has ) {
			return ( $has ? 'Ends on ' : 'Ended on ' ) . $until; // "Ended on" is not in the mock
		}
		return 'Ended, with ' . $owed . ' not paid';
	}
	if ( 'paid' === $view['pay'] ) {
		if ( $view['last_month'] ) {
			return 'No more payments this year. Paid until ' . $until; // not in the mock
		}
		return 'Next payment <b>' . esc_html( sxp_bill_money( $view['next_cents'] ) . ' on ' . sxp_bill_long( $view['next'] ) ) . '</b>';
	}
	return 'pending' === $view['pay'] ? $owed . ' is being confirmed by the bank' : $owed . ' is still to be paid';
}

/**
 * Prints the whole section: the notice, then Package, Payment Method and Payments.
 */
function sxp_sub_section( $view ) {
	$state  = sxp_sub_state();
	$can    = $view['can_manage'];
	$sub    = $view['sub'];
	$count  = count( $view['subjects'] );
	$price  = sxp_bill_money( 100 * $view['price'] );
	$curric = function_exists( 'sxp_curric_label' ) ? sxp_curric_label( $sub['curric'] ) : strtoupper( $sub['curric'] );

	if ( sxp_sub_ran_out( $view ) ) {
		$status = sxp_sub_chip( 'off', 'Ended' ); // not in the mock
	} elseif ( $view['cancelled'] ) {
		$status = sxp_sub_chip( 'off', 'Cancelled' );
	} elseif ( 'paid' === $view['pay'] ) {
		$status = sxp_sub_chip( 'ok', 'Active' );
	} else {
		$status = 'pending' === $view['pay'] ? sxp_sub_chip( 'wait', 'Payment Pending' ) : sxp_sub_chip( 'bad', 'Payment Failed' );
	}

	// phpcs:disable WordPress.Security.EscapeOutput.OutputNotEscaped -- the notice, chips, icons and lines are built above from escaped parts.
	echo sxp_sub_notice( $view, 'paid' === $state['did'] ? 'paid' : '' );
	?>
      <section class="sec">
        <div class="sec-head"><h2>Package</h2></div>
        <div class="card pkg">
          <div class="pkg-top"><div><h3><?php echo esc_html( $view['plan_name'] ); ?></h3><p class="cost"><b><?php echo esc_html( $price ); ?></b> per month</p></div><?php echo $status; ?></div>
          <ul class="subj"><?php foreach ( $view['subjects'] as $subject ) : $look = sxp_subject_look( $subject ); ?><li><span class="ic" style="background:<?php echo esc_attr( $look['grad'] ); ?>"><?php echo esc_html( $look['letter'] ); ?></span><?php echo esc_html( $subject ); ?></li><?php endforeach; ?></ul>
          <div class="facts">
<?php if ( $view['is_parent'] ) : ?>
            <div class="fact"><?php echo sxp_sub_icon( 'user' ); ?><span>For <b><?php echo esc_html( $view['learner_name'] ); ?></b>, <?php echo esc_html( $curric . ' Grade ' . (int) $sub['grade'] ); ?></span></div>
<?php elseif ( ! $can && '' !== $view['holder_name'] ) : ?>
            <div class="fact"><?php echo sxp_sub_icon( 'user' ); ?><span>Managed by <b><?php echo esc_html( $view['holder_name'] ); ?></b>, the account holder</span></div>
<?php endif; ?>
            <div class="fact"><?php echo sxp_sub_icon( 'video' ); ?><span><b><?php echo (int) ( $count * sxp_lessons_per_week() ); ?> live lessons</b> a week</span></div>
            <div class="fact"><?php echo sxp_sub_icon( 'cal' ); ?><span><?php echo sxp_sub_next_line( $view ); ?></span></div>
          </div>
<?php if ( ! $can ) : ?>
          <p class="pkg-note">Only the account holder can change the package or cancel.</p>
<?php elseif ( ! $view['cancelled'] ) : ?>
          <div class="pkg-actions"><button class="btn" type="submit" form="sub-open" name="sheet" value="change" data-act="change">Change Package</button><button class="quiet warn" type="submit" form="sub-open" name="sheet" value="cancel" data-act="cancel">Cancel Subscription</button></div>
<?php elseif ( $view['can_resume'] && $view['resume_pays'] ) : ?>
          <div class="pkg-actions"><button class="btn" type="submit" form="sub-open" name="sheet" value="resume" data-act="resume">Resume Subscription</button></div>
<?php elseif ( $view['can_resume'] ) : ?>
          <div class="pkg-actions"><button class="btn" type="submit" form="sub-resume" data-act="resume">Resume Subscription</button></div>
<?php endif; ?>
        </div>
      </section>
      <section class="sec">
        <div class="sec-head"><h2>Payment Method</h2></div>
        <div class="card method"><div class="m-ic"><?php echo sxp_sub_icon( 'card' ); ?></div><div class="m-txt"><h3><?php echo esc_html( '' !== $view['card'] ? $view['card'] : 'No Card Saved' ); ?></h3><p><?php echo esc_html( sxp_bill_day_words( $view['day'] ) ); ?></p></div><?php if ( ! $view['ended'] ) : ?><button class="btn btn-ghost" type="submit" form="sub-open" name="sheet" value="card" data-act="card">Edit</button><?php endif; ?></div>
      </section>
<?php if ( $view['rows'] ) : ?>
      <section class="sec">
        <div class="sec-head"><h2>Payments</h2></div>
        <div class="card pays">
	<?php
	$states = array(
		'paid'    => array( 'ok', 'Paid', 'Paid on ' ),
		'pending' => array( 'wait', 'Pending', 'Waiting for the bank since ' ),
		'failed'  => array( 'bad', 'Failed', 'Could not be paid on ' ),
	);
	foreach ( $view['rows'] as $i => $row ) {
		list( $kind, $label, $lead ) = $states[ $row['status'] ] ?? $states['failed'];
		$act                         = '';
		if ( 'paid' === $row['status'] ) {
			$act = '<button class="quiet" type="submit" form="sub-open" name="sheet" value="receipt-' . (int) $i . '" data-act="receipt" data-i="' . (int) $i . '">Receipt</button>';
		} elseif ( $can && ! $view['cancelled'] ) {
			$act = '<button class="btn small" type="submit" form="sub-retry" data-act="retry">Retry Payment</button>';
		}
		$fee_words = '';
		if ( ! empty( $row['fee'] ) ) {
			$fee_words = 'paid' === $row['status'] ? ', with the ' . sxp_bill_money( $row['fee'] ) . ' late payment fee' : ', ' . sxp_bill_money( $row['fee'] ) . ' late payment fee added';
		}
		echo '<div class="pay-row"><div class="pay-what"><h3>' . esc_html( $row['what'] ) . '</h3><p>' . esc_html( $lead . sxp_bill_long( $row['date'] ) . $fee_words ) . '</p></div><div class="pay-amt">' . esc_html( sxp_bill_money( $row['cents'] ) ) . '</div>' . sxp_sub_chip( $kind, $label ) . '<div class="pay-act">' . $act . '</div></div>';
	}
	?>
</div>
      </section>
<?php endif; ?>
	<?php
	// phpcs:enable
}

/**
 * Prints what a person with no package sees in place of the section. Not in the mock.
 */
function sxp_sub_empty() {
	echo '      <div class="card sub-sum"><div><h3>No Package Yet</h3><p>' . esc_html( 'There is no package on this account yet. For help, WhatsApp us on ' . sxp_fact( 'phone' ) . '.' ) . '</p></div></div>' . "\n";
}

/**
 * Prints the short Subscription card on a parent's Home: the package, one line and Manage Subscription.
 */
function sxp_sub_summary( $view ) {
	$who   = sxp_sub_who( $view );
	$price = sxp_bill_money( 100 * $view['price'] );
	$month = $view['due'] ? $view['due']['month'] : '';
	if ( sxp_sub_ran_out( $view ) ) {
		$line = 'Ended on ' . sxp_bill_long( $view['period_end'] ) . '.'; // not in the mock
	} elseif ( $view['cancelled'] ) {
		$line = $view['period_end'] >= sxp_bill_today() ? 'Cancelled. ' . $who['keeps'] . ' access until ' . sxp_bill_long( $view['period_end'] ) . '.' : 'Cancelled.';
	} elseif ( 'paid' === $view['pay'] ) {
		// The second payment after a charge day was chosen is less than the price, so its amount is named.
		$line = $view['last_month'] ? $price . ' per month. No more payments this year.' : $price . ' per month. The next payment is ' . ( $view['part'] ? sxp_bill_money( $view['next_cents'] ) . ' ' : '' ) . 'on ' . sxp_bill_long( $view['next'] ) . '.';
	} else {
		$line = $price . ' per month. ' . $month . ( 'pending' === $view['pay'] ? "'s payment is being confirmed by the bank." : "'s payment is still to be paid." );
	}
	echo '    <div class="card sub-sum" id="sub-sum"><div><h3>' . esc_html( $view['plan_name'] ) . '</h3><p>' . esc_html( $line ) . '</p></div><a class="btn btn-blue" href="' . esc_url( sxp_url( 'subscription' ) ) . '">Manage Subscription</a></div>' . "\n";
}

// ---------- The sheets ----------

/**
 * "Mathematics", "Mathematics and Accounting", "Mathematics, Accounting and Geography".
 */
function sxp_sub_list( $names ) {
	$names = array_values( $names );
	if ( count( $names ) < 2 ) {
		return implode( '', $names );
	}
	return implode( ', ', array_slice( $names, 0, -1 ) ) . ' and ' . $names[ count( $names ) - 1 ];
}

/**
 * What the Change Package sheet says about a choice of subjects: the package, its price, the sentence about
 * the money, the amount to pay now and the words on the button. The sentence depends only on how many
 * subjects are ticked, so the page hands one set to assets/js/sub.js for each number.
 *
 * @param array $view  From sxp_sub_current().
 * @param array $quote From the plugin's sxp_sub_change_quote(), with no error.
 */
function sxp_sub_change_words( $view, $quote ) {
	$price = sxp_bill_money( 100 * (int) $quote['price'] );
	$now   = (int) $view['price'];
	$due   = $view['due'];
	$once  = (int) $quote['once'];
	// The next payment at the new price: the second payment after a charge day was chosen covers only some days.
	$next  = $view['part']
		? 'Your next payment is ' . sxp_bill_money( 100 * (int) $quote['next_rand'] ) . ' on ' . sxp_bill_long( $view['next'] )
		: 'Your next monthly payment is ' . $price . ' on ' . sxp_bill_long( $view['next'] );
	$last  = $view['last_month']; // nothing more is taken this year, so no line speaks of a next payment (not in the mock)
	$stuck = false;
	if ( 'pending' === $view['pay'] ) {
		$money = sxp_sub_lines()['wait']; // not in the mock
		$once  = 0;
		$stuck = true;
	} elseif ( 'failed' === $view['pay'] && $due && null !== $quote['due_becomes'] ) {
		$money = 100 * (int) $quote['due_becomes'] === (int) $due['cents'] - (int) $due['fee']
			? 'The price stays the same. The change happens today.'
			: $due['month'] . ' has not been paid yet, so ' . $due['month'] . "'s payment becomes " . sxp_bill_money( 100 * (int) $quote['due_becomes'] ) . ( (int) $due['fee'] > 0 ? ', plus the ' . sxp_bill_money( $due['fee'] ) . ' late payment fee' : '' ) . '.';
	} elseif ( $once > 0 ) {
		$money = 'Pay ' . sxp_bill_money( 100 * $once ) . ' now, once, for the bigger package.' . ( $last ? '' : ' ' . $next . ', the same date as before.' );
	} elseif ( (int) $quote['price'] > $now ) {
		$money = 'Nothing more to pay now.' . ( $last ? '' : ' ' . $next . '.' );
	} elseif ( (int) $quote['price'] === $now ) {
		$money = 'The price stays the same. The change happens today.';
	} else {
		$money = 'The change happens today.' . ( $last ? '' : ' The lower price starts with your next payment on ' . sxp_bill_long( $view['next'] ) . '.' );
	}
	return array(
		'title'  => $quote['plan_name'],
		'price'  => $price,
		'money'  => $money,
		'once'   => $once,
		'button' => $once > 0 ? 'Pay ' . sxp_bill_money( 100 * $once ) . ' Now' : 'Confirm Change',
		'stuck'  => $stuck,
	);
}

/**
 * What a receipt says about one row of Payments.
 *
 * @return array amount ("R500"), rest (" was paid on ... ."), ref ("Reference SXP-2702-0147" or ''), lines (for the PDF).
 */
function sxp_sub_receipt( $view, $row ) {
	$sub    = $view['sub'];
	$curric = function_exists( 'sxp_curric_label' ) ? sxp_curric_label( $sub['curric'] ) : strtoupper( $sub['curric'] );
	$for    = $row['what'];
	if ( 'fee' === $row['kind'] ) {
		$for = 'the registration fee';
	} elseif ( 'change' === $row['kind'] ) {
		$for = 'the ' . lcfirst( $row['what'] );
	}
	$with  = 'EFT' === $row['card'] ? ', by EFT' : ( '' !== $row['card'] ? ', with the ' . $row['card'] : '' );
	$lines = array();
	if ( '' !== $row['number'] ) {
		$lines[] = array( 'Reference', $row['number'] );
	}
	$lines[] = array( 'Date Paid', sxp_bill_long( $row['date'] ) );
	if ( '' !== $view['holder_name'] ) {
		$lines[] = array( 'Paid By', $view['holder_name'] );
	}
	$lines[] = array( 'Learner', $view['learner_name'] . ', ' . $curric . ' Grade ' . (int) $sub['grade'] );
	$lines[] = array( 'Paid For', 'fee' === $row['kind'] ? 'Registration fee' : $row['what'] );
	if ( ! empty( $row['fee'] ) ) {
		$lines[] = array( 'Late Payment Fee', sxp_bill_money( $row['fee'] ) );
		$for    .= ' and the late payment fee';
	}
	$lines[] = array( 'Paid With', '' !== $row['card'] ? $row['card'] : 'Card' );
	$lines[] = array( 'Amount Paid', sxp_bill_money( $row['cents'] ) );
	return array(
		'amount' => sxp_bill_money( $row['cents'] ),
		'rest'   => ' was paid on ' . sxp_bill_long( $row['date'] ) . ' for ' . $for . $with . '.',
		'ref'    => '' !== $row['number'] ? 'Reference ' . $row['number'] : '',
		'file'   => 'ScienceXperts-Receipt' . ( '' !== $row['number'] ? '-' . $row['number'] : '' ) . '.pdf',
		'lines'  => $lines,
	);
}

/**
 * Prints the top of a sheet: the box, its cross and its title, as the mock's sheet has them.
 */
function sxp_sub_sheet_top( $key, $title, $open ) {
	echo '<div class="sheet sub-sheet" id="sub-sheet-' . esc_attr( $key ) . '" data-sub-sheet="' . esc_attr( $key ) . '" role="dialog" aria-modal="true" aria-labelledby="sub-sheet-' . esc_attr( $key ) . '-title"' . ( $open ? '' : ' hidden' ) . '>' . "\n";
	echo '  <button class="sheet-close" type="submit" form="sub-shut" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' . "\n";
	echo '  <div><h2 id="sub-sheet-' . esc_attr( $key ) . '-title">' . esc_html( $title ) . '</h2>' . "\n";
}

/**
 * Prints the hidden fields every form in a sheet carries.
 */
function sxp_sub_form_fields( $form ) {
	echo '<input type="hidden" name="sxp_form" value="' . esc_attr( $form ) . '"><input type="hidden" name="sxp_sub_nonce" value="' . esc_attr( wp_create_nonce( 'sxp_sub_' . get_current_user_id() ) ) . '">';
}

/**
 * Prints the sheets, the short line after an action, and what assets/js/sub.js needs. Goes after the phone's
 * tab bar, outside the page, as the mock's sheet does.
 */
function sxp_sub_sheets( $view ) {
	$state  = sxp_sub_state();
	$open   = sxp_sub_open_sheet( $view );
	$who    = sxp_sub_who( $view );
	$can    = $view['can_manage'];
	$here   = sxp_sub_here();
	$due    = $view['due'];
	$month  = $due ? $due['month'] : '';
	$price  = sxp_bill_money( 100 * $view['price'] );
	$today  = sxp_bill_today();
	$unpaid = 'paid' !== $view['pay'] && $due;
	$close  = '<button class="btn btn-ghost" type="submit" form="sub-shut" data-close>Close</button>';
	$data   = array(
		'change'   => null,
		'receipts' => array(),
		'libs'     => array( get_theme_file_uri( 'assets/js/vendor/jspdf.umd.min.js' ), get_theme_file_uri( 'assets/js/vendor/logo-print.js' ) ),
		'contact'  => 'WhatsApp ' . sxp_fact( 'phone' ) . '   ' . sxp_fact( 'email' ),
	);

	// phpcs:disable WordPress.Security.EscapeOutput.OutputNotEscaped -- icons and buttons are written in this file; every value is escaped where it is printed.
	echo '<div class="sheet-bg" id="sub-bg"' . ( '' !== $open ? '' : ' hidden' ) . '></div>' . "\n";

	if ( $can && ! $view['cancelled'] ) {
		// ----- Change Package -----
		list( $offer, $most ) = sxp_sub_options( $view['sub'] );
		$kept                 = array_values( array_intersect( $offer, $view['subjects'] ) );
		$again                = 'change' === $state['open'];
		$ticked               = $again ? $state['sent'] : $kept;
		$quote                = sxp_sub_change_quote( $view, $ticked );
		$words                = '' === $quote['error'] ? sxp_sub_change_words( $view, $quote ) : null;
		$error                = '' !== $state['error'] && $again ? $state['error'] : $quote['error'];
		$counts               = array();
		for ( $n = 1; $n <= $most; $n++ ) {
			$try = sxp_sub_change_quote( $view, array_slice( $offer, 0, $n ) );
			if ( '' === $try['error'] ) {
				$counts[ $n ] = sxp_sub_change_words( $view, $try );
			}
		}
		$data['change'] = array(
			'now'    => $kept,
			'most'   => (int) $most,
			'counts' => $counts,
			'same'   => 'This is the package you have now.',
			'none'   => 'Choose at least 1 subject.',
		);
		sxp_sub_sheet_top( 'change', 'Change Package', 'change' === $open );
		echo '    <p class="lead">Tick the subjects ' . esc_html( $who['takes'] ) . '. The package follows the number of subjects.</p>' . "\n";
		echo '    <form method="post" action="' . esc_url( $here ) . '" id="sub-change">';
		sxp_sub_form_fields( 'sub-change' );
		// The amount the person was shown. The plugin charges nothing unless it matches what is owed.
		echo '<input type="hidden" name="sxp_once" id="sub-once" value="' . ( $again && $words && ! $quote['same'] && $words['once'] > 0 ? (int) $words['once'] : '' ) . '">' . "\n";
		echo '      <div class="opts">';
		foreach ( $offer as $subject ) {
			$look = sxp_subject_look( $subject );
			echo '<label class="opt"><input type="checkbox" name="sxp_subjects[]" value="' . esc_attr( $subject ) . '"' . ( in_array( $subject, $ticked, true ) ? ' checked' : '' ) . '><span class="ic" style="background:' . esc_attr( $look['grad'] ) . '">' . esc_html( $look['letter'] ) . '</span><span class="nm">' . esc_html( $subject ) . '</span><span class="box">' . sxp_sub_icon( 'tick' ) . '</span></label>';
		}
		echo '</div>' . "\n";
		echo '      <div class="sum" id="sum" aria-live="polite">';
		if ( '' !== $error || ! $words ) {
			echo '<p>' . esc_html( '' !== $error ? $error : 'Choose at least 1 subject.' ) . '</p>';
		} else {
			$adds  = array_values( array_diff( $quote['subjects'], $kept ) );
			$drops = array_values( array_diff( $kept, $quote['subjects'] ) );
			$what  = trim( ( $adds ? 'Adds ' . sxp_sub_list( $adds ) . '.' : '' ) . ( $drops ? ' Removes ' . sxp_sub_list( $drops ) . '.' : '' ) );
			echo '<div class="sum-top"><h3>' . esc_html( $words['title'] ) . '</h3><span><b>' . esc_html( $words['price'] ) . '</b> per month</span></div>';
			echo '<p>' . esc_html( $quote['same'] ? 'This is the package you have now.' : $what . ' ' . $words['money'] ) . '</p>';
		}
		echo '</div>' . "\n";
		echo '      <div class="sheet-foot">' . $close . '<button class="btn btn-blue" type="submit" id="confirm">' . esc_html( $words && ! $quote['same'] ? $words['button'] : 'Confirm Change' ) . '</button></div>' . "\n";
		echo '    </form>' . "\n  </div>\n</div>\n";

		// ----- Cancel Subscription? -----
		$days = $view['period_end'] >= $today;
		sxp_sub_sheet_top( 'cancel', 'Cancel Subscription?', 'cancel' === $open );
		echo '    <p class="lead">' . esc_html(
			$days
				? $who['keeps'] . ' access to classes and recordings until ' . sxp_bill_long( $view['period_end'] ) . '. No more payments will be taken.'
				: 'No more payments will be taken. Because ' . $month . ' has not been paid, ' . $who['whose'] . ' classes close today.'
		) . '</p>' . "\n";
		echo '    <p class="lead">You can resume at any time from this page.</p>' . "\n";
		echo '    <form method="post" action="' . esc_url( $here ) . '">';
		sxp_sub_form_fields( 'sub-cancel' );
		echo "\n" . '      <div class="sheet-foot"><button class="btn btn-ghost warn" type="submit" id="do-cancel">Cancel Subscription</button><button class="btn btn-blue" type="submit" form="sub-shut" data-close>Keep Subscription</button></div>' . "\n";
		echo '    </form>' . "\n  </div>\n</div>\n";
	}

	if ( $can && $view['can_resume'] && $view['resume_pays'] ) {
		// ----- Resume Subscription? Not in the mock: resuming after the paid days ran out takes a month's payment first. -----
		$day  = (int) substr( $today, 8, 2 );
		$next = sxp_bill_after( $today, $day );
		$then = $next > sxp_billing_last_date( $view['sub']['year'] )
			? 'It is the last payment of the year.'
			: 'The next payment is ' . $price . ' on ' . sxp_bill_long( $next ) . '.';
		sxp_sub_sheet_top( 'resume', 'Resume Subscription?', 'resume' === $open );
		echo '    <p class="lead">' . esc_html( 'Resuming takes ' . $price . ' now' . ( '' !== $view['card'] ? ', from the ' . $view['card'] : '' ) . ', for a month of classes from today. ' . $then ) . '</p>' . "\n";
		echo '    <form method="post" action="' . esc_url( $here ) . '">';
		sxp_sub_form_fields( 'sub-resume' );
		echo '<input type="hidden" name="sxp_once" value="' . (int) $view['price'] . '">' . "\n";
		echo '      <div class="sheet-foot">' . $close . '<button class="btn btn-blue" type="submit" data-busy>' . esc_html( 'Pay ' . $price . ' Now' ) . '</button></div>' . "\n";
		echo '    </form>' . "\n  </div>\n</div>\n";
	}

	if ( ! $view['ended'] ) {
		// ----- Edit Payment Method. The mock has the card's boxes; here the card is typed on Paystack's page, so
		// the sheet says what happens next in their place (not in the mock). -----
		$pays = $unpaid && ! $view['cancelled'];
		sxp_sub_sheet_top( 'card', 'Edit Payment Method', 'card' === $open );
		echo '    <p class="lead">' . esc_html( '' !== $view['card'] ? 'The new card replaces the ' . $view['card'] . ' for all future payments.' : 'The new card is used for all future payments.' ) . '</p>' . "\n";
		echo '    <p class="lead">' . esc_html(
			$pays
				? 'You type the new card on Paystack\'s page, and it pays ' . $month . '\'s ' . sxp_bill_money( $due['cents'] ) . '.'
				: 'You type the new card on Paystack\'s page. Paystack checks the card with a ' . sxp_bill_money( sxp_card_check_cents() ) . ' payment, which we refund straight away.'
		) . '</p>' . "\n";
		echo '    <form class="sheet-form" method="post" action="' . esc_url( $here ) . '">';
		sxp_sub_form_fields( 'sub-card' );
		echo "\n" . '      <p class="secure">' . sxp_sub_icon( 'lock' ) . '<span>Card details go straight to our payment partner. We never see or store the full card number.</span></p>' . "\n";
		echo '      <div class="sheet-foot">' . $close . '<button class="btn btn-blue" type="submit" id="do-card" data-busy>Continue to Paystack</button></div>' . "\n";
		echo '    </form>' . "\n  </div>\n</div>\n";
	}

	// ----- Receipt: one sheet, filled in for the row that was pressed -----
	$shown = null;
	foreach ( $view['rows'] as $i => $row ) {
		if ( 'paid' === $row['status'] ) {
			$data['receipts'][ $i ] = sxp_sub_receipt( $view, $row );
			if ( 'receipt-' . $i === $open ) {
				$shown = $data['receipts'][ $i ];
			}
		}
	}
	if ( $data['receipts'] ) {
		sxp_sub_sheet_top( 'receipt', 'Receipt', null !== $shown );
		echo '    <p class="lead" id="rc-lead">' . ( $shown ? '<b>' . esc_html( $shown['amount'] ) . '</b>' . esc_html( $shown['rest'] ) : '' ) . '</p>' . "\n";
		echo '    <p class="lead" id="rc-ref"' . ( $shown && '' !== $shown['ref'] ? '' : ' hidden' ) . '>' . esc_html( $shown ? $shown['ref'] : '' ) . '</p>' . "\n";
		echo '    <div class="sheet-foot">' . $close . '<button class="btn btn-blue" type="button" id="do-pdf"' . ( $shown ? ' data-i="' . (int) substr( $open, 8 ) . '"' : '' ) . '>Download PDF</button></div>' . "\n";
		echo '    <noscript><style>#do-pdf{display:none}</style></noscript>' . "\n";
		echo "  </div>\n</div>\n";
	}

	// The short line after an action. A line about something that went wrong stays longer (assets/js/sub.js).
	$lines = sxp_sub_lines();
	if ( '' !== $state['did'] && isset( $lines[ $state['did'] ] ) ) {
		$good = in_array( $state['did'], array( 'paid', 'cancelled', 'resumed', 'changed', 'card' ), true );
		echo '<div class="toast show" id="sub-toast" role="status"' . ( $good ? '' : ' data-stay' ) . '>' . esc_html( $lines[ $state['did'] ] ) . '</div>' . "\n";
	}
	echo '<script type="application/json" id="sub-data">' . wp_json_encode( $data, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_SLASHES ) . '</script>' . "\n";
	// phpcs:enable
}
