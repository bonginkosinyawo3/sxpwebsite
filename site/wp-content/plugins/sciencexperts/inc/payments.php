<?php
/**
 * Payments, family by family (owner, 23 Dec): the money's work for a Payments VA and a director. Proposed.
 *
 * "finance functionalities excluding total revenue and analytics etc - just to facilitate refunds, verifying, other
 * general stuff": so the dashboard page /payments/ (the theme's page-payments.php; the mock:
 * mock/templates/payments.html) goes family by family and adds nothing up. The totals are the directors', on Overview.
 *
 *   To Check   The Proofs of Payment for the registration fee. Confirm Payment marks the fee as confirmed and the
 *              family is emailed, once (the same as "Confirmed by Staff" on the registration's screen).
 *   Behind     Package payments that failed and are still owed. End Subscription ends one at once.
 *   Refunds    A register. A Payments VA or a director records a refund against one payment; a director approves or
 *              declines it (a comment is needed to decline); once approved, it is paid back by hand, in Paystack or
 *              by EFT, and marked here with the reference. The site moves no money by itself.
 *   History    The latest payments, with Find A Learner.
 *
 * Who is told: the directors when a refund is recorded, the person who recorded it when it is decided, and the
 * family when it is paid back (and at once when approving it ends their subscription). No email carries banking
 * details or a file. Each step is also kept as a line for the directors (inc/activity.php).
 *
 * @package ScienceXperts
 */

defined( 'ABSPATH' ) || exit;

/**
 * The address of the Payments page.
 */
function sxp_pay_page_url( $args = array() ) {
	return sxp_page_url( 'payments', $args );
}

/**
 * The page's four parts: the word in the address => the name on the page.
 */
function sxp_pay_tabs() {
	return array(
		'check'   => 'To Check',
		'behind'  => 'Behind',
		'refunds' => 'Refunds',
		'history' => 'History',
	);
}

/**
 * The most records of one kind a list reads. The newest come first, so what is left out is the oldest.
 */
function sxp_pay_most() {
	return 2000;
}

/**
 * An amount on this page: whole rand, with a space in the thousands, as the mock writes it ("R1 250").
 */
function sxp_pay_money( $cents ) {
	$cents = (int) $cents;
	return 0 === $cents % 100 ? 'R' . number_format( intdiv( $cents, 100 ), 0, '.', ' ' ) : 'R' . number_format( $cents / 100, 2, '.', ' ' );
}

/**
 * A moment at the start of a line: "Today at 14:10", "Friday 12 February at 18:00".
 */
function sxp_pay_at( $seconds ) {
	return ucfirst( preg_replace( '/^on /', '', sxp_demo_stamp( (int) $seconds ) ) );
}

/**
 * A day written as 2027-02-11, in words: "Thursday 11 February".
 */
function sxp_pay_day( $date ) {
	$at = DateTimeImmutable::createFromFormat( '!Y-m-d', (string) $date, new DateTimeZone( 'Africa/Johannesburg' ) );
	return $at ? $at->format( 'l j F' ) : '';
}

/**
 * An account's name, or '' when the account is gone.
 */
function sxp_pay_name( $user_id ) {
	$user = get_userdata( (int) $user_id );
	return $user ? trim( (string) $user->display_name ) : '';
}

// ---------- To Check: the Proofs of Payment ----------

/**
 * One registration whose Proof of Payment waits, as the page shows it.
 *
 * @return array id, learner, parent, ref ('' when the registration has no reference of ours), year, at (when the
 *               newest proof came, seconds), look (what the site's first look found, '' when none was taken) and
 *               files (each: url, tag "PDF" or "IMG").
 */
function sxp_pay_proof( $record ) {
	$id    = (int) $record['id'];
	$files = array();
	$kept  = sxp_registration_proofs( $record );
	$links = sxp_registration_proof_links( $record );
	// A file from before the files were locked comes first in the links and has no kept record.
	$old   = count( $links ) - count( $kept );
	foreach ( $links as $at => $link ) {
		$ext     = $at < $old ? strtolower( (string) pathinfo( (string) wp_parse_url( $link, PHP_URL_PATH ), PATHINFO_EXTENSION ) ) : strtolower( (string) ( $kept[ $at - $old ]['ext'] ?? '' ) );
		$files[] = array(
			'url' => $link,
			'tag' => 'pdf' === $ext ? 'PDF' : 'IMG',
		);
	}
	$sent = (int) $record['proof_at'];
	return array(
		'id'      => $id,
		'learner' => trim( $record['learner_first'] . ' ' . $record['learner_last'] ),
		'parent'  => trim( (string) $record['parent_name'] ),
		'ref'     => sxp_code_looks_right( $record['code'] ) ? (string) $record['code'] : '',
		'year'    => (string) $record['year'],
		'cents'   => 100 * sxp_registration_fee_rand( $record ),
		'at'      => $sent ? $sent : (int) get_post_time( 'U', true, $id ),
		'look'    => function_exists( 'sxp_proof_look_words' ) ? (string) sxp_proof_look_words( $record ) : '',
		'files'   => $files,
	);
}

/**
 * Every Proof of Payment that waits, the one that has waited longest first.
 */
function sxp_pay_proofs() {
	$rows = array();
	foreach ( sxp_bill_record_find( 'sxp_registration', 'status', 'proof_uploaded' ) as $id ) {
		$record = sxp_registration_get( (int) $id );
		if ( $record ) {
			$rows[] = sxp_pay_proof( $record );
		}
	}
	usort(
		$rows,
		function ( $a, $b ) {
			return ( $a['at'] <=> $b['at'] ) ?: ( $a['id'] <=> $b['id'] );
		}
	);
	return $rows;
}

/**
 * Confirms a registration fee whose proof was checked against the bank account. The family is emailed, once.
 *
 * @return bool False when the registration is not waiting for this any more (someone else confirmed it).
 */
function sxp_pay_confirm( $id ) {
	$id     = (int) $id;
	$record = sxp_registration_get( $id );
	if ( ! $record || 'proof_uploaded' !== $record['status'] || ! sxp_claim( $id, 'status', 'proof_uploaded', 'confirmed' ) ) {
		return false;
	}
	if ( '' === $record['confirm_told'] ) {
		sxp_registration_set( $id, array( 'confirm_told' => (string) sxp_now()->getTimestamp() ) );
		if ( function_exists( 'sxp_mail_fee_confirmed' ) ) {
			sxp_mail_fee_confirmed( sxp_registration_get( $id ), true );
		}
	}
	$row = sxp_pay_proof( $record );
	sxp_did( 'Payments', 'Confirmed the Proof of Payment for ' . ( '' !== $row['ref'] ? $row['ref'] : $row['learner'] ) . '.' );
	return true;
}

// ---------- Behind: package payments that failed ----------

/**
 * Every subscription that is behind: it has not ended, and the payment for its billing date failed and is still
 * owed. The one that has been behind longest comes first.
 *
 * @return array[] Each: id (the subscription), payment, learner, parent ('' when the learner pays), pack, cents (what
 *                 is due, the late fee included), fee (the late fee in it, in cents), due (the billing date),
 *                 tries (how many times the saved card was tried), last (the last try, seconds), next (the day of
 *                 the next try, '' when the card is not tried again), close (the day classes close) and closed
 *                 (true when that day has come).
 */
function sxp_pay_behind() {
	$rows  = array();
	$today = sxp_bill_today();
	foreach ( sxp_bill_record_find( 'sxp_payment', 'status', 'failed' ) as $id ) {
		$payment = sxp_payment_get( (int) $id );
		$sub     = $payment ? sxp_sub_get( (int) $payment['sub'] ) : null;
		if ( ! $sub || '' !== $sub['ended'] || isset( $rows[ (int) $sub['id'] ] ) ) {
			continue;
		}
		$due = sxp_sub_due_payment( $sub );
		if ( ! $due || (int) $due['id'] !== (int) $payment['id'] ) {
			continue;
		}
		$tries = (int) $due['tries'];
		$days  = sxp_billing_retry_days();
		$grace = sxp_sub_grace_end( $sub );
		$next  = '';
		if ( '' === $sub['cancelled'] && $today <= $grace ) {
			if ( 0 === $tries ) {
				$next = $today;
			} elseif ( isset( $days[ $tries - 1 ] ) ) {
				$next = max( $today, sxp_bill_add_days( $sub['next'], $days[ $tries - 1 ] ) );
				$next = $next <= $grace ? $next : '';
			}
		}
		$close                     = sxp_bill_add_days( sxp_sub_open_until( $sub ), 1 );
		$own                       = (int) $sub['holder'] === (int) $sub['learner'];
		$rows[ (int) $sub['id'] ] = array(
			'id'      => (int) $sub['id'],
			'payment' => (int) $due['id'],
			'learner' => sxp_pay_name( $sub['learner'] ),
			'parent'  => $own ? '' : sxp_pay_name( $sub['holder'] ),
			'pack'    => sxp_sub_plan_name( $sub['curric'], count( array_filter( explode( '|', (string) $sub['subjects'] ) ) ) ),
			'cents'   => (int) $due['cents'],
			'fee'     => (int) $due['fee'],
			'due'     => (string) $sub['next'],
			'tries'   => $tries,
			'last'    => (int) $due['last_try'],
			'next'    => $next,
			'close'   => $close,
			'closed'  => $today >= $close,
		);
	}
	$rows = array_values( $rows );
	usort(
		$rows,
		function ( $a, $b ) {
			return strcmp( $a['due'], $b['due'] ) ?: ( $a['id'] <=> $b['id'] );
		}
	);
	return $rows;
}

/**
 * Ends a subscription that is behind, at once. Classes close and the card is not charged again.
 */
function sxp_pay_end( $sub_id ) {
	$sub = sxp_sub_get( (int) $sub_id );
	if ( ! $sub || ! sxp_sub_end_now( (int) $sub_id ) ) {
		return false;
	}
	sxp_did( 'Payments', 'Ended the subscription of ' . sxp_pay_name( $sub['learner'] ) . '.' );
	return true;
}

// ---------- One payment a family made ----------

/**
 * A package payment, as History lists it and a refund names it. Null for a payment History does not list: the
 * small amount that checks a new card, and a payment that is no longer owed or still being confirmed.
 *
 * @return array|null key ("p" and its number), at (seconds), learner, parent, emails, what, cents, how, state
 *                    (paid or failed), sub (the subscription, 0 when it is gone) and open (true while that
 *                    subscription has not ended).
 */
function sxp_pay_package_row( $payment ) {
	if ( ! $payment || ! in_array( $payment['kind'], array( 'month', 'change' ), true ) || ! in_array( $payment['status'], array( 'paid', 'failed' ), true ) ) {
		return null;
	}
	$sub    = '' !== $payment['sub'] ? sxp_sub_get( (int) $payment['sub'] ) : null;
	$order  = ( ! $sub && '' !== $payment['order'] ) ? sxp_order_get( (int) $payment['order'] ) : null;
	$holder = $sub ? get_userdata( (int) $sub['holder'] ) : null;
	$paid   = 'paid' === $payment['status'];
	$at     = $paid ? sxp_office_moment( $payment['paid_at'] ) : (int) $payment['last_try'];
	$pack   = $sub ? sxp_sub_plan_name( $sub['curric'], count( array_filter( explode( '|', (string) $sub['subjects'] ) ) ) ) : '';
	return array(
		'key'     => 'p' . (int) $payment['id'],
		'at'      => $at ? $at : sxp_office_moment( $payment['due'] ),
		'learner' => $sub ? sxp_pay_name( $sub['learner'] ) : ( $order ? sxp_order_title( $order ) : '' ),
		'parent'  => ( $sub && (int) $sub['holder'] !== (int) $sub['learner'] ) ? sxp_pay_name( $sub['holder'] ) : '',
		'emails'  => $holder && is_email( $holder->user_email ) ? array( (string) $holder->user_email ) : array(),
		'what'    => ( '' !== $pack ? $pack . ', ' : '' ) . (string) $payment['what'],
		'cents'   => (int) $payment['cents'],
		'how'     => 'Card',
		'state'   => $paid ? 'paid' : 'failed',
		'sub'     => $sub ? (int) $sub['id'] : 0,
		'open'    => $sub && '' === $sub['ended'],
	);
}

/**
 * A registration fee, as History lists it and a refund names it. Null while the fee is neither paid nor waiting
 * to be checked.
 *
 * @return array|null As sxp_pay_package_row(), with key "r" and the registration's number, and state paid or check.
 */
function sxp_pay_fee_row( $record ) {
	if ( ! $record || ! in_array( $record['status'], array( 'paid', 'confirmed', 'proof_uploaded' ), true ) ) {
		return null;
	}
	$id   = (int) $record['id'];
	$card = 'paid' === $record['status'];
	if ( $card ) {
		$at = (int) strtotime( (string) $record['paid_at'] );
	} elseif ( 'confirmed' === $record['status'] ) {
		$at = (int) $record['confirm_told'];
	} else {
		$at = (int) $record['proof_at'];
	}
	return array(
		'key'     => 'r' . $id,
		'at'      => $at > 0 ? $at : (int) get_post_time( 'U', true, $id ),
		'learner' => trim( $record['learner_first'] . ' ' . $record['learner_last'] ),
		'parent'  => trim( (string) $record['parent_name'] ),
		'emails'  => array_values( array_unique( array_filter( array( $record['parent_email'], $record['learner_email'] ), 'is_email' ) ) ),
		'what'    => 'Registration fee',
		'cents'   => ( $card && (int) $record['amount'] ) ? (int) $record['amount'] : 100 * sxp_registration_fee_rand( $record ),
		'how'     => $card ? 'Card' : 'EFT',
		'state'   => 'proof_uploaded' === $record['status'] ? 'check' : 'paid',
		'sub'     => 0,
		'open'    => false,
	);
}

/**
 * The payment a key names ("p412" a package payment, "r1042" a registration fee), or null.
 */
function sxp_pay_source( $key ) {
	$key = (string) $key;
	$id  = (int) substr( $key, 1 );
	if ( 1 !== preg_match( '/^[pr][1-9][0-9]{0,11}$/', $key ) ) {
		return null;
	}
	return 'p' === $key[0] ? sxp_pay_package_row( sxp_payment_get( $id ) ) : sxp_pay_fee_row( sxp_registration_get( $id ) );
}

/**
 * The latest payments, newest first: package payments that were paid or failed, and registration fees that were
 * paid or wait to be checked. A payment with a refund says so: "refund" while one is recorded or approved,
 * "refunded" once one is paid back.
 *
 * @param string $find Only the learners whose name holds these letters.
 * @param int    $most How many at most.
 * @return array[] Each as sxp_pay_package_row().
 */
function sxp_pay_history( $find = '', $most = 60 ) {
	$find = strtolower( trim( (string) $find ) );
	// Without a name the newest are enough. With one, every record is looked at.
	$read = '' === $find ? 4 * (int) $most : sxp_pay_most();
	$rows = array();
	$args = array(
		'post_status'    => 'private',
		'posts_per_page' => $read,
		'fields'         => 'ids',
		'orderby'        => 'ID',
		'order'          => 'DESC',
	);
	foreach ( get_posts( array( 'post_type' => 'sxp_payment' ) + $args ) as $id ) {
		$rows[] = sxp_pay_package_row( sxp_payment_get( (int) $id ) );
	}
	foreach ( get_posts( array( 'post_type' => 'sxp_registration' ) + $args ) as $id ) {
		$rows[] = sxp_pay_fee_row( sxp_registration_get( (int) $id ) );
	}
	$refunds = array();
	foreach ( sxp_refund_all() as $refund ) {
		if ( 'declined' !== $refund['state'] && 'refund' !== ( $refunds[ $refund['source'] ] ?? '' ) ) {
			$refunds[ $refund['source'] ] = 'paid' === $refund['state'] ? 'refunded' : 'refund';
		}
	}
	$rows = array_values(
		array_filter(
			$rows,
			function ( $row ) use ( $find ) {
				return $row && ( '' === $find || false !== strpos( strtolower( $row['learner'] ), $find ) );
			}
		)
	);
	foreach ( $rows as $at => $row ) {
		if ( 'paid' === $row['state'] && isset( $refunds[ $row['key'] ] ) ) {
			$rows[ $at ]['state'] = $refunds[ $row['key'] ];
		}
	}
	usort(
		$rows,
		function ( $a, $b ) {
			return ( $b['at'] <=> $a['at'] ) ?: strcmp( $b['key'], $a['key'] );
		}
	);
	return array_slice( $rows, 0, max( 1, (int) $most ) );
}

/**
 * The payments a refund can be recorded against: the latest that were paid, newest first.
 */
function sxp_pay_refundable() {
	return array_values(
		array_filter(
			sxp_pay_history( '', 100 ),
			function ( $row ) {
				return in_array( $row['state'], array( 'paid', 'refund', 'refunded' ), true );
			}
		)
	);
}

// ---------- Refunds ----------

add_action(
	'init',
	function () {
		register_post_type(
			'sxp_refund',
			array(
				'label'               => 'Refunds',
				'public'              => false,
				'show_ui'             => false,
				'exclude_from_search' => true,
				'can_export'          => false,
				'rewrite'             => false,
				'query_var'           => false,
				'supports'            => array( 'title' ),
			)
		);
	}
);

/**
 * A refund's details.
 *   state: asked (waits for a director), approved (to pay back), paid (paid back) or declined.
 *   source: the payment it is against, as sxp_pay_source() names it. sub: that payment's subscription, or 0.
 *   learner, parent, emails (with commas), what: as they were when the refund was recorded.
 *   paid_at: when the payment was made (seconds). of: what the payment was, in cents. cents: the refund.
 *   why: one of sxp_refund_reasons(). note: what the person who recorded it typed.
 *   how: Paystack (to the card that paid) or EFT. end: 1 when approving it ends the subscription.
 *   by, at: who recorded it and when. decided_by, decided_at, decided_note: the director's decision.
 *   back_by, back_at, back_ref: who marked it as paid back, when, and the reference they typed.
 */
function sxp_refund_fields() {
	return array( 'state', 'source', 'sub', 'learner', 'parent', 'emails', 'what', 'paid_at', 'of', 'cents', 'why', 'note', 'how', 'end', 'by', 'at', 'decided_by', 'decided_at', 'decided_note', 'back_by', 'back_at', 'back_ref' );
}

/**
 * Why a refund is made.
 */
function sxp_refund_reasons() {
	return array( 'Changed their mind within 7 days', 'Charged twice', 'A live lesson did not take place', 'Other' );
}

/**
 * Where a refund stands: its look and its words.
 */
function sxp_refund_states() {
	return array(
		'asked'    => array( 'wait', 'Waiting For A Director' ),
		'approved' => array( 'ok', 'To Pay Back' ),
		'paid'     => array( 'off', 'Paid Back' ),
		'declined' => array( 'off', 'Declined' ),
	);
}

/**
 * The most letters a note, a comment and a reference hold.
 */
function sxp_refund_limits() {
	return array(
		'note' => 600,
		'ref'  => 80,
	);
}

/**
 * One refund, or null.
 */
function sxp_refund_get( $id ) {
	$refund = sxp_bill_record_get( 'sxp_refund', (int) $id, sxp_refund_fields() );
	if ( ! $refund || ! isset( sxp_refund_states()[ $refund['state'] ] ) ) {
		return null;
	}
	foreach ( array( 'sub', 'paid_at', 'of', 'cents', 'by', 'at', 'decided_by', 'decided_at', 'back_by', 'back_at' ) as $number ) {
		$refund[ $number ] = (int) $refund[ $number ];
	}
	return $refund;
}

/**
 * Every refund, the newest first.
 */
function sxp_refund_all() {
	$refunds = array();
	$ids     = get_posts(
		array(
			'post_type'      => 'sxp_refund',
			'post_status'    => 'private',
			'posts_per_page' => sxp_pay_most(),
			'fields'         => 'ids',
			'orderby'        => 'ID',
			'order'          => 'DESC',
		)
	);
	foreach ( $ids as $id ) {
		$refund = sxp_refund_get( (int) $id );
		if ( $refund ) {
			$refunds[] = $refund;
		}
	}
	usort(
		$refunds,
		function ( $a, $b ) {
			return ( $b['at'] <=> $a['at'] ) ?: ( $b['id'] <=> $a['id'] );
		}
	);
	return $refunds;
}

/**
 * How much of a payment is in refunds already (recorded, approved or paid back), in cents.
 */
function sxp_refund_taken( $source ) {
	$cents = 0;
	foreach ( sxp_bill_record_find( 'sxp_refund', 'source', (string) $source ) as $id ) {
		$refund = sxp_refund_get( (int) $id );
		if ( $refund && 'declined' !== $refund['state'] ) {
			$cents += $refund['cents'];
		}
	}
	return $cents;
}

/**
 * Records a refund against one payment. It then waits for a director, who is emailed.
 *
 * @param array $typed  pay (a payment's key), amount (rand), why, note, how, end.
 * @param array $errors Filled in when something is not right: box => line.
 * @return int The refund's number, or 0.
 */
function sxp_refund_record( $typed, &$errors ) {
	$errors = array();
	$limits = sxp_refund_limits();
	$source = sxp_pay_source( (string) ( $typed['pay'] ?? '' ) );
	if ( ! $source || 'paid' !== $source['state'] ) {
		$source        = null;
		$errors['pay'] = 'Choose the payment to refund.';
	}
	$amount = trim( (string) ( $typed['amount'] ?? '' ) );
	if ( 1 !== preg_match( '/^[0-9]{1,6}$/', $amount ) || (int) $amount < 1 ) {
		$errors['amount'] = 'Type the amount in rand, without cents.';
	} elseif ( $source ) {
		$left = $source['cents'] - sxp_refund_taken( $source['key'] );
		if ( 100 * (int) $amount > $source['cents'] ) {
			$errors['amount'] = 'This payment was ' . sxp_pay_money( $source['cents'] ) . '. A refund cannot be more.';
		} elseif ( $left <= 0 ) {
			$errors['pay'] = 'All of this payment is in a refund already.';
		} elseif ( 100 * (int) $amount > $left ) {
			$errors['amount'] = 'Part of this payment is in a refund already. ' . sxp_pay_money( $left ) . ' is left.';
		}
	}
	$why  = in_array( (string) ( $typed['why'] ?? '' ), sxp_refund_reasons(), true ) ? (string) $typed['why'] : '';
	$note = trim( (string) ( $typed['note'] ?? '' ) );
	$note = function_exists( 'mb_substr' ) ? mb_substr( $note, 0, $limits['note'] ) : substr( $note, 0, $limits['note'] );
	if ( '' === $why ) {
		$errors['why'] = 'Choose the reason.';
	} elseif ( 'Other' === $why && '' === $note ) {
		$errors['note'] = 'Say what the refund is for.';
	}
	$how = 'EFT' === ( $typed['how'] ?? '' ) ? 'EFT' : 'Paystack';
	if ( $source && 'EFT' === $source['how'] && 'EFT' !== $how ) {
		$errors['how'] = 'This payment came by EFT, so it is paid back by EFT.';
	}
	$me = (int) get_current_user_id();
	if ( $errors || ! $source || ! user_can( $me, 'sxp_payments' ) ) {
		return 0;
	}
	$id = sxp_bill_record_create(
		'sxp_refund',
		$source['learner'] . ', ' . sxp_pay_money( 100 * (int) $amount ),
		sxp_refund_fields(),
		array(
			'state'   => 'asked',
			'source'  => $source['key'],
			'sub'     => (string) $source['sub'],
			'learner' => $source['learner'],
			'parent'  => $source['parent'],
			'emails'  => implode( ',', $source['emails'] ),
			'what'    => $source['what'],
			'paid_at' => (string) $source['at'],
			'of'      => (string) $source['cents'],
			'cents'   => (string) ( 100 * (int) $amount ),
			'why'     => $why,
			'note'    => $note,
			'how'     => $how,
			'end'     => ( ! empty( $typed['end'] ) && $source['open'] ) ? '1' : '',
			'by'      => (string) $me,
			'at'      => (string) sxp_now()->getTimestamp(),
		)
	);
	if ( ! $id ) {
		$errors['form'] = 'The refund could not be saved. Please try again.';
		return 0;
	}
	$refund = sxp_refund_get( $id );
	sxp_did( 'Payments', 'Recorded a refund of ' . sxp_pay_money( $refund['cents'] ) . ' for ' . $refund['learner'] . '. It waits for a director.' );
	sxp_mail_refund_recorded( $refund );
	return (int) $id;
}

/**
 * A director approves or declines a refund that waits. The person who recorded it is emailed. Approving one that
 * ends the subscription ends it at once, and the family is emailed.
 *
 * @param string $what   approved or declined.
 * @param string $note   The director's comment: needed to decline.
 * @param array  $errors Filled in when something is not right.
 */
function sxp_refund_decide( $id, $what, $note, &$errors ) {
	$errors = array();
	$me     = (int) get_current_user_id();
	$refund = sxp_refund_get( $id );
	$limits = sxp_refund_limits();
	$note   = trim( (string) $note );
	$note   = function_exists( 'mb_substr' ) ? mb_substr( $note, 0, $limits['note'] ) : substr( $note, 0, $limits['note'] );
	if ( ! $refund || ! user_can( $me, 'manage_options' ) || ! in_array( $what, array( 'approved', 'declined' ), true ) ) {
		return false;
	}
	if ( 'declined' === $what && '' === $note ) {
		$errors['note'] = 'Say why the refund is declined.';
		return false;
	}
	if ( 'asked' !== $refund['state'] || ! sxp_claim( $refund['id'], 'state', 'asked', $what ) ) {
		$errors['form'] = 'This refund has been decided already.';
		return false;
	}
	sxp_bill_record_set(
		$refund['id'],
		sxp_refund_fields(),
		array(
			'decided_by'   => (string) $me,
			'decided_at'   => (string) sxp_now()->getTimestamp(),
			'decided_note' => $note,
		)
	);
	$refund = sxp_refund_get( $refund['id'] );
	$ended  = false;
	if ( 'approved' === $what && '1' === $refund['end'] && $refund['sub'] ) {
		$ended = sxp_sub_end_now( $refund['sub'] );
	}
	sxp_did( 'Payments', ( 'approved' === $what ? 'Approved' : 'Declined' ) . ' the refund of ' . sxp_pay_money( $refund['cents'] ) . ' for ' . $refund['learner'] . '.' . ( $ended ? ' The subscription has ended.' : '' ) );
	sxp_mail_refund_decided( $refund );
	if ( $ended ) {
		sxp_mail_refund_family( $refund, 'ended' );
	}
	return true;
}

/**
 * Marks an approved refund as paid back, with the reference of the payment. The family is emailed.
 */
function sxp_refund_back( $id, $ref, &$errors ) {
	$errors = array();
	$me     = (int) get_current_user_id();
	$refund = sxp_refund_get( $id );
	$limits = sxp_refund_limits();
	$ref    = trim( (string) $ref );
	$ref    = function_exists( 'mb_substr' ) ? mb_substr( $ref, 0, $limits['ref'] ) : substr( $ref, 0, $limits['ref'] );
	if ( ! $refund || ! user_can( $me, 'sxp_payments' ) ) {
		return false;
	}
	if ( '' === $ref ) {
		$errors['ref'] = 'EFT' === $refund['how'] ? 'Type the date of the EFT.' : 'Type the reference Paystack gave the refund.';
		return false;
	}
	if ( 'approved' !== $refund['state'] || ! sxp_claim( $refund['id'], 'state', 'approved', 'paid' ) ) {
		$errors['form'] = 'approved' === $refund['state'] || 'paid' === $refund['state'] ? 'This refund has been marked as paid back already.' : 'A director has not approved this refund.';
		return false;
	}
	sxp_bill_record_set(
		$refund['id'],
		sxp_refund_fields(),
		array(
			'back_by'  => (string) $me,
			'back_at'  => (string) sxp_now()->getTimestamp(),
			'back_ref' => $ref,
		)
	);
	$refund = sxp_refund_get( $refund['id'] );
	sxp_did( 'Payments', 'Marked the refund of ' . sxp_pay_money( $refund['cents'] ) . ' for ' . $refund['learner'] . ' as paid back.' );
	sxp_mail_refund_family( $refund, 'back' );
	return true;
}

// ---------- What Home shows ----------

/**
 * The money's row about refunds, for a Payments VA's and a director's Home: the approved ones wait to be paid
 * back. Null when none does.
 */
function sxp_pay_back_row() {
	$since = array();
	foreach ( sxp_bill_record_find( 'sxp_refund', 'state', 'approved' ) as $id ) {
		$refund = sxp_refund_get( (int) $id );
		if ( $refund ) {
			$since[] = $refund['decided_at'] ? $refund['decided_at'] : $refund['at'];
		}
	}
	if ( ! $since ) {
		return null;
	}
	$one = 1 === count( $since );
	return array(
		'count'  => (int) count( $since ),
		'title'  => $one ? 'Refund To Pay Back' : 'Refunds To Pay Back',
		'line'   => 'A director approved ' . ( $one ? 'it' : 'them' ) . '. Pay ' . ( $one ? 'it' : 'each' ) . ' back, then choose Mark As Paid Back.',
		'button' => 'Open Payments',
		'link'   => sxp_pay_page_url( array( 'tab' => 'refunds' ) ),
		'ghost'  => false,
		'for'    => 'money',
		'at'     => (int) min( $since ),
	);
}

/**
 * What only a director can do, for a director's own list on Home: the refunds that wait to be approved.
 *
 * @return array[] Rows as sxp_office_rows() makes them.
 */
function sxp_pay_director_rows() {
	$since = array();
	foreach ( sxp_bill_record_find( 'sxp_refund', 'state', 'asked' ) as $id ) {
		$refund = sxp_refund_get( (int) $id );
		if ( $refund ) {
			$since[ (int) $id ] = $refund['at'];
		}
	}
	if ( ! $since ) {
		return array();
	}
	$one = 1 === count( $since );
	return array(
		array(
			'count'  => (int) count( $since ),
			'title'  => $one ? 'Refund To Approve' : 'Refunds To Approve',
			'line'   => ( $one ? 'A recorded refund waits' : 'Recorded refunds wait' ) . ' for a director. Approve or decline ' . ( $one ? 'it.' : 'each.' ),
			'button' => 'Open Payments',
			'link'   => $one ? sxp_pay_page_url(
				array(
					'tab'    => 'refunds',
					'refund' => (string) array_key_first( $since ),
				)
			) : sxp_pay_page_url( array( 'tab' => 'refunds' ) ),
			'ghost'  => false,
			'for'    => 'director',
			'at'     => (int) min( $since ),
		),
	);
}

// ---------- The emails ----------

/**
 * The directors' own addresses: the administrators ticked as a director, or every administrator while nobody is
 * ticked. The office's address when the site has neither.
 */
function sxp_pay_director_emails() {
	$ids = function_exists( 'sxp_directors' ) ? sxp_directors() : array();
	if ( ! $ids ) {
		$ids = get_users(
			array(
				'role'   => 'administrator',
				'fields' => 'ID',
			)
		);
	}
	$to = array();
	foreach ( (array) $ids as $id ) {
		$user = get_userdata( (int) $id );
		if ( $user && is_email( $user->user_email ) ) {
			$to[] = (string) $user->user_email;
		}
	}
	$to = array_values( array_unique( $to ) );
	return $to ? $to : array_filter( array( (string) sxp_setting( 'notify_email' ) ), 'is_email' );
}

/**
 * The lines that say what a refund is, for the office's emails.
 */
function sxp_mail_refund_lines( $refund ) {
	$lines = array(
		'Learner: ' . $refund['learner'],
		'Payment: ' . $refund['what'] . ', ' . sxp_pay_money( $refund['of'] ) . ', paid on ' . sxp_demo_when( $refund['paid_at'] ),
		'Refund: ' . sxp_pay_money( $refund['cents'] ),
		'Reason: ' . $refund['why'],
	);
	if ( '' !== $refund['note'] ) {
		$lines[] = 'Note: ' . $refund['note'];
	}
	$lines[] = 'Paid back by: ' . ( 'EFT' === $refund['how'] ? 'EFT' : 'Paystack, to the card that paid' );
	if ( '1' === $refund['end'] ) {
		$lines[] = 'Subscription: ends when the refund is approved';
	}
	$lines[] = 'Recorded by: ' . sxp_pay_name( $refund['by'] );
	return $lines;
}

/**
 * To each director: a refund was recorded and waits for one of them.
 */
function sxp_mail_refund_recorded( $refund ) {
	$lines = array_merge(
		array( 'A refund was recorded and waits for a director.', '' ),
		sxp_mail_refund_lines( $refund ),
		array(
			'',
			'Approve or decline it: ' . sxp_pay_page_url(
				array(
					'tab'    => 'refunds',
					'refund' => (string) $refund['id'],
				)
			),
			'',
			'ScienceXperts eTutoring',
		)
	);
	$me    = get_userdata( (int) $refund['by'] );
	foreach ( sxp_pay_director_emails() as $to ) {
		// The director who recorded it knows.
		if ( $me && strtolower( $to ) === strtolower( (string) $me->user_email ) ) {
			continue;
		}
		wp_mail( $to, 'Refund to approve: ' . $refund['learner'] . ', ' . sxp_pay_money( $refund['cents'] ), implode( "\n", $lines ) );
	}
}

/**
 * To the person who recorded a refund: a director approved or declined it. When that person no longer works with
 * payments, to the Payments VAs. Nobody is told what they did themselves.
 */
function sxp_mail_refund_decided( $refund ) {
	$good = 'approved' === $refund['state'];
	$ids  = user_can( $refund['by'], 'sxp_payments' ) ? array( $refund['by'] ) : sxp_va_ids( true );
	$link = sxp_pay_page_url(
		array(
			'tab'    => 'refunds',
			'refund' => (string) $refund['id'],
		)
	);
	$lines = array(
		sxp_pay_name( $refund['decided_by'] ) . ( $good ? ' approved' : ' declined' ) . ' the refund of ' . sxp_pay_money( $refund['cents'] ) . ' for ' . $refund['learner'] . '.',
	);
	if ( '' !== $refund['decided_note'] ) {
		$lines[] = '';
		$lines[] = 'Comment: ' . $refund['decided_note'];
	}
	$lines[] = '';
	if ( $good ) {
		$lines[] = 'Pay it back ' . ( 'EFT' === $refund['how'] ? 'by EFT' : 'in Paystack, to the card that paid' ) . ', then choose Mark As Paid Back: ' . $link;
		if ( '1' === $refund['end'] ) {
			$lines[] = '';
			$lines[] = 'The subscription has ended and the family was emailed.';
		}
	} else {
		$lines[] = 'Nothing is paid back. The refund stays in the list: ' . $link;
	}
	$lines[] = '';
	$lines[] = 'ScienceXperts eTutoring';
	foreach ( $ids as $id ) {
		$user = (int) $id !== (int) $refund['decided_by'] ? get_userdata( (int) $id ) : null;
		if ( $user && is_email( $user->user_email ) ) {
			wp_mail( (string) $user->user_email, ( $good ? 'Refund approved: ' : 'Refund declined: ' ) . $refund['learner'] . ', ' . sxp_pay_money( $refund['cents'] ), implode( "\n", $lines ) );
		}
	}
}

/**
 * To the family: their refund was paid back ('back'), or it was approved and their subscription has ended
 * ('ended'). One person per email.
 */
function sxp_mail_refund_family( $refund, $what ) {
	$money = sxp_pay_money( $refund['cents'] );
	$part  = $refund['cents'] < $refund['of'] ? ' of the ' . sxp_pay_money( $refund['of'] ) . ' you paid' : '';
	$for   = 'Registration fee' === $refund['what'] ? 'the registration fee' : $refund['what'];
	$whose = '' !== $refund['learner'] ? ' (' . $refund['learner'] . ')' : '';
	if ( 'ended' === $what ) {
		$subject = 'Your subscription has ended';
		$lines   = array(
			'Hello,',
			'',
			'We have approved a refund of ' . $money . $part . ' for ' . $for . $whose . '.',
			'EFT' === $refund['how'] ? 'We will pay it back by EFT and email you once it is done.' : 'We will pay it back to the card that paid and email you once it is done.',
			'',
			'The subscription has ended: classes are closed and the card will not be charged again.',
		);
	} else {
		$subject = 'Your refund of ' . $money;
		$lines   = array(
			'Hello,',
			'',
			'We have paid back ' . $money . $part . ' for ' . $for . $whose . '.',
			'EFT' === $refund['how'] ? 'It was paid by EFT into your bank account.' : 'It went back to the card that paid. A bank can take up to 10 working days to show it.',
		);
	}
	$lines = array_merge( $lines, sxp_mail_foot() );
	foreach ( array_filter( explode( ',', (string) $refund['emails'] ), 'is_email' ) as $to ) {
		wp_mail( $to, $subject, implode( "\n", $lines ) );
	}
}

// ---------- The page's forms ----------

/**
 * What became of the form just sent to the Payments page, for the page to show: the form's name, its errors
 * (box => line; "form" is about the whole form) and what was typed.
 */
function sxp_pay_try( $set = null ) {
	static $try = array(
		'form'   => '',
		'errors' => array(),
		'values' => array(),
	);
	if ( is_array( $set ) ) {
		$try = $set + array(
			'form'   => '',
			'errors' => array(),
			'values' => array(),
		);
	}
	return $try;
}

/**
 * The one-time code a form on the Payments page carries: for one person, one thing and one record.
 */
function sxp_pay_code( $form, $id = 0 ) {
	return wp_create_nonce( 'sxp_pay_' . $form . '_' . (int) get_current_user_id() . '_' . (int) $id );
}

/**
 * Answers the Payments page's forms, before the page is drawn.
 */
function sxp_pay_handle() {
	if ( ! is_page( 'payments' ) || ! is_user_logged_in() || ! sxp_is_post() ) {
		return;
	}
	$form = sxp_posted( 'sxp_pay' );
	$id   = (int) sxp_posted( 'id' );
	if ( ! current_user_can( 'sxp_payments' ) || ! in_array( $form, array( 'confirm', 'end', 'record', 'decide', 'back' ), true ) ) {
		return;
	}
	$fail = function ( $errors, $values = array() ) use ( $form ) {
		sxp_pay_try(
			array(
				'form'   => $form,
				'errors' => $errors,
				'values' => $values,
			)
		);
	};
	if ( ! wp_verify_nonce( sxp_posted( 'code' ), 'sxp_pay_' . $form . '_' . (int) get_current_user_id() . '_' . $id ) ) {
		$fail( array( 'form' => 'This page was open for a long time. Please try again.' ) );
		return;
	}
	$done = function ( $tab, $did ) {
		wp_safe_redirect(
			sxp_pay_page_url(
				array(
					'tab' => $tab,
					'did' => $did,
				)
			)
		);
		exit;
	};

	if ( 'confirm' === $form ) {
		if ( sxp_pay_confirm( $id ) ) {
			$done( 'check', 'confirmed' );
		}
		$fail( array( 'form' => 'This Proof of Payment is not waiting any more. Someone else may have confirmed it.' ) );
		return;
	}
	if ( 'end' === $form ) {
		if ( sxp_pay_end( $id ) ) {
			$done( 'behind', 'ended' );
		}
		$fail( array( 'form' => 'This subscription has ended already.' ) );
		return;
	}
	if ( 'record' === $form ) {
		$typed  = array(
			'pay'    => sxp_posted( 'pay' ),
			'amount' => sxp_posted( 'amount' ),
			'why'    => sxp_posted( 'why' ),
			'note'   => sxp_posted( 'note', 'message' ),
			'how'    => sxp_posted( 'how' ),
			'end'    => '1' === sxp_posted( 'end' ) ? '1' : '',
		);
		$errors = array();
		if ( sxp_refund_record( $typed, $errors ) ) {
			$done( 'refunds', 'recorded' );
		}
		$fail( $errors ? $errors : array( 'form' => 'The refund could not be saved. Please try again.' ), $typed );
		return;
	}
	$errors = array();
	if ( 'decide' === $form ) {
		$what = sxp_posted( 'what' );
		$note = sxp_posted( 'note', 'message' );
		if ( current_user_can( 'manage_options' ) && sxp_refund_decide( $id, $what, $note, $errors ) ) {
			$done( 'refunds', $what );
		}
		$fail( $errors ? $errors : array( 'form' => 'Only a director approves or declines a refund.' ), array( 'note' => $note ) );
		return;
	}
	$ref = sxp_posted( 'ref' );
	if ( sxp_refund_back( $id, $ref, $errors ) ) {
		$done( 'refunds', 'back' );
	}
	$fail( $errors ? $errors : array( 'form' => 'The refund could not be saved. Please try again.' ), array( 'ref' => $ref ) );
}
add_action( 'template_redirect', 'sxp_pay_handle', 5 );
