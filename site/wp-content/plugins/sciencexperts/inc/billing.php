<?php
/**
 * Taking the money for a package: settling a payment, what follows from it, charging the saved card, and the
 * hourly run that takes each month's payment by itself.
 *
 * The first payment is made on Paystack's own page from Checkout, and so is any payment the saved card could
 * not make (inc/billing-do.php). Paystack hands back a code for the card with it; every later month is charged
 * to that code by the hourly run here. No card number, expiry date or CVV ever reaches this site.
 *
 * Money is handled so that nothing is taken twice and nothing paid is lost:
 *   - Only Paystack's own answer about a payment counts, asked for by the payment's reference.
 *   - A try with the saved card has a reference made from the payment's number and the try's number. Paystack
 *     takes one payment for a reference, so two visits at the same moment cannot charge a card twice.
 *   - While the outcome of a try is not known, no new try is started. It is asked about again until it is.
 *   - One visit, and only one, marks a payment as paid (sxp_claim()). What follows from it (dates, the saved
 *     card, classes, emails) is noted as done at the end; the hourly run finishes whatever was cut short.
 *   - A month's payment is made once for a billing date (the subscription's 'billed' note).
 *   - If the same payment is ever paid twice, staff are told to refund the second one.
 */

defined( 'ABSPATH' ) || exit;

// ---------- Tools ----------

/**
 * Changes one saved detail of a record, but only if it still holds one of the values given. Of several visits
 * that try at the same moment, one gets true and does the job.
 *
 * @param int             $post_id The record's number.
 * @param string          $field   The detail, without _sxp_.
 * @param string|string[] $from    What it must hold now.
 * @param string          $to      What it becomes.
 */
function sxp_claim( $post_id, $field, $from, $to ) {
	global $wpdb;
	foreach ( (array) $from as $was ) {
		$done = $wpdb->update(
			$wpdb->postmeta,
			array( 'meta_value' => (string) $to ), // phpcs:ignore WordPress.DB.SlowDBQuery -- one record's own detail.
			array(
				'post_id'    => (int) $post_id,
				'meta_key'   => '_sxp_' . $field, // phpcs:ignore WordPress.DB.SlowDBQuery
				'meta_value' => (string) $was, // phpcs:ignore WordPress.DB.SlowDBQuery
			)
		);
		if ( $done ) {
			wp_cache_delete( (int) $post_id, 'post_meta' );
			return true;
		}
	}
	return false;
}

/**
 * The words in a list kept with commas.
 */
function sxp_bill_list( $text ) {
	return array_values( array_filter( explode( ',', (string) $text ), 'strlen' ) );
}

/**
 * The moment Paystack says a payment was made, in South Africa, as 2027-02-17 09:15. A moment that is missing,
 * or days away from now, is not believed: now is used.
 */
function sxp_bill_when( $iso ) {
	$now = sxp_now();
	$at  = null;
	if ( is_string( $iso ) && '' !== $iso ) {
		try {
			$at = new DateTimeImmutable( $iso );
		} catch ( Exception $e ) {
			$at = null;
		}
	}
	if ( ! $at || abs( $at->getTimestamp() - $now->getTimestamp() ) > 3 * DAY_IN_SECONDS ) {
		$at = $now;
	}
	return $at->setTimezone( new DateTimeZone( 'Africa/Johannesburg' ) )->format( 'Y-m-d H:i' );
}

/**
 * A Paystack reference for one try at a payment. A try with the saved card is numbered, so the same try is
 * never sent twice; a try on Paystack's own page gets a name nobody can guess.
 */
function sxp_bill_reference( $payment_id, $saved_card_try = 0 ) {
	return 'sxp-pay-' . (int) $payment_id . '-' . ( $saved_card_try ? 'a' . (int) $saved_card_try : substr( sxp_random_code(), 0, 12 ) );
}

/**
 * Is this the reference of a try with the saved card?
 */
function sxp_bill_is_saved_try( $reference ) {
	return 1 === preg_match( '/-a\d+$/', (string) $reference );
}

/**
 * The notes Paystack's dashboard shows with a payment. No names: the payer's email goes with every payment anyway.
 */
function sxp_bill_about( $payment ) {
	return array(
		'payment'    => (int) $payment['id'],
		'paying_for' => (string) $payment['what'],
	);
}

/**
 * Notes a try that is about to be made: it is open until its outcome is final.
 */
function sxp_bill_try_note( $payment_id, $reference ) {
	$payment = sxp_payment_get( $payment_id );
	if ( ! $payment ) {
		return;
	}
	// The amount goes with the try: a payment's amount can change later (the late payment fee joins it, or the
	// package changes), and a try is paid, and checked with Paystack, at the amount it was made for.
	$amounts = array_filter(
		sxp_bill_list( $payment['amounts'] ),
		function ( $one ) use ( $reference ) {
			return 0 !== strpos( $one, $reference . ':' );
		}
	);
	$amounts[] = $reference . ':' . (int) $payment['cents'];
	sxp_payment_set(
		$payment_id,
		array(
			'tried'    => implode( ',', array_unique( array_merge( sxp_bill_list( $payment['tried'] ), array( $reference ) ) ) ),
			'open'     => implode( ',', array_unique( array_merge( sxp_bill_list( $payment['open'] ), array( $reference ) ) ) ),
			'amounts'  => implode( ',', $amounts ),
			'last_try' => (string) sxp_now()->getTimestamp(),
			'watch'    => '1',
		)
	);
}

/**
 * The amount a try was made for, in cents: the amount noted with it, or the payment's own (a try made before
 * amounts were noted, on 18 Dec 2026).
 */
function sxp_bill_try_cents( $payment, $reference ) {
	foreach ( sxp_bill_list( $payment['amounts'] ) as $one ) {
		if ( 0 === strpos( $one, $reference . ':' ) ) {
			return (int) substr( $one, strlen( $reference ) + 1 );
		}
	}
	return (int) $payment['cents'];
}

/**
 * A try's outcome is final: it is no longer asked about.
 */
function sxp_bill_try_close( $payment_id, $reference ) {
	$payment = sxp_payment_get( $payment_id );
	if ( $payment ) {
		sxp_payment_set( $payment_id, array( 'open' => implode( ',', array_diff( sxp_bill_list( $payment['open'] ), array( $reference ) ) ) ) );
	}
}

/**
 * Notes whether the hourly run still has to look at a payment.
 */
function sxp_bill_watch( $payment_id ) {
	$payment = sxp_payment_get( $payment_id );
	if ( $payment ) {
		$more = '' !== $payment['open'] || ( 'paid' === $payment['status'] && '1' !== $payment['applied'] );
		sxp_payment_set( $payment_id, array( 'watch' => $more ? '1' : '0' ) );
	}
}

// ---------- Settling a payment ----------

/**
 * Asks Paystack about the open tries of a payment, and settles the payment when one of them is paid.
 *
 * @return string 'paid'; 'pending' (the bank is still busy with a try); 'unknown' (Paystack could not be
 *                asked); or 'failed' (no try is paid, and none is under way).
 */
function sxp_bill_settle_tries( $payment_id ) {
	$payment = sxp_payment_get( $payment_id );
	if ( ! $payment ) {
		return 'failed';
	}
	// A try on Paystack's own page may still be finished by the person for a day after it was started.
	$fresh = sxp_now()->getTimestamp() - (int) $payment['last_try'] < DAY_IN_SECONDS;
	$seen  = array();
	foreach ( array_slice( array_reverse( sxp_bill_list( $payment['open'] ) ), 0, 6 ) as $reference ) {
		$check = sxp_paystack_check( $reference, sxp_bill_try_cents( $payment, $reference ) );
		if ( is_wp_error( $check ) ) {
			if ( sxp_paystack_said_no( $check ) ) {
				// Paystack knows no such payment: the try never started.
				sxp_bill_try_close( $payment_id, $reference );
				// With the saved card, that was no try at all: its number is free again, and the hourly run
				// charges the card without waiting for the next set day.
				$now = sxp_payment_get( $payment_id );
				if ( $now && (int) $now['tries'] > 0 && sxp_bill_reference( $payment_id, (int) $now['tries'] ) === $reference ) {
					sxp_payment_set( $payment_id, array( 'tries' => (string) ( (int) $now['tries'] - 1 ) ) );
				}
			} else {
				$seen['unknown'] = true;
			}
			continue;
		}
		if ( 'paid' === $check['result'] ) {
			sxp_bill_paid( $payment_id, $reference, $check );
		} elseif ( 'pending' === $check['result'] ) {
			$seen['pending'] = true;
		} elseif ( sxp_bill_is_saved_try( $reference ) || ! $fresh ) {
			sxp_bill_try_close( $payment_id, $reference );
		}
	}
	$payment = sxp_payment_get( $payment_id );
	$result  = 'failed';
	if ( 'paid' === $payment['status'] ) {
		$result = 'paid';
	} elseif ( isset( $seen['pending'] ) ) {
		$result = 'pending';
	} elseif ( isset( $seen['unknown'] ) ) {
		$result = 'unknown';
	} elseif ( 'pending' === $payment['status'] ) {
		// Nothing is under way any more.
		sxp_claim( $payment_id, 'status', 'pending', 'failed' );
	}
	sxp_bill_watch( $payment_id );
	return $result;
}

/**
 * The person is back from Paystack's page. The newest try made there is asked about once more, even when it
 * was put aside for being a day old: the page may have been left open and paid late.
 *
 * @return string As sxp_bill_settle_tries().
 */
function sxp_bill_back_settle( $payment_id ) {
	$payment = sxp_payment_get( $payment_id );
	if ( ! $payment ) {
		return 'failed';
	}
	foreach ( array_reverse( sxp_bill_list( $payment['tried'] ) ) as $reference ) {
		if ( sxp_bill_is_saved_try( $reference ) ) {
			continue;
		}
		if ( ! in_array( $reference, sxp_bill_list( $payment['open'] ), true ) ) {
			sxp_payment_set( $payment_id, array( 'open' => trim( $payment['open'] . ',' . $reference, ',' ) ) );
		}
		break;
	}
	return sxp_bill_settle_tries( $payment_id );
}

/**
 * Paystack says a try was paid: the payment is marked as paid, once, and what follows from it is done.
 *
 * @param array $check From sxp_paystack_check() or sxp_paystack_charge(), with result 'paid'.
 */
function sxp_bill_paid( $payment_id, $reference, $check ) {
	$payment = sxp_payment_get( $payment_id );
	if ( ! $payment ) {
		return;
	}
	if ( 'paid' === $payment['status'] || 'dropped' === $payment['status'] ) {
		// Paid already by another try, or no longer owed: this money is to go back.
		if ( '' !== $payment['reference'] || 'dropped' === $payment['status'] ) {
			if ( $payment['reference'] !== $reference && ! in_array( $reference, sxp_bill_list( $payment['extra'] ), true ) ) {
				sxp_payment_set( $payment_id, array( 'extra' => trim( $payment['extra'] . ',' . $reference, ',' ) ) );
				sxp_mail_staff_refund( $payment, $reference );
			}
			sxp_bill_try_close( $payment_id, $reference );
		}
		return;
	}
	if ( ! sxp_claim( $payment_id, 'status', array( 'pending', 'failed' ), 'paid' ) ) {
		return; // another visit is settling it at this moment
	}
	$card = isset( $check['card'] ) && is_array( $check['card'] ) ? $check['card'] : null;
	$set  = array(
		'reference' => $reference,
		'paid_at'   => sxp_bill_when( $check['paid_at'] ?? '' ),
		'card'      => $card ? sxp_card_name( $card['brand'], $card['last4'] ) : '',
		'applied'   => '0',
		'watch'     => '1',
	);
	$tried = sxp_bill_try_cents( $payment, $reference );
	if ( $tried !== (int) $payment['cents'] ) {
		// Paid on a try made before the amount changed: what was paid is what the record says. A late
		// payment fee that joined the payment after that try was not paid, and is let go.
		$set['cents'] = $tried;
		$set['fee']   = '0';
	}
	sxp_payment_set( $payment_id, $set );
	sxp_bill_try_close( $payment_id, $reference );
	sxp_bill_effects( $payment_id, $card );
	sxp_bill_watch( $payment_id );
}

/**
 * Does what follows from a paid payment, and notes it as done. Safe to run again after being cut short.
 *
 * @param array|null $card The card it was paid with (from Paystack's answer), to be saved for later months.
 */
function sxp_bill_effects( $payment_id, $card = null ) {
	$payment = sxp_payment_get( $payment_id );
	if ( ! $payment || 'paid' !== $payment['status'] || '1' === $payment['applied'] ) {
		return;
	}
	if ( '' === $payment['sub'] ) {
		// A package's first payment: the accounts, the subscription and the classes are made now.
		if ( ! sxp_bill_first_effect( $payment, $card ) ) {
			return; // tried again by the hourly run
		}
	} else {
		$sub = sxp_sub_get( (int) $payment['sub'] );
		if ( $sub ) {
			if ( $card && $card['reusable'] ) {
				sxp_bill_save_card( $sub, $card );
			}
			if ( 'month' === $payment['kind'] ) {
				sxp_bill_month_effect( $sub, $payment );
			} elseif ( 'change' === $payment['kind'] ) {
				sxp_bill_change_effect( $sub, $payment );
			} elseif ( 'card' === $payment['kind'] ) {
				sxp_bill_card_effect( $payment, $card );
			}
			$sub = sxp_sub_get( (int) $payment['sub'] );
			sxp_family_sync( $sub );
			if ( 'card' !== $payment['kind'] ) {
				sxp_mail_receipt( $sub, sxp_payment_get( $payment_id ) );
			}
		}
	}
	sxp_payment_set( $payment_id, array( 'applied' => '1' ) );
}

/**
 * Keeps a card for a subscription's later payments: its Paystack code, locked, and what a page shows of it.
 */
function sxp_bill_save_card( $sub, $card ) {
	$holder = get_userdata( (int) $sub['holder'] );
	sxp_sub_set(
		$sub['id'],
		array(
			'auth'       => sxp_secret_lock( $card['code'] ),
			'card_brand' => $card['brand'],
			'card_last4' => $card['last4'],
			'card_exp'   => $card['exp'],
			'card_email' => '' !== $card['email'] ? $card['email'] : ( $holder ? (string) $holder->user_email : '' ),
		)
	);
}

/**
 * The day a new package's first billing month starts: the day it is paid, or the first day of lessons when
 * that is still to come (Registrations, Settings).
 */
function sxp_bill_first_start( $paid_day, $year ) {
	$first = sxp_setting( 'first_day' );
	return ( sxp_bill_is_date( $first ) && $first > $paid_day && substr( $first, 0, 4 ) === (string) $year ) ? $first : $paid_day;
}

/**
 * A package's first payment is paid: the family's accounts, the subscription and the learner's classes.
 *
 * @return bool False when it could not be finished (staff are told, and the hourly run tries again).
 */
function sxp_bill_first_effect( $payment, $card ) {
	$order = sxp_order_get( (int) $payment['order'] );
	if ( ! $order ) {
		return true;
	}
	if ( 'has_package' === sxp_family_problem( $order ) ) {
		// The learner got a package under another order meanwhile (two were started, and both were paid):
		// this one is not set up, and its money is to go back.
		sxp_order_set( $order['id'], array( 'status' => 'cancelled' ) );
		sxp_mail_staff_refund( $payment, $payment['reference'], 'has_package' );
		return true;
	}
	$accounts = sxp_family_accounts( $order );
	if ( ! $accounts ) {
		if ( ! get_post_meta( $order['id'], '_sxp_stuck', true ) ) {
			update_post_meta( $order['id'], '_sxp_stuck', '1' );
			sxp_mail_staff_stuck( $order, $payment );
		}
		return false;
	}
	$found = sxp_bill_record_find( 'sxp_sub', 'order', (int) $order['id'] );
	if ( $found ) {
		$sub_id = $found[0];
	} else {
		$paid_day = substr( $payment['paid_at'], 0, 10 );
		$terms    = sxp_bill_first_terms( $order, $paid_day );
		$start    = $terms['start'];
		$day      = $terms['day'];
		$next     = $terms['next'];
		$pick     = $terms['pick'];
		$until    = $terms['paid_until'];
		$part     = $terms['part'];
		$sub_id = sxp_sub_create(
			array(
				'title'        => sxp_order_title( $order ),
				'state'        => 'running',
				'order'        => (int) $order['id'],
				'registration' => (int) $order['registration'],
				'learner'      => $accounts['learner'],
				'holder'       => $accounts['holder'],
				'year'         => $order['year'],
				'curric'       => $order['curric'],
				'grade'        => $order['grade'],
				'subjects'     => $order['subjects'],
				'price'        => (int) $order['price'],
				'day'          => $day,
				'next'         => $next,
				'paid_until'   => $until,
				'paid_level'   => (int) $order['price'],
				'cancelled'    => '',
				'ended'        => '',
				'auth'         => '',
				'billed'       => '',
				'warned'       => '',
				'closed_told'  => '',
				'pick'         => $pick,
				// The second payment covers only some days when a charge day was chosen (sxp_bill_first_terms()).
				'part'         => $part ? (string) $part : '',
			)
		);
		if ( ! $sub_id ) {
			return false;
		}
		sxp_payment_set(
			$payment['id'],
			array(
				'sub'    => $sub_id,
				'period' => $start,
				'what'   => sxp_bill_month( $start ),
				'due'    => $paid_day,
			)
		);
	}
	$sub = sxp_sub_get( $sub_id );
	if ( $card && $card['reusable'] ) {
		sxp_bill_save_card( $sub, $card );
	}
	sxp_order_set( $order['id'], array( 'status' => 'paid' ) );
	update_post_meta( $order['id'], '_sxp_sub', (string) $sub_id );
	// The registration has its package: it leaves "No Package Yet" and is not reminded (inc/nudges.php).
	if ( (int) $order['registration'] ) {
		update_post_meta( (int) $order['registration'], '_sxp_package', '1' );
	}
	$sub    = sxp_sub_get( $sub_id );
	$report = sxp_family_sync( $sub );
	if ( ! get_post_meta( $order['id'], '_sxp_told', true ) ) {
		update_post_meta( $order['id'], '_sxp_told', '1' );
		sxp_family_welcome( $accounts['made'] );
		sxp_mail_package_paid( $sub, sxp_payment_get( $payment['id'] ), $accounts['made'], $report );
	}
	return true;
}

/**
 * A month is paid: the paid days and the next billing date move on.
 *
 * Paid by the billing date or within the days of grace, the billing month runs from its billing date as always.
 * Paid after the classes had closed, or to resume a subscription whose paid days ran out, a new billing month
 * starts on the day of the payment, and that day becomes the billing date (Proposed).
 * The second payment after a charge day was chosen falls due while the first payment's 30 days are still
 * running: it is in time for as long as the classes are open.
 */
function sxp_bill_month_effect( $sub, $payment ) {
	$paid_day = substr( $payment['paid_at'], 0, 10 );
	$resumes  = '1' === $payment['resume'];
	if ( ! $resumes && $payment['period'] !== $sub['next'] ) {
		return; // done before, or not the month that is owed
	}
	if ( $resumes && '' !== $payment['period'] ) {
		return; // done before
	}
	if ( $resumes && 'running' === $sub['state'] && '' === $sub['cancelled'] && $sub['paid_until'] >= $paid_day ) {
		// Resumed and paid for already, by another payment: this money is to go back.
		sxp_mail_staff_refund( $payment, $payment['reference'] );
		return;
	}
	// The second payment after a charge day was chosen covers only some days (inc/billing-do.php, sxp_bill_first_terms()).
	$part = $resumes ? 0 : sxp_sub_part_days( $sub );
	$late = $resumes || $paid_day > sxp_sub_open_until( $sub );
	$from = $late ? $paid_day : $sub['next'];
	$day  = $late ? (int) substr( $paid_day, 8, 2 ) : (int) $sub['day'];
	$next = sxp_bill_after( $from, $day );
	if ( $part && $late ) {
		// Paid once the classes had closed: the days it pays for start on the day it is paid, and the full
		// price follows on the day after them, which becomes the billing day (Proposed).
		$next = sxp_bill_add_days( $paid_day, $part );
		$day  = (int) substr( $next, 8, 2 );
	}
	$set  = array(
		'day'        => $day,
		'next'       => $next,
		'paid_until' => sxp_bill_add_days( $next, -1 ),
		// What the month itself cost: a late payment fee is not part of the package's level, and a payment
		// for only some days was at the package's price.
		'paid_level' => $part ? (int) $sub['price'] : intdiv( (int) $payment['cents'] - (int) $payment['fee'], 100 ),
		'part'       => '',
	);
	if ( $late ) {
		// The billing day is now the day it was paid, not the charge day chosen on the plan form.
		$set['pick'] = '';
	}
	if ( $resumes ) {
		$set += array(
			'state'     => 'running',
			'ended'     => '',
			'cancelled' => '',
		);
	}
	sxp_sub_set( $sub['id'], $set );
	if ( $late ) {
		sxp_payment_set(
			$payment['id'],
			array(
				'period' => $from,
				'what'   => $part ? sxp_bill_span( $from, sxp_bill_add_days( $next, -1 ) ) : sxp_bill_month( $from ),
			)
		);
	}
}

/**
 * The once-off for a bigger package is paid: the subjects and the monthly price change.
 */
function sxp_bill_change_effect( $sub, $payment ) {
	$subjects = array_values( array_filter( explode( '|', $payment['change'] ), 'strlen' ) );
	$plan     = sxp_sub_plan( $sub['curric'], count( $subjects ) );
	if ( ! $plan || $subjects === $sub['subject_list'] ) {
		return;
	}
	sxp_sub_set(
		$sub['id'],
		array(
			'subjects'   => implode( '|', $subjects ),
			'price'      => sxp_sub_price_for( $sub, count( $subjects ) ),
			'paid_level' => (int) $sub['paid_level'] + intdiv( (int) $payment['cents'], 100 ),
		)
	);
}

/**
 * The small payment that checked a new card is paid: the card is saved already (sxp_bill_effects()), and the
 * money goes back.
 */
function sxp_bill_card_effect( $payment, $card ) {
	if ( '' !== $payment['refunded'] ) {
		return;
	}
	$done = sxp_paystack_refund( $payment['reference'], 'Card check' );
	sxp_payment_set( $payment['id'], array( 'refunded' => true === $done ? 'yes' : 'no' ) );
	if ( true !== $done ) {
		sxp_mail_staff_refund( $payment, $payment['reference'] );
	}
}

/**
 * Charges a payment to the subscription's saved card.
 *
 * @return string 'paid', 'failed', 'pending' (the bank is busy), 'unknown' (no answer: the try stays open and is
 *                asked about later) or 'no_card' (no card is saved, so nothing was tried).
 */
function sxp_bill_charge_saved( $payment_id ) {
	$payment = sxp_payment_get( $payment_id );
	$sub     = $payment ? sxp_sub_get( (int) $payment['sub'] ) : null;
	if ( ! $sub ) {
		return 'failed';
	}
	if ( 'paid' === $payment['status'] ) {
		return 'paid';
	}
	$code = sxp_secret_open( $sub['auth'] );
	if ( '' === $code || '' === $sub['card_email'] ) {
		return 'no_card';
	}
	if ( 'failed' === $payment['status'] && ! sxp_claim( $payment_id, 'status', 'failed', 'pending' ) ) {
		$payment = sxp_payment_get( $payment_id );
		if ( 'paid' === $payment['status'] ) {
			return 'paid';
		}
	}
	$try       = (int) $payment['tries'] + 1;
	$reference = sxp_bill_reference( $payment_id, $try );
	sxp_payment_set( $payment_id, array( 'tries' => (string) $try ) );
	sxp_bill_try_note( $payment_id, $reference );
	$check = sxp_paystack_charge( $reference, $sub['card_email'], (int) $payment['cents'], $code, sxp_bill_about( $payment ) );
	if ( is_wp_error( $check ) ) {
		return 'unknown';
	}
	if ( 'paid' === $check['result'] ) {
		sxp_bill_paid( $payment_id, $reference, $check );
		return 'paid';
	}
	if ( 'pending' === $check['result'] ) {
		return 'pending';
	}
	sxp_bill_try_close( $payment_id, $reference );
	sxp_claim( $payment_id, 'status', 'pending', 'failed' );
	sxp_bill_watch( $payment_id );
	return 'failed';
}

// ---------- The hourly run ----------

add_action(
	'init',
	function () {
		if ( ! wp_next_scheduled( 'sxp_billing_run' ) ) {
			wp_schedule_event( time() + 5 * MINUTE_IN_SECONDS, 'hourly', 'sxp_billing_run' );
		}
	}
);
add_action( 'sxp_billing_run', 'sxp_billing_run' );
add_action( 'sxp_recheck_payment', 'sxp_bill_tend' );

/**
 * Looks at one payment the run is watching: finishes what follows from a paid one, or asks about its open tries.
 */
function sxp_bill_tend( $payment_id ) {
	$payment = sxp_payment_get( (int) $payment_id );
	if ( ! $payment || ! sxp_paystack_ready() ) {
		return;
	}
	if ( 'paid' === $payment['status'] && '1' !== $payment['applied'] ) {
		// Cut short after it was marked as paid. Paystack is asked again for the card it was paid with.
		$check = sxp_paystack_check( $payment['reference'], sxp_bill_try_cents( $payment, $payment['reference'] ) );
		sxp_bill_effects( $payment['id'], ( ! is_wp_error( $check ) && 'paid' === $check['result'] ) ? $check['card'] : null );
	}
	if ( '' !== $payment['open'] ) {
		sxp_bill_settle_tries( $payment['id'] );
	}
	sxp_bill_watch( $payment['id'] );
}

/**
 * The hourly run: finishes payments that are still open, takes each month's payment on its billing date, tries
 * a failed one again, sends the notices, ends what has run out, and keeps every learner's classes in step.
 */
function sxp_billing_run() {
	if ( ! sxp_paystack_ready() || get_transient( 'sxp_billing_running' ) ) {
		return;
	}
	set_transient( 'sxp_billing_running', '1', 10 * MINUTE_IN_SECONDS );
	$began = time();
	foreach ( sxp_bill_record_find( 'sxp_payment', 'watch', '1' ) as $payment_id ) {
		sxp_bill_tend( $payment_id );
	}
	foreach ( sxp_bill_record_find( 'sxp_sub', 'state', 'running' ) as $sub_id ) {
		sxp_billing_run_one( $sub_id );
		// A long list is carried on a few minutes later, so that one run never takes too long.
		if ( time() - $began > 40 ) {
			wp_schedule_single_event( time() + 3 * MINUTE_IN_SECONDS, 'sxp_billing_run' );
			break;
		}
	}
	delete_transient( 'sxp_billing_running' );
}

/**
 * Adds the once-off late payment fee to a month's payment that is still unpaid, once. The month and the fee
 * are then one amount, paid in one payment (the owner, 18 Dec 2026).
 *
 * @param array $payment From sxp_payment_get(): a month's payment that failed and has no try under way.
 * @return bool True when the fee was added now.
 */
function sxp_bill_add_late_fee( $payment ) {
	$fee = 100 * sxp_late_fee_rand();
	if ( $fee <= 0 || (int) $payment['fee'] > 0 || 'month' !== $payment['kind'] || '1' === $payment['resume'] ) {
		return false;
	}
	// The detail must be there to be claimed: of several runs at the same moment, one adds the fee.
	add_post_meta( (int) $payment['id'], '_sxp_fee', '0', true );
	if ( ! sxp_claim( $payment['id'], 'fee', array( '0', '' ), (string) $fee ) ) {
		return false;
	}
	sxp_payment_set( $payment['id'], array( 'cents' => (int) $payment['cents'] + $fee ) );
	return true;
}

/**
 * One subscription's turn in the hourly run.
 */
function sxp_billing_run_one( $sub_id ) {
	$sub = sxp_sub_get( $sub_id );
	if ( ! $sub || 'running' !== $sub['state'] ) {
		return;
	}
	$today = sxp_bill_today();
	$due   = sxp_sub_due_payment( $sub );

	// Run out: cancelled, or the year's last month, and the paid days are over.
	if ( $sub['paid_until'] < $today && ( '' !== $sub['cancelled'] || sxp_sub_is_last_month( $sub ) ) ) {
		sxp_sub_set(
			$sub_id,
			array(
				'state' => 'ended',
				'ended' => $today,
			)
		);
		sxp_family_sync( sxp_sub_get( $sub_id ) );
		// The year is over (22 Dec): the account holder hears that it ended by itself. A cancelled one was
		// told when it was cancelled.
		if ( '' === $sub['cancelled'] ) {
			sxp_mail_year_over( sxp_sub_get( $sub_id ) );
		}
		return;
	}

	if ( '' === $sub['cancelled'] && ! sxp_sub_is_last_month( $sub ) ) {
		if ( ! $due && $today >= $sub['next'] ) {
			// The month's payment, made once for a billing date.
			$mine = $sub['next'] . '@' . sxp_now()->getTimestamp();
			$old  = explode( '@', $sub['billed'] . '@0' );
			// A note for this date with no payment to show for it, a quarter of an hour on, was cut short: it is taken over.
			$stale = $old[0] === $sub['next'] && sxp_now()->getTimestamp() - (int) $old[1] > 15 * MINUTE_IN_SECONDS && ! sxp_bill_month_exists( $sub );
			if ( ( $old[0] !== $sub['next'] || $stale ) && sxp_claim( $sub_id, 'billed', $sub['billed'], $mine ) ) {
				$span       = sxp_sub_part_span( $sub );
				$payment_id = sxp_payment_create(
					array(
						'sub'     => $sub_id,
						'order'   => '',
						'kind'    => 'month',
						// A payment for only some days is named by them: "11 to 15 March 2027".
						'what'    => $span ? sxp_bill_span( $span[0], $span[1] ) : sxp_bill_month( $sub['next'] ),
						'period'  => $sub['next'],
						'cents'   => sxp_sub_next_cents( $sub ),
						'status'  => 'failed',
						'due'     => $sub['next'],
						'tries'   => '0',
						'applied' => '0',
						'watch'   => '0',
					)
				);
				if ( $payment_id ) {
					sxp_bill_charge_saved( $payment_id );
				}
			}
		} elseif ( $due && 'failed' === $due['status'] && '' === $due['open'] && $today > $sub['next'] && sxp_bill_add_late_fee( $due ) ) {
			// The billing date is over and the month is unpaid: the late payment fee has joined it. The
			// saved card is tried for both on the next set day, or the person pays both with Retry Payment.
			$due = sxp_payment_get( $due['id'] );
		}
		if ( $due && 'failed' === $due['status'] && '' === $due['open'] && $today <= sxp_sub_grace_end( $sub ) ) {
			// The saved card is tried again by itself on set days after the billing date; at once when the
			// first try never reached Paystack.
			$tries = (int) $due['tries'];
			$days  = sxp_billing_retry_days();
			if ( 0 === $tries || ( isset( $days[ $tries - 1 ] ) && $today >= sxp_bill_add_days( $sub['next'], $days[ $tries - 1 ] ) ) ) {
				sxp_bill_charge_saved( $due['id'] );
			}
		}
	}

	// The notices for a month that is still unpaid: once when it fails, once when the classes close.
	$sub = sxp_sub_get( $sub_id );
	$due = sxp_sub_due_payment( $sub );
	if ( $due && 'failed' === $due['status'] && '' === $sub['cancelled'] ) {
		if ( $sub['warned'] !== $sub['next'] && sxp_claim( $sub_id, 'warned', $sub['warned'], $sub['next'] ) ) {
			sxp_mail_payment_failed( $sub, $due );
		}
		if ( $today > sxp_sub_open_until( $sub ) && $sub['closed_told'] !== $sub['next'] && sxp_claim( $sub_id, 'closed_told', $sub['closed_told'], $sub['next'] ) ) {
			sxp_mail_classes_closed( $sub, $due );
		}
	}
	sxp_family_sync( $sub );
}

/**
 * Staff end a subscription at once, from WP Admin: no more payments are taken, the saved card's code is
 * thrown away, an unpaid month is no longer owed, and the classes the package opened are closed. Nobody is
 * emailed. It cannot be resumed; the learner can be given a new package from Checkout.
 * A try that is still open on Paystack's page is still asked about: if it is paid after all, staff get
 * "Refund needed".
 *
 * @return bool False when there is no such subscription, or it has ended already.
 */
function sxp_sub_end_now( $sub_id ) {
	$sub = sxp_sub_get( $sub_id );
	if ( ! $sub || '' !== $sub['ended'] ) {
		return false;
	}
	sxp_sub_set(
		$sub['id'],
		array(
			'state'   => 'ended',
			'ended'   => sxp_bill_today(),
			'stopped' => '1',
			'auth'    => '',
		)
	);
	foreach ( sxp_sub_payments( $sub['id'] ) as $payment ) {
		if ( in_array( $payment['status'], array( 'pending', 'failed' ), true ) && sxp_claim( $payment['id'], 'status', array( 'pending', 'failed' ), 'dropped' ) ) {
			sxp_bill_watch( $payment['id'] );
		}
	}
	sxp_family_sync( sxp_sub_get( $sub['id'] ) );
	return true;
}

/**
 * Is there a month's payment for the subscription's next billing date already, whatever became of it?
 */
function sxp_bill_month_exists( $sub ) {
	foreach ( sxp_sub_payments( $sub['id'] ) as $payment ) {
		if ( 'month' === $payment['kind'] && $payment['period'] === $sub['next'] && 'dropped' !== $payment['status'] ) {
			return true;
		}
	}
	return false;
}
