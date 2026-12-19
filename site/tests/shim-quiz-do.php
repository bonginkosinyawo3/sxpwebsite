<?php
/**
 * Part of the stand-in for WordPress (shim.php): Tutor LMS starting an attempt at a quiz and marking it, as
 * Tutor LMS 4.2.4 does (classes/Quiz.php: quiz_attempt() and manage_attempt_answers()). Only what a quiz of
 * single-choice, true-or-false and multiple-choice questions needs is here.
 *
 * It reads the db's quiz_paper (a quiz's questions, each with its answers) and writes attempts and
 * attempt_answers: each with attempt_answer_id, user_id, quiz_id, question_id, quiz_attempt_id, given_answer,
 * question_mark, achieved_mark, is_correct.
 */

namespace TUTOR;

class Quiz {
	// Starts an attempt and answers its number. As Tutor LMS: it stops the visit when the person is not enrolled.
	public static function quiz_attempt( int $course_id, int $quiz_id, int $user_id, $attempt_status = 'attempt_started' ) {
		global $shim;
		if ( ! $course_id ) {
			wp_die( 'There is something went wrong with course, please check if quiz attached with a course' );
		}
		if ( ! in_array( (string) $course_id, tutor_utils()->get_enrolled_courses_ids_by_user( $user_id ), true ) ) {
			wp_die( 'Access Denied.' );
		}
		$shim['db']['attempts']   = $shim['db']['attempts'] ?? array();
		$id                       = max( array_merge( array( 700 ), array_map( 'intval', array_column( $shim['db']['attempts'], 'attempt_id' ) ) ) ) + 1;
		$shim['db']['attempts'][] = array(
			'attempt_id'               => $id,
			'course_id'                => $course_id,
			'quiz_id'                  => $quiz_id,
			'user_id'                  => $user_id,
			'total_questions'          => count( $shim['db']['quiz_paper'][ $quiz_id ] ?? array() ),
			'total_answered_questions' => 0,
			'attempt_status'           => $attempt_status,
			'attempt_started_at'       => current_time( 'mysql' ),
		);
		return $id;
	}

	// Marks what was answered and ends the attempt. $attempt_answers: [ attempt => [ 'quiz_question_ids' => [..],
	// 'quiz_question' => [ question => answer ] ] ]. Nothing happens unless the attempt is this person's and still open.
	public static function manage_attempt_answers( $attempt_answers, $attempt, $attempt_id, $course_id, $user_id ) {
		global $shim;
		if ( ! is_object( $attempt ) || (int) $attempt->user_id !== (int) $user_id || ! is_array( $attempt_answers ) || 'attempt_started' !== $attempt->attempt_status ) {
			return;
		}
		$paper = array();
		foreach ( $shim['db']['quiz_paper'][ $attempt->quiz_id ] ?? array() as $question ) {
			$paper[ (int) $question['question_id'] ] = $question;
		}
		$change = array();
		foreach ( $attempt_answers as $posted_attempt_id => $attempt_answer ) {
			if ( (int) $posted_attempt_id !== (int) $attempt_id ) {
				die( 'Operation not allowed, attempt mismatch' );
			}
			$question_ids = array_filter(
				(array) ( $attempt_answer['quiz_question_ids'] ?? array() ),
				function ( $id ) {
					return is_numeric( $id ) && (int) $id > 0;
				}
			);
			$quiz_answers = (array) ( $attempt_answer['quiz_question'] ?? array() );
			$total        = 0;
			$earned       = 0;
			foreach ( $question_ids as $question_id ) {
				// A question of another quiz counts for nothing.
				if ( ! isset( $paper[ (int) $question_id ] ) ) {
					continue;
				}
				$question = $paper[ (int) $question_id ];
				$given    = $quiz_answers[ $question_id ] ?? '';
				$right    = false;
				if ( 'multiple_choice' === ( $question['question_type'] ?? '' ) ) {
					// As Tutor LMS: the answers ticked, as a list, must be exactly the right ones; the list is kept serialised.
					$given = array_values( array_filter( (array) $given, fn ( $id ) => is_numeric( $id ) && (int) $id > 0 ) );
					$wants = array();
					foreach ( $question['answers'] as $answer ) {
						if ( ! empty( $answer['is_correct'] ) ) {
							$wants[] = (int) $answer['answer_id'];
						}
					}
					$right = 0 === count( array_diff( $wants, array_map( 'intval', $given ) ) ) && count( $wants ) === count( $given );
					$given = serialize( $given );
				} elseif ( is_array( $given ) ) {
					$given = ''; // a list where one answer's number is expected counts for nothing
				} else {
					foreach ( $question['answers'] as $answer ) {
						if ( (int) $answer['answer_id'] === (int) $given && ! empty( $answer['is_correct'] ) ) {
							$right = true;
						}
					}
				}
				$mark    = (float) ( $question['question_mark'] ?? 1 );
				$total  += $mark;
				$earned += $right ? $mark : 0;
				$shim['db']['attempt_answers']   = $shim['db']['attempt_answers'] ?? array();
				$shim['db']['attempt_answers'][] = array(
					'attempt_answer_id' => count( $shim['db']['attempt_answers'] ) + 1,
					'user_id'           => (int) $user_id,
					'quiz_id'           => (int) $attempt->quiz_id,
					'question_id'       => (int) $question_id,
					'quiz_attempt_id'   => (int) $attempt_id,
					'given_answer'      => (string) $given,
					'question_mark'     => $mark,
					'achieved_mark'     => $right ? $mark : 0,
					'is_correct'        => $right ? 1 : 0,
				);
			}
			$change = array(
				'total_marks'              => $total,
				'total_answered_questions' => count( $quiz_answers ),
				'earned_marks'             => $earned,
				'attempt_status'           => 'attempt_ended',
				'attempt_ended_at'         => current_time( 'mysql' ),
			);
		}
		foreach ( $shim['db']['attempts'] as $at => $row ) {
			if ( (int) $row['attempt_id'] === (int) $attempt_id ) {
				$shim['db']['attempts'][ $at ] = array_merge( $row, $change ? $change : array( 'attempt_status' => 'attempt_ended', 'attempt_ended_at' => current_time( 'mysql' ) ) );
			}
		}
		do_action( 'tutor_quiz/attempt_ended', $attempt_id, $course_id, $user_id );
	}
}
