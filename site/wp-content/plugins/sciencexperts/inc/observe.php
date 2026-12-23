<?php
/**
 * Lesson observations: what a Subject Advisor saw in a tutor's live lesson, after the owner's Lesson Observation
 * form (23 Dec, assets/reference-docs/lesson-observation-form.png): "this is what session observation is about,
 * and the report is mostly to us directors from the subject advisor".
 *
 * The dashboard page /observations/ (the theme's page-observations.php; the mock: mock/templates/observations.html
 * and observation.html).
 *
 *   Who observes  The Subject Advisor of the course's subject (the subjects ticked on their account), and a director
 *                 for any course. They choose the tutor with the course and the day of the lesson, then fill in the
 *                 owner's form: the topic, the lesson number, the duration and the time, "tick all that apply"
 *                 under Slide Material and Lesson Proceeding, and their comments. A draft can be saved and removed,
 *                 and is its writer's alone.
 *   Once sent     It cannot be changed, and it is signed with its writer's name and the time. Each director is
 *                 emailed that it is there (the email carries no tick and no comment) and reads it on the page,
 *                 which keeps when the first of them did. The subject's Subject Advisors read it too. A VA has no
 *                 observations: they are about a person's work.
 *   The tutor     Proposed: reads a report only once a director has shared it with them, and is emailed then.
 *   Task Log      A Subject Advisor's observation adds its own line to their task log (Session observation).
 *
 * The lines of the form are the owner's, with the spelling slips put right.
 *
 * @package ScienceXperts
 */

defined( 'ABSPATH' ) || exit;

/**
 * The address of the Observations page.
 */
function sxp_observe_page_url( $args = array() ) {
	return sxp_page_url( 'observations', $args );
}

add_action(
	'init',
	function () {
		register_post_type(
			'sxp_observe',
			array(
				'label'               => 'Observations',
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
 * The owner's form: the two lists of lines to tick, and the two lesson durations.
 */
function sxp_observe_form() {
	return array(
		'groups' => array(
			array(
				't'     => 'Slide Material',
				'ticks' => array(
					'SXP slide template is used',
					'Cover page clearly indicates the topic of the lesson and the lesson number',
					'Learning outcomes clearly indicated on the second slide',
					'Learning outcomes match the lesson plan\'s learning outcomes',
					'Learning outcomes presented in a learner-friendly manner',
					'Font used is easy for learners to see, even when viewed on a cellphone',
					'Text is adequate and not distracting, and learners can easily follow',
					'Examples of problems or questions clearly presented on the slide material',
					'Problems are specific to the concept taught: a few are presented, not a long list that may exhaust learners',
				),
			),
			array(
				't'     => 'Lesson Proceeding',
				'ticks' => array(
					'Tutor warmly invites learners to the lesson, for example with a greeting, an ice-breaker or small talk',
					'Tutor is audible and clearly explains concepts to learners',
					'Tutor takes questions and checks if learners understand concepts',
					'Tutor promotes learner engagement by asking questions or presenting problems for learners to do on their own during or after the lesson',
					'Tutor\'s pace is adequate and learners can follow through the lesson',
					'Lesson addresses the learning objectives',
					'Tutor gives learners a break of at least 5 minutes',
				),
			),
		),
		'hours'  => array(
			1 => '1 Hour',
			2 => '2 Hours',
		),
	);
}

/**
 * The most letters each box holds, the highest lesson number, and how many days back a lesson may be.
 */
function sxp_observe_limits() {
	return array(
		'topic'  => 200,
		'text'   => 3000,
		'number' => 999,
		'back'   => 366,
	);
}

/**
 * An observation's details. course: the course's key. tutor, by: the accounts of the tutor and of who observed.
 * lesson: the day of the lesson (2027-02-04). state: draft or sent. form: what is filled in, as JSON (topic,
 * number, hours, time, ticks, comments). at: when it was submitted. seen, seen_by: when a director first opened
 * the report, and who. shared, shared_by: when a director shared it with the tutor, and who. read: when the tutor
 * first opened it.
 */
function sxp_observe_fields() {
	return array( 'course', 'tutor', 'by', 'lesson', 'state', 'form', 'at', 'read', 'seen', 'seen_by', 'shared', 'shared_by' );
}

/**
 * What is filled in on a form, in one shape: the topic, the lesson number (0: not given), the duration in hours
 * (0: not chosen), the time of the observation (17:00, or empty), the ticks of each list (1 or 0 for each line)
 * and the comments.
 *
 * @param mixed $form Anything; what is not right in it is left empty.
 */
function sxp_observe_tidy( $form ) {
	$form   = is_array( $form ) ? $form : array();
	$known  = sxp_observe_form();
	$number = is_scalar( $form['number'] ?? null ) ? (int) $form['number'] : 0;
	$hours  = is_scalar( $form['hours'] ?? null ) ? (int) $form['hours'] : 0;
	$clean  = array(
		'topic'    => is_string( $form['topic'] ?? null ) ? $form['topic'] : '',
		'number'   => ( $number >= 1 && $number <= sxp_observe_limits()['number'] ) ? $number : 0,
		'hours'    => isset( $known['hours'][ $hours ] ) ? $hours : 0,
		'time'     => ( is_string( $form['time'] ?? null ) && preg_match( '/^([01]\d|2[0-3]):[0-5]\d$/', $form['time'] ) ) ? $form['time'] : '',
		'ticks'    => array(),
		'comments' => is_string( $form['comments'] ?? null ) ? $form['comments'] : '',
	);
	$ticks  = is_array( $form['ticks'] ?? null ) ? $form['ticks'] : array();
	foreach ( $known['groups'] as $g => $group ) {
		$given = is_array( $ticks[ $g ] ?? null ) ? $ticks[ $g ] : array();
		$row   = array();
		foreach ( array_keys( $group['ticks'] ) as $at ) {
			$row[] = empty( $given[ $at ] ) ? 0 : 1;
		}
		$clean['ticks'][] = $row;
	}
	return $clean;
}

/**
 * One observation, or null.
 *
 * @return array|null id, course, tutor, by, lesson, state, at, read, seen, seen_by, shared, shared_by, and the form's
 *                    parts (topic, number, hours, time, ticks, comments).
 */
function sxp_observe_get( $id ) {
	$one   = sxp_bill_record_get( 'sxp_observe', (int) $id, sxp_observe_fields() );
	$known = sxp_courses_expected();
	if ( ! $one || ! in_array( $one['state'], array( 'draft', 'sent' ), true ) || ! isset( $known[ $one['course'] ] ) ) {
		return null;
	}
	foreach ( array( 'tutor', 'by', 'at', 'read', 'seen', 'seen_by', 'shared', 'shared_by' ) as $number ) {
		$one[ $number ] = (int) $one[ $number ];
	}
	$form = sxp_observe_tidy( json_decode( $one['form'], true ) );
	unset( $one['form'] );
	return $one + $form;
}

/**
 * How many lines of an observation are ticked, and of how many.
 *
 * @return int[] array( ticked, lines ).
 */
function sxp_observe_count( $one ) {
	$ticked = 0;
	$lines  = 0;
	foreach ( sxp_observe_form()['groups'] as $g => $group ) {
		$lines  += count( $group['ticks'] );
		$ticked += (int) array_sum( array_map( 'intval', (array) ( $one['ticks'][ $g ] ?? array() ) ) );
	}
	return array( $ticked, $lines );
}

/**
 * The same in words: "14 of 16 ticked".
 */
function sxp_observe_count_line( $one ) {
	list( $ticked, $lines ) = sxp_observe_count( $one );
	return $ticked . ' of ' . $lines . ' ticked';
}

/**
 * The day of a lesson in words, from 2027-02-04: "Thursday 4 February".
 */
function sxp_observe_day( $lesson ) {
	$day = DateTimeImmutable::createFromFormat( '!Y-m-d', (string) $lesson, new DateTimeZone( 'Africa/Johannesburg' ) );
	return $day ? sxp_demo_day( $day->getTimestamp() + 12 * HOUR_IN_SECONDS ) : '';
}

/**
 * The day and the time of an observation: "Thursday 4 February at 17:00".
 */
function sxp_observe_when( $one ) {
	$time = (string) ( $one['time'] ?? '' );
	return sxp_observe_day( $one['lesson'] ) . ( '' !== $time ? ' at ' . $time : '' );
}

/**
 * May this person observe the lessons of this course? The subject's Subject Advisor, and a director.
 *
 * @param int|WP_User $user An account, or its number.
 * @param string      $key  The course, as the year's list names it.
 */
function sxp_observe_may_write( $user, $key ) {
	$user  = is_object( $user ) ? $user : get_userdata( (int) $user );
	$known = sxp_courses_expected();
	if ( ! $user || empty( $user->ID ) || ! is_string( $key ) || ! isset( $known[ $key ] ) ) {
		return false;
	}
	return user_can( $user, 'manage_options' ) || sxp_team_advises( $user, $key );
}

/**
 * Whose lessons this person may observe: each tutor with each of their courses, by the tutor's name and then in the
 * order of the year's list. Nobody observes themselves.
 *
 * @return array[] Each: value (tutor's number, a bar, the course's key), tutor (the number), name, course and title.
 */
function sxp_observe_pairs( $user_id ) {
	$user  = get_userdata( (int) $user_id );
	$known = sxp_courses_expected();
	$pairs = array();
	if ( ! $user || ! sxp_is_team( $user ) || ! function_exists( 'sxp_office_tutors' ) ) {
		return $pairs;
	}
	$tutors = sxp_office_tutors();
	foreach ( array_keys( $known ) as $key ) {
		if ( ! sxp_observe_may_write( $user, $key ) ) {
			continue;
		}
		foreach ( $tutors as $tutor ) {
			if ( (int) $tutor->ID !== (int) $user->ID && sxp_team_teaches( $tutor, $key ) ) {
				$pairs[] = array(
					'value'  => (int) $tutor->ID . '|' . $key,
					'tutor'  => (int) $tutor->ID,
					'name'   => sxp_pay_name( (int) $tutor->ID ),
					'course' => $key,
					'title'  => $known[ $key ]['title'],
				);
			}
		}
	}
	// By name; a tutor's courses keep the order of the year's list.
	$order = array_flip( array_keys( $known ) );
	usort(
		$pairs,
		function ( $a, $b ) use ( $order ) {
			return array( $a['name'], $a['tutor'], $order[ $a['course'] ] ) <=> array( $b['name'], $b['tutor'], $order[ $b['course'] ] );
		}
	);
	return $pairs;
}

/**
 * May this person open this observation? Its writer always. Once it is submitted: a director, and the subject's
 * Subject Advisors. The tutor it is about only once a director has shared it with them, whatever else they are.
 *
 * @param int|WP_User $user An account, or its number.
 * @param array|null  $one  From sxp_observe_get().
 */
function sxp_observe_may_read( $user, $one ) {
	$user = is_object( $user ) ? $user : get_userdata( (int) $user );
	if ( ! $user || empty( $user->ID ) || ! $one || ! sxp_is_team( $user ) || sxp_is_va( $user ) ) {
		return false;
	}
	if ( (int) $user->ID === $one['by'] ) {
		return true;
	}
	if ( 'sent' !== $one['state'] ) {
		return false;
	}
	if ( user_can( $user, 'manage_options' ) ) {
		return true;
	}
	if ( (int) $user->ID === $one['tutor'] ) {
		return (bool) $one['shared'];
	}
	return sxp_team_advises( $user, $one['course'] );
}

/**
 * The observations a person has on the page: their own drafts (the newest lesson first), and the submitted ones
 * they may read (the newest first).
 *
 * @return array drafts and sent, each a list from sxp_observe_get().
 */
function sxp_observe_list( $user_id ) {
	$user = get_userdata( (int) $user_id );
	$mine = array(
		'drafts' => array(),
		'sent'   => array(),
	);
	if ( ! $user || ! sxp_is_team( $user ) || sxp_is_va( $user ) ) {
		return $mine;
	}
	foreach ( sxp_bill_record_find( 'sxp_observe', 'by', (string) (int) $user->ID ) as $id ) {
		$one = sxp_observe_get( $id );
		if ( $one && 'draft' === $one['state'] ) {
			$mine['drafts'][] = $one;
		}
	}
	// A tutor who is nothing more has the ones about them; a Subject Advisor and a director are looked up from all.
	$wide = user_can( $user, 'manage_options' ) || sxp_is_advisor( $user );
	$ids  = $wide ? sxp_bill_record_find( 'sxp_observe', 'state', 'sent' ) : sxp_bill_record_find( 'sxp_observe', 'tutor', (string) (int) $user->ID );
	foreach ( $ids as $id ) {
		$one = sxp_observe_get( $id );
		if ( $one && 'sent' === $one['state'] && sxp_observe_may_read( $user, $one ) ) {
			$mine['sent'][] = $one;
		}
	}
	usort(
		$mine['drafts'],
		function ( $a, $b ) {
			return array( $b['lesson'], $b['id'] ) <=> array( $a['lesson'], $a['id'] );
		}
	);
	usort(
		$mine['sent'],
		function ( $a, $b ) {
			return array( $b['at'], $b['id'] ) <=> array( $a['at'], $a['id'] );
		}
	);
	return $mine;
}

/**
 * Of a list of submitted observations, the reports no director has opened yet. A director's own report is the
 * directors' already (sxp_observe_save()).
 *
 * @param array[] $sent From sxp_observe_list().
 */
function sxp_observe_fresh( $sent ) {
	return array_values(
		array_filter(
			$sent,
			function ( $one ) {
				return ! $one['seen'];
			}
		)
	);
}

/**
 * Starts an observation as a draft. The first thing that is not right is said in $errors, by box.
 *
 * @param string $pair   The tutor's number, a bar, the course's key: one of sxp_observe_pairs().
 * @param string $lesson The day of the lesson, as 2027-02-04.
 * @return int The new observation's number, or 0.
 */
function sxp_observe_start( $pair, $lesson, &$errors ) {
	$me    = (int) get_current_user_id();
	$found = null;
	foreach ( sxp_observe_pairs( $me ) as $one ) {
		if ( $one['value'] === (string) $pair ) {
			$found = $one;
		}
	}
	if ( ! $found ) {
		$errors['pair'] = 'Choose the tutor and the course.';
		return 0;
	}
	$lesson = trim( (string) $lesson );
	$day    = DateTimeImmutable::createFromFormat( '!Y-m-d', $lesson, new DateTimeZone( 'Africa/Johannesburg' ) );
	if ( ! $day || $day->format( 'Y-m-d' ) !== $lesson ) {
		$errors['lesson'] = 'Choose the day of the lesson.';
		return 0;
	}
	$today = sxp_now()->format( 'Y-m-d' );
	if ( strcmp( $lesson, $today ) > 0 ) {
		$errors['lesson'] = 'Choose a day that has been.';
		return 0;
	}
	if ( strcmp( $lesson, sxp_now()->modify( '-' . (int) sxp_observe_limits()['back'] . ' days' )->format( 'Y-m-d' ) ) < 0 ) {
		$errors['lesson'] = 'Choose a day within the last year.';
		return 0;
	}
	foreach ( sxp_bill_record_find( 'sxp_observe', 'by', (string) $me ) as $id ) {
		$one = sxp_observe_get( $id );
		if ( $one && $one['tutor'] === $found['tutor'] && $one['course'] === $found['course'] && $one['lesson'] === $lesson ) {
			$errors['lesson'] = 'You have an observation of this lesson already.';
			return 0;
		}
	}
	$id = sxp_bill_record_create(
		'sxp_observe',
		'Observation: ' . $found['title'] . ', ' . $lesson,
		sxp_observe_fields(),
		array(
			'course'    => $found['course'],
			'tutor'     => (string) $found['tutor'],
			'by'        => (string) $me,
			'lesson'    => $lesson,
			'state'     => 'draft',
			'form'      => (string) wp_json_encode( sxp_observe_tidy( array() ) ),
			'at'        => '',
			'read'      => '',
			'seen'      => '',
			'seen_by'   => '',
			'shared'    => '',
			'shared_by' => '',
		)
	);
	if ( ! $id ) {
		$errors['form'] = 'The observation could not be started. Please try again.';
		return 0;
	}
	return (int) $id;
}

/**
 * The form that was just sent, in the shape of sxp_observe_tidy().
 */
function sxp_observe_posted() {
	$limits = sxp_observe_limits();
	$cut    = function ( $text, $most ) {
		return function_exists( 'mb_substr' ) ? mb_substr( (string) $text, 0, $most ) : substr( (string) $text, 0, $most );
	};
	$form   = array(
		'topic'    => trim( $cut( sxp_posted( 'topic' ), $limits['topic'] ) ),
		'number'   => (int) sxp_posted( 'number' ),
		'hours'    => (int) sxp_posted( 'hours' ),
		'time'     => substr( sxp_posted( 'time' ), 0, 5 ),
		'ticks'    => array(),
		'comments' => trim( $cut( sxp_posted( 'comments', 'message' ), $limits['text'] ) ),
	);
	foreach ( sxp_observe_form()['groups'] as $g => $group ) {
		$form['ticks'][ $g ] = array();
		foreach ( array_keys( $group['ticks'] ) as $at ) {
			$form['ticks'][ $g ][ $at ] = '1' === sxp_posted( 'tick_' . $g . '_' . $at ) ? 1 : 0;
		}
	}
	return sxp_observe_tidy( $form );
}

/**
 * The first part of an observation that is still missing, for the line that asks for it. No tick is ever needed:
 * the form says "tick all that apply".
 *
 * @return array|null array( where, words ): the card's place on the form (0 Lesson Details, then the lists, then
 *                    the comments), and the line.
 */
function sxp_observe_missing( $form ) {
	$last = count( sxp_observe_form()['groups'] ) + 1;
	if ( '' === trim( (string) ( $form['topic'] ?? '' ) ) ) {
		return array( 0, 'Please add the topic of the lesson.' );
	}
	if ( empty( $form['number'] ) ) {
		return array( 0, 'Please add the lesson number.' );
	}
	if ( '' === (string) ( $form['time'] ?? '' ) ) {
		return array( 0, 'Please add the time of the observation.' );
	}
	if ( empty( $form['hours'] ) ) {
		return array( 0, 'Please choose the lesson duration.' );
	}
	if ( '' === trim( (string) ( $form['comments'] ?? '' ) ) ) {
		return array( $last, 'Please add your comments.' );
	}
	return null;
}

/**
 * Saves the form that was just sent, as a draft or as the finished report.
 *
 * @param int  $id     The observation.
 * @param bool $submit True for Submit Report, false for Save Draft.
 * @return string sent; missing (a part is not filled in: kept as a draft); draft; or '' when this person did not
 *                write it or it was submitted already.
 */
function sxp_observe_save( $id, $submit ) {
	$me  = (int) get_current_user_id();
	$one = sxp_observe_get( $id );
	if ( ! $one || $one['by'] !== $me || 'draft' !== $one['state'] || ! sxp_observe_may_write( $me, $one['course'] ) ) {
		return '';
	}
	$form = sxp_observe_posted();
	$data = array( 'form' => (string) wp_json_encode( $form ) );
	if ( $submit && ! sxp_observe_missing( $form ) ) {
		$now           = (string) sxp_now()->getTimestamp();
		$data['state'] = 'sent';
		$data['at']    = $now;
		if ( user_can( $me, 'manage_options' ) ) {
			// A director's own report is the directors' already.
			$data['seen']    = $now;
			$data['seen_by'] = (string) $me;
		}
		sxp_bill_record_set( $one['id'], sxp_observe_fields(), $data );
		$one = sxp_observe_get( $one['id'] );
		sxp_mail_observe_report( $one );
		// The observation is work a Subject Advisor logs: it adds its own line to their task log.
		sxp_observe_log( $me, $one );
		return 'sent';
	}
	sxp_bill_record_set( $one['id'], sxp_observe_fields(), $data );
	return $submit ? 'missing' : 'draft';
}

/**
 * Shares a submitted report with the tutor it is about: they are emailed, and read all of it from then on. Only a
 * director does, and once. Proposed.
 */
function sxp_observe_share( $id ) {
	$me  = (int) get_current_user_id();
	$one = sxp_observe_get( $id );
	if ( ! $one || 'sent' !== $one['state'] || $one['shared'] || ! user_can( $me, 'manage_options' ) ) {
		return false;
	}
	sxp_bill_record_set(
		$one['id'],
		sxp_observe_fields(),
		array(
			'shared'    => (string) sxp_now()->getTimestamp(),
			'shared_by' => (string) $me,
		)
	);
	sxp_mail_observed( sxp_observe_get( $one['id'] ) );
	return true;
}

/**
 * Removes a draft for good. Only its writer does, and only while it is a draft.
 */
function sxp_observe_remove( $id ) {
	$one = sxp_observe_get( $id );
	if ( ! $one || $one['by'] !== (int) get_current_user_id() || 'draft' !== $one['state'] ) {
		return false;
	}
	wp_delete_post( (int) $one['id'], true );
	return true;
}

/**
 * Notes who opened a submitted report, the first time: a director (the first of them), and the tutor it was shared
 * with.
 */
function sxp_observe_opened( $one, $user_id ) {
	$user_id = (int) $user_id;
	if ( ! $one || 'sent' !== $one['state'] ) {
		return;
	}
	$now = (string) sxp_now()->getTimestamp();
	if ( $one['shared'] && ! $one['read'] && $user_id === $one['tutor'] ) {
		sxp_bill_record_set( $one['id'], sxp_observe_fields(), array( 'read' => $now ) );
	}
	if ( ! $one['seen'] && $user_id !== $one['by'] && user_can( $user_id, 'manage_options' ) ) {
		sxp_bill_record_set(
			$one['id'],
			sxp_observe_fields(),
			array(
				'seen'    => $now,
				'seen_by' => (string) $user_id,
			)
		);
	}
}

/**
 * To each director: the report of a lesson observation was submitted, and where to read it. The email carries no
 * tick and no comment. One person per email, and nobody is emailed about their own report.
 */
function sxp_mail_observe_report( $one ) {
	if ( ! $one || ! function_exists( 'sxp_pay_director_emails' ) ) {
		return;
	}
	$known = sxp_courses_expected();
	$title = $known[ $one['course'] ]['title'] ?? 'a course';
	$by    = sxp_pay_name( $one['by'] );
	$tutor = sxp_pay_name( $one['tutor'] );
	$own   = get_userdata( (int) $one['by'] );
	$lines = array(
		( '' !== $by ? $by : 'A Subject Advisor' ) . ' observed ' . ( '' !== $tutor ? $tutor . "'s" : "a tutor's" ) . ' live lesson of ' . sxp_observe_day( $one['lesson'] ) . ' for ' . $title . ', and submitted the report.',
		'',
		'It is on your dashboard, under Observations.',
		'',
		'Read it: ' . sxp_observe_page_url( array( 'id' => (string) $one['id'] ) ),
		'',
		'ScienceXperts eTutoring',
	);
	foreach ( sxp_pay_director_emails() as $to ) {
		if ( $own && 0 === strcasecmp( (string) $to, (string) $own->user_email ) ) {
			continue;
		}
		wp_mail( $to, 'Lesson observation report: ' . $title, implode( "\n", $lines ) );
	}
}

/**
 * To the tutor, when a director shares the report with them: a lesson of theirs was observed, and where to read
 * it. The email carries no tick and no comment.
 */
function sxp_mail_observed( $one ) {
	$tutor = $one ? get_userdata( (int) $one['tutor'] ) : null;
	if ( ! $tutor || ! is_email( $tutor->user_email ) ) {
		return;
	}
	$known = sxp_courses_expected();
	$title = $known[ $one['course'] ]['title'] ?? 'your course';
	$name  = sxp_pay_name( $one['by'] );
	$lines = array(
		( '' !== $name ? $name : 'Your Subject Advisor' ) . ' observed your live lesson of ' . sxp_observe_day( $one['lesson'] ) . ' for ' . $title . ', and the directors have shared the report with you.',
		'',
		'It is on your dashboard, under Observations.',
		'',
		'Read it: ' . sxp_observe_page_url( array( 'id' => (string) $one['id'] ) ),
		'',
		'ScienceXperts eTutoring',
	);
	wp_mail( $tutor->user_email, 'Your lesson was observed: ' . $title, implode( "\n", $lines ) );
}

/**
 * Adds a line for a submitted observation to its writer's task log, on the day it was submitted. Only a Subject
 * Advisor keeps such a line; each observation adds one, once.
 */
function sxp_observe_log( $user_id, $one ) {
	$user_id = (int) $user_id;
	if ( ! $one || ! function_exists( 'sxp_log_kind' ) || 'sa' !== sxp_log_kind( $user_id ) ) {
		return;
	}
	$known  = sxp_courses_expected();
	$at     = (int) $one['at'] ? (int) $one['at'] : sxp_now()->getTimestamp();
	$ref    = 'observe-' . (int) $one['id'];
	$day    = sxp_demo_moment( $at );
	$sheet  = sxp_log_read( $user_id, $day->format( 'Y-m' ) );
	$cat    = sxp_log_cat( $sheet['kind'], 'Session observation' );
	$limits = sxp_log_limits();
	if ( 'sa' !== $sheet['kind'] || ! $cat || in_array( $ref, $sheet['refs'], true ) || count( $sheet['lines'] ) >= $limits['lines'] ) {
		return;
	}
	$desc             = 'Session observation with written report: ' . ( $known[ $one['course'] ]['title'] ?? '' ) . ', ' . sxp_pay_name( $one['tutor'] ) . ', lesson of ' . sxp_observe_day( $one['lesson'] );
	$sheet['lines'][] = array(
		'id'      => (int) $sheet['next'],
		'date'    => $day->format( 'Y-m-d' ),
		'cat'     => $cat['c'],
		'desc'    => function_exists( 'mb_substr' ) ? mb_substr( $desc, 0, $limits['desc'] ) : substr( $desc, 0, $limits['desc'] ),
		'qty'     => 1.0,
		'rate'    => null,
		'link'    => sxp_observe_page_url( array( 'id' => (string) $one['id'] ) ),
		'notes'   => '',
		'at'      => $at,
		'edited'  => 0,
		'late'    => (bool) $sheet['submitted'],
		'removed' => 0,
		'files'   => array(),
		'auto'    => $ref,
	);
	$sheet['next']    = (int) $sheet['next'] + 1;
	$sheet['refs'][]  = $ref;
	if ( $sheet['submitted'] ) {
		$sheet['changed'] = $at;
	}
	sxp_log_keep( $sheet );
}

/**
 * What waits for a tutor on Home: the reports shared with them that they have not opened yet.
 *
 * @return array[] None, or one row: count, title, line, button, ghost and link.
 */
function sxp_observe_waiting( $user_id ) {
	$user = get_userdata( (int) $user_id );
	if ( ! $user || ! sxp_is_tutor( $user ) ) {
		return array();
	}
	$mine = array();
	foreach ( sxp_bill_record_find( 'sxp_observe', 'tutor', (string) (int) $user->ID ) as $id ) {
		$one = sxp_observe_get( $id );
		if ( $one && 'sent' === $one['state'] && $one['shared'] && ! $one['read'] ) {
			$mine[] = $one;
		}
	}
	if ( ! $mine ) {
		return array();
	}
	usort(
		$mine,
		function ( $a, $b ) {
			return $b['shared'] <=> $a['shared'];
		}
	);
	$one  = 1 === count( $mine );
	$name = sxp_pay_name( $mine[0]['by'] );
	return array(
		array(
			'count'  => count( $mine ),
			'title'  => $one ? 'Observation To Read' : 'Observations To Read',
			'line'   => ( '' !== $name ? $name : 'Your Subject Advisor' ) . ' observed your lesson of ' . sxp_observe_day( $mine[0]['lesson'] ) . '.' . ( $one ? '' : ' There are more.' ),
			'button' => 'Open Observations',
			'ghost'  => false,
			'link'   => sxp_observe_page_url(),
			'at'     => min( array_column( $mine, 'shared' ) ),
		),
	);
}

/**
 * What waits for a director on Home: the reports no director has opened yet.
 *
 * @return array[] None, or one row as sxp_office_rows() makes them.
 */
function sxp_observe_director_rows() {
	$new = array();
	foreach ( sxp_bill_record_find( 'sxp_observe', 'state', 'sent' ) as $id ) {
		$one = sxp_observe_get( $id );
		if ( $one && 'sent' === $one['state'] && ! $one['seen'] ) {
			$new[] = $one;
		}
	}
	if ( ! $new ) {
		return array();
	}
	usort(
		$new,
		function ( $a, $b ) {
			return $a['at'] <=> $b['at'];
		}
	);
	$one   = 1 === count( $new );
	$by    = sxp_pay_name( $new[0]['by'] );
	$tutor = sxp_pay_name( $new[0]['tutor'] );
	return array(
		array(
			'count'  => count( $new ),
			'title'  => $one ? 'Observation Report To Read' : 'Observation Reports To Read',
			'line'   => $one ? ( '' !== $by ? $by : 'A Subject Advisor' ) . ' observed ' . ( '' !== $tutor ? $tutor . "'s" : "a tutor's" ) . ' lesson of ' . sxp_observe_day( $new[0]['lesson'] ) . '.' : 'The Subject Advisors submitted them.',
			'button' => 'Open Observations',
			'link'   => sxp_observe_page_url(),
			'ghost'  => false,
			'for'    => 'director',
			'at'     => (int) $new[0]['at'],
		),
	);
}

/**
 * What became of Observe A Lesson when it was not right, for the page to show: its errors (box => line; "form" is
 * about the whole form) and what was chosen.
 */
function sxp_observe_try( $set = null ) {
	static $try = array(
		'errors' => array(),
		'values' => array(),
	);
	if ( is_array( $set ) ) {
		$try = $set + array(
			'errors' => array(),
			'values' => array(),
		);
	}
	return $try;
}

/**
 * The one-time code a form on the Observations page carries: for one person, one thing and one observation.
 */
function sxp_observe_code( $form, $id = 0 ) {
	return wp_create_nonce( 'sxp_observe_' . $form . '_' . (int) get_current_user_id() . '_' . (int) $id );
}

/**
 * Answers the Observations page's forms, before the page is drawn: Observe A Lesson (start), the form itself
 * (draft, send), Remove Draft (remove) and Share With The Tutor (share).
 */
function sxp_observe_handle() {
	if ( ! is_page( 'observations' ) || ! is_user_logged_in() || ! sxp_is_post() ) {
		return;
	}
	$wish = sxp_posted( 'sxp_observe' );
	if ( ! in_array( $wish, array( 'start', 'draft', 'send', 'remove', 'share' ), true ) ) {
		return;
	}
	$me   = (int) get_current_user_id();
	$id   = 'start' === $wish ? 0 : (int) sxp_posted( 'id' );
	$form = in_array( $wish, array( 'draft', 'send' ), true ) ? 'save' : $wish;
	$good = (bool) wp_verify_nonce( sxp_posted( 'code' ), 'sxp_observe_' . $form . '_' . $me . '_' . $id );
	nocache_headers();
	if ( 'start' === $wish ) {
		$errors = array();
		$typed  = array(
			'pair'   => sxp_posted( 'pair' ),
			'lesson' => sxp_posted( 'lesson' ),
		);
		if ( ! $good ) {
			$errors['form'] = 'This page was open for a long time. Please try again.';
		} else {
			$new = sxp_observe_start( $typed['pair'], $typed['lesson'], $errors );
			if ( $new ) {
				wp_safe_redirect( sxp_observe_page_url( array( 'id' => (string) $new ) ) );
				exit;
			}
		}
		sxp_observe_try(
			array(
				'errors' => $errors,
				'values' => $typed,
			)
		);
		return;
	}
	$one  = sxp_observe_get( $id );
	$mine = $one && sxp_observe_may_read( $me, $one );
	$did  = 'again';
	if ( $mine && $good ) {
		if ( 'share' === $wish ) {
			$did = sxp_observe_share( $id ) ? 'shared' : 'again';
		} elseif ( 'remove' === $wish ) {
			if ( sxp_observe_remove( $id ) ) {
				// Back to the lists, where the draft is no longer: the mock says nothing more.
				wp_safe_redirect( sxp_observe_page_url() );
				exit;
			}
		} else {
			$saved = sxp_observe_save( $id, 'send' === $wish );
			$did   = '' !== $saved ? $saved : 'again';
		}
	}
	wp_safe_redirect( sxp_observe_page_url( ( $mine ? array( 'id' => (string) $id ) : array() ) + array( 'did' => $did ) ) );
	exit;
}
add_action( 'template_redirect', 'sxp_observe_handle', 5 );
