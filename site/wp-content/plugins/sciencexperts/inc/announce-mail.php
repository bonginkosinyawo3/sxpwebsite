<?php
/**
 * An announcement by email (22 Dec, Proposed; closing gaps L1 and A6 of STATUS.md).
 *
 * Until now nothing reached a family outside the dashboard. An announcement's screen has one more tick, Email:
 * with it on, the announcement is also emailed, once, to the people it is for: the learners of its courses, their
 * parents, or both, as Send To says. Each person gets an email of their own, so nobody sees another family's
 * address. The team is not emailed.
 *
 * It leaves five minutes after the announcement is posted, so that a slip can still be put right, and then in
 * small batches a few minutes apart, so that a whole year's families never leave in one go. The announcement
 * keeps who has had it: nobody gets it twice, a later change is not sent again, and one posted before the tick
 * existed is never emailed.
 *
 * The email carries the title, the text and the announcement's own button as a link. Files are not attached: the
 * email says they are on the dashboard.
 */

defined( 'ABSPATH' ) || exit;

/**
 * The rules, in one place: how long after posting the first batch leaves, how many emails a batch holds, and the
 * time between two batches.
 */
function sxp_announce_mail_rules() {
	return array(
		'wait'  => 5 * MINUTE_IN_SECONDS,
		'batch' => 25,
		'gap'   => 3 * MINUTE_IN_SECONDS,
	);
}

/**
 * The courses an announcement is for, as their numbers: every one of the year's for 'all', a grade's for
 * 'set:caps-11', or the one of 'course:caps-11-mathematics'. Only courses that are made.
 *
 * @return int[]
 */
function sxp_announce_course_ids( $audience ) {
	$ids = array();
	foreach ( sxp_courses_expected() as $key => $course ) {
		$set = 'set:' . $course['curric'] . '-' . (int) $course['grade'];
		if ( 'all' === $audience || $set === $audience || 'course:' . $key === $audience ) {
			$id = (int) sxp_course_id( $key );
			if ( $id ) {
				$ids[] = $id;
			}
		}
	}
	return $ids;
}

/**
 * A person's first name for "Hello …,": what their account has, or the first word of the name it shows.
 */
function sxp_announce_first_name( $user ) {
	$first = trim( (string) ( $user->first_name ?? '' ) );
	return '' !== $first ? $first : (string) strtok( trim( (string) ( $user->display_name ?? '' ) ), ' ' );
}

/**
 * Everyone an announcement would be emailed to: the learners of its courses, their parents, or both, as its
 * Send To says. Nobody twice, and nobody without a usable address.
 *
 * @return array[] Keyed by the account's number. Each: id, email, first (the first name).
 */
function sxp_announce_people( $id ) {
	$one = sxp_announcement( (int) $id );
	if ( ! $one || '' === $one['for'] ) {
		return array();
	}
	$learners = array();
	foreach ( sxp_announce_course_ids( $one['for'] ) as $course_id ) {
		foreach ( sxp_course_learner_ids( $course_id ) as $learner ) {
			$learners[ $learner ] = true;
		}
	}
	$ids = in_array( $one['to'], array( 'both', 'learners' ), true ) ? array_keys( $learners ) : array();
	if ( $learners && in_array( $one['to'], array( 'both', 'parents' ), true ) ) {
		// Every parent's account is read once, and kept when their learner is one of these.
		foreach ( get_users( array( 'role' => sxp_parent_role() ) ) as $parent ) {
			if ( isset( $learners[ (int) get_user_meta( $parent->ID, 'sxp_parent_of', true ) ] ) ) {
				$ids[] = (int) $parent->ID;
			}
		}
	}
	$people = array();
	$seen   = array();
	foreach ( array_unique( array_map( 'intval', $ids ) ) as $user_id ) {
		$user  = get_userdata( $user_id );
		$email = $user ? strtolower( trim( (string) $user->user_email ) ) : '';
		if ( ! $user || ! is_email( $email ) || isset( $seen[ $email ] ) ) {
			continue;
		}
		$seen[ $email ]     = true;
		$people[ $user_id ] = array(
			'id'    => $user_id,
			'email' => $email,
			'first' => sxp_announce_first_name( $user ),
		);
	}
	return $people;
}

/**
 * Where an announcement's email stands.
 *
 * @return array on (the tick), sent (the accounts that have had it), done (when the last one left, in seconds; 0
 *               while it has not), waiting (the next batch is booked).
 */
function sxp_announce_mail_state( $id ) {
	$id   = (int) $id;
	$sent = get_post_meta( $id, '_sxp_emailed', true );
	return array(
		'on'      => '1' === (string) get_post_meta( $id, '_sxp_email', true ),
		'sent'    => is_array( $sent ) ? array_values( array_map( 'intval', $sent ) ) : array(),
		'done'    => (int) get_post_meta( $id, '_sxp_email_done', true ),
		'waiting' => false !== wp_next_scheduled( 'sxp_announce_mail_run', array( $id ) ),
	);
}

/**
 * Books the first batch of a posted announcement whose tick is on, unless it is booked or was sent already.
 * Safe to call at any moment: it does nothing for a draft, for one set to post later, or for one without the tick.
 */
function sxp_announce_mail_start( $id ) {
	$id    = (int) $id;
	$state = sxp_announce_mail_state( $id );
	if ( 'sxp_announcement' !== get_post_type( $id ) || 'publish' !== get_post_status( $id ) || ! $state['on'] || $state['done'] || $state['waiting'] ) {
		return false;
	}
	return (bool) wp_schedule_single_event( time() + (int) sxp_announce_mail_rules()['wait'], 'sxp_announce_mail_run', array( $id ) );
}

/**
 * One batch: the next people who have not had the announcement yet. Books the batch after it while anyone is
 * left, and notes the moment the last one leaves.
 *
 * @return int How many emails went out.
 */
function sxp_announce_mail_run( $id ) {
	$id    = (int) $id;
	$state = sxp_announce_mail_state( $id );
	$one   = sxp_announcement( $id );
	if ( ! $one || 'publish' !== get_post_status( $id ) || ! $state['on'] || $state['done'] || get_transient( 'sxp_announce_mailing_' . $id ) ) {
		return 0;
	}
	set_transient( 'sxp_announce_mailing_' . $id, '1', 5 * MINUTE_IN_SECONDS );
	$rules = sxp_announce_mail_rules();
	$left  = array_diff_key( sxp_announce_people( $id ), array_flip( $state['sent'] ) );
	$sent  = $state['sent'];
	$now   = 0;
	foreach ( array_slice( $left, 0, (int) $rules['batch'], true ) as $user_id => $person ) {
		// Noted before it leaves: a batch that stops halfway never sends the same person a second one.
		$sent[] = (int) $user_id;
		update_post_meta( $id, '_sxp_emailed', $sent );
		sxp_mail_announcement( $one, $person );
		++$now;
	}
	if ( count( $left ) > $now ) {
		wp_schedule_single_event( time() + (int) $rules['gap'], 'sxp_announce_mail_run', array( $id ) );
	} else {
		update_post_meta( $id, '_sxp_email_done', sxp_now()->getTimestamp() );
	}
	delete_transient( 'sxp_announce_mailing_' . $id );
	return $now;
}
add_action( 'sxp_announce_mail_run', 'sxp_announce_mail_run' );

// An announcement set to post later goes live without its screen being saved: its email is booked here. (One
// posted from its screen is booked when the screen's own save has kept the tick, in inc/announcements.php.)
add_action( 'publish_sxp_announcement', 'sxp_announce_mail_start' );

/**
 * The email itself, to one person.
 *
 * @param array $one    The announcement, as sxp_announcement() gives it.
 * @param array $person id, email and first, as sxp_announce_people() gives them.
 */
function sxp_mail_announcement( $one, $person ) {
	if ( ! is_email( $person['email'] ) ) {
		return false;
	}
	$lines = array(
		'' !== $person['first'] ? 'Hello ' . $person['first'] . ',' : 'Hello,',
		'',
		'There is a new announcement on your ScienceXperts dashboard.',
		'',
		$one['title'],
	);
	foreach ( $one['text'] as $paragraph ) {
		$lines[] = '';
		$lines[] = $paragraph;
	}
	if ( $one['button'] && 'link' === $one['button']['kind'] ) {
		$address = (string) $one['button']['address'];
		$lines[] = '';
		$lines[] = $one['button']['words'] . ': ' . ( 0 === strpos( $address, '/' ) ? home_url( $address ) : $address );
	}
	$files = count( $one['files'] );
	if ( $files ) {
		$lines[] = '';
		$lines[] = 1 === $files ? 'It has a file, which you can open on your dashboard.' : 'It has ' . $files . ' files, which you can open on your dashboard.';
	}
	$phone = function_exists( 'sxp_fact' ) ? sxp_fact( 'phone' ) : '';
	$lines = array_merge(
		$lines,
		array(
			'',
			'Read it on your dashboard: ' . sxp_page_url( 'announcements' ),
			'',
			'If you have a question, WhatsApp us on ' . $phone . '.',
			'',
			'ScienceXperts eTutoring',
		)
	);
	return (bool) wp_mail( $person['email'], 'Announcement: ' . $one['title'], implode( "\n", $lines ) );
}

/**
 * The line under the Email tick on an announcement's screen: what the tick does, or where its email stands.
 */
function sxp_announce_mail_line( $id ) {
	$state = sxp_announce_mail_state( $id );
	$count = count( $state['sent'] );
	if ( $state['done'] ) {
		$when = sxp_demo_when( $state['done'] );
		if ( ! $count ) {
			return 'Nobody was emailed on ' . $when . ': no learner had these classes yet. It is not sent again.';
		}
		return 'Sent by email to ' . ( 1 === $count ? '1 person' : $count . ' people' ) . ', the last on ' . $when . '. It is not sent again.';
	}
	if ( $state['on'] && $count ) {
		return 'Being sent by email, a few at a time: ' . ( 1 === $count ? '1 person' : $count . ' people' ) . ' so far.';
	}
	if ( $state['on'] && $state['waiting'] ) {
		return 'It leaves by email a few minutes after it was posted. Until then you can still change it, or take the tick off and press Update.';
	}
	return 'With the tick on, it is also emailed once to the people it is for, each in an email of their own, five minutes after it is posted. A later change is not sent again. Files are not attached: the email says they are on the dashboard.';
}
