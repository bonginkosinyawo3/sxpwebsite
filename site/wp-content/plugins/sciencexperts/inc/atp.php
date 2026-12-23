<?php
/**
 * ATPs: the annual teaching plan of each course, week by week (owner, 5 Dec: a Subject Advisor creates the ATPs, and a
 * tutor views the ATP and requests amendments; 23 Dec: "you can build these too - properly"). Proposed.
 *
 * The dashboard page /atp/ (the theme's page-atp.php; the mock: mock/templates/atp.html).
 *
 *   Who writes   The Subject Advisor of the course's subject (the subjects ticked on their account) and a director.
 *                A plan is a list of weeks: the term, the Monday the week starts, the topic, what is covered and
 *                any assessment. One week of the year is in a plan once.
 *   Who reads    Until it is shared, a plan is its writers' alone. Share With Tutors shows it to the course's
 *                tutors, who are emailed once, and to the VAs. It stays shared; later changes show at once, with
 *                who made the last one and when.
 *   Requests     A tutor of the course asks for a change to one week, in words. The course's Subject Advisors are
 *                emailed (the directors when the subject has none), and one of them answers: the plan was changed,
 *                or it stays as it is, with a reply. The tutor is emailed the answer. A request changes nothing in
 *                the plan by itself.
 *
 * A plan holds the course's teaching, nothing about a person: no email here carries a file, a meeting link or
 * anyone's details beyond the name of the team member who wrote.
 *
 * @package ScienceXperts
 */

defined( 'ABSPATH' ) || exit;

/**
 * The address of the ATPs page.
 */
function sxp_atp_page_url( $args = array() ) {
	return sxp_page_url( 'atp', $args );
}

add_action(
	'init',
	function () {
		foreach ( array( 'sxp_atp' => 'ATPs', 'sxp_atp_ask' => 'ATP Requests' ) as $type => $label ) {
			register_post_type(
				$type,
				array(
					'label'               => $label,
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
	}
);

/**
 * The most letters each box holds, and the most weeks a plan holds.
 */
function sxp_atp_limits() {
	return array(
		'topic'  => 120,
		'covers' => 600,
		'assess' => 160,
		'text'   => 1000,
		'weeks'  => 60,
	);
}

/**
 * A plan's details. course: the course's key (caps-11-life-sciences). weeks: the list, as JSON. shared: when the
 * tutors were given it (seconds; empty while it is a draft). changed, by: when it last changed and who changed it.
 */
function sxp_atp_fields() {
	return array( 'course', 'weeks', 'shared', 'changed', 'by' );
}

/**
 * A request's details. course, week (the week's number in the plan's own list). by, at: the tutor and when.
 * text: what they asked. state: asked, changed or kept. reply, reply_by, reply_at: the answer.
 */
function sxp_atp_ask_fields() {
	return array( 'course', 'week', 'by', 'at', 'text', 'state', 'reply', 'reply_by', 'reply_at' );
}

/**
 * Where a request stands: its look and its words.
 */
function sxp_atp_ask_states() {
	return array(
		'asked'   => array( 'wait', 'Waiting' ),
		'changed' => array( 'ok', 'Changed' ),
		'kept'    => array( 'off', 'Kept As It Is' ),
	);
}

/**
 * The Monday of the week a date falls in, as 2027-02-08, or '' when the date is not one.
 */
function sxp_atp_monday( $date ) {
	$day = DateTimeImmutable::createFromFormat( '!Y-m-d', (string) $date, new DateTimeZone( 'Africa/Johannesburg' ) );
	if ( ! $day || $day->format( 'Y-m-d' ) !== (string) $date ) {
		return '';
	}
	return $day->modify( '-' . ( ( (int) $day->format( 'N' ) ) - 1 ) . ' days' )->format( 'Y-m-d' );
}

/**
 * A day of a plan, from 2027-02-08.
 */
function sxp_atp_day( $date, $plus = 0 ) {
	$day = DateTimeImmutable::createFromFormat( '!Y-m-d', (string) $date, new DateTimeZone( 'Africa/Johannesburg' ) );
	return $day ? $day->modify( '+' . (int) $plus . ' days' ) : sxp_now();
}

/**
 * A plan's weeks in the order of the year, each with its number within its term (n).
 *
 * @param array[] $weeks Each: id, term, from, topic, covers, assess.
 */
function sxp_atp_weeks( $weeks ) {
	$clean = array();
	foreach ( (array) $weeks as $week ) {
		if ( ! is_array( $week ) || empty( $week['id'] ) || '' === sxp_atp_monday( $week['from'] ?? '' ) ) {
			continue;
		}
		$clean[] = array(
			'id'     => (int) $week['id'],
			'term'   => min( 4, max( 1, (int) ( $week['term'] ?? 1 ) ) ),
			'from'   => (string) $week['from'],
			'topic'  => (string) ( $week['topic'] ?? '' ),
			'covers' => (string) ( $week['covers'] ?? '' ),
			'assess' => (string) ( $week['assess'] ?? '' ),
		);
	}
	usort(
		$clean,
		function ( $a, $b ) {
			return strcmp( $a['from'], $b['from'] ) ?: ( $a['id'] <=> $b['id'] );
		}
	);
	$count = array();
	foreach ( $clean as $at => $week ) {
		$count[ $week['term'] ] = ( $count[ $week['term'] ] ?? 0 ) + 1;
		$clean[ $at ]['n']      = $count[ $week['term'] ];
	}
	return $clean;
}

/**
 * A week as people name it: Term 1 Week 4.
 */
function sxp_atp_week_name( $week ) {
	return 'Term ' . (int) $week['term'] . ' Week ' . (int) $week['n'];
}

/**
 * The plan of a course, or null while it has none.
 *
 * @return array|null id, course, weeks (from sxp_atp_weeks()), shared, changed and by.
 */
function sxp_atp_get( $key ) {
	$ids = '' !== (string) $key ? sxp_bill_record_find( 'sxp_atp', 'course', (string) $key ) : array();
	if ( ! $ids ) {
		return null;
	}
	$plan = sxp_bill_record_get( 'sxp_atp', (int) $ids[0], sxp_atp_fields() );
	if ( ! $plan ) {
		return null;
	}
	$weeks           = json_decode( $plan['weeks'], true );
	$plan['weeks']   = sxp_atp_weeks( is_array( $weeks ) ? $weeks : array() );
	$plan['shared']  = (int) $plan['shared'];
	$plan['changed'] = (int) $plan['changed'];
	$plan['by']      = (int) $plan['by'];
	return $plan;
}

/**
 * One week of a plan by its number in the list, or null.
 */
function sxp_atp_week( $plan, $id ) {
	foreach ( $plan ? $plan['weeks'] : array() as $week ) {
		if ( (int) $week['id'] === (int) $id ) {
			return $week;
		}
	}
	return null;
}

/**
 * The week of a plan that today falls in, or null.
 */
function sxp_atp_this_week( $plan ) {
	$monday = sxp_atp_monday( sxp_now()->format( 'Y-m-d' ) );
	foreach ( $plan ? $plan['weeks'] : array() as $week ) {
		if ( $week['from'] === $monday ) {
			return $week;
		}
	}
	return null;
}

/**
 * May this person write the plan of this course? A director may write any; a Subject Advisor the plans of the
 * courses of the subjects ticked on their account.
 *
 * @param int|WP_User $user An account, or its number.
 * @param string      $key  The course, as the year's list names it.
 */
function sxp_atp_may_write( $user, $key ) {
	$user  = is_object( $user ) ? $user : get_userdata( (int) $user );
	$known = sxp_courses_expected();
	if ( ! $user || empty( $user->ID ) || ! is_string( $key ) || ! isset( $known[ $key ] ) ) {
		return false;
	}
	return user_can( $user, 'manage_options' ) || sxp_team_advises( $user, $key );
}

/**
 * May this person read the plan of this course? Its writers always; once it is shared, the rest of the team for
 * the courses they work with: a tutor's own, and every course for a VA.
 *
 * @param int|WP_User $user An account, or its number.
 * @param string      $key  The course.
 * @param array|null  $plan From sxp_atp_get().
 */
function sxp_atp_may_read( $user, $key, $plan ) {
	if ( sxp_atp_may_write( $user, $key ) ) {
		return true;
	}
	return $plan && $plan['shared'] && $plan['weeks'] && in_array( $key, sxp_team_course_keys( $user ), true );
}

/**
 * May this person ask for a change to this course's plan? A tutor of the course may, once the plan is shared.
 * Someone who writes the plan changes it instead.
 */
function sxp_atp_may_ask( $user, $key, $plan ) {
	return $plan && $plan['shared'] && ! sxp_atp_may_write( $user, $key ) && sxp_team_teaches( $user, $key );
}

/**
 * The accounts that write a course's plan and are told about a request: its Subject Advisors, or the directors when
 * the subject has none.
 *
 * @return array advisors (bool: Subject Advisors, not directors) and ids.
 */
function sxp_atp_writers( $key ) {
	$ids = array();
	foreach ( (array) get_users( array( 'role' => sxp_advisor_role() ) ) as $user ) {
		if ( sxp_team_advises( $user, $key ) ) {
			$ids[] = (int) $user->ID;
		}
	}
	if ( $ids ) {
		return array(
			'advisors' => true,
			'ids'      => $ids,
		);
	}
	$ids = sxp_directors();
	if ( ! $ids ) {
		$ids = array_map(
			'intval',
			(array) get_users(
				array(
					'role'   => 'administrator',
					'fields' => 'ID',
				)
			)
		);
	}
	return array(
		'advisors' => false,
		'ids'      => $ids,
	);
}

/**
 * The tutors of a course, as accounts.
 *
 * @return WP_User[]
 */
function sxp_atp_tutors( $key ) {
	$found = array();
	foreach ( function_exists( 'sxp_office_tutors' ) ? sxp_office_tutors() : array() as $user ) {
		if ( sxp_team_teaches( $user, $key ) ) {
			$found[] = $user;
		}
	}
	return $found;
}

/**
 * The courses whose plan this person has on the page, in the order of the year's list: key => title. A writer has
 * each course they write, with or without a plan; everyone else the courses whose plan has been shared with them.
 */
function sxp_atp_courses( $user_id ) {
	$user  = get_userdata( (int) $user_id );
	$known = sxp_courses_expected();
	$mine  = array();
	if ( ! $user || ! sxp_is_team( $user ) ) {
		return $mine;
	}
	foreach ( sxp_team_course_keys( $user ) as $key ) {
		if ( sxp_atp_may_write( $user, $key ) || sxp_atp_may_read( $user, $key, sxp_atp_get( $key ) ) ) {
			$mine[ $key ] = $known[ $key ]['title'];
		}
	}
	return $mine;
}

/**
 * One request, or null.
 */
function sxp_atp_ask_get( $id ) {
	$ask = sxp_bill_record_get( 'sxp_atp_ask', (int) $id, sxp_atp_ask_fields() );
	if ( ! $ask || ! isset( sxp_atp_ask_states()[ $ask['state'] ] ) ) {
		return null;
	}
	foreach ( array( 'week', 'by', 'at', 'reply_by', 'reply_at' ) as $number ) {
		$ask[ $number ] = (int) $ask[ $number ];
	}
	return $ask;
}

/**
 * The requests about one course's plan: the waiting ones first, then the newest.
 *
 * @param string $key  The course.
 * @param int    $from Only this tutor's (0: everyone's).
 */
function sxp_atp_asks( $key, $from = 0 ) {
	$asks = array();
	foreach ( sxp_bill_record_find( 'sxp_atp_ask', 'course', (string) $key ) as $id ) {
		$ask = sxp_atp_ask_get( (int) $id );
		if ( $ask && ( ! $from || (int) $from === $ask['by'] ) ) {
			$asks[] = $ask;
		}
	}
	usort(
		$asks,
		function ( $a, $b ) {
			return ( ( 'asked' === $a['state'] ? 0 : 1 ) <=> ( 'asked' === $b['state'] ? 0 : 1 ) ) ?: ( ( $b['at'] <=> $a['at'] ) ?: ( $b['id'] <=> $a['id'] ) );
		}
	);
	return $asks;
}

/**
 * Everything the ATPs page shows one person.
 *
 * @param int    $user_id The person.
 * @param string $asked   The course the address names, or ''.
 * @return array courses (key => title), key ('' when the person has no plan to see), title, plan, weeks, now (this
 *               week, or null), write and ask (what the person may do), asks (the requests they see) and to (who
 *               answers a request, in words).
 */
function sxp_atp_view( $user_id, $asked = '' ) {
	$courses = sxp_atp_courses( (int) $user_id );
	$key     = isset( $courses[ $asked ] ) ? (string) $asked : '';
	if ( '' === $key && $courses ) {
		// The first course with a plan, else the first course.
		foreach ( array_keys( $courses ) as $one ) {
			$found = sxp_atp_get( $one );
			if ( $found && $found['weeks'] ) {
				$key = (string) $one;
				break;
			}
		}
		$key = '' !== $key ? $key : (string) array_key_first( $courses );
	}
	$plan  = '' !== $key ? sxp_atp_get( $key ) : null;
	$write = '' !== $key && sxp_atp_may_write( (int) $user_id, $key );
	$ask   = '' !== $key && sxp_atp_may_ask( (int) $user_id, $key, $plan );
	$who   = '' !== $key ? sxp_atp_writers( $key ) : array( 'advisors' => true );
	return array(
		'courses' => $courses,
		'key'     => $key,
		'title'   => '' !== $key ? $courses[ $key ] : '',
		'plan'    => $plan,
		'weeks'   => $plan ? $plan['weeks'] : array(),
		'now'     => sxp_atp_this_week( $plan ),
		'write'   => $write,
		'ask'     => $ask,
		'asks'    => $write ? sxp_atp_asks( $key ) : ( $ask ? sxp_atp_asks( $key, (int) $user_id ) : array() ),
		'to'      => $who['advisors'] ? 'the Subject Advisor' : 'the directors',
	);
}

/**
 * What a plan says about itself under its name: when it was shared and who changed it last, or that it is a draft.
 */
function sxp_atp_says( $plan ) {
	if ( ! $plan || ! $plan['weeks'] ) {
		return '';
	}
	if ( ! $plan['shared'] ) {
		return 'A draft. The tutors see it once you choose Share With Tutors.';
	}
	$says = 'Shared with the tutors on ' . sxp_demo_day( $plan['shared'] ) . '.';
	if ( $plan['changed'] > $plan['shared'] ) {
		$name  = sxp_pay_name( $plan['by'] );
		$says .= ' Last changed ' . sxp_demo_stamp( $plan['changed'] ) . ( '' !== $name ? ' by ' . $name : '' ) . '.';
	}
	return $says;
}

/**
 * Keeps a plan's weeks, making the plan when the course has none yet. Returns the plan's number, or 0.
 */
function sxp_atp_keep( $key, $weeks ) {
	$known = sxp_courses_expected();
	$plan  = sxp_atp_get( $key );
	$data  = array(
		'course'  => (string) $key,
		'weeks'   => (string) wp_json_encode( array_values( $weeks ) ),
		'changed' => (string) sxp_now()->getTimestamp(),
		'by'      => (string) get_current_user_id(),
	);
	if ( $plan ) {
		sxp_bill_record_set( $plan['id'], sxp_atp_fields(), $data );
		return (int) $plan['id'];
	}
	return sxp_bill_record_create( 'sxp_atp', 'ATP: ' . $known[ $key ]['title'], sxp_atp_fields(), $data + array( 'shared' => '' ) );
}

/**
 * Adds a week to a course's plan ($id 0) or changes one. The first thing that is not right is said in $errors, by
 * box, as the mock's form says it.
 *
 * @param string $key   The course.
 * @param int    $id    The week's number in the plan's list, or 0 for a new week.
 * @param array  $typed term, from, topic, covers and assess.
 */
function sxp_atp_week_save( $key, $id, $typed, &$errors ) {
	if ( ! sxp_atp_may_write( get_current_user_id(), $key ) ) {
		$errors['form'] = 'Only the Subject Advisor of this subject and a director change this plan.';
		return false;
	}
	$limits = sxp_atp_limits();
	$plan   = sxp_atp_get( $key );
	$weeks  = $plan ? $plan['weeks'] : array();
	$id     = (int) $id;
	if ( $id && ! sxp_atp_week( $plan, $id ) ) {
		$errors['form'] = 'This week is not in the plan any more.';
		return false;
	}
	if ( ! $id && count( $weeks ) >= $limits['weeks'] ) {
		$errors['form'] = 'A plan holds ' . (int) $limits['weeks'] . ' weeks at most.';
		return false;
	}
	$from = sxp_atp_monday( $typed['from'] ?? '' );
	if ( '' === $from ) {
		$errors['from'] = 'Choose the day the week starts.';
		return false;
	}
	foreach ( $weeks as $week ) {
		if ( $week['from'] === $from && $week['id'] !== $id ) {
			$errors['from'] = 'That week is already in the plan. Edit it instead.';
			return false;
		}
	}
	$topic = trim( (string) ( $typed['topic'] ?? '' ) );
	if ( '' === $topic ) {
		$errors['topic'] = 'Add the topic first.';
		return false;
	}
	foreach ( array( 'topic' => 'the topic', 'covers' => 'what is covered', 'assess' => 'the assessment' ) as $box => $words ) {
		if ( sxp_plan_len( $typed[ $box ] ?? '' ) > $limits[ $box ] ) {
			$errors[ $box ] = 'Keep ' . $words . ' to ' . (int) $limits[ $box ] . ' letters.';
			return false;
		}
	}
	$row = array(
		'id'     => $id ? $id : ( $weeks ? max( array_column( $weeks, 'id' ) ) + 1 : 1 ),
		'term'   => min( 4, max( 1, (int) ( $typed['term'] ?? 1 ) ) ),
		'from'   => $from,
		'topic'  => $topic,
		'covers' => trim( (string) ( $typed['covers'] ?? '' ) ),
		'assess' => trim( (string) ( $typed['assess'] ?? '' ) ),
	);
	$kept = array();
	foreach ( $weeks as $week ) {
		unset( $week['n'] );
		$kept[] = $week['id'] === $id ? $row : $week;
	}
	if ( ! $id ) {
		$kept[] = $row;
	}
	if ( ! sxp_atp_keep( $key, $kept ) ) {
		$errors['form'] = 'The week could not be saved. Please try again.';
		return false;
	}
	return true;
}

/**
 * Takes a week out of a course's plan.
 */
function sxp_atp_week_remove( $key, $id ) {
	$plan = sxp_atp_get( $key );
	if ( ! sxp_atp_may_write( get_current_user_id(), $key ) || ! sxp_atp_week( $plan, $id ) ) {
		return false;
	}
	$kept = array();
	foreach ( $plan['weeks'] as $week ) {
		unset( $week['n'] );
		if ( $week['id'] !== (int) $id ) {
			$kept[] = $week;
		}
	}
	return (bool) sxp_atp_keep( $key, $kept );
}

/**
 * Shares a course's plan with its tutors, once. Returns how many tutors were emailed, or -1 when nothing was shared.
 */
function sxp_atp_share( $key ) {
	$plan = sxp_atp_get( $key );
	if ( ! sxp_atp_may_write( get_current_user_id(), $key ) || ! $plan || ! $plan['weeks'] || $plan['shared'] ) {
		return -1;
	}
	$now = (string) sxp_now()->getTimestamp();
	sxp_bill_record_set(
		$plan['id'],
		sxp_atp_fields(),
		array(
			'shared'  => $now,
			'changed' => $now,
			'by'      => (string) get_current_user_id(),
		)
	);
	return sxp_mail_atp_shared( $key );
}

/**
 * Records a tutor's request for a change to one week.
 */
function sxp_atp_ask_add( $key, $week_id, $text, &$errors ) {
	$me   = (int) get_current_user_id();
	$plan = sxp_atp_get( $key );
	if ( ! sxp_atp_may_ask( $me, $key, $plan ) ) {
		$errors['form'] = 'Only a tutor of this course asks for a change to its plan.';
		return false;
	}
	if ( ! sxp_atp_week( $plan, $week_id ) ) {
		$errors['form'] = 'This week is not in the plan any more.';
		return false;
	}
	$text = trim( (string) $text );
	if ( '' === $text ) {
		$errors['text'] = 'Say what should change first.';
		return false;
	}
	if ( sxp_plan_len( $text ) > sxp_atp_limits()['text'] ) {
		$errors['text'] = 'Keep it to ' . (int) sxp_atp_limits()['text'] . ' letters.';
		return false;
	}
	foreach ( sxp_atp_asks( $key, $me ) as $ask ) {
		if ( 'asked' === $ask['state'] && $ask['week'] === (int) $week_id ) {
			$errors['text'] = 'You asked for a change to this week already. It waits for an answer.';
			return false;
		}
	}
	$known = sxp_courses_expected();
	$id    = sxp_bill_record_create(
		'sxp_atp_ask',
		'ATP request: ' . $known[ $key ]['title'],
		sxp_atp_ask_fields(),
		array(
			'course' => (string) $key,
			'week'   => (string) (int) $week_id,
			'by'     => (string) $me,
			'at'     => (string) sxp_now()->getTimestamp(),
			'text'   => $text,
			'state'  => 'asked',
		)
	);
	if ( ! $id ) {
		$errors['form'] = 'Your request could not be saved. Please try again.';
		return false;
	}
	sxp_mail_atp_asked( sxp_atp_ask_get( $id ) );
	return true;
}

/**
 * Answers a request: the plan was changed, or it stays as it is, with a reply to the tutor.
 */
function sxp_atp_ask_answer( $id, $what, $reply, &$errors ) {
	$ask = sxp_atp_ask_get( $id );
	if ( ! $ask || ! sxp_atp_may_write( get_current_user_id(), $ask['course'] ) ) {
		$errors['form'] = 'Only the Subject Advisor of this subject and a director answer this request.';
		return false;
	}
	if ( 'asked' !== $ask['state'] ) {
		$errors['form'] = 'This request was answered already.';
		return false;
	}
	if ( ! in_array( $what, array( 'changed', 'kept' ), true ) ) {
		$errors['what'] = 'Choose your answer first.';
		return false;
	}
	$reply = trim( (string) $reply );
	if ( '' === $reply ) {
		$errors['reply'] = 'Write a reply to the tutor first.';
		return false;
	}
	if ( sxp_plan_len( $reply ) > sxp_atp_limits()['text'] ) {
		$errors['reply'] = 'Keep it to ' . (int) sxp_atp_limits()['text'] . ' letters.';
		return false;
	}
	sxp_bill_record_set(
		$ask['id'],
		sxp_atp_ask_fields(),
		array(
			'state'    => $what,
			'reply'    => $reply,
			'reply_by' => (string) get_current_user_id(),
			'reply_at' => (string) sxp_now()->getTimestamp(),
		)
	);
	sxp_mail_atp_answered( sxp_atp_ask_get( $ask['id'] ) );
	return true;
}

/**
 * To each tutor of a course, one email each: its plan is ready. Returns how many were sent.
 */
function sxp_mail_atp_shared( $key ) {
	$known = sxp_courses_expected();
	$me    = (int) get_current_user_id();
	$name  = sxp_pay_name( $me );
	$sent  = 0;
	foreach ( sxp_atp_tutors( $key ) as $tutor ) {
		if ( (int) $tutor->ID === $me || ! is_email( $tutor->user_email ) ) {
			continue;
		}
		$lines = array(
			( '' !== $name ? $name : 'The Subject Advisor' ) . ' shared the annual teaching plan (ATP) of ' . $known[ $key ]['title'] . '.',
			'',
			'It sets out the topic of each week of the year, and where the assessments fall.',
			'',
			'Read it: ' . sxp_atp_page_url( array( 'course' => $key ) ),
			'',
			'If a week should change, choose Ask For A Change beside it.',
			'',
			'ScienceXperts eTutoring',
		);
		wp_mail( $tutor->user_email, 'The ATP of ' . $known[ $key ]['title'] . ' is ready', implode( "\n", $lines ) );
		++$sent;
	}
	return $sent;
}

/**
 * To the people who write the course's plan: a tutor asked for a change.
 */
function sxp_mail_atp_asked( $ask ) {
	if ( ! $ask ) {
		return;
	}
	$known = sxp_courses_expected();
	$week  = sxp_atp_week( sxp_atp_get( $ask['course'] ), $ask['week'] );
	$title = $known[ $ask['course'] ]['title'] ?? 'a course';
	$lines = array(
		sxp_pay_name( $ask['by'] ) . ' asked for a change to the ATP of ' . $title . ( $week ? ', ' . sxp_atp_week_name( $week ) . ' (' . $week['topic'] . ')' : '' ) . ':',
		'',
		$ask['text'],
		'',
		'Answer it: ' . sxp_atp_page_url(
			array(
				'course' => $ask['course'],
				'ask'    => (string) $ask['id'],
			)
		),
		'',
		'ScienceXperts eTutoring',
	);
	foreach ( sxp_atp_writers( $ask['course'] )['ids'] as $id ) {
		$user = get_userdata( (int) $id );
		if ( $user && is_email( $user->user_email ) ) {
			wp_mail( $user->user_email, 'ATP change asked for: ' . $title, implode( "\n", $lines ) );
		}
	}
}

/**
 * To the tutor who asked: the answer.
 */
function sxp_mail_atp_answered( $ask ) {
	$tutor = $ask ? get_userdata( (int) $ask['by'] ) : null;
	if ( ! $tutor || ! is_email( $tutor->user_email ) ) {
		return;
	}
	$known = sxp_courses_expected();
	$week  = sxp_atp_week( sxp_atp_get( $ask['course'] ), $ask['week'] );
	$title = $known[ $ask['course'] ]['title'] ?? 'your course';
	$name  = sxp_pay_name( $ask['reply_by'] );
	$lines = array(
		( '' !== $name ? $name : 'The Subject Advisor' ) . ' answered your request about the ATP of ' . $title . ( $week ? ', ' . sxp_atp_week_name( $week ) : '' ) . '.',
		'',
		'changed' === $ask['state'] ? 'The plan was changed.' : 'The plan stays as it is.',
		'',
		$ask['reply'],
		'',
		'Read the plan: ' . sxp_atp_page_url( array( 'course' => $ask['course'] ) ),
		'',
		'ScienceXperts eTutoring',
	);
	wp_mail( $tutor->user_email, 'Your ATP request was answered: ' . $title, implode( "\n", $lines ) );
}

/**
 * What waits for a person on Home: the requests to answer about the plans they write. A director's are the
 * requests about a course whose subject has no Subject Advisor.
 *
 * @return array[] None, or one row: count, title, line, button, ghost and link.
 */
function sxp_atp_waiting( $user_id ) {
	$user = get_userdata( (int) $user_id );
	if ( ! $user || ( ! user_can( $user, 'manage_options' ) && ! sxp_is_advisor( $user ) ) ) {
		return array();
	}
	$known = sxp_courses_expected();
	$mine  = array();
	foreach ( sxp_bill_record_find( 'sxp_atp_ask', 'state', 'asked' ) as $id ) {
		$ask = sxp_atp_ask_get( (int) $id );
		if ( ! $ask || ! isset( $known[ $ask['course'] ] ) ) {
			continue;
		}
		$told = sxp_atp_writers( $ask['course'] );
		if ( in_array( (int) $user->ID, array_map( 'intval', $told['ids'] ), true ) ) {
			$mine[] = $ask;
		}
	}
	if ( ! $mine ) {
		return array();
	}
	$one = 1 === count( $mine );
	return array(
		array(
			'count'  => count( $mine ),
			'title'  => $one ? 'ATP Change To Answer' : 'ATP Changes To Answer',
			'line'   => $one ? sxp_pay_name( $mine[0]['by'] ) . ' asked for a change to the plan of ' . $known[ $mine[0]['course'] ]['title'] . '.' : 'Tutors asked for changes to the plans of your courses.',
			'button' => 'Open ATPs',
			'ghost'  => false,
			'link'   => sxp_atp_page_url( array( 'course' => $mine[0]['course'] ) ),
			'at'     => min( array_column( $mine, 'at' ) ),
		),
	);
}

/**
 * What became of the form just sent to the ATPs page, for the page to show: the form's name, its errors (box =>
 * line; "form" is about the whole form) and what was typed.
 */
function sxp_atp_try( $set = null ) {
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
 * The one-time code a form on the ATPs page carries: for one person, one thing, one course and one record.
 */
function sxp_atp_code( $form, $key, $id = 0 ) {
	return wp_create_nonce( 'sxp_atp_' . $form . '_' . (int) get_current_user_id() . '_' . $key . '_' . (int) $id );
}

/**
 * Answers the ATPs page's forms, before the page is drawn.
 */
function sxp_atp_handle() {
	if ( ! is_page( 'atp' ) || ! is_user_logged_in() || ! sxp_is_post() ) {
		return;
	}
	$form = sxp_posted( 'sxp_atp' );
	$key  = sxp_posted( 'course' );
	$id   = (int) sxp_posted( 'id' );
	if ( ! in_array( $form, array( 'week', 'remove', 'share', 'ask', 'answer' ), true ) || ! isset( sxp_courses_expected()[ $key ] ) ) {
		return;
	}
	$fail = function ( $errors, $values = array() ) use ( $form ) {
		sxp_atp_try(
			array(
				'form'   => $form,
				'errors' => $errors,
				'values' => $values,
			)
		);
	};
	if ( ! wp_verify_nonce( sxp_posted( 'code' ), 'sxp_atp_' . $form . '_' . (int) get_current_user_id() . '_' . $key . '_' . $id ) ) {
		$fail( array( 'form' => 'This page was open for a long time. Please try again.' ) );
		return;
	}
	$done = function ( $did ) use ( $key ) {
		wp_safe_redirect(
			sxp_atp_page_url(
				array(
					'course' => $key,
					'did'    => $did,
				)
			)
		);
		exit;
	};
	$errors = array();
	if ( 'week' === $form ) {
		$typed = array(
			'term'   => sxp_posted( 'term' ),
			'from'   => sxp_posted( 'from' ),
			'topic'  => sxp_posted( 'topic' ),
			'covers' => sxp_posted( 'covers', 'message' ),
			'assess' => sxp_posted( 'assess' ),
		);
		if ( sxp_atp_week_save( $key, $id, $typed, $errors ) ) {
			$done( $id ? 'saved' : 'added' );
		}
		$fail( $errors, $typed );
		return;
	}
	if ( 'remove' === $form ) {
		if ( sxp_atp_week_remove( $key, $id ) ) {
			$done( 'removed' );
		}
		$fail( array( 'form' => 'This week is not in the plan any more.' ) );
		return;
	}
	if ( 'share' === $form ) {
		$sent = sxp_atp_share( $key );
		if ( $sent >= 0 ) {
			$done( $sent ? 'shared' : 'shared-none' );
		}
		$fail( array( 'form' => 'This plan is shared already, or it has no weeks yet.' ) );
		return;
	}
	if ( 'ask' === $form ) {
		$text = sxp_posted( 'text', 'message' );
		if ( sxp_atp_ask_add( $key, $id, $text, $errors ) ) {
			$done( sxp_atp_writers( $key )['advisors'] ? 'asked' : 'asked-us' );
		}
		$fail( $errors, array( 'text' => $text ) );
		return;
	}
	$what  = sxp_posted( 'what' );
	$reply = sxp_posted( 'reply', 'message' );
	if ( sxp_atp_ask_answer( $id, $what, $reply, $errors ) ) {
		$done( 'answered' );
	}
	$fail(
		$errors,
		array(
			'what'  => $what,
			'reply' => $reply,
		)
	);
}
add_action( 'template_redirect', 'sxp_atp_handle', 5 );
