<?php
/**
 * Part of the stand-in for WordPress (shim.php): Tutor LMS's record of quiz attempts, with the two readers the
 * plugin uses, as Tutor LMS 4.2.4 has them (models/QuizModel.php). The attempts are the db's "attempts": each with
 * attempt_id, quiz_id, user_id, attempt_status (attempt_started, attempt_ended, review_required, attempt_timeout),
 * attempt_ended_at (on the site's own clock), earned_marks and total_marks.
 *
 * It also reads a quiz's answers (the db's quiz_paper: each question with its answers) and what was picked in an
 * attempt (attempt_answers, which shim-quiz-do.php writes).
 */

namespace Tutor\Models;

class QuizModel {
	// One person's attempts at one quiz, as rows, the newest first.
	public static function rows( $quiz_id, $user_id ) {
		global $shim;
		$rows = array();
		foreach ( $shim['db']['attempts'] ?? array() as $row ) {
			if ( (int) $row['quiz_id'] === (int) $quiz_id && (int) $row['user_id'] === (int) $user_id ) {
				$rows[] = (object) $row;
			}
		}
		usort(
			$rows,
			function ( $a, $b ) {
				return $b->attempt_id <=> $a->attempt_id;
			}
		);
		return $rows;
	}

	// One question's answers, in the builder's order, or false when there is no such question.
	public static function get_answers_by_quiz_question( $question_id, $rand = false ) {
		global $shim;
		foreach ( $shim['db']['quiz_paper'] ?? array() as $questions ) {
			foreach ( $questions as $question ) {
				if ( (int) $question['question_id'] === (int) $question_id ) {
					return array_map(
						function ( $answer ) use ( $question ) {
							return (object) ( $answer + array( 'belongs_question_id' => (int) $question['question_id'], 'belongs_question_type' => $question['question_type'], 'answer_view_format' => 'text' ) );
						},
						$question['answers']
					);
				}
			}
		}
		return false;
	}

	// What was answered in one attempt: a row for each question.
	public static function get_quiz_answers_by_attempt_id( $attempt_id, $add_index = false ) {
		global $shim;
		$rows = array();
		foreach ( $shim['db']['attempt_answers'] ?? array() as $row ) {
			if ( (int) $row['quiz_attempt_id'] === (int) $attempt_id ) {
				$rows[] = (object) $row;
			}
		}
		return $rows;
	}

	// Every attempt, the newest first, or false when there are none.
	public function quiz_attempts( $quiz_id = 0, $user_id = 0 ) {
		$rows = self::rows( $quiz_id, $user_id );
		return $rows ? $rows : false;
	}

	// The attempt that counts, by the setting quiz_grade_method (the highest by default). One still being answered never counts.
	public function get_quiz_attempt( $quiz_id = 0, $user_id = 0 ) {
		$rows = array_values(
			array_filter(
				self::rows( $quiz_id, $user_id ),
				function ( $row ) {
					return 'attempt_started' !== $row->attempt_status;
				}
			)
		);
		if ( ! $rows ) {
			return null;
		}
		$method = get_tutor_option( 'quiz_grade_method', 'highest_grade' );
		if ( 'first_attempt' === $method ) {
			return end( $rows );
		}
		if ( 'last_attempt' === $method ) {
			return $rows[0];
		}
		if ( 'average_grade' === $method ) {
			$row               = clone $rows[0];
			$row->earned_marks = array_sum( array_column( $rows, 'earned_marks' ) ) / count( $rows );
			$row->total_marks  = array_sum( array_column( $rows, 'total_marks' ) ) / count( $rows );
			return $row;
		}
		usort(
			$rows,
			function ( $a, $b ) {
				return (float) $b->earned_marks <=> (float) $a->earned_marks;
			}
		);
		return $rows[0];
	}
}
