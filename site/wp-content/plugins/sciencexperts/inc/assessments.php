<?php
/**
 * Quizzes and assignments, read from Tutor LMS for the Assessments page: what each learner still has to do,
 * what they handed in, and their marks.
 *
 * A quiz and an assignment are steps of a course, as lessons are (inc/learning.php). Tutor LMS keeps the rest:
 * - a quiz's attempts in its own table. A quiz is marked as soon as it is handed in, unless it has a question the
 *   tutor marks by hand; then it waits for the tutor. Which attempt gives the mark follows Tutor LMS's own setting
 *   (the highest, by default). Its times are written on the site's own clock.
 * - an assignment's options (how long the learner has, the total mark) with the assignment, and each time the
 *   learner hands it in as a note on the assignment. The due date is worked out by Tutor LMS.
 *   The mark and the time it was marked are kept with that note by Tutor LMS Pro, whose code we cannot read:
 *   their names here (assignment_mark, evaluate_time) are not proven yet. site/README.md lists the check.
 * With Tutor LMS switched off, a learner simply has none.
 */

defined( 'ABSPATH' ) || exit;

/**
 * A time Tutor LMS wrote on the site's own clock (its tutor_time(): the time plus the site's hours from GMT),
 * as a moment in seconds. 0 when there is none.
 */
function sxp_tutor_clock( $text ) {
	$text = trim( (string) $text );
	if ( '' === $text || 0 === strpos( $text, '0000' ) ) {
		return 0;
	}
	$at = strtotime( $text . ' UTC' );
	return false === $at ? 0 : $at - (int) round( (float) get_option( 'gmt_offset' ) * HOUR_IN_SECONDS );
}

/**
 * A time written in GMT (as WordPress keeps a note's date), as a moment in seconds. 0 when there is none.
 */
function sxp_gmt_clock( $text ) {
	$text = trim( (string) $text );
	if ( '' === $text || 0 === strpos( $text, '0000' ) ) {
		return 0;
	}
	$at = strtotime( $text . ' UTC' );
	return false === $at ? 0 : $at;
}

/**
 * A mark in a few words: "4 out of 5", "33 out of 40", "3.5 out of 5". '' when there is nothing to mark out of.
 */
function sxp_mark_words( $got, $of ) {
	$plain = function ( $n ) {
		return rtrim( rtrim( number_format( (float) $n, 2, '.', '' ), '0' ), '.' );
	};
	return ( is_numeric( $got ) && is_numeric( $of ) && (float) $of > 0 ) ? $plain( $got ) . ' out of ' . $plain( $of ) : '';
}

/**
 * Tutor LMS's record of quizzes, when Tutor LMS is on and has the parts asked for.
 */
function sxp_quiz_model() {
	if ( ! class_exists( '\Tutor\Models\QuizModel' ) ) {
		return null;
	}
	$model = new \Tutor\Models\QuizModel();
	return ( method_exists( $model, 'get_quiz_attempt' ) && method_exists( $model, 'quiz_attempts' ) ) ? $model : null;
}

/**
 * Where a person is with a quiz.
 *
 * @return array sent (when they last handed it in, in seconds; 0 when they have not),
 *               waiting (true while the tutor still has to mark it), mark (as sxp_mark_words(), '' while waiting).
 */
function sxp_quiz_result( $quiz_id, $user_id ) {
	static $known = array();
	$asked = (int) $quiz_id . ':' . (int) $user_id;
	if ( isset( $known[ $asked ] ) ) {
		return $known[ $asked ];
	}
	$result = array(
		'sent'    => 0,
		'waiting' => false,
		'mark'    => '',
	);
	$model  = sxp_quiz_model();
	// The attempt that counts, by Tutor LMS's setting. One still being answered does not count.
	$graded = $model ? $model->get_quiz_attempt( (int) $quiz_id, (int) $user_id ) : null;
	if ( ! is_object( $graded ) || empty( $graded->attempt_id ) ) {
		$known[ $asked ] = $result;
		return $result;
	}
	$sent = 0;
	foreach ( (array) $model->quiz_attempts( (int) $quiz_id, (int) $user_id ) as $attempt ) {
		if ( is_object( $attempt ) && 'attempt_started' !== ( $attempt->attempt_status ?? '' ) ) {
			$sent = max( $sent, sxp_tutor_clock( $attempt->attempt_ended_at ?? '' ) );
		}
	}
	$result['sent']    = $sent ? $sent : max( 1, sxp_tutor_clock( $graded->attempt_ended_at ?? '' ) );
	$result['waiting'] = 'review_required' === ( $graded->attempt_status ?? '' );
	if ( ! $result['waiting'] ) {
		$result['mark'] = sxp_mark_words( $graded->earned_marks ?? '', $graded->total_marks ?? '' );
	}
	$known[ $asked ] = $result;
	return $result;
}

/**
 * Has this person handed in this quiz? A quiz they started and left does not count.
 */
function sxp_quiz_sent( $quiz_id, $user_id ) {
	if ( sxp_quiz_model() ) {
		return sxp_quiz_result( $quiz_id, $user_id )['sent'] > 0;
	}
	// Without Tutor LMS's record of quizzes: its own, simpler answer.
	$tools = sxp_tutor_tools( 'has_attempted_quiz' );
	return $tools ? (bool) $tools->has_attempted_quiz( (int) $user_id, (int) $quiz_id ) : false;
}

/**
 * Where a person is with an assignment.
 *
 * @return array due (in seconds; 0 when it has no due date), sent (when they last handed it in; 0 when they have not),
 *               waiting (handed in and not marked yet), mark (as sxp_mark_words()), marked (when it was marked; 0 when not known).
 */
function sxp_assignment_result( $assignment_id, $user_id, $course_id ) {
	$result = array(
		'due'     => 0,
		'sent'    => 0,
		'waiting' => false,
		'mark'    => '',
		'marked'  => 0,
	);
	$tools  = sxp_tutor_tools( 'get_assignment_deadline_date_in_gmt' );
	if ( $tools ) {
		$result['due'] = sxp_gmt_clock( $tools->get_assignment_deadline_date_in_gmt( (int) $assignment_id, null, (int) $user_id, (int) $course_id ) );
	}
	$tools = sxp_tutor_tools( 'is_assignment_submitted' );
	$sent  = $tools ? $tools->is_assignment_submitted( (int) $assignment_id, (int) $user_id ) : array();
	if ( ! is_array( $sent ) || ! $sent ) {
		return $result;
	}
	// The newest one handed in: an assignment can allow more than one try.
	$latest = null;
	foreach ( $sent as $note ) {
		if ( is_object( $note ) && ( ! $latest || (int) $note->comment_ID > (int) $latest->comment_ID ) ) {
			$latest = $note;
		}
	}
	if ( ! $latest ) {
		return $result;
	}
	$result['sent'] = max( 1, sxp_gmt_clock( $latest->comment_date_gmt ?? '' ) );
	$got            = get_comment_meta( (int) $latest->comment_ID, 'assignment_mark', true );
	$tools          = sxp_tutor_tools( 'get_assignment_option' );
	$of             = $tools ? $tools->get_assignment_option( (int) $assignment_id, 'total_mark' ) : '';
	$result['mark'] = ( '' !== (string) $got ) ? sxp_mark_words( $got, $of ) : '';
	if ( '' === $result['mark'] ) {
		$result['waiting'] = true;
	} else {
		$result['marked'] = sxp_tutor_clock( get_comment_meta( (int) $latest->comment_ID, 'evaluate_time', true ) );
	}
	return $result;
}

/**
 * Every quiz and assignment in a person's courses, in course order.
 *
 * @return array[] Each: id, kind ('quiz' or 'assignment'), title, subject, link (Tutor LMS's own page for it, for now),
 *                 questions (a quiz's number of questions), and the rest of sxp_quiz_result() or sxp_assignment_result()
 *                 (due, sent, waiting, mark, marked; each there for both kinds).
 */
function sxp_assessments( $user_id ) {
	$list  = array();
	$known = sxp_courses_expected();
	$count = sxp_tutor_tools( 'total_questions_for_student_by_quiz' );
	foreach ( sxp_learner_course_ids( $user_id ) as $course_id ) {
		$key     = (string) get_post_meta( $course_id, '_sxp_course_key', true );
		$subject = isset( $known[ $key ] ) ? $known[ $key ]['subject'] : '';
		foreach ( sxp_course_steps( $course_id ) as $step ) {
			if ( 'tutor_quiz' === $step['kind'] ) {
				$item = array(
					'kind'      => 'quiz',
					'questions' => $count ? (int) $count->total_questions_for_student_by_quiz( $step['id'] ) : 0,
					'due'       => 0,
					'marked'    => 0,
				) + sxp_quiz_result( $step['id'], $user_id );
			} elseif ( 'tutor_assignments' === $step['kind'] ) {
				$item = array(
					'kind'      => 'assignment',
					'questions' => 0,
				) + sxp_assignment_result( $step['id'], $user_id, $course_id );
			} else {
				continue;
			}
			$list[] = array(
				'id'      => $step['id'],
				'title'   => $step['title'],
				'subject' => $subject,
				'link'    => (string) get_permalink( $step['id'] ),
			) + $item;
		}
	}
	return $list;
}
