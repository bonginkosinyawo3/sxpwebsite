<?php
/**
 * Subscriptions: the package a learner is on, and every payment taken for it.
 *
 * A subscription is made when a package order is paid at Checkout (inc/billing.php). It holds the learner, the
 * account holder (whoever paid: the parent, or the learner), the grade and subjects, the monthly price, the
 * billing date and the saved card. A payment is one amount of money: a month, the once-off for a bigger
 * package, or the small amount that checks a new card. Both are private kinds of post that only
 * administrators see, under Registrations in WP Admin.
 *
 * The rules are the ones the site's own pages promise (Terms and Conditions, section 4, and the Cancellation
 * Policy, section 3.2):
 *   - Billed monthly in advance on the family's billing date. A payment covers a "billing month": from the
 *     billing date to the day before the next one. The billing date is the day the package was first paid.
 *   - Cancelling stops further payments; classes stay open to the end of the billing month already paid for.
 *   - The November payment is the last of the year. Nothing is taken after 30 November.
 *   - An account that stays unpaid is suspended after written notice, and no further months are charged
 *     while it is.
 * What those pages leave open is marked Proposed here and in site/README.md: the days of grace, the automatic
 * tries, and that a late payment starts a new billing month on the day it is made.
 *
 * This file keeps the records and works out dates and what a page shows. It never talks to Paystack.
 */

defined( 'ABSPATH' ) || exit;

// ---------- The figures (Proposed, owner to confirm) ----------

/**
 * How many days classes stay open after a monthly payment fails, counted from its billing date.
 */
function sxp_billing_grace_days() {
	return max( 1, (int) apply_filters( 'sxp_billing_grace_days', 7 ) );
}

/**
 * The days after a failed payment's billing date on which the saved card is tried again by itself
 * (the owner, 18 Dec: day 2 and day 5).
 */
function sxp_billing_retry_days() {
	return array( 2, 5 );
}

/**
 * The once-off late payment fee, in rand (Terms and Conditions, 4: once for each missed billing date). It is
 * added to a month's payment that is still unpaid when its billing date is over, and is paid with that month
 * in one payment.
 */
function sxp_late_fee_rand() {
	// A director can change it under Registrations, Settings (owner, 23 Dec). A payment that already carries
	// the fee keeps the fee it was given.
	$saved = function_exists( 'sxp_site_setting' ) ? (int) sxp_site_setting( 'late_fee' ) : 0;
	return $saved > 0 ? $saved : 60;
}

/**
 * The answers to "When would you like to be charged?" on the plan form: a span of days, and the day of the
 * month the card is charged on, the middle of the span (the owner, 18 Dec). 'own' is the day the package is
 * bought. The order follows the Cancellation Policy, 3.3: the 15th, the 25th, month-end.
 *
 * @return array[] By answer: label, about (the line under it), day (0 for 'own').
 */
function sxp_charge_options() {
	return array(
		'16'  => array(
			'label' => 'On the 15th to the 18th',
			'about' => 'Charged on the 16th of each month.',
			'day'   => 16,
		),
		'26'  => array(
			'label' => 'On the 25th to the 28th',
			'about' => 'Charged on the 26th of each month.',
			'day'   => 26,
		),
		'1'   => array(
			'label' => 'On the 31st to the 2nd',
			'about' => 'Charged on the 1st of each month.',
			'day'   => 1,
		),
		'own' => array(
			'label' => 'On the day I buy my package',
			'about' => 'Charged on that day of each month.',
			'day'   => 0,
		),
	);
}

/**
 * The day of the month an order's answer stands for, or 0 for the day the package is bought.
 */
function sxp_charge_day( $answer ) {
	$options = sxp_charge_options();
	return isset( $options[ (string) $answer ] ) ? (int) $options[ (string) $answer ]['day'] : 0;
}

/**
 * The last day of a year on which a monthly payment may be taken: 30 November (Terms and Conditions, 3.1).
 */
function sxp_billing_last_date( $year ) {
	return (int) $year . '-11-30';
}

/**
 * The amount, in cents, that checks a new card when no payment is owed. It is refunded straight away.
 */
function sxp_card_check_cents() {
	return 100;
}

// ---------- Dates ----------

/**
 * Today's date in South Africa, written like 2027-02-17.
 */
function sxp_bill_today() {
	return sxp_now()->format( 'Y-m-d' );
}

/**
 * Is this a date written like 2027-02-17?
 */
function sxp_bill_is_date( $date ) {
	return is_string( $date ) && 1 === preg_match( '/^\d{4}-\d{2}-\d{2}$/', $date ) && checkdate( (int) substr( $date, 5, 2 ), (int) substr( $date, 8, 2 ), (int) substr( $date, 0, 4 ) );
}

/**
 * A date some days later (or earlier, with a negative number).
 */
function sxp_bill_add_days( $date, $days ) {
	$at = DateTimeImmutable::createFromFormat( '!Y-m-d', $date, new DateTimeZone( 'UTC' ) );
	return $at ? $at->modify( ( $days >= 0 ? '+' : '-' ) . abs( (int) $days ) . ' days' )->format( 'Y-m-d' ) : $date;
}

/**
 * The billing date in one month for a billing day: the day itself, or the month's last day when the month
 * is shorter (the 31st is 28 February).
 */
function sxp_bill_in_month( $year, $month, $day ) {
	$last = (int) gmdate( 't', gmmktime( 0, 0, 0, (int) $month, 1, (int) $year ) );
	return sprintf( '%04d-%02d-%02d', $year, $month, max( 1, min( (int) $day, $last ) ) );
}

/**
 * The billing date that follows a billing date.
 */
function sxp_bill_after( $date, $day ) {
	$year  = (int) substr( $date, 0, 4 );
	$month = (int) substr( $date, 5, 2 ) + 1;
	if ( $month > 12 ) {
		$month = 1;
		++$year;
	}
	return sxp_bill_in_month( $year, $month, $day );
}

/**
 * The first date that falls on a day of the month and is later than a date: for the 16th, 18 January gives
 * 16 February and 3 January gives 16 January.
 */
function sxp_bill_next_on( $date, $day ) {
	$year  = (int) substr( $date, 0, 4 );
	$month = (int) substr( $date, 5, 2 );
	$here  = sxp_bill_in_month( $year, $month, $day );
	return $here > $date ? $here : sxp_bill_after( $date, $day );
}

/**
 * How many days lie between two dates: 18 to 26 January is 8.
 */
function sxp_bill_days_between( $from, $to ) {
	$zone = new DateTimeZone( 'UTC' );
	$a    = DateTimeImmutable::createFromFormat( '!Y-m-d', (string) $from, $zone );
	$b    = DateTimeImmutable::createFromFormat( '!Y-m-d', (string) $to, $zone );
	return ( $a && $b ) ? (int) round( ( $b->getTimestamp() - $a->getTimestamp() ) / DAY_IN_SECONDS ) : 0;
}

/**
 * Two dates as a span: "18 to 25 January 2027", "18 January to 15 February 2027"; one day is "31 January 2027".
 */
function sxp_bill_span( $from, $to ) {
	if ( $from === $to ) {
		return sxp_bill_long( $to );
	}
	if ( substr( $from, 0, 7 ) === substr( $to, 0, 7 ) ) {
		return (int) substr( $from, 8, 2 ) . ' to ' . sxp_bill_long( $to );
	}
	return sxp_bill_long( $from, substr( $from, 0, 4 ) !== substr( $to, 0, 4 ) ) . ' to ' . sxp_bill_long( $to );
}

/**
 * A date as the dashboard writes it: "1 February 2027". With false for the year: "1 February".
 */
function sxp_bill_long( $date, $with_year = true ) {
	$at = DateTimeImmutable::createFromFormat( '!Y-m-d', (string) $date, new DateTimeZone( 'UTC' ) );
	return $at ? $at->format( $with_year ? 'j F Y' : 'j F' ) : '';
}

/**
 * The month a billing date falls in, as a payment is named: "February 2027".
 */
function sxp_bill_month( $date ) {
	$at = DateTimeImmutable::createFromFormat( '!Y-m-d', (string) $date, new DateTimeZone( 'UTC' ) );
	return $at ? $at->format( 'F Y' ) : '';
}

/**
 * The month a month's payment is spoken of by: "February" for "February 2027". A first payment of less than a
 * month is named by its days ("18 to 25 January 2027"): its month is the one those days start in.
 */
function sxp_bill_month_name( $payment ) {
	$first = (string) strtok( (string) $payment['what'], ' ' );
	if ( ctype_alpha( $first ) ) {
		return $first;
	}
	$at = DateTimeImmutable::createFromFormat( '!Y-m-d', (string) $payment['period'], new DateTimeZone( 'UTC' ) );
	return $at ? $at->format( 'F' ) : $first;
}

/**
 * "1st", "2nd", "3rd", "17th".
 */
function sxp_bill_nth( $day ) {
	$day = (int) $day;
	$end = ( $day % 100 >= 11 && $day % 100 <= 13 ) ? 'th' : ( array( 1 => 'st', 2 => 'nd', 3 => 'rd' )[ $day % 10 ] ?? 'th' );
	return $day . $end;
}

/**
 * The line under the saved card: "Paid on the 1st of each month".
 */
function sxp_bill_day_words( $day ) {
	$day = max( 1, min( 31, (int) $day ) );
	return 'Paid on the ' . sxp_bill_nth( $day ) . ' of each month' . ( $day > 28 ? ', or on the last day of a shorter month' : '' );
}

/**
 * An amount in cents as the pages write money: "R500", or "R12.50" when there are cents.
 */
function sxp_bill_money( $cents ) {
	$cents = (int) $cents;
	return 'R' . ( 0 === $cents % 100 ? (string) intdiv( $cents, 100 ) : number_format( $cents / 100, 2, '.', '' ) );
}

// ---------- A locked note (the saved card's Paystack code) ----------

/**
 * Locks a short text with the key the site's files are locked with (inc/files.php). '' when it cannot.
 */
function sxp_secret_lock( $text ) {
	$key = sxp_file_key();
	if ( '' === $key || '' === (string) $text ) {
		return '';
	}
	$nonce = random_bytes( SODIUM_CRYPTO_SECRETBOX_NONCEBYTES );
	// phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode -- locked bytes kept as text.
	return base64_encode( $nonce . sodium_crypto_secretbox( (string) $text, $nonce, $key ) );
}

/**
 * Opens a text locked by sxp_secret_lock(). '' when it is not one, or was locked with another key.
 */
function sxp_secret_open( $kept ) {
	$key = sxp_file_key();
	// phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode
	$raw = is_string( $kept ) && '' !== $kept ? base64_decode( $kept, true ) : false;
	if ( '' === $key || ! is_string( $raw ) || strlen( $raw ) <= SODIUM_CRYPTO_SECRETBOX_NONCEBYTES ) {
		return '';
	}
	$text = sodium_crypto_secretbox_open( substr( $raw, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES ), substr( $raw, 0, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES ), $key );
	return is_string( $text ) ? $text : '';
}

// ---------- The records ----------

/**
 * A subscription's details. Each is saved as a hidden field of the post, named _sxp_<name>.
 *   state: running, or ended (with the date in 'ended').
 *   learner, holder: account numbers. holder is whoever pays: only they change the package or cancel.
 *   price: the monthly price in rand. day: the billing day, 1 to 31.
 *   next: the billing date of the first billing month that is not paid yet. paid_until: the last day paid for.
 *   paid_level: the monthly price paid for in the billing month under way (a month's payment and any once-off
 *     for a bigger package), so that going back up to it in the same month costs nothing more.
 *   cancelled, ended: the moment it was cancelled, the date it ended ('' when not).
 *   stopped: 1 when staff ended it in WP Admin; it cannot be resumed then.
 *   auth: the saved card's Paystack code, locked. card_email: the email Paystack knows that card by.
 *   billed: the billing date the newest month's payment was made for, with the moment, as 2027-02-17@1802345678.
 *   warned, closed_told: the billing date for which the "payment failed" and "classes closed" emails went out.
 *   pick: the answer to "When would you like to be charged?" that set the billing day (16, 26 or 1), or
 *   nothing when the billing day is the day the package was bought or was moved by a late payment.
 *   part: how many days the payment for the billing date in 'next' covers when that is not a whole month: the
 *   second payment after a charge day was chosen (sxp_bill_first_terms(), inc/billing-do.php). Nothing otherwise.
 */
function sxp_sub_fields() {
	return array( 'state', 'order', 'registration', 'learner', 'holder', 'year', 'curric', 'grade', 'subjects', 'price', 'day', 'next', 'paid_until', 'paid_level', 'cancelled', 'ended', 'stopped', 'auth', 'card_brand', 'card_last4', 'card_exp', 'card_email', 'billed', 'warned', 'closed_told', 'pick', 'part' );
}

/**
 * A payment's details.
 *   kind: month, change (the once-off for a bigger package) or card (the amount that checks a new card).
 *   what: its name in the list, "February 2027" or "Change to CAPS 3 Subjects".
 *   period: for a month, the billing date it is for. cents: the amount.
 *   status: pending (a try is under way, or its outcome is not known), paid, failed or dropped (no longer owed).
 *   due: the date it fell due. tried: every Paystack reference tried, with commas. open: the tries whose outcome
 *   is not final yet. reference: the one that paid. paid_at: when, in South Africa, as 2027-02-17 09:15.
 *   card: the card it was paid with, "Visa ending 4521". tries: how many times the saved card was tried.
 *   change: for a change, the new subjects with upright bars. resume: 1 for the month that resumes a
 *   subscription whose paid days ran out. refunded: for a card check, how the refund went.
 *   extra: a second Paystack reference that was paid for the same payment, for staff to refund.
 *   until: for a first payment priced for a chosen charge day, the first billing date after it (the payment
 *   covers 'period' to the day before). fee: the late payment fee that is part of 'cents', in cents.
 *   amounts: the amount each try was made for, as reference:cents with commas.
 *   applied: 1 once everything that follows from the payment has been done (dates, classes, emails).
 *   watch: 1 while the hourly run still has to look at it (a try is open, or it is paid and not followed through).
 */
function sxp_payment_fields() {
	return array( 'sub', 'order', 'kind', 'what', 'period', 'cents', 'status', 'due', 'paid_at', 'tried', 'open', 'reference', 'card', 'tries', 'last_try', 'change', 'resume', 'refunded', 'extra', 'applied', 'watch', 'until', 'fee', 'amounts' );
}

add_action(
	'init',
	function () {
		// A family's subscriptions and payments are a Payments VA's and a director's; deleting one is a director's (inc/va.php).
		$only_admins = sxp_va_record_caps( 'sxp_payments' );
		$kinds       = array(
			'sxp_sub'     => array( 'Subscriptions', 'Subscription', 'No subscriptions yet.' ),
			'sxp_payment' => array( 'Package Payments', 'Package Payment', 'No package payments yet.' ),
		);
		foreach ( $kinds as $type => $names ) {
			register_post_type(
				$type,
				array(
					'labels'              => array(
						'name'          => $names[0],
						'singular_name' => $names[1],
						'edit_item'     => $names[1],
						'search_items'  => 'Search ' . $names[0],
						'not_found'     => $names[2],
						'all_items'     => $names[0],
					),
					'public'              => false,
					'show_ui'             => true,
					'show_in_menu'        => 'edit.php?post_type=sxp_registration',
					'show_in_rest'        => false,
					'exclude_from_search' => true,
					'publicly_queryable'  => false,
					'has_archive'         => false,
					'rewrite'             => false,
					'query_var'           => false,
					'supports'            => array( 'title' ),
					// Only administrators see them, and nobody adds one by hand: they come from payments.
					'capabilities'        => array_merge( $only_admins, array( 'create_posts' => 'do_not_allow' ) ),
					'map_meta_cap'        => false,
				)
			);
		}
	}
);

/**
 * Saves a new record of one kind and returns its number, or 0.
 */
function sxp_bill_record_create( $type, $title, $fields, $data ) {
	$id = wp_insert_post(
		array(
			'post_type'      => $type,
			'post_status'    => 'private',
			'post_title'     => $title,
			'post_content'   => '',
			'comment_status' => 'closed',
			'ping_status'    => 'closed',
		)
	);
	if ( ! $id || is_wp_error( $id ) ) {
		return 0;
	}
	sxp_bill_record_set( $id, $fields, $data );
	return (int) $id;
}

/**
 * Changes some of a record's details.
 */
function sxp_bill_record_set( $id, $fields, $data ) {
	foreach ( $fields as $field ) {
		if ( array_key_exists( $field, $data ) ) {
			update_post_meta( $id, '_sxp_' . $field, wp_slash( (string) $data[ $field ] ) );
		}
	}
}

/**
 * A record's details, or null.
 */
function sxp_bill_record_get( $type, $id, $fields ) {
	$id = (int) $id;
	if ( ! $id || $type !== get_post_type( $id ) ) {
		return null;
	}
	$record = array( 'id' => $id );
	foreach ( $fields as $field ) {
		$record[ $field ] = (string) get_post_meta( $id, '_sxp_' . $field, true );
	}
	return $record;
}

/**
 * The numbers of the records of one kind with one exact detail, oldest first.
 */
function sxp_bill_record_find( $type, $field, $value ) {
	$ids = get_posts(
		array(
			'post_type'        => $type,
			'post_status'      => 'private',
			'meta_key'         => '_sxp_' . $field, // phpcs:ignore WordPress.DB.SlowDBQuery -- looked up by one exact value.
			'meta_value'       => (string) $value, // phpcs:ignore WordPress.DB.SlowDBQuery
			'posts_per_page'   => -1,
			'orderby'          => 'ID',
			'order'            => 'ASC',
			'fields'           => 'ids',
			'no_found_rows'    => true,
			'suppress_filters' => true,
		)
	);
	return array_map( 'intval', is_array( $ids ) ? $ids : array() );
}

function sxp_sub_create( $data ) {
	return sxp_bill_record_create( 'sxp_sub', (string) ( $data['title'] ?? 'Subscription' ), sxp_sub_fields(), $data );
}

function sxp_sub_set( $id, $data ) {
	sxp_bill_record_set( $id, sxp_sub_fields(), $data );
}

/**
 * A subscription's details, or null. 'subject_list' is the subjects as a list; 'card' is the saved card's name,
 * "Visa ending 4521", or '' when no card is saved.
 */
function sxp_sub_get( $id ) {
	$record = sxp_bill_record_get( 'sxp_sub', $id, sxp_sub_fields() );
	if ( ! $record ) {
		return null;
	}
	$record['subject_list'] = '' === $record['subjects'] ? array() : explode( '|', $record['subjects'] );
	$record['card']         = '' !== $record['auth'] && '' !== $record['card_last4'] ? sxp_card_name( $record['card_brand'], $record['card_last4'] ) : '';
	return $record;
}

function sxp_payment_create( $data ) {
	return sxp_bill_record_create( 'sxp_payment', (string) ( $data['what'] ?? 'Payment' ), sxp_payment_fields(), $data );
}

function sxp_payment_set( $id, $data ) {
	sxp_bill_record_set( $id, sxp_payment_fields(), $data );
}

function sxp_payment_get( $id ) {
	return sxp_bill_record_get( 'sxp_payment', $id, sxp_payment_fields() );
}

/**
 * A subscription's payments, oldest first.
 */
function sxp_sub_payments( $sub_id ) {
	return array_values( array_filter( array_map( 'sxp_payment_get', sxp_bill_record_find( 'sxp_payment', 'sub', (int) $sub_id ) ) ) );
}

/**
 * A card as the pages name it: "Visa ending 4521".
 */
function sxp_card_name( $brand, $last4 ) {
	$brand = trim( (string) $brand );
	return ( '' !== $brand ? ucwords( strtolower( $brand ) ) : 'Card' ) . ' ending ' . preg_replace( '/\D/', '', (string) $last4 );
}

/**
 * A payment's reference on its receipt: SXP, the year and month it was paid in, and the payment's own number.
 */
function sxp_payment_number( $payment ) {
	$date = sxp_bill_is_date( substr( $payment['paid_at'], 0, 10 ) ) ? substr( $payment['paid_at'], 0, 10 ) : $payment['due'];
	return 'SXP-' . substr( $date, 2, 2 ) . substr( $date, 5, 2 ) . '-' . str_pad( (string) (int) $payment['id'], 4, '0', STR_PAD_LEFT );
}

/**
 * The subscription of a learner for the year: the one still running, or else the newest. Null when none.
 */
function sxp_sub_of_learner( $learner_id ) {
	$learner_id = (int) $learner_id;
	if ( ! $learner_id ) {
		return null;
	}
	$found = null;
	foreach ( sxp_bill_record_find( 'sxp_sub', 'learner', $learner_id ) as $id ) {
		$sub = sxp_sub_get( $id );
		if ( $sub && ( ! $found || '' === $sub['ended'] || '' !== $found['ended'] ) ) {
			$found = $sub;
		}
	}
	return $found;
}

/**
 * The subscription a person's dashboard shows: a parent's learner's, or their own.
 */
function sxp_sub_of_viewer( $user_id ) {
	$user_id = (int) $user_id;
	if ( function_exists( 'sxp_is_parent' ) && sxp_is_parent( $user_id ) ) {
		return sxp_sub_of_learner( sxp_parent_child( $user_id ) );
	}
	return sxp_sub_of_learner( $user_id );
}

// ---------- Where a subscription stands ----------

/**
 * The month's payment that is not settled yet: the payment for the billing date in 'next'. Null when that
 * month's payment has not been made yet (it is not due), which is the case while everything is paid.
 */
function sxp_sub_due_payment( $sub, $payments = null ) {
	$payments = null === $payments ? sxp_sub_payments( $sub['id'] ) : $payments;
	foreach ( array_reverse( $payments ) as $payment ) {
		if ( 'month' === $payment['kind'] && $payment['period'] === $sub['next'] && in_array( $payment['status'], array( 'pending', 'failed' ), true ) ) {
			return $payment;
		}
	}
	return null;
}

/**
 * A monthly price for a number of days, in rand: the price divided by 30 for each day (the Cancellation
 * Policy's own sum, 3.3), to the nearest rand and never less than R1.
 */
function sxp_bill_part_rand( $price, $days ) {
	return max( 1, (int) round( (int) $price * (int) $days / 30 ) );
}

/**
 * How many days the payment for the billing date in 'next' covers when it is not a whole month: 1 to 29 for
 * the second payment after a charge day was chosen on the plan form, and 0 for a whole month.
 */
function sxp_sub_part_days( $sub ) {
	$days = (int) ( $sub['part'] ?? 0 );
	return ( $days >= 1 && $days <= 29 ) ? $days : 0;
}

/**
 * The first and the last day the payment for 'next' covers when it is less than a month: from the day after
 * the paid days end, to the day before the billing date a month on. Null for a whole month.
 *
 * @return string[]|null
 */
function sxp_sub_part_span( $sub ) {
	if ( ! sxp_sub_part_days( $sub ) ) {
		return null;
	}
	return array( sxp_bill_add_days( $sub['paid_until'], 1 ), sxp_bill_add_days( sxp_bill_after( $sub['next'], (int) $sub['day'] ), -1 ) );
}

/**
 * The amount of the payment for the billing date in 'next', in cents: the monthly price, or the price of the
 * days it covers when it is the second payment after a charge day was chosen.
 *
 * @param int|null $price A monthly price in rand to work it out at: the subscription's own when none is given.
 */
function sxp_sub_next_cents( $sub, $price = null ) {
	$price = null === $price ? (int) $sub['price'] : (int) $price;
	$days  = sxp_sub_part_days( $sub );
	return 100 * ( $days ? sxp_bill_part_rand( $price, $days ) : $price );
}

/**
 * Has the year's last payment been taken? True when the next billing date is after 30 November.
 */
function sxp_sub_is_last_month( $sub ) {
	return $sub['next'] > sxp_billing_last_date( $sub['year'] );
}

/**
 * The last day classes stay open while a month is unpaid: the billing date and the days of grace after it.
 */
function sxp_sub_grace_end( $sub ) {
	return sxp_bill_add_days( $sub['next'], sxp_billing_grace_days() - 1 );
}

/**
 * The last day classes are open while the payment for 'next' is unpaid: the last day of grace, or the last
 * day that is paid for when that is later (the second payment after a charge day was chosen falls due while
 * the first payment's 30 days are still running).
 */
function sxp_sub_open_until( $sub ) {
	return max( sxp_sub_grace_end( $sub ), (string) $sub['paid_until'] );
}

/**
 * Are the learner's classes open today?
 * Yes while the day is paid for. Yes for the days of grace after a billing date, unless the subscription was
 * cancelled. No once it has ended.
 */
function sxp_sub_is_open( $sub, $today = null ) {
	$today = null === $today ? sxp_bill_today() : $today;
	if ( '' !== $sub['ended'] ) {
		return false;
	}
	if ( $sub['paid_until'] >= $today ) {
		return true;
	}
	return '' === $sub['cancelled'] && ! sxp_sub_is_last_month( $sub ) && $today <= sxp_sub_grace_end( $sub );
}

/**
 * The package's name for a number of subjects: "CAPS 2 Subjects".
 */
function sxp_sub_plan_name( $curric, $count ) {
	$label = function_exists( 'sxp_curric_label' ) ? sxp_curric_label( $curric ) : strtoupper( $curric );
	return $label . ' ' . (int) $count . ( 1 === (int) $count ? ' Subject' : ' Subjects' );
}

/**
 * The package for a curriculum and a number of subjects, or null: sxp_sub_plan( 'caps', 3 ).
 */
function sxp_sub_plan( $curric, $count ) {
	return function_exists( 'sxp_plan' ) ? sxp_plan( strtolower( (string) $curric ) . '-' . (int) $count ) : null;
}

/**
 * The monthly price a subscription would pay for a number of subjects, in rand, or 0 when there is no such package.
 * While the number of subjects stays the same it is the subscription's own price: a family keeps the price they
 * started on when a director changes a price (owner, 23 Dec), and a swap of one subject for another does not
 * move them to the new price. Any other number of subjects is at that package's price as it is today.
 */
function sxp_sub_price_for( $sub, $count ) {
	$plan = sxp_sub_plan( $sub['curric'], $count );
	if ( ! $plan ) {
		return 0;
	}
	if ( (int) $count === count( $sub['subject_list'] ) && (int) $sub['price'] > 0 ) {
		return (int) $sub['price'];
	}
	return (int) $plan['price'];
}

/**
 * The subjects a subscription can choose from (its curriculum and grade), and the most it can hold.
 *
 * @return array( string[] subjects, int most )
 */
function sxp_sub_options( $sub ) {
	$catalogue = function_exists( 'sxp_catalogue' ) ? sxp_catalogue() : array();
	$subjects  = $catalogue[ $sub['curric'] ]['grades'][ (int) $sub['grade'] ] ?? array();
	$most      = 0;
	foreach ( ( function_exists( 'sxp_plans' ) ? sxp_plans() : array() )[ $sub['curric'] ] ?? array() as $plan ) {
		$most = max( $most, (int) $plan['subjects'] );
	}
	return array( $subjects, min( $most, count( $subjects ) ) );
}

/**
 * Everything a page shows about a subscription, worked out for one person looking at it.
 *
 * @param array $sub       From sxp_sub_get().
 * @param int   $viewer_id The person looking: the account holder may change things, anyone else only reads.
 * @return array pay is 'paid', 'pending' or 'failed': where the month's payment stands.
 */
function sxp_sub_view( $sub, $viewer_id ) {
	$payments = sxp_sub_payments( $sub['id'] );
	$due      = sxp_sub_due_payment( $sub, $payments );
	$today    = sxp_bill_today();
	$learner  = get_userdata( (int) $sub['learner'] );
	$holder   = get_userdata( (int) $sub['holder'] );
	$count    = count( $sub['subject_list'] );
	$ended    = '' !== $sub['ended'];
	// A subscription that ran out at the year's end reads as cancelled, with nothing to resume.
	$cancelled = '' !== $sub['cancelled'] || $ended;
	$pay       = $due ? $due['status'] : 'paid';

	// The month the notice and the lines speak of: the unpaid one, or else the last month paid.
	$latest = null;
	foreach ( $payments as $payment ) {
		if ( 'month' === $payment['kind'] && 'paid' === $payment['status'] ) {
			$latest = $payment;
		}
	}
	$month_of = $due ? $due : $latest;

	$rows = array();
	foreach ( array_reverse( $payments ) as $payment ) {
		if ( 'card' === $payment['kind'] || 'dropped' === $payment['status'] || ( 'paid' !== $payment['status'] && ( ! $due || $payment['id'] !== $due['id'] ) ) ) {
			continue;
		}
		$rows[] = array(
			'id'     => $payment['id'],
			'date'   => 'paid' === $payment['status'] && sxp_bill_is_date( substr( $payment['paid_at'], 0, 10 ) ) ? substr( $payment['paid_at'], 0, 10 ) : $payment['due'],
			'what'   => $payment['what'],
			'cents'  => (int) $payment['cents'],
			'fee'    => (int) $payment['fee'],
			'status' => $payment['status'],
			'kind'   => $payment['kind'],
			'card'   => $payment['card'],
			'number' => sxp_payment_number( $payment ),
		);
	}
	// The registration fee, once it is paid online or staff have confirmed it.
	$registration = function_exists( 'sxp_registration_get' ) ? sxp_registration_get( (int) $sub['registration'] ) : null;
	if ( $registration && in_array( $registration['status'], array( 'paid', 'confirmed' ), true ) ) {
		$fee_day = sxp_bill_is_date( substr( $registration['paid_at'], 0, 10 ) ) ? substr( $registration['paid_at'], 0, 10 ) : (string) get_post_time( 'Y-m-d', false, (int) $registration['id'] );
		$rows[]  = array(
			'id'     => 0,
			'date'   => $fee_day,
			'what'   => 'Registration fee',
			'cents'  => 100 * sxp_registration_fee_rand( $registration ),
			'fee'    => 0,
			'status' => 'paid',
			'kind'   => 'fee',
			'card'   => 'paid' === $registration['status'] ? '' : 'EFT',
			'number' => function_exists( 'sxp_code_looks_right' ) && sxp_code_looks_right( $registration['code'] ) ? $registration['code'] : '',
		);
	}

	$viewer_is_parent = function_exists( 'sxp_is_parent' ) && sxp_is_parent( (int) $viewer_id );
	return array(
		'sub'          => $sub,
		'can_manage'   => (int) $viewer_id === (int) $sub['holder'],
		'is_parent'    => $viewer_is_parent,
		'learner_name' => $learner ? (string) $learner->display_name : '',
		'learner_first' => $learner ? ( '' !== trim( (string) $learner->first_name ) ? trim( (string) $learner->first_name ) : (string) $learner->display_name ) : '',
		'holder_name'  => $holder ? (string) $holder->display_name : '',
		'plan_name'    => sxp_sub_plan_name( $sub['curric'], $count ),
		'price'        => (int) $sub['price'],
		'subjects'     => $sub['subject_list'],
		'cancelled'    => $cancelled,
		'ended'        => $ended,
		// A subscription that ended with the year, whose year is over, or that staff ended, cannot be resumed.
		'can_resume'   => $cancelled && '1' !== $sub['stopped'] && $today <= sxp_billing_last_date( $sub['year'] ),
		// Resuming after the paid days ran out takes a month's payment at once.
		'resume_pays'  => $cancelled && ! $due && $sub['paid_until'] < $today,
		'pay'          => $pay,
		'due'          => $month_of ? array(
			'id'    => (int) $month_of['id'],
			'date'  => $month_of['due'],
			'what'  => $month_of['what'],
			'month' => sxp_bill_month_name( $month_of ),
			'cents' => (int) $month_of['cents'],
			// The late payment fee that is part of the amount, in cents.
			'fee'   => (int) $month_of['fee'],
		) : null,
		'next'         => $sub['next'],
		// What the payment on that date is: the monthly price, or less for the second payment after a charge day was chosen.
		'next_cents'   => sxp_sub_next_cents( $sub ),
		'part'         => sxp_sub_part_days( $sub ),
		'period_end'   => $sub['paid_until'],
		'last_month'   => sxp_sub_is_last_month( $sub ),
		'grace_end'    => sxp_sub_grace_end( $sub ),
		'open_until'   => sxp_sub_open_until( $sub ),
		'open'         => sxp_sub_is_open( $sub, $today ),
		'card'         => $sub['card'],
		'card_last4'   => '' !== $sub['card'] ? $sub['card_last4'] : '',
		'day'          => (int) $sub['day'],
		'rows'         => $rows,
	);
}

/**
 * What a change of subjects would cost, and when. Nothing is changed here.
 *
 * The owner's rule (8 Dec): a bigger package is paid for at once, the difference between the two monthly
 * prices, as a once-off; the billing date does not move and the next monthly payment is at the new price.
 * A smaller package or a swap happens the same day and costs nothing; a lower price starts with the next
 * payment. While the month is unpaid there is no once-off: the month's payment becomes the new price.
 *
 * @param array    $view     From sxp_sub_view().
 * @param string[] $subjects The subjects wanted.
 * @return array ok, error (a line for the person), subjects (in the grade's order), count, plan_name, price,
 *               once (rand to pay now), next_rand (the payment for the next billing date at the new price),
 *               due_becomes (rand, or null when the month's payment is left alone), same.
 */
function sxp_sub_change_quote( $view, $subjects ) {
	$sub                  = $view['sub'];
	list( $offer, $most ) = sxp_sub_options( $sub );
	$wanted               = array_values( array_intersect( $offer, array_map( 'strval', (array) $subjects ) ) );
	$count                = count( $wanted );
	$quote                = array(
		'ok'          => false,
		'error'       => '',
		'subjects'    => $wanted,
		'count'       => $count,
		'plan_name'   => sxp_sub_plan_name( $sub['curric'], $count ),
		'price'       => 0,
		'once'        => 0,
		'next_rand'   => 0,
		'due_becomes' => null,
		'same'        => $wanted === array_values( array_intersect( $offer, $sub['subject_list'] ) ),
	);
	$plan                 = $count ? sxp_sub_plan( $sub['curric'], $count ) : null;
	if ( ! $count || count( array_unique( (array) $subjects ) ) !== $count ) {
		$quote['error'] = 'Choose at least 1 subject.';
		return $quote;
	}
	if ( $count > $most || ! $plan ) {
		$quote['error'] = 'Choose up to ' . sxp_subject_words( $most ) . '.';
		return $quote;
	}
	$quote['price'] = sxp_sub_price_for( $sub, $count );
	// The payment for the next billing date at the new price: less than the price when it covers only some days.
	$quote['next_rand'] = intdiv( sxp_sub_next_cents( $sub, $quote['price'] ), 100 );
	if ( 'paid' === $view['pay'] ) {
		$quote['once'] = max( $quote['price'] - max( (int) $sub['paid_level'], 0 ), 0 );
	} elseif ( 'failed' === $view['pay'] ) {
		$quote['due_becomes'] = $quote['next_rand'];
	}
	$quote['ok'] = ! $quote['same'];
	return $quote;
}
