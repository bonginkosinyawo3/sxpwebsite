<?php
/**
 * Session observations: what a Subject Advisor saw in a tutor's live lesson (owner, 5 Dec: "Session observation" is
 * among a Subject Advisor's work; 23 Dec: build "the observation form", properly). Proposed.
 *
 * The dashboard page /observations/ (the theme's page-observations.php; the mock: mock/templates/observations.html
 * and observation.html).
 *
 *   Who observes  The Subject Advisor of the course's subject (the subjects ticked on their account), and a director
 *                 for any course. They choose the tutor with the course and the day of the lesson, then rate five
 *                 things from 1 to 5, each with room for a note, say what went well and what to work on, and choose
 *                 the outcome. A draft can be saved and removed, and is its writer's alone.
 *   Once sent     It cannot be changed. The tutor is emailed that it is there (the email carries no rating and no
 *                 comment) and reads all of it on the page, which keeps when they first did. The subject's Subject
 *                 Advisors and the directors read it too. A VA has no observations: they are about a person's work.
 *   Task Log      A Subject Advisor's observation adds its own line to their task log (Session observation).
 *
 * The owner has not sent a form for observing a session. Three of the five things are asked and levelled in the
 * words of the owner's demo video form (inc/demo-reviews.php); Lesson Preparation and Use Of The Online Classroom,
 * and the three outcomes, are Claude's.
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
 * The form: the five things that are rated, each with its five levels from 5 down to 1, and the outcomes.
 */
function sxp_observe_form() {
	$demo = sxp_demo_form()['criteria'];
	$from = function ( $one ) {
		return array(
			't'      => $one['t'],
			'q'      => $one['q'],
			'levels' => $one['levels'],
		);
	};
	return array(
		'criteria' => array(
			array(
				't'      => 'Lesson Preparation',
				'q'      => 'How well was the lesson prepared, and did it follow the class plan and the ATP?',
				'levels' => array( 'Fully prepared: the class plan was posted and followed, and the lesson is on track with the ATP', 'Well prepared, with small departures from the class plan or the ATP', 'Prepared, but the lesson drifted from the class plan or is behind the ATP', 'Little sign of preparation, and no class plan was posted', 'Not prepared for the lesson' ),
			),
			$from( $demo[2] ),
			$from( $demo[1] ),
			$from( $demo[3] ),
			array(
				't'      => 'Use Of The Online Classroom',
				'q'      => 'How well does the tutor use the screen, the pen and the time?',
				'levels' => array( 'Clear on-screen writing throughout, a steady pace, and the lesson started and ended on time', 'Clear writing and good use of the screen, and on time', 'Writing or screen sharing was inconsistent, or the lesson ran over', 'Limited on-screen writing or interaction, and the time was poorly used', 'No writing or visual explanation, or the lesson started late or ended early' ),
			),
		),
		'outcomes' => array( 'Meets the standard', 'Meets the standard with support', 'Follow-up observation needed' ),
	);
}

/**
 * The most letters each box holds, and how many days back a lesson may be.
 */
function sxp_observe_limits() {
	return array(
		'note' => 1000,
		'text' => 2000,
		'back' => 366,
	);
}

/**
 * An observation's details. course: the course's key. tutor, by: the accounts of the tutor and of who observed.
 * lesson: the day of the lesson (2027-02-04). state: draft or sent. form: what is filled in, as JSON (ratings,
 * notes, well, work, outcome). at: when it was submitted. read: when the tutor first opened it.
 */
function sxp_observe_fields() {
	return array( 'course', 'tutor', 'by', 'lesson', 'state', 'form', 'at', 'read' );
}

/**
 * What is filled in on a form, in one shape: five ratings (0: not rated), five notes, the two summaries and the
 * outcome (-1: not chosen).
 *
 * @param mixed $form Anything; what is not right in it is left empty.
 */
function sxp_observe_tidy( $form ) {
	$form  = is_array( $form ) ? $form : array();
	$known = sxp_observe_form();
	$clean = array(
		'ratings' => array(),
		'notes'   => array(),
		'well'    => is_string( $form['well'] ?? null ) ? $form['well'] : '',
		'work'    => is_string( $form['work'] ?? null ) ? $form['work'] : '',
		'outcome' => ( isset( $form['outcome'] ) && is_numeric( $form['outcome'] ) && isset( $known['outcomes'][ (int) $form['outcome'] ] ) ) ? (int) $form['outcome'] : -1,
	);
	foreach ( array_keys( $known['criteria'] ) as $at ) {
		$rating             = (int) ( $form['ratings'][ $at ] ?? 0 );
		$clean['ratings'][] = ( $rating >= 1 && $rating <= 5 ) ? $rating : 0;
		$clean['notes'][]   = is_string( $form['notes'][ $at ] ?? null ) ? $form['notes'][ $at ] : '';
	}
	return $clean;
}

/**
 * One observation, or null.
 *
 * @return array|null id, course, tutor, by, lesson, state, at, read, and the form's parts (ratings, notes, well, work,
 *                    outcome).
 */
function sxp_observe_get( $id ) {
	$one   = sxp_bill_record_get( 'sxp_observe', (int) $id, sxp_observe_fields() );
	$known = sxp_courses_expected();
	if ( ! $one || ! in_array( $one['state'], array( 'draft', 'sent' ), true ) || ! isset( $known[ $one['course'] ] ) ) {
		return null;
	}
	foreach ( array( 'tutor', 'by', 'at', 'read' ) as $number ) {
		$one[ $number ] = (int) $one[ $number ];
	}
	$form = sxp_observe_tidy( json_decode( $one['form'], true ) );
	unset( $one['form'] );
	return $one + $form;
}

/**
 * The points of an observation, out of 25.
 */
function sxp_observe_total( $one ) {
	return (int) array_sum( array_map( 'intval', (array) ( $one['ratings'] ?? array() ) ) );
}

/**
 * The day of a lesson in words, from 2027-02-04: "Thursday 4 February".
 */
function sxp_observe_day( $lesson ) {
	$day = DateTimeImmutable::createFromFormat( '!Y-m-d', (string) $lesson, new DateTimeZone( 'Africa/Johannesburg' ) );
	return $day ? sxp_demo_day( $day->getTimestamp() + 12 * HOUR_IN_SECONDS ) : '';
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
 * May this person open this observation? Its writer always. Once it is submitted: the tutor it is about, the
 * subject's Subject Advisors and a director.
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
	return (int) $user->ID === $one['tutor'] || sxp_observe_may_write( $user, $one['course'] );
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
 * Of a list of submitted observations, the ones that ask for a follow-up and have none yet: the newest lesson of a
 * tutor in a course says Follow-up observation needed.
 *
 * @param array[] $sent From sxp_observe_list().
 */
function sxp_observe_follow_ups( $sent ) {
	$again = array();
	foreach ( $sent as $one ) {
		if ( 2 !== $one['outcome'] ) {
			continue;
		}
		$later = false;
		foreach ( $sent as $other ) {
			if ( $other['tutor'] === $one['tutor'] && $other['course'] === $one['course'] && strcmp( $other['lesson'], $one['lesson'] ) > 0 ) {
				$later = true;
			}
		}
		if ( ! $later ) {
			$again[] = $one;
		}
	}
	return $again;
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
			'course' => $found['course'],
			'tutor'  => (string) $found['tutor'],
			'by'     => (string) $me,
			'lesson' => $lesson,
			'state'  => 'draft',
			'form'   => (string) wp_json_encode( sxp_observe_tidy( array() ) ),
			'at'     => '',
			'read'   => '',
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
		'ratings' => array(),
		'notes'   => array(),
		'well'    => trim( $cut( sxp_posted( 'well', 'message' ), $limits['text'] ) ),
		'work'    => trim( $cut( sxp_posted( 'work', 'message' ), $limits['text'] ) ),
		'outcome' => '' === sxp_posted( 'outcome' ) ? -1 : (int) sxp_posted( 'outcome' ),
	);
	foreach ( array_keys( sxp_observe_form()['criteria'] ) as $at ) {
		$form['ratings'][] = (int) sxp_posted( 'rating_' . $at );
		$form['notes'][]   = trim( $cut( sxp_posted( 'note_' . $at, 'message' ), $limits['note'] ) );
	}
	return sxp_observe_tidy( $form );
}

/**
 * The first part of an observation that is still missing, for the line that asks for it. A note is never needed.
 *
 * @return array|null array( where, words ): the card's place on the form (the five things, then 5 What Went Well,
 *                    6 What To Work On, 7 Outcome), and the line.
 */
function sxp_observe_missing( $form ) {
	$known = sxp_observe_form();
	$count = count( $known['criteria'] );
	foreach ( $known['criteria'] as $at => $one ) {
		if ( empty( $form['ratings'][ $at ] ) ) {
			return array( $at, 'Please rate ' . $one['t'] . ' first.' );
		}
	}
	if ( '' === trim( (string) ( $form['well'] ?? '' ) ) ) {
		return array( $count, 'Please say what went well.' );
	}
	if ( '' === trim( (string) ( $form['work'] ?? '' ) ) ) {
		return array( $count + 1, 'Please say what to work on.' );
	}
	if ( ! isset( $known['outcomes'][ (int) ( $form['outcome'] ?? -1 ) ] ) ) {
		return array( $count + 2, 'Please choose the outcome.' );
	}
	return null;
}

/**
 * Saves the form that was just sent, as a draft or as the finished observation.
 *
 * @param int  $id     The observation.
 * @param bool $submit True for Submit Observation, false for Save Draft.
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
		$data['state'] = 'sent';
		$data['at']    = (string) sxp_now()->getTimestamp();
		sxp_bill_record_set( $one['id'], sxp_observe_fields(), $data );
		$one = sxp_observe_get( $one['id'] );
		sxp_mail_observed( $one );
		// The observation is work a Subject Advisor logs: it adds its own line to their task log.
		sxp_observe_log( $me, $one );
		return 'sent';
	}
	sxp_bill_record_set( $one['id'], sxp_observe_fields(), $data );
	return $submit ? 'missing' : 'draft';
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
 * Notes that the tutor opened their observation, the first time they do.
 */
function sxp_observe_opened( $one, $user_id ) {
	if ( $one && 'sent' === $one['state'] && ! $one['read'] && (int) $user_id === $one['tutor'] ) {
		sxp_bill_record_set( $one['id'], sxp_observe_fields(), array( 'read' => (string) sxp_now()->getTimestamp() ) );
	}
}

/**
 * To the tutor: a lesson of theirs was observed, and where to read it. The email carries no rating and no comment.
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
		( '' !== $name ? $name : 'Your Subject Advisor' ) . ' observed your live lesson of ' . sxp_observe_day( $one['lesson'] ) . ' for ' . $title . '.',
		'',
		'What they saw, what went well and what to work on are on your dashboard, under Observations.',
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
 * What waits for a tutor on Home: the observations of their lessons they have not opened yet.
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
		if ( $one && 'sent' === $one['state'] && ! $one['read'] ) {
			$mine[] = $one;
		}
	}
	if ( ! $mine ) {
		return array();
	}
	usort(
		$mine,
		function ( $a, $b ) {
			return $b['at'] <=> $a['at'];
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
			'at'     => min( array_column( $mine, 'at' ) ),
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
 * (draft, send) and Remove Draft (remove).
 */
function sxp_observe_handle() {
	if ( ! is_page( 'observations' ) || ! is_user_logged_in() || ! sxp_is_post() ) {
		return;
	}
	$wish = sxp_posted( 'sxp_observe' );
	if ( ! in_array( $wish, array( 'start', 'draft', 'send', 'remove' ), true ) ) {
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
		if ( 'remove' === $wish ) {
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
