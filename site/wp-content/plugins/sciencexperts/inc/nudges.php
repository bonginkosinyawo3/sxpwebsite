<?php
/**
 * Nudges: the emails that keep people moving when nothing else would.
 *
 * The owner asked on 22 Dec 2026 to close the gaps in each person's way through the site ("Mitigate or close
 * these gaps as carefully as you can"). These are the ones where somebody was left waiting with no word:
 *
 * - A family whose registration fee is in and who has no package yet is reminded twice: some days after
 *   registering, and once more a week later. Never a third time.
 * - A package saved at Checkout and not paid for is reminded once, a day later.
 * - A family that paid by EFT is told when staff confirm the payment (the save is in registrations.php).
 * - A demo video's review: the Subject Advisor is reminded the day before it is due and when it is late, and
 *   staff are told when it is late.
 *
 * One run an hour does the reminders, in the daytime only, and each record notes what it was sent, so nobody
 * is reminded twice. How many days each waits is in sxp_nudge_rules(). All of it is Proposed.
 */

defined( 'ABSPATH' ) || exit;

/**
 * The numbers the reminders go by.
 */
function sxp_nudge_rules() {
	return array(
		// days after registering before the first reminder to choose a package
		'first'    => 3,
		// days after the first reminder before the second, which is the last
		'second'   => 7,
		// days a package waits at Checkout before its one reminder
		'checkout' => 1,
		// days between two reminders to one family, whichever kind they are
		'gap'      => 3,
		// a registration or an order older than this many days is left alone
		'window'   => 60,
		// the most emails one run sends
		'most'     => 40,
	);
}

/**
 * Can a package be bought on the website today, for this year? Packages are on sale, package payments are
 * switched on, and the year's last billing date has not passed. While it cannot, nobody is reminded to.
 */
function sxp_nudge_may_sell( $year ) {
	if ( ! function_exists( 'sxp_fact' ) || ! function_exists( 'sxp_on_sale' ) || ! function_exists( 'sxp_checkout_ready' ) ) {
		return false;
	}
	return (string) sxp_fact( 'year' ) === (string) $year && sxp_on_sale() && sxp_checkout_ready() && sxp_bill_today() <= sxp_billing_last_date( $year );
}

/**
 * The moment a registration or an order was made, in seconds. It is noted on the record since 22 Dec; an
 * older one goes by the moment WordPress kept. 0 when neither is known.
 */
function sxp_nudge_made( $record ) {
	$at = (int) ( $record['made_at'] ?? 0 );
	return $at ? $at : (int) get_post_timestamp( (int) $record['id'] );
}

/**
 * Where a registration's package stands: 'paid' when one of its orders is paid, 'account' when the learner's
 * email has an account already (a family set up by hand), else ''. 'open' is the newest order still waiting
 * for its payment, or null.
 *
 * @return array( string, array|null )
 */
function sxp_registration_package( $record ) {
	$open = null;
	foreach ( sxp_bill_record_find( 'sxp_order', 'registration', (int) $record['id'] ) as $id ) {
		$order = sxp_order_get( (int) $id );
		if ( ! $order ) {
			continue;
		}
		if ( 'paid' === $order['status'] ) {
			return array( 'paid', null );
		}
		if ( 'awaiting_payment' === $order['status'] && ( ! $open || (int) $order['id'] > (int) $open['id'] ) ) {
			$open = $order;
		}
	}
	if ( '' !== $record['learner_email'] && get_user_by( 'email', $record['learner_email'] ) ) {
		return array( 'account', null );
	}
	return array( '', $open );
}

/**
 * The registrations of the year whose fee is in (paid online, a proof sent, or confirmed) and that have no paid
 * package on the website, newest first. For the list in WP Admin and for what waits on an administrator's Home.
 * A registration with a package carries a mark (_sxp_package: 1 when it was paid for on the website, "account"
 * when the learner's email had an account already), so it is looked up once.
 *
 * @return int[] Their numbers.
 */
function sxp_registrations_without_package() {
	$ids = get_posts(
		array(
			'post_type'        => 'sxp_registration',
			'post_status'      => 'private',
			'posts_per_page'   => 500,
			'fields'           => 'ids',
			'no_found_rows'    => true,
			'suppress_filters' => true,
			'meta_query'       => array( // phpcs:ignore WordPress.DB.SlowDBQuery -- staff's own list.
				array(
					'key'     => '_sxp_status',
					'value'   => array( 'proof_uploaded', 'paid', 'confirmed' ),
					'compare' => 'IN',
				),
			),
		)
	);
	$year  = function_exists( 'sxp_fact' ) ? (string) sxp_fact( 'year' ) : '';
	$found = array();
	foreach ( (array) $ids as $id ) {
		if ( '' !== (string) get_post_meta( (int) $id, '_sxp_package', true ) ) {
			continue;
		}
		if ( '' !== $year && (string) get_post_meta( (int) $id, '_sxp_year', true ) !== $year ) {
			continue;
		}
		// A package paid before this mark was kept, or a family set up by hand: marked now, and looked up no more.
		$record        = sxp_registration_get( (int) $id );
		list( $where ) = $record ? sxp_registration_package( $record ) : array( '' );
		if ( '' !== $where ) {
			update_post_meta( (int) $id, '_sxp_package', 'paid' === $where ? '1' : 'account' );
			continue;
		}
		$found[] = (int) $id;
	}
	return $found;
}

// ---------- The emails ----------

/**
 * "Hello Nomsa Nkosi and Thabo," as the "You are registered" email greets a family; "Hello," for a record that
 * has no names (someone from the previous website who only gave an email).
 */
function sxp_nudge_hello( $record ) {
	$names = array_filter( array( trim( (string) $record['parent_name'] ), trim( (string) $record['learner_first'] ) ) );
	return $names ? 'Hello ' . implode( ' and ', $names ) . ',' : 'Hello,';
}

/**
 * The last lines of a reminder: how to stop it, then the usual foot.
 */
function sxp_nudge_foot() {
	$phone = function_exists( 'sxp_fact' ) ? sxp_fact( 'phone' ) : '';
	return array(
		'',
		'If you have arranged this with us already, or would rather not be reminded, reply to this email and we will stop.',
		'',
		'If you have a question, WhatsApp us on ' . $phone . '.',
		'',
		'ScienceXperts eTutoring',
	);
}

/**
 * The reminder to a family that is registered and has no package yet.
 *
 * @param array      $record The registration.
 * @param array|null $open   Their package waiting at Checkout, when there is one.
 * @param bool       $last   Is this the second reminder, the last one?
 * @return bool Was there anyone to send it to?
 */
function sxp_mail_choose_package( $record, $open, $last ) {
	$to = array_values( array_unique( array_filter( array( $record['parent_email'], $record['learner_email'] ), 'is_email' ) ) );
	if ( ! $to ) {
		return false;
	}
	$learner = trim( $record['learner_first'] . ' ' . $record['learner_last'] );
	$year    = $record['year'];
	$lines   = array(
		sxp_nudge_hello( $record ),
		'',
		( '' !== $learner ? $learner . ' is' : 'You are' ) . " registered for $year at ScienceXperts eTutoring, and no package has been paid for yet. Classes open as soon as the first month is paid.",
		'',
	);
	if ( $open ) {
		$lines[] = 'The package you chose is saved. Pay for it here:';
		$lines[] = sxp_page_url( 'checkout', array( 'o' => $open['token'] ) );
	} else {
		$lines[] = 'Choose your package and subjects here, with the email you registered with:';
		$lines[] = sxp_page_url( 'packages' );
	}
	if ( $last ) {
		$lines[] = '';
		$lines[] = 'This is our last reminder.';
	}
	wp_mail( $to, $last ? "A last reminder to choose your $year package" : "Your next step: choose your $year package", implode( "\n", array_merge( $lines, sxp_nudge_foot() ) ) );
	return true;
}

/**
 * The reminder for a package that was saved at Checkout and not paid for, to the person who filled in the form.
 *
 * @return bool Was there anyone to send it to?
 */
function sxp_mail_package_waiting( $order ) {
	list( $name, $email ) = sxp_order_holder( $order );
	if ( ! is_email( $email ) ) {
		return false;
	}
	$first = (string) strtok( trim( (string) $name ), ' ' );
	$whose = 'parent' === $order['who'] && '' !== $order['learner_first'] ? ' for ' . $order['learner_first'] : '';
	$lines = array_merge(
		array(
			'' !== $first ? 'Hello ' . $first . ',' : 'Hello,',
			'',
			'You chose a package' . $whose . ' at ScienceXperts eTutoring and it has not been paid for yet:',
			'',
		),
		array(
			'Package: ' . sxp_sub_plan_name( $order['curric'], count( $order['subject_list'] ) ) . ', ' . sxp_price_words( $order['price'] ),
			( function_exists( 'sxp_curric_label' ) ? sxp_curric_label( $order['curric'] ) : strtoupper( $order['curric'] ) ) . ' Grade ' . (int) $order['grade'] . ': ' . sxp_mail_list( $order['subject_list'] ),
			'',
			'Pay the first month here and the classes open at once:',
			sxp_page_url( 'checkout', array( 'o' => $order['token'] ) ),
			'',
			'To change the package or the subjects, press Back on that page.',
		)
	);
	wp_mail( $email, 'Your ScienceXperts package is waiting for payment', implode( "\n", array_merge( $lines, sxp_nudge_foot() ) ) );
	return true;
}

/**
 * Staff confirmed a registration fee paid by EFT: the family hears that it is settled. Sent once, from the
 * registration's screen (registrations.php).
 *
 * @param bool $had_proof Was there a Proof of Payment to check? Without one, staff found the payment themselves.
 */
function sxp_mail_fee_confirmed( $record, $had_proof = true ) {
	$to = array_values( array_unique( array_filter( array( $record['parent_email'], $record['learner_email'] ), 'is_email' ) ) );
	if ( ! $to ) {
		return false;
	}
	$learner       = trim( $record['learner_first'] . ' ' . $record['learner_last'] );
	$year          = $record['year'];
	list( $where ) = sxp_registration_package( $record );
	$lines         = array(
		sxp_nudge_hello( $record ),
		'',
		( $had_proof ? 'We have checked your Proof of Payment against our account: ' : 'We have found your payment in our account: ' ) . ( '' !== $learner ? $learner . "'s" : 'your' ) . " registration fee for $year is confirmed. Thank you.",
	);
	if ( '' === $where ) {
		$lines[] = '';
		$lines[] = 'Next, choose your package: ' . sxp_page_url( 'packages' );
	}
	$phone = function_exists( 'sxp_fact' ) ? sxp_fact( 'phone' ) : '';
	wp_mail( $to, 'Your registration fee is confirmed', implode( "\n", array_merge( $lines, array( '', 'If you have a question, WhatsApp us on ' . $phone . '.', '', 'ScienceXperts eTutoring' ) ) ) );
	return true;
}

/**
 * A demo video's review is due tomorrow, or is late: to the subject's Subject Advisors, or to staff when the
 * subject has none. A late one is also sent to staff, who can fill in the review themselves.
 *
 * @param string $what soon or late.
 */
function sxp_mail_review_due( $record, $what ) {
	$subject  = sxp_application_subject( $record );
	$advisors = array();
	foreach ( sxp_demo_advisors( $subject ) as $advisor ) {
		if ( is_email( $advisor->user_email ) ) {
			$advisors[] = $advisor->user_email;
		}
	}
	$about = $record['full_name'] . ', ' . $record['job_title'];
	$due   = sxp_demo_when( sxp_demo_due( $record ), false );
	$top   = 'late' === $what
		? 'The review of this demo video is late. It was due on ' . $due . '.'
		: 'The review of this demo video is due tomorrow, ' . $due . '.';
	$lines = array(
		$top,
		'',
		'Applicant: ' . $record['full_name'] . ', application ' . (int) $record['id'],
		'Position: ' . $record['job_title'],
		'',
	);
	$here  = array( 'Watch the video and fill in the assessment here:', sxp_demo_page_url( $record['id'] ) );
	$title = ( 'late' === $what ? 'Demo video review is late: ' : 'Demo video review due tomorrow: ' ) . $about;
	$staff = sxp_setting( 'notify_email' );
	if ( $advisors ) {
		wp_mail( $advisors, $title, implode( "\n", array_merge( $lines, $here ) ) );
	}
	if ( ( 'late' === $what || ! $advisors ) && is_email( $staff ) ) {
		$more = $advisors
			? array( 'The Subject Advisor for ' . $subject . ' has been reminded. If they cannot do it, an administrator can watch the video and fill in the review here:', sxp_demo_url( $record['id'] ) )
			: array_merge( array( 'No Subject Advisor is set for ' . $subject . ', so this came to you.', '' ), $here );
		wp_mail( $staff, $title, implode( "\n", array_merge( $lines, $more ) ) );
	}
}

// ---------- The hourly run ----------

/**
 * Reminds the families that are registered and have no package. A registration notes how many reminders it
 * has had and when (nudged: "1:<seconds>"), and when any reminder last went to the family (nudge_last).
 *
 * @param int $room How many emails this run may still send.
 * @return int How many were sent.
 */
function sxp_nudge_registrations( $room ) {
	$rules = sxp_nudge_rules();
	$now   = sxp_now()->getTimestamp();
	$sent  = 0;
	foreach ( sxp_registrations_without_package() as $id ) {
		if ( $sent >= $room ) {
			break;
		}
		$record = sxp_registration_get( $id );
		$made   = $record ? sxp_nudge_made( $record ) : 0;
		if ( ! $record || ! $made || $now - $made > $rules['window'] * DAY_IN_SECONDS || ! sxp_nudge_may_sell( $record['year'] ) ) {
			continue;
		}
		$had  = explode( ':', (string) $record['nudged'], 2 );
		$done = (int) $had[0];
		$when = (int) ( $had[1] ?? 0 );
		if ( $done >= 2 || ( 0 === $done && $now - $made < $rules['first'] * DAY_IN_SECONDS ) || ( 1 === $done && $now - $when < $rules['second'] * DAY_IN_SECONDS ) ) {
			continue;
		}
		if ( $now - (int) $record['nudge_last'] < $rules['gap'] * DAY_IN_SECONDS ) {
			continue;
		}
		list( , $open ) = sxp_registration_package( $record );
		// Noted before the email goes, so a run that stops halfway does not send it twice.
		sxp_registration_set(
			$id,
			array(
				'nudged'     => ( $done + 1 ) . ':' . $now,
				'nudge_last' => (string) $now,
			)
		);
		if ( sxp_mail_choose_package( $record, $open, 1 === $done ) ) {
			++$sent;
		}
	}
	return $sent;
}

/**
 * Reminds, once, the person whose package has waited at Checkout for a day. Only the newest order of a
 * registration counts, and not when the family was reminded of anything in the last few days.
 *
 * @param int $room How many emails this run may still send.
 * @return int How many were sent.
 */
function sxp_nudge_orders( $room ) {
	$rules = sxp_nudge_rules();
	$now   = sxp_now()->getTimestamp();
	$sent  = 0;
	$seen  = array();
	$ids   = sxp_bill_record_find( 'sxp_order', 'status', 'awaiting_payment' );
	rsort( $ids );
	foreach ( $ids as $id ) {
		if ( $sent >= $room ) {
			break;
		}
		$order = sxp_order_get( (int) $id );
		$from  = $order ? (int) $order['registration'] : 0;
		if ( ! $order || ! $from || isset( $seen[ $from ] ) ) {
			continue;
		}
		$seen[ $from ] = true;
		$made          = sxp_nudge_made( $order );
		if ( '' !== $order['nudged'] || ! $made || $now - $made < $rules['checkout'] * DAY_IN_SECONDS || $now - $made > $rules['window'] * DAY_IN_SECONDS || ! sxp_nudge_may_sell( $order['year'] ) ) {
			continue;
		}
		$record = sxp_registration_get( $from );
		if ( ! $record || $now - (int) $record['nudge_last'] < $rules['gap'] * DAY_IN_SECONDS ) {
			continue;
		}
		list( $where ) = sxp_registration_package( $record );
		sxp_order_set( (int) $id, array( 'nudged' => (string) $now ) );
		if ( '' !== $where ) {
			continue;
		}
		sxp_registration_set( $from, array( 'nudge_last' => (string) $now ) );
		if ( sxp_mail_package_waiting( $order ) ) {
			++$sent;
		}
	}
	return $sent;
}

/**
 * Reminds about demo video reviews: the day before one is due, and once it is late. An application notes which
 * it has had for the video it holds now (review_nudged), so a new video starts afresh.
 *
 * @return int How many reviews somebody was emailed about.
 */
function sxp_nudge_reviews() {
	if ( ! function_exists( 'sxp_demo_state' ) ) {
		return 0;
	}
	$now  = sxp_now()->getTimestamp();
	$sent = 0;
	foreach ( sxp_bill_record_find( 'sxp_application', 'status', 'shortlisted' ) as $id ) {
		$record = sxp_application_get( (int) $id );
		if ( ! $record || ! (int) $record['video_at'] || 'review' !== sxp_demo_state( $record ) ) {
			continue;
		}
		$had  = sxp_application_part( $record, 'review_nudged' );
		$had  = (int) ( $had['video'] ?? 0 ) === (int) $record['video_at'] ? $had : array( 'video' => (int) $record['video_at'] );
		$due  = sxp_demo_due( $record );
		$what = $now > $due ? 'late' : ( $now >= $due - DAY_IN_SECONDS ? 'soon' : '' );
		if ( '' === $what || ! empty( $had[ $what ] ) ) {
			continue;
		}
		$had[ $what ] = $now;
		sxp_application_set( (int) $id, array( 'review_nudged' => $had ) );
		sxp_mail_review_due( $record, $what );
		++$sent;
	}
	return $sent;
}

/**
 * The hourly run: in the daytime only (08:00 to 18:00, South African time), one at a time.
 *
 * @return int How many reminders went out.
 */
function sxp_nudge() {
	$hour = (int) sxp_now()->format( 'G' );
	if ( $hour < 8 || $hour >= 18 || get_transient( 'sxp_nudging' ) ) {
		return 0;
	}
	set_transient( 'sxp_nudging', '1', 10 * MINUTE_IN_SECONDS );
	$most  = (int) sxp_nudge_rules()['most'];
	$sent  = sxp_nudge_orders( $most );
	$sent += sxp_nudge_registrations( max( 0, $most - $sent ) );
	$sent += sxp_nudge_reviews();
	delete_transient( 'sxp_nudging' );
	return $sent;
}
add_action( 'sxp_nudge_run', 'sxp_nudge' );
add_action(
	'init',
	function () {
		if ( ! wp_next_scheduled( 'sxp_nudge_run' ) ) {
			wp_schedule_event( time() + 20 * MINUTE_IN_SECONDS, 'hourly', 'sxp_nudge_run' );
		}
	}
);
