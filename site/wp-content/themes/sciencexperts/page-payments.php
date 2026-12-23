<?php
/**
 * Payments, at /payments/ (owner, 23 Dec): the money's work, family by family, for a Payments VA and a director.
 * Nothing here adds up: the totals are the directors', on Overview. The mock: mock/templates/payments.html.
 *
 * Four parts, named in the address (?tab=): To Check (the Proofs of Payment for the registration fee), Behind
 * (package payments that failed), Refunds (a Payments VA records one, a director approves or declines it, and it
 * is marked once it is paid back) and History (the latest payments, with Find A Learner).
 *
 * A form opens over the page when the address names it (?proof=<number>, ?sub=<number> and &sure=1 to end a
 * subscription, ?refund=<number>, ?sheet=new), so it opens without JavaScript and comes back, with what was typed,
 * when something in it was not right. The plugin keeps everything and decides who may do what (inc/payments.php);
 * assets/js/payments.js looks after the forms and the list under Find A Learner. Who gets this page is decided in
 * inc/dash.php.
 */

defined( 'ABSPATH' ) || exit;

$sxp_dir     = current_user_can( 'manage_options' );
$sxp_tabs    = sxp_pay_tabs();
$sxp_tab     = isset( $sxp_tabs[ sxp_asked( 'tab' ) ] ) ? sxp_asked( 'tab' ) : 'check';
$sxp_try     = sxp_pay_try();
$sxp_errors  = (array) $sxp_try['errors'];
$sxp_to      = function ( $tab, $more = array() ) {
	return sxp_url( 'payments', array( 'tab' => $tab ) + $more );
};
$sxp_proofs  = sxp_pay_proofs();
$sxp_behind  = sxp_pay_behind();
$sxp_refunds = sxp_refund_all();
$sxp_states  = sxp_refund_states();
$sxp_count   = array(
	'check'   => count( $sxp_proofs ),
	'behind'  => count( $sxp_behind ),
	'refunds' => count(
		array_filter(
			$sxp_refunds,
			function ( $refund ) use ( $sxp_dir ) {
				return ( $sxp_dir ? 'asked' : 'approved' ) === $refund['state'];
			}
		)
	),
);
$sxp_lines   = array(
	'confirmed' => 'Payment confirmed. The family was emailed.',
	'ended'     => 'The subscription was ended.',
	'recorded'  => 'The refund was recorded. It waits for a director.',
	'approved'  => 'Refund approved. It waits to be paid back.',
	'declined'  => 'Refund declined.',
	'back'      => 'Marked as paid back. The family was emailed.',
);
$sxp_said    = $sxp_lines[ sxp_asked( 'did' ) ] ?? '';
$sxp_find    = 'history' === $sxp_tab ? trim( sxp_asked( 'find' ) ) : '';
$sxp_money   = 'sxp_pay_money';
$sxp_name    = function ( $id ) {
	$name = sxp_pay_name( $id );
	return '' !== $name ? $name : 'Someone no longer on the site';
};

// ----- Which form is open over the page -----
$sxp_open = '';
$sxp_one  = null;
if ( 'check' === $sxp_tab && '' !== sxp_asked( 'proof' ) ) {
	foreach ( $sxp_proofs as $sxp_row ) {
		if ( (int) sxp_asked( 'proof' ) === $sxp_row['id'] ) {
			$sxp_open = 'proof';
			$sxp_one  = $sxp_row;
		}
	}
} elseif ( 'behind' === $sxp_tab && '' !== sxp_asked( 'sub' ) ) {
	foreach ( $sxp_behind as $sxp_row ) {
		if ( (int) sxp_asked( 'sub' ) === $sxp_row['id'] ) {
			$sxp_open = 'behind';
			$sxp_one  = $sxp_row;
		}
	}
} elseif ( 'refunds' === $sxp_tab && '' !== sxp_asked( 'refund' ) ) {
	foreach ( $sxp_refunds as $sxp_row ) {
		if ( (int) sxp_asked( 'refund' ) === $sxp_row['id'] ) {
			$sxp_open = 'refund';
			$sxp_one  = $sxp_row;
		}
	}
} elseif ( 'refunds' === $sxp_tab && 'new' === sxp_asked( 'sheet' ) ) {
	$sxp_open = 'new';
}
// A form that was refused and has nowhere to say so (the record is no longer in its list): the page says it.
if ( '' === $sxp_open && ! empty( $sxp_errors['form'] ) ) {
	$sxp_said = (string) $sxp_errors['form'];
}

// ----- The rows -----
$sxp_sec  = function ( $title, $rows, $empty ) {
	if ( ! $rows && '' === $empty ) {
		return '';
	}
	return '    <section class="sec"><div class="sec-head"><h2>' . esc_html( $title ) . '</h2></div>' . ( $rows ? '<ul class="card as-rows">' . implode( '', $rows ) . '</ul>' : '<div class="card ann-none">' . esc_html( $empty ) . '</div>' ) . "</section>\n";
};
$sxp_line = function ( $head, $under, $act ) {
	return '<li class="as-row no-ic"><div><h3>' . esc_html( $head ) . '</h3><p>' . esc_html( $under ) . '</p></div><div class="act">' . $act . '</div></li>';
};
$sxp_tag  = function ( $refund ) use ( $sxp_states ) {
	return '<span class="state ' . esc_attr( $sxp_states[ $refund['state'] ][0] ) . '">' . esc_html( $sxp_states[ $refund['state'] ][1] ) . '</span>';
};
// What is due for a subscription that is behind: "R760 is due: R700 and the R60 late fee"
$sxp_due  = function ( $row ) use ( $sxp_money ) {
	return $sxp_money( $row['cents'] ) . ( $row['fee'] ? ': ' . $sxp_money( $row['cents'] - $row['fee'] ) . ' and the ' . $sxp_money( $row['fee'] ) . ' late fee' : '' );
};

get_header( 'dash' );
sxp_dash_topbar( 'Payments' );
?>
  <div class="narrow" id="pay"<?php echo '' !== $sxp_said ? ' data-said="' . esc_attr( $sxp_said ) . '"' : ''; ?>>
    <div class="pl-tools pay-tools"><div class="pl-seg pay-seg"><?php
	foreach ( $sxp_tabs as $sxp_key => $sxp_word ) {
		echo '<a href="' . esc_url( $sxp_to( $sxp_key ) ) . '"' . ( $sxp_key === $sxp_tab ? ' aria-current="true"' : '' ) . '>' . esc_html( $sxp_word ) . ( empty( $sxp_count[ $sxp_key ] ) ? '' : '<i>' . (int) $sxp_count[ $sxp_key ] . '</i>' ) . '</a>';
	}
	?></div><?php echo 'refunds' === $sxp_tab ? '<div class="pl-acts"><a class="btn btn-blue" href="' . esc_url( $sxp_to( 'refunds', array( 'sheet' => 'new' ) ) ) . '">Record A Refund</a></div>' : ''; ?></div>
<?php
// phpcs:disable WordPress.Security.EscapeOutput.OutputNotEscaped -- each row is escaped where it is put together.
if ( 'check' === $sxp_tab ) {
	$sxp_rows = array();
	foreach ( $sxp_proofs as $sxp_row ) {
		$sxp_rows[] = $sxp_line(
			$sxp_row['learner'] . ( '' !== $sxp_row['ref'] ? ', ' . $sxp_row['ref'] : '' ),
			( '' !== $sxp_row['year'] ? 'For ' . $sxp_row['year'] . '. ' : '' ) . 'The registration fee of ' . $sxp_money( (int) $sxp_row['cents'] ) . '. Sent ' . sxp_demo_stamp( $sxp_row['at'] ) . '.',
			'<a class="btn" href="' . esc_url( $sxp_to( 'check', array( 'proof' => (string) $sxp_row['id'] ) ) ) . '">Check Proof</a>'
		);
	}
	echo $sxp_sec( 'Proofs Of Payment To Check', $sxp_rows, 'No proofs are waiting.' );
} elseif ( 'behind' === $sxp_tab ) {
	$sxp_rows = array();
	foreach ( $sxp_behind as $sxp_row ) {
		$sxp_rows[] = $sxp_line(
			$sxp_row['learner'] . ', ' . $sxp_row['pack'],
			$sxp_money( $sxp_row['cents'] ) . ' is due' . ( $sxp_row['fee'] ? ': ' . $sxp_money( $sxp_row['cents'] - $sxp_row['fee'] ) . ' and the ' . $sxp_money( $sxp_row['fee'] ) . ' late fee' : '' ) . '. ' . ( '' !== $sxp_row['next'] ? 'Next try on ' . sxp_pay_day( $sxp_row['next'] ) . '. ' : 'The card is not tried again. ' ) . ( $sxp_row['closed'] ? 'Classes closed on ' : 'Classes close on ' ) . sxp_pay_day( $sxp_row['close'] ) . '.',
			'<a class="btn btn-ghost" href="' . esc_url( $sxp_to( 'behind', array( 'sub' => (string) $sxp_row['id'] ) ) ) . '">View</a>'
		);
	}
	echo $sxp_sec( 'Behind On Payment', $sxp_rows, 'Nobody is behind on payment.' );
} elseif ( 'refunds' === $sxp_tab ) {
	$sxp_groups = array(
		'asked'    => array(),
		'approved' => array(),
		'done'     => array(),
	);
	foreach ( $sxp_refunds as $sxp_row ) {
		$sxp_group = in_array( $sxp_row['state'], array( 'asked', 'approved' ), true ) ? $sxp_row['state'] : 'done';
		// the first list is the person's own to deal with: its buttons are the main ones
		$sxp_main                 = ( $sxp_dir ? 'asked' : 'approved' ) === $sxp_group;
		$sxp_groups[ $sxp_group ][] = $sxp_line(
			$sxp_row['learner'] . ', ' . $sxp_money( $sxp_row['cents'] ),
			$sxp_row['what'] . '. ' . $sxp_row['why'] . '. Recorded by ' . $sxp_name( $sxp_row['by'] ) . ' ' . sxp_demo_stamp( $sxp_row['at'] ) . '.',
			$sxp_tag( $sxp_row ) . '<a class="btn' . ( $sxp_main ? '' : ' btn-ghost' ) . '" href="' . esc_url( $sxp_to( 'refunds', array( 'refund' => (string) $sxp_row['id'] ) ) ) . '">View</a>'
		);
	}
	echo $sxp_dir
		? $sxp_sec( 'To Approve', $sxp_groups['asked'], 'No refunds are waiting for you.' ) . $sxp_sec( 'To Pay Back', $sxp_groups['approved'], '' )
		: $sxp_sec( 'To Pay Back', $sxp_groups['approved'], 'No refunds are waiting to be paid back.' ) . $sxp_sec( 'Waiting For A Director', $sxp_groups['asked'], '' );
	echo $sxp_sec( 'Done', $sxp_groups['done'], '' );
} else {
	$sxp_words = array(
		'paid'     => array( 'ok', 'Paid' ),
		'failed'   => array( 'bad', 'Failed' ),
		'check'    => array( 'wait', 'To Check' ),
		'refund'   => array( 'wait', 'Refunding' ),
		'refunded' => array( 'off', 'Refunded' ),
	);
	$sxp_rows  = array();
	foreach ( sxp_pay_history( $sxp_find ) as $sxp_row ) {
		$sxp_rows[] = '<div class="pay-row"><div><h3>' . esc_html( $sxp_row['learner'] ) . '</h3><p>' . esc_html( $sxp_row['what'] . '. ' . sxp_pay_at( $sxp_row['at'] ) . '. ' . $sxp_row['how'] . '.' ) . '</p></div><div class="pay-amt">' . esc_html( $sxp_money( $sxp_row['cents'] ) ) . '</div><span class="state ' . esc_attr( $sxp_words[ $sxp_row['state'] ][0] ) . '">' . esc_html( $sxp_words[ $sxp_row['state'] ][1] ) . '</span></div>';
	}
	?>
    <section class="sec"><div class="sec-head"><h2>Latest Payments</h2></div>
      <form class="field pay-find" method="get" action="<?php echo esc_url( sxp_url( 'payments' ) ); ?>" role="search"><input type="hidden" name="tab" value="history"><label for="pay-find">Find A Learner</label><input id="pay-find" name="find" type="search" value="<?php echo esc_attr( $sxp_find ); ?>" autocomplete="off" maxlength="60"></form>
      <div id="pay-hist"><?php echo $sxp_rows ? '<div class="card pays hist">' . implode( '', $sxp_rows ) . '</div>' : '<div class="card ann-none">' . esc_html( '' !== $sxp_find ? 'No payments for that name.' : 'No payments yet.' ) . '</div>'; ?></div>
    </section>
	<?php
}
// phpcs:enable
?>
  </div>
<?php
if ( '' === $sxp_open ) {
	get_footer( 'dash' );
	return;
}

// ----- The form that is open over the page -----
ob_start();
$sxp_back  = $sxp_to( $sxp_tab );
$sxp_cross = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
$sxp_err   = function ( $box ) use ( $sxp_errors ) {
	return '<small class="f-err"' . ( empty( $sxp_errors[ $box ] ) ? ' hidden' : ' role="alert"' ) . '>' . esc_html( (string) ( $sxp_errors[ $box ] ?? '' ) ) . '</small>';
};
$sxp_bad   = function ( $box ) use ( $sxp_errors ) {
	return empty( $sxp_errors[ $box ] ) ? '' : ' bad';
};
$sxp_fact  = function ( $label, $value ) {
	return '' === (string) $value ? '' : '<div><dt>' . esc_html( $label ) . '</dt><dd>' . esc_html( $value ) . '</dd></div>';
};
$sxp_whole = empty( $sxp_errors['form'] ) ? '' : '      <small class="f-err" role="alert">' . esc_html( $sxp_errors['form'] ) . "</small>\n";
$sxp_typed = (array) $sxp_try['values'];
$sxp_top   = function ( $title, $under, $tag = '' ) use ( $sxp_back, $sxp_cross, $sxp_open ) {
	echo '<div class="sheet-bg" id="team-bg"></div>' . "\n" . '<div class="sheet team-sheet" id="pay-sheet" role="dialog" aria-modal="true" aria-labelledby="team-title" data-back="' . esc_url( $sxp_back ) . '" data-form="' . esc_attr( $sxp_open ) . '">' . "\n";
	echo '  <a class="sheet-close" href="' . esc_url( $sxp_back ) . '" data-close aria-label="Close">' . $sxp_cross . "</a>\n  <div class=\"sheet-body\">\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- written above.
	echo '    <div class="sheet-head"><div><h2 id="team-title">' . esc_html( $title ) . '</h2><p class="when">' . esc_html( $under ) . '</p></div>' . $tag . "</div>\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- the tag is escaped where it is put together.
};
$sxp_close = '<a class="btn btn-ghost" href="' . esc_url( $sxp_back ) . '" data-close>Close</a>';
$sxp_done  = '<a class="btn btn-blue" href="' . esc_url( $sxp_back ) . '" data-close>Close</a>';

// phpcs:disable WordPress.Security.EscapeOutput.OutputNotEscaped -- each piece is escaped where it is put together.
if ( 'proof' === $sxp_open ) :
	$sxp_here = $sxp_to( 'check', array( 'proof' => (string) $sxp_one['id'] ) );
	$sxp_top( 'Check Proof Of Payment', $sxp_one['learner'] . ( '' !== $sxp_one['year'] ? ', for ' . $sxp_one['year'] : '' ) );
	echo '    <dl class="pl-facts">' . $sxp_fact( 'Reference', $sxp_one['ref'] ) . $sxp_fact( 'Amount', $sxp_money( (int) $sxp_one['cents'] ) ) . $sxp_fact( 'Parent', $sxp_one['parent'] ) . $sxp_fact( 'Sent', sxp_pay_at( $sxp_one['at'] ) ) . $sxp_fact( 'First Look', $sxp_one['look'] ) . "</dl>\n";
	echo '    <ul class="resources pay-file">';
	foreach ( $sxp_one['files'] as $sxp_at => $sxp_file ) {
		echo '<li><a href="' . esc_url( $sxp_file['url'] ) . '" target="_blank" rel="noopener"><span class="ft">' . esc_html( $sxp_file['tag'] ) . '</span>' . esc_html( 'Proof Of Payment' . ( count( $sxp_one['files'] ) > 1 ? ' ' . ( $sxp_at + 1 ) : '' ) ) . '</a></li>';
	}
	echo "</ul>\n";
	?>
    <p class="f-hint">Compare the proof with the bank account before you confirm. The family is emailed once it is confirmed.</p>
<?php echo $sxp_whole; ?>
    <div class="sheet-foot"><?php echo $sxp_close; ?><button class="btn btn-blue" type="submit" form="pay-form" id="pay-save" data-busy="Confirming">Confirm Payment</button></div>
    <form id="pay-form" method="post" action="<?php echo esc_url( $sxp_here ); ?>" hidden><input type="hidden" name="sxp_pay" value="confirm"><input type="hidden" name="id" value="<?php echo (int) $sxp_one['id']; ?>"><input type="hidden" name="code" value="<?php echo esc_attr( sxp_pay_code( 'confirm', $sxp_one['id'] ) ); ?>"></form>
  </div>
</div>
	<?php
elseif ( 'behind' === $sxp_open ) :
	$sxp_sure  = '1' === sxp_asked( 'sure' );
	$sxp_here  = $sxp_to( 'behind', array( 'sub' => (string) $sxp_one['id'] ) );
	$sxp_tried = 0 === $sxp_one['tries'] ? 'Not yet' : ( 1 === $sxp_one['tries'] ? 'Once' : ( 2 === $sxp_one['tries'] ? 'Twice' : $sxp_one['tries'] . ' times' ) ) . ( $sxp_one['last'] ? ( 1 === $sxp_one['tries'] ? ', ' : ', the last time ' ) . sxp_demo_stamp( $sxp_one['last'] ) : '' );
	$sxp_top( 'Package Payment', $sxp_one['learner'] . ', ' . $sxp_one['pack'] );
	echo '    <dl class="pl-facts">' . $sxp_fact( 'Due', $sxp_due( $sxp_one ) ) . $sxp_fact( 'Parent', $sxp_one['parent'] ) . $sxp_fact( 'Billing Date', sxp_pay_day( $sxp_one['due'] ) ) . $sxp_fact( 'Card Tried', $sxp_tried ) . $sxp_fact( 'Next Try', '' !== $sxp_one['next'] ? sxp_pay_day( $sxp_one['next'] ) : 'The card is not tried again' ) . $sxp_fact( $sxp_one['closed'] ? 'Classes Closed' : 'Classes Close', sxp_pay_day( $sxp_one['close'] ) ) . "</dl>\n";
	?>
    <p class="f-hint"><?php echo $sxp_sure ? 'End this subscription now? Classes close at once and the card is not charged again.' : 'The family can pay at any time with Retry Payment on their Subscription page. The late fee is cleared with that payment.'; ?></p>
<?php echo $sxp_whole; ?>
    <div class="sheet-foot"><?php
	echo $sxp_sure
		? '<a class="btn btn-ghost" href="' . esc_url( $sxp_here ) . '">Keep It</a><button class="btn btn-blue" type="submit" form="pay-form" id="pay-save" data-busy="Ending">End Subscription</button>'
		: '<a class="btn btn-ghost" href="' . esc_url( $sxp_to( 'behind', array( 'sub' => (string) $sxp_one['id'], 'sure' => '1' ) ) ) . '">End Subscription</a>' . $sxp_done;
	?></div>
<?php if ( $sxp_sure ) : ?>
    <form id="pay-form" method="post" action="<?php echo esc_url( $sxp_to( 'behind', array( 'sub' => (string) $sxp_one['id'], 'sure' => '1' ) ) ); ?>" hidden><input type="hidden" name="sxp_pay" value="end"><input type="hidden" name="id" value="<?php echo (int) $sxp_one['id']; ?>"><input type="hidden" name="code" value="<?php echo esc_attr( sxp_pay_code( 'end', $sxp_one['id'] ) ); ?>"></form>
<?php endif; ?>
  </div>
</div>
	<?php
elseif ( 'refund' === $sxp_open ) :
	$sxp_r     = $sxp_one;
	$sxp_here  = $sxp_to( 'refunds', array( 'refund' => (string) $sxp_r['id'] ) );
	$sxp_eft   = 'EFT' === $sxp_r['how'];
	$sxp_fee   = 'Registration fee' === $sxp_r['what'];
	$sxp_ends  = '1' === $sxp_r['end'] ? ( 'asked' === $sxp_r['state'] ? 'Ends when the refund is approved' : ( 'declined' === $sxp_r['state'] ? 'Stays open' : 'Ended' ) ) : 'Stays open';
	$sxp_limit = sxp_refund_limits();
	$sxp_top( 'Refund Of ' . $sxp_money( $sxp_r['cents'] ), $sxp_r['learner'] . ', ' . $sxp_r['what'], $sxp_tag( $sxp_r ) );
	$sxp_form  = 'asked' === $sxp_r['state'] && $sxp_dir ? 'decide' : ( 'approved' === $sxp_r['state'] ? 'back' : '' );
	echo '    <form class="sheet-form pl-form" id="pay-form" method="post" action="' . esc_url( $sxp_here ) . '" novalidate' . ( 'decide' === $sxp_form ? ' data-say-line="Say why the refund is declined."' : ( 'back' === $sxp_form ? ' data-ref-line="' . esc_attr( $sxp_eft ? 'Type the date of the EFT.' : 'Type the reference Paystack gave the refund.' ) . '"' : '' ) ) . ">\n";
	if ( '' !== $sxp_form ) {
		echo '      <input type="hidden" name="sxp_pay" value="' . esc_attr( $sxp_form ) . '"><input type="hidden" name="id" value="' . (int) $sxp_r['id'] . '"><input type="hidden" name="code" value="' . esc_attr( sxp_pay_code( $sxp_form, $sxp_r['id'] ) ) . '">' . "\n";
	}
	echo '      <dl class="pl-facts">'
		. $sxp_fact( 'Paid', sxp_pay_at( $sxp_r['paid_at'] ) . ', ' . $sxp_money( $sxp_r['of'] ) )
		. $sxp_fact( 'Refund', $sxp_money( $sxp_r['cents'] ) . ( $sxp_r['cents'] < $sxp_r['of'] ? ' of the ' . $sxp_money( $sxp_r['of'] ) . ' paid' : '' ) )
		. $sxp_fact( 'Reason', $sxp_r['why'] )
		. $sxp_fact( 'Note', $sxp_r['note'] )
		. $sxp_fact( 'Paid Back By', $sxp_eft ? 'EFT' : 'Paystack, to the card' )
		. ( $sxp_fee ? '' : $sxp_fact( 'Subscription', $sxp_ends ) )
		. $sxp_fact( 'Parent', $sxp_r['parent'] )
		. $sxp_fact( 'Recorded By', $sxp_name( $sxp_r['by'] ) . ', ' . sxp_demo_stamp( $sxp_r['at'] ) )
		. ( $sxp_r['decided_at'] ? $sxp_fact( 'declined' === $sxp_r['state'] ? 'Declined By' : 'Approved By', $sxp_name( $sxp_r['decided_by'] ) . ', ' . sxp_demo_stamp( $sxp_r['decided_at'] ) ) : '' )
		. $sxp_fact( 'Comment', $sxp_r['decided_note'] )
		. ( $sxp_r['back_at'] ? $sxp_fact( 'Paid Back', sxp_pay_at( $sxp_r['back_at'] ) . '. ' . $sxp_r['back_ref'] ) : '' )
		. "</dl>\n";
	echo $sxp_whole;
	if ( 'decide' === $sxp_form ) {
		echo '      <div class="field' . $sxp_bad( 'note' ) . '" data-f="note"><label for="rf-note">Comment</label><textarea id="rf-note" name="note" rows="3" maxlength="' . (int) $sxp_limit['note'] . '">' . esc_textarea( (string) ( $sxp_typed['note'] ?? '' ) ) . '</textarea>' . $sxp_err( 'note' ) . "</div>\n";
		echo '      <div class="sheet-foot"><button class="btn btn-ghost" type="submit" name="what" value="declined" data-busy="Declining">Decline</button><button class="btn btn-blue" type="submit" name="what" value="approved" id="pay-save" data-busy="Approving">Approve</button></div>' . "\n";
	} elseif ( 'asked' === $sxp_r['state'] ) {
		echo '      <p class="f-hint">A director approves or declines this refund. You are emailed as soon as it is decided.</p>' . "\n";
		echo '      <div class="sheet-foot">' . $sxp_done . "</div>\n";
	} elseif ( 'back' === $sxp_form ) {
		echo '      <p class="f-hint">' . esc_html( 'Pay ' . $sxp_money( $sxp_r['cents'] ) . ' back ' . ( $sxp_eft ? 'by EFT' : 'in Paystack, to the card that paid' ) . ', then mark it here. The family is emailed.' ) . "</p>\n";
		echo '      <div class="field' . $sxp_bad( 'ref' ) . '" data-f="ref"><label for="rf-ref">' . ( $sxp_eft ? 'Date Of The EFT' : 'Paystack Refund Reference' ) . '</label><input id="rf-ref" name="ref" autocomplete="off" maxlength="' . (int) $sxp_limit['ref'] . '" value="' . esc_attr( (string) ( $sxp_typed['ref'] ?? '' ) ) . '">' . $sxp_err( 'ref' ) . "</div>\n";
		echo '      <div class="sheet-foot">' . $sxp_close . '<button class="btn btn-blue" type="submit" id="pay-save" data-busy="Saving">Mark As Paid Back</button></div>' . "\n";
	} else {
		echo '      <div class="sheet-foot">' . $sxp_done . "</div>\n";
	}
	?>
    </form>
  </div>
</div>
	<?php
else :
	$sxp_limit = sxp_refund_limits();
	// every payment that was paid, also one with a refund already: part of it may be left
	$sxp_pays  = sxp_pay_refundable();
	$sxp_was   = function ( $box ) use ( $sxp_typed ) {
		return (string) ( $sxp_typed[ $box ] ?? '' );
	};
	$sxp_top( 'Record A Refund', 'A director approves it before it is paid back' );
	?>
    <form class="sheet-form pl-form" id="pay-form" method="post" action="<?php echo esc_url( $sxp_to( 'refunds', array( 'sheet' => 'new' ) ) ); ?>" novalidate data-new-form>
      <input type="hidden" name="sxp_pay" value="record"><input type="hidden" name="id" value="0"><input type="hidden" name="code" value="<?php echo esc_attr( sxp_pay_code( 'record', 0 ) ); ?>">
<?php echo $sxp_whole; ?>
      <div class="field<?php echo $sxp_bad( 'pay' ); ?>" data-f="pay"><label for="rf-pay">Payment</label><select id="rf-pay" name="pay"><option value="">Choose a payment</option><?php
	foreach ( $sxp_pays as $sxp_row ) {
		echo '<option value="' . esc_attr( $sxp_row['key'] ) . '" data-rand="' . (int) intdiv( $sxp_row['cents'], 100 ) . '" data-money="' . esc_attr( $sxp_money( $sxp_row['cents'] ) ) . '"' . ( $sxp_row['open'] ? ' data-open' : '' ) . ( 'EFT' === $sxp_row['how'] ? ' data-eft' : '' ) . selected( $sxp_was( 'pay' ), $sxp_row['key'], false ) . '>' . esc_html( $sxp_row['learner'] . ', ' . $sxp_row['what'] . ', ' . $sxp_money( $sxp_row['cents'] ) . ', ' . sxp_demo_moment( $sxp_row['at'] )->format( 'l j F' ) ) . '</option>';
	}
	?></select><?php echo $sxp_err( 'pay' ); ?></div>
      <div class="field<?php echo $sxp_bad( 'amount' ); ?>" data-f="amount"><label for="rf-amount">Amount In Rand</label><input id="rf-amount" name="amount" inputmode="numeric" autocomplete="off" maxlength="6" value="<?php echo esc_attr( $sxp_was( 'amount' ) ); ?>"><?php echo $sxp_err( 'amount' ); ?></div>
      <div class="field<?php echo $sxp_bad( 'why' ); ?>" data-f="why"><label for="rf-why">Reason</label><select id="rf-why" name="why"><?php
	foreach ( sxp_refund_reasons() as $sxp_why ) {
		echo '<option' . selected( $sxp_was( 'why' ), $sxp_why, false ) . '>' . esc_html( $sxp_why ) . '</option>';
	}
	?></select><?php echo $sxp_err( 'why' ); ?></div>
      <div class="field<?php echo $sxp_bad( 'note' ); ?>" data-f="note"><label for="rf-new-note">Note</label><textarea id="rf-new-note" name="note" rows="3" maxlength="<?php echo (int) $sxp_limit['note']; ?>"><?php echo esc_textarea( $sxp_was( 'note' ) ); ?></textarea><?php echo $sxp_err( 'note' ); ?></div>
      <div class="field<?php echo $sxp_bad( 'how' ); ?>" data-f="how"><label for="rf-how">Paid Back By</label><select id="rf-how" name="how"><option value="Paystack"<?php selected( $sxp_was( 'how' ), 'Paystack' ); ?>>Paystack, to the card that paid</option><option value="EFT"<?php selected( $sxp_was( 'how' ), 'EFT' ); ?>>EFT</option></select><?php echo $sxp_err( 'how' ); ?></div>
      <label class="tl-tick" for="rf-end" id="rf-end-row"><input type="checkbox" id="rf-end" name="end" value="1"<?php checked( $sxp_was( 'end' ), '1' ); ?>><span>End the subscription when the refund is approved</span></label>
      <div class="sheet-foot"><?php echo $sxp_close; ?><button class="btn btn-blue" type="submit" id="pay-save" data-busy="Saving">Record Refund</button></div>
    </form>
  </div>
</div>
	<?php
endif;
// phpcs:enable
get_footer( 'dash', array( 'after' => ob_get_clean() ) );
