<?php
/**
 * Doing a quiz or an assignment on our own page (the theme's page-assessment.php; the mock:
 * mock/templates/assessment.html). Tutor LMS still keeps the record, so its own screens (Quiz Attempts,
 * Assignments, its reports) stay true.
 *
 * A quiz is marked by Tutor LMS's own code. We start an attempt and hand Tutor LMS the answers, as its own quiz
 * page does (Quiz::quiz_attempt() and Quiz::manage_attempt_answers(), read in Tutor LMS 4.2.4). Our page shows a
 * quiz only when every question is one to pick a single answer from (single choice, or true or false), every
 * answer is text, and the quiz has no time limit. Any other quiz stays on Tutor LMS's own page.
 * Tutor LMS's builder keeps a new single choice question as "multiple_choice" with its "several right answers"
 * setting off (19 Dec, read in its assets/src/js/v3/shared/utils/quiz.ts): that counts as single choice here, and
 * its answer is handed to Tutor LMS as a list of one, which is how Tutor LMS marks that kind.
 * On our page every question shows, in the tutor's order (Proposed). A quiz is taken once, unless the tutor gave
 * it more tries in Tutor LMS's quiz settings: then our page offers Try Again until they are used (22 Dec, closing
 * gap L5; before, staff had to delete the first try). The rule is Tutor LMS's own, sxp_quiz_tries().
 *
 * An assignment is handed in as files: photos, a PDF or a Word document (Proposed: up to 10 files, 8 MB each).
 * The record is the note Tutor LMS reads (its is_assignment_submitted()): a note of the kind "tutor_assignment"
 * on the assignment, by the learner, marked "submitted". The files are kept locked (inc/files.php), not in the
 * Media Library. They open for the learner, their parent, the course's tutors, Subject Advisors and staff.
 * The note's text lists a link to each file, so the tutor finds them on Tutor LMS Pro's Assignments screen,
 * where the tutor gives the mark and the feedback. Tutor LMS Pro's code cannot be read here: how that screen
 * shows the note, and the names it saves the mark and the feedback under (assignment_mark, instructor_note,
 * evaluate_time), are not proven yet. site/README.md lists the check.
 */

defined( 'ABSPATH' ) || exit;

// ---------- Which steps our page shows, and to whom ----------

/**
 * What a step is for our page: 'quiz', 'assignment', or '' for anything else.
 */
function sxp_assess_kind( $step_id ) {
	$type = get_post_type( (int) $step_id );
	if ( 'tutor_quiz' === $type ) {
		return 'quiz';
	}
	return 'tutor_assignments' === $type ? 'assignment' : '';
}

/**
 * Does our own page show this quiz or assignment? Only a published one, in a published topic of one of the
 * year's courses. An assignment always; a quiz when sxp_quiz_paper() can draw it.
 */
function sxp_assess_ours( $step_id ) {
	$step_id = (int) $step_id;
	$kind    = sxp_assess_kind( $step_id );
	if ( '' === $kind || 'publish' !== get_post_status( $step_id ) || 'publish' !== get_post_status( (int) wp_get_post_parent_id( $step_id ) ) ) {
		return false;
	}
	if ( ! sxp_is_year_course( sxp_step_course_id( $step_id ) ) ) {
		return false;
	}
	return 'assignment' === $kind ? (bool) sxp_tutor_tools( 'is_assignment_submitted' ) : null !== sxp_quiz_paper( $step_id );
}

/**
 * May this learner open this quiz or assignment on our pages? It is one of ours, in a course they are enrolled in.
 * Never a member of the team: they see their courses as a learner does (inc/portal.php), and do no learner's work.
 */
function sxp_assess_is_open( $step_id, $user_id ) {
	if ( function_exists( 'sxp_is_team' ) && sxp_is_team( $user_id ) ) {
		return false;
	}
	// One its tutor has hidden from learners (the eye, inc/learning.php) is closed until it is shown again.
	return sxp_assess_ours( $step_id ) && ! sxp_step_hidden( $step_id ) && in_array( sxp_step_course_id( $step_id ), sxp_learner_course_ids( $user_id ), true );
}

/**
 * The address of our page for one quiz or assignment.
 *
 * @param int    $step_id The quiz or the assignment.
 * @param string $from    'assessments' when the person came from the Assessments page, so Back goes there.
 */
function sxp_assess_url( $step_id, $from = '' ) {
	$args = array( 'id' => (int) $step_id );
	if ( 'assessments' === $from ) {
		$args['from'] = 'assessments';
	}
	return sxp_page_url( 'assessment', $args );
}

// ---------- A quiz ----------

/**
 * A quiz's questions as our page shows them, or null when the quiz is not one our page can show.
 * Asked once for each quiz while a page is drawn.
 *
 * @return array[]|null Each: id, type (as Tutor LMS names the kind of question), text, more (extra text under the question, HTML), why (the line shown with the
 *                      answers afterwards, HTML), options (each: id, text, right).
 */
function sxp_quiz_paper( $quiz_id ) {
	static $known = array();
	$quiz_id = (int) $quiz_id;
	if ( array_key_exists( $quiz_id, $known ) ) {
		return $known[ $quiz_id ];
	}
	$known[ $quiz_id ] = null;
	$model             = '\Tutor\Models\QuizModel';
	$quiz              = '\TUTOR\Quiz';
	$tools             = sxp_tutor_tools( 'get_questions_by_quiz' );
	// Every part of Tutor LMS the page needs must be there: to draw the quiz, to hand it in and to show the answers.
	if ( ! $tools || ! sxp_quiz_model() || ! sxp_tutor_tools( 'get_quiz_option' ) || ! sxp_tutor_tools( 'is_started_quiz' ) || ! sxp_tutor_tools( 'get_attempt' )
		|| ! is_callable( array( $model, 'get_answers_by_quiz_question' ) ) || ! is_callable( array( $model, 'get_quiz_answers_by_attempt_id' ) )
		|| ! is_callable( array( $quiz, 'quiz_attempt' ) ) || ! is_callable( array( $quiz, 'manage_attempt_answers' ) ) ) {
		return null;
	}
	if ( (float) $tools->get_quiz_option( $quiz_id, 'time_limit.time_value' ) > 0 ) {
		return null;
	}
	$questions = $tools->get_questions_by_quiz( $quiz_id );
	if ( ! is_array( $questions ) || ! $questions ) {
		return null;
	}
	$paper = array();
	foreach ( $questions as $question ) {
		$type = is_object( $question ) ? (string) ( $question->question_type ?? '' ) : '';
		if ( ! in_array( $type, array( 'single_choice', 'true_false', 'multiple_choice' ), true ) ) {
			return null;
		}
		// A question to tick several answers on is not one our page shows.
		if ( 'multiple_choice' === $type ) {
			$settings = maybe_unserialize( $question->question_settings ?? '' );
			$several  = is_array( $settings ) ? ( $settings['has_multiple_correct_answer'] ?? '' ) : '';
			if ( in_array( $several, array( true, 1, '1', 'true', 'yes', 'on' ), true ) ) {
				return null;
			}
		}
		$options = array();
		$right   = 0;
		$answers = call_user_func( array( $model, 'get_answers_by_quiz_question' ), (int) $question->question_id );
		foreach ( is_array( $answers ) ? $answers : array() as $answer ) {
			$format = is_object( $answer ) ? (string) ( $answer->answer_view_format ?? '' ) : 'none';
			$text   = is_object( $answer ) ? trim( wp_strip_all_tags( stripslashes( (string) ( $answer->answer_title ?? '' ) ) ) ) : '';
			// An answer that is a picture, or has no words, is not one our page can show.
			if ( ! in_array( $format, array( '', 'text' ), true ) || '' === $text ) {
				return null;
			}
			$is        = ! empty( $answer->is_correct );
			$right    += $is ? 1 : 0;
			$options[] = array(
				'id'    => (int) $answer->answer_id,
				'text'  => $text,
				'right' => $is,
			);
		}
		if ( count( $options ) < 2 || 1 !== $right ) {
			return null;
		}
		$paper[] = array(
			'id'      => (int) $question->question_id,
			'type'    => $type,
			'text'    => trim( wp_strip_all_tags( (string) ( $question->question_title ?? '' ) ) ),
			'more'    => trim( wp_kses_post( (string) ( $question->question_description ?? '' ) ) ),
			'why'     => trim( wp_kses_post( (string) ( $question->answer_explanation ?? '' ) ) ),
			'options' => $options,
		);
	}
	$known[ $quiz_id ] = $paper;
	return $paper;
}

/**
 * How many questions a learner is asked: on our page every one; on Tutor LMS's own page what its setting says.
 */
function sxp_quiz_count( $quiz_id ) {
	$paper = sxp_quiz_paper( $quiz_id );
	if ( null !== $paper ) {
		return count( $paper );
	}
	$tools = sxp_tutor_tools( 'total_questions_for_student_by_quiz' );
	return $tools ? (int) $tools->total_questions_for_student_by_quiz( (int) $quiz_id ) : 0;
}

/**
 * The answers a learner picked in the attempt that counts (the one sxp_quiz_result() reads the mark from).
 *
 * @return int[] The question's number => the answer's number.
 */
function sxp_quiz_picks( $quiz_id, $user_id ) {
	$model  = sxp_quiz_model();
	$graded = $model ? $model->get_quiz_attempt( (int) $quiz_id, (int) $user_id ) : null;
	$read   = array( '\Tutor\Models\QuizModel', 'get_quiz_answers_by_attempt_id' );
	if ( ! is_object( $graded ) || empty( $graded->attempt_id ) || ! is_callable( $read ) ) {
		return array();
	}
	$picks = array();
	foreach ( (array) call_user_func( $read, (int) $graded->attempt_id ) as $row ) {
		// One answer's number; for a "multiple_choice" question Tutor LMS keeps a list, here of one.
		$given = is_object( $row ) ? maybe_unserialize( $row->given_answer ?? null ) : null;
		if ( is_array( $given ) && 1 === count( $given ) ) {
			$given = reset( $given );
		}
		if ( is_object( $row ) && ! empty( $row->question_id ) && is_numeric( $given ) ) {
			$picks[ (int) $row->question_id ] = (int) $given;
		}
	}
	return $picks;
}

/**
 * How many times a learner has handed a quiz in, and whether the tutor's settings give them another try.
 *
 * The rule is Tutor LMS's own (Quiz::can_retry_quiz(), read in Tutor LMS 4.2.4): a quiz is taken once unless the
 * tutor switched on its limit on attempts; then it is taken until that many are used, and a limit of 0 is as
 * many as the learner likes. Which try's mark counts is Tutor LMS's setting too (quiz_grade_method: the highest
 * unless staff changed it); sxp_quiz_result() already reads the mark by it.
 *
 * @return array done (tries handed in), allowed (1 when tries are not limited by the tutor; 0 for no limit),
 *               again (true when another try is open), counts ('best', 'latest', 'first' or 'average').
 */
function sxp_quiz_tries( $quiz_id, $user_id ) {
	$model = sxp_quiz_model();
	$rows  = ( $model && is_callable( array( $model, 'quiz_attempts' ) ) ) ? $model->quiz_attempts( (int) $quiz_id, (int) $user_id ) : array();
	$done  = 0;
	foreach ( is_array( $rows ) ? $rows : array() as $row ) {
		if ( is_object( $row ) && 'attempt_started' !== (string) ( $row->attempt_status ?? '' ) ) {
			++$done;
		}
	}
	$tools   = sxp_tutor_tools( 'get_quiz_option' ) ? tutor_utils() : null;
	$limited = $tools && '1' === (string) $tools->get_quiz_option( (int) $quiz_id, 'limit_attempts_allowed', '0' );
	$allowed = $limited ? max( 0, (int) $tools->get_quiz_option( (int) $quiz_id, 'attempts_allowed', 0 ) ) : 1;
	$method  = function_exists( 'get_tutor_option' ) ? (string) get_tutor_option( 'quiz_grade_method', 'highest_grade' ) : 'highest_grade';
	$counts  = array(
		'last_attempt'  => 'latest',
		'first_attempt' => 'first',
		'average_grade' => 'average',
	);
	return array(
		'done'    => $done,
		'allowed' => $allowed,
		'again'   => $done > 0 && $limited && ( 0 === $allowed || $done < $allowed ),
		'counts'  => $counts[ $method ] ?? 'best',
	);
}

/**
 * Hands a quiz in for the learner logged in: Tutor LMS starts an attempt, marks the answers and ends it.
 *
 * @param int   $quiz_id The quiz.
 * @param int   $user_id The learner, who must be the person logged in.
 * @param int[] $picks   The question's number => the answer's number.
 * @return true|WP_Error 'sxp_open' with the place (from 0) of the first question without an answer, or 'sxp_save'.
 */
function sxp_quiz_hand_in( $quiz_id, $user_id, $picks ) {
	$quiz_id = (int) $quiz_id;
	$user_id = (int) $user_id;
	$paper   = sxp_quiz_paper( $quiz_id );
	$sorry   = new WP_Error( 'sxp_save', 'We could not submit your quiz just now. Please try again in a few minutes.' );
	if ( null === $paper || ! $user_id || get_current_user_id() !== $user_id ) {
		return $sorry;
	}
	$answers = array();
	foreach ( $paper as $at => $question ) {
		$pick = (int) ( $picks[ $question['id'] ] ?? 0 );
		if ( ! in_array( $pick, array_column( $question['options'], 'id' ), true ) ) {
			return new WP_Error( 'sxp_open', 'Please answer question ' . ( $at + 1 ) . ' first.', $at );
		}
		$answers[ $question['id'] ] = 'multiple_choice' === $question['type'] ? array( $pick ) : $pick;
	}
	$course_id = (int) sxp_step_course_id( $quiz_id );
	$tools     = tutor_utils();
	// An attempt the learner started on Tutor LMS's own page and left is carried on; otherwise a new one starts.
	$started    = $tools->is_started_quiz( $quiz_id );
	$attempt_id = ( is_object( $started ) && (int) ( $started->user_id ?? 0 ) === $user_id ) ? (int) $started->attempt_id : (int) \TUTOR\Quiz::quiz_attempt( $course_id, $quiz_id, $user_id );
	$attempt    = $attempt_id ? $tools->get_attempt( $attempt_id ) : null;
	if ( ! is_object( $attempt ) || (int) ( $attempt->user_id ?? 0 ) !== $user_id || (int) ( $attempt->quiz_id ?? 0 ) !== $quiz_id ) {
		return $sorry;
	}
	\TUTOR\Quiz::manage_attempt_answers(
		array(
			$attempt_id => array(
				'quiz_question_ids' => array_keys( $answers ),
				'quiz_question'     => $answers,
			),
		),
		$attempt,
		$attempt_id,
		$course_id,
		$user_id
	);
	$after = $tools->get_attempt( $attempt_id );
	return ( is_object( $after ) && 'attempt_started' !== (string) ( $after->attempt_status ?? '' ) ) ? true : $sorry;
}

// ---------- An assignment ----------

/**
 * The folder the files a learner hands in are kept in, locked (see sxp_file_dir()).
 */
function sxp_work_folder() {
	return 'sxp-work';
}

/**
 * The kinds of file a learner may hand in: photos, a PDF, or a Word document of the newer kind (.docx; the
 * older .doc can carry programs, so it is not taken).
 */
function sxp_work_kinds() {
	return sxp_file_kinds() + array( 'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' );
}

/**
 * How many files one assignment takes (Proposed).
 */
function sxp_work_max_files() {
	return 10;
}

/**
 * The newest note Tutor LMS holds of a learner handing an assignment in, or null. An assignment can be handed in
 * more than once on Tutor LMS's own page; the newest one counts.
 */
function sxp_assignment_note( $assignment_id, $user_id ) {
	$tools = sxp_tutor_tools( 'is_assignment_submitted' );
	$sent  = $tools ? $tools->is_assignment_submitted( (int) $assignment_id, (int) $user_id ) : array();
	$note  = null;
	foreach ( is_array( $sent ) ? $sent : array() as $one ) {
		if ( is_object( $one ) && ! empty( $one->comment_ID ) && ( ! $note || (int) $one->comment_ID > (int) $note->comment_ID ) ) {
			$note = $one;
		}
	}
	return $note;
}

/**
 * The address one handed-in file opens at. The page checks who is asking (sxp_work_may_see()).
 *
 * @param int $n The file's place among those handed in, from 1.
 */
function sxp_work_file_url( $assignment_id, $learner_id, $n ) {
	return sxp_page_url(
		'assessment',
		array(
			'id'      => (int) $assignment_id,
			'learner' => (int) $learner_id,
			'file'    => (int) $n,
		)
	);
}

/**
 * What a learner handed in for an assignment, and what the tutor wrote back.
 *
 * @return array files (each: name, word (the short word for its kind), url, and where it is kept),
 *               feedback (the tutor's words, HTML; '' when there are none).
 */
function sxp_assignment_work( $assignment_id, $user_id ) {
	$work = array(
		'files'    => array(),
		'feedback' => '',
	);
	$note = sxp_assignment_note( $assignment_id, $user_id );
	if ( ! $note ) {
		return $work;
	}
	$kept = get_comment_meta( (int) $note->comment_ID, 'sxp_work_files', true );
	foreach ( is_array( $kept ) ? array_values( $kept ) : array() as $at => $file ) {
		if ( sxp_file_is_kept( $file ) ) {
			$work['files'][] = array(
				'name' => (string) ( $file['name'] ?? ( 'File ' . ( $at + 1 ) ) ),
				'word' => sxp_file_word( $file['ext'] ),
				'url'  => sxp_work_file_url( $assignment_id, $user_id, $at + 1 ),
				'kept' => $file,
			);
		}
	}
	$said = trim( (string) get_comment_meta( (int) $note->comment_ID, 'instructor_note', true ) );
	if ( '' !== $said ) {
		$work['feedback'] = wpautop( wp_kses_post( $said ) );
	}
	return $work;
}

/**
 * May this person open the files a learner handed in? The learner, their parent, staff, a Subject Advisor, and
 * a tutor of the assignment's course.
 *
 * @param int     $assignment_id The assignment.
 * @param int     $learner_id    Whose work it is.
 * @param WP_User $viewer        The person asking.
 */
function sxp_work_may_see( $assignment_id, $learner_id, $viewer ) {
	$learner_id = (int) $learner_id;
	if ( ! $learner_id || ! is_object( $viewer ) || empty( $viewer->ID ) ) {
		return false;
	}
	$id = (int) $viewer->ID;
	if ( $id === $learner_id || user_can( $viewer, 'manage_options' ) || sxp_is_advisor( $viewer ) ) {
		return true;
	}
	if ( sxp_is_parent( $viewer ) ) {
		return sxp_parent_child( $id ) === $learner_id;
	}
	$key = (string) get_post_meta( sxp_step_course_id( $assignment_id ), '_sxp_course_key', true );
	return '' !== $key && sxp_is_tutor( $viewer ) && in_array( $key, sxp_tutor_course_keys( $id ), true );
}

/**
 * Sends one handed-in file to the person asking, when they may see it, and ends the visit.
 */
function sxp_work_send( $assignment_id ) {
	$viewer  = wp_get_current_user();
	$learner = (int) sxp_asked( 'learner' );
	if ( ! $learner ) {
		$learner = sxp_is_parent( $viewer ) ? sxp_parent_child( (int) $viewer->ID ) : (int) $viewer->ID;
	}
	if ( 'assignment' !== sxp_assess_kind( $assignment_id ) || ! sxp_work_may_see( $assignment_id, $learner, $viewer ) ) {
		wp_die( 'This file is not yours to open.', '', array( 'response' => 403 ) );
	}
	$n    = (int) sxp_asked( 'file' );
	$work = sxp_assignment_work( $assignment_id, $learner );
	$file = $work['files'][ $n - 1 ]['kept'] ?? null;
	sxp_file_send( $file, sxp_work_folder(), 'assignment-' . (int) $assignment_id . '-file-' . $n, sxp_work_kinds() );
}

/**
 * A handed-in file's name as it is shown: the name the learner's device gave it, tidied, with the ending the
 * file was found to have.
 */
function sxp_work_name( $name, $ext ) {
	$name = sanitize_text_field( wp_basename( str_replace( '\\', '/', (string) $name ) ) );
	$name = trim( preg_replace( '/\.[A-Za-z0-9]{1,5}$/', '', $name ) );
	$name = function_exists( 'mb_substr' ) ? mb_substr( $name, 0, 80 ) : substr( $name, 0, 80 );
	return ( '' === $name ? 'File' : $name ) . '.' . $ext;
}

/**
 * Hands an assignment in for a learner: checks the files sent in the box sxp_work[], locks them, and writes the
 * note Tutor LMS reads.
 *
 * @return true|WP_Error A line to show when it could not be done.
 */
function sxp_assignment_hand_in( $assignment_id, $user_id ) {
	$assignment_id = (int) $assignment_id;
	$user_id       = (int) $user_id;
	$user          = get_userdata( $user_id );
	$sent          = sxp_upload_list( 'sxp_work' );
	$sorry         = new WP_Error( 'sxp_save', 'We could not hand in your work just now. Please try again in a few minutes.' );
	if ( ! $user || ! $assignment_id ) {
		return $sorry;
	}
	if ( ! $sent ) {
		return new WP_Error( 'sxp_none', 'Add your files first.' );
	}
	if ( count( $sent ) > sxp_work_max_files() ) {
		return new WP_Error( 'sxp_many', 'You can hand in up to ' . sxp_work_max_files() . ' files. Please put your pages into one PDF, or send fewer photos.' );
	}
	$checked = array();
	foreach ( $sent as $file ) {
		$one  = sxp_upload_check_one( $file, sxp_work_kinds() );
		$name = sanitize_text_field( wp_basename( str_replace( '\\', '/', (string) $file['name'] ) ) );
		if ( is_wp_error( $one ) ) {
			if ( 'sxp_too_big' === $one->get_error_code() ) {
				return new WP_Error( 'sxp_too_big', '"' . $name . '" is too big. The limit is 8 MB for each file.' );
			}
			if ( 'sxp_file_type' === $one->get_error_code() ) {
				return new WP_Error( 'sxp_file_type', '"' . $name . '" could not be used. Add photos (JPG or PNG), a PDF or a Word document.' );
			}
			return new WP_Error( 'sxp_upload', 'The files did not upload. Please try again.' );
		}
		$checked[] = $one + array( 'name' => sxp_work_name( $file['name'], $one['ext'] ) );
	}
	$kept = array();
	foreach ( $checked as $file ) {
		$one = sxp_file_lock( $file, sxp_work_folder() );
		if ( ! $one ) {
			sxp_file_remove( $kept, sxp_work_folder() );
			return $sorry;
		}
		$kept[] = $one + array( 'name' => $file['name'] );
	}
	// What the tutor reads on Tutor LMS's Assignments screen: how many files, and a link to each.
	$links = array();
	foreach ( $kept as $at => $file ) {
		$links[] = '<a href="' . esc_url( sxp_work_file_url( $assignment_id, $user_id, $at + 1 ) ) . '">' . esc_html( $file['name'] ) . '</a>';
	}
	$text = '<p>Handed in on the dashboard: ' . count( $kept ) . ( 1 === count( $kept ) ? ' file.' : ' files.' ) . '</p><p>' . implode( '<br>', $links ) . '</p>';
	// The note as Tutor LMS writes it itself. Nothing here is a comment people see on the site.
	$note = wp_insert_comment(
		wp_slash(
			array(
				'comment_post_ID'  => $assignment_id,
				'comment_author'   => (string) $user->user_login,
				'comment_date'     => current_time( 'mysql' ),
				'comment_date_gmt' => current_time( 'mysql', true ),
				'comment_content'  => $text,
				'comment_approved' => 'submitted',
				'comment_agent'    => 'TutorLMSPlugin',
				'comment_type'     => 'tutor_assignment',
				'comment_parent'   => (int) sxp_step_course_id( $assignment_id ),
				'user_id'          => $user_id,
			)
		)
	);
	if ( ! $note ) {
		sxp_file_remove( $kept, sxp_work_folder() );
		return $sorry;
	}
	add_comment_meta( (int) $note, 'sxp_work_files', $kept );
	// Tutor LMS Pro tells the tutor by email from here, when its emails are on. Nothing depends on it.
	try {
		do_action( 'tutor_assignment/after/submitted', (int) $note );
	} catch ( \Throwable $problem ) {
		unset( $problem );
	}
	return true;
}

// A note that is deleted takes its locked files with it.
add_action(
	'delete_comment',
	function ( $comment_id ) {
		$kept = get_comment_meta( (int) $comment_id, 'sxp_work_files', true );
		if ( is_array( $kept ) && $kept ) {
			sxp_file_remove( $kept, sxp_work_folder() );
		}
	}
);

// So does an account that is deleted: the work the person handed in is theirs.
add_action(
	'delete_user',
	function ( $user_id ) {
		$notes = get_comments(
			array(
				'user_id'  => (int) $user_id,
				'type'     => 'tutor_assignment',
				'status'   => 'any',
				'meta_key' => 'sxp_work_files', // phpcs:ignore WordPress.DB.SlowDBQuery -- one person's own notes, when their account is deleted.
				'number'   => 500,
			)
		);
		foreach ( is_array( $notes ) ? $notes : array() as $note ) {
			$kept = get_comment_meta( (int) $note->comment_ID, 'sxp_work_files', true );
			if ( is_array( $kept ) && $kept ) {
				sxp_file_remove( $kept, sxp_work_folder() );
				delete_comment_meta( (int) $note->comment_ID, 'sxp_work_files' );
			}
		}
	}
);

/**
 * An assignment as the tutor set it.
 *
 * @return array about (its text, HTML), marks (what it is out of, '' when not set), files (the question paper
 *               and anything else attached: each name, url, word).
 */
function sxp_assignment_paper( $assignment_id ) {
	$post  = get_post( (int) $assignment_id );
	$tools = sxp_tutor_tools( 'get_assignment_option' );
	$marks = $tools ? $tools->get_assignment_option( (int) $assignment_id, 'total_mark' ) : '';
	return array(
		'about' => $post ? sxp_lesson_text( $post ) : '',
		'marks' => is_numeric( $marks ) && (float) $marks > 0 ? rtrim( rtrim( number_format( (float) $marks, 2, '.', '' ), '0' ), '.' ) : '',
		'files' => sxp_lesson_files( (int) $assignment_id, '_tutor_assignment_attachments' ),
	);
}

// ---------- The page ----------

/**
 * One quiz or assignment as one learner has it, for our page and for the step's preview on the course page.
 *
 * @return array|null id, kind, title, topic, course_id, subject, course (the course in words), about (HTML),
 *                    step (the step's own address, on the course page), and where the learner is with it:
 *                    sent, waiting, mark, due, marked (as sxp_quiz_result() and sxp_assignment_result()).
 *                    A quiz adds questions, picks and tries (sxp_quiz_tries()); an assignment adds marks, paper,
 *                    files and feedback.
 */
function sxp_assess_view( $step_id, $user_id ) {
	$step_id = (int) $step_id;
	$kind    = sxp_assess_kind( $step_id );
	$post    = '' !== $kind ? get_post( $step_id ) : null;
	if ( ! $post ) {
		return null;
	}
	$course_id = (int) sxp_step_course_id( $step_id );
	$known     = sxp_courses_expected();
	$key       = (string) get_post_meta( $course_id, '_sxp_course_key', true );
	$view      = array(
		'id'        => $step_id,
		'kind'      => $kind,
		'title'     => get_the_title( $post ),
		'topic'     => get_the_title( (int) wp_get_post_parent_id( $step_id ) ),
		'course_id' => $course_id,
		'subject'   => isset( $known[ $key ] ) ? $known[ $key ]['subject'] : '',
		'course'    => isset( $known[ $key ] ) ? $known[ $key ]['title'] : '',
		'about'     => sxp_lesson_text( $post ),
		'step'      => (string) get_permalink( $step_id ),
	);
	if ( 'quiz' === $kind ) {
		$paper = sxp_quiz_paper( $step_id );
		return $view + array(
			'questions' => null === $paper ? array() : $paper,
			'picks'     => sxp_quiz_picks( $step_id, $user_id ),
			'tries'     => sxp_quiz_tries( $step_id, $user_id ),
			'due'       => 0,
			'marked'    => 0,
		) + sxp_quiz_result( $step_id, $user_id );
	}
	$paper = sxp_assignment_paper( $step_id );
	$work  = sxp_assignment_work( $step_id, $user_id );
	return $view + array(
		'marks'    => $paper['marks'],
		'paper'    => $paper['files'],
		'files'    => $work['files'],
		'feedback' => $work['feedback'],
	) + sxp_assignment_result( $step_id, $user_id, $course_id );
}

/**
 * What our page shows for this visit. Call with an array to change some of it.
 */
function sxp_assess_state( $set = null ) {
	static $state = array(
		'picks' => array(),  // a quiz's answers as they were sent, to show again when one is still open.
		'open'  => null,     // the place (from 0) of the first question without an answer.
		'error' => '',       // a line to show by the button.
		'said'  => '',       // the line shown after the work was handed in.
	);
	if ( is_array( $set ) ) {
		$state = array_merge( $state, $set );
	}
	return $state;
}

/**
 * A quiz's answers as the form sent them: the question's number => the answer's number.
 */
function sxp_assess_posted_picks() {
	// phpcs:ignore WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput -- read as whole numbers only; the caller checks the one-time code.
	$sent  = ( isset( $_POST['sxp_q'] ) && is_array( $_POST['sxp_q'] ) ) ? wp_unslash( $_POST['sxp_q'] ) : array();
	$picks = array();
	foreach ( $sent as $question => $answer ) {
		if ( is_scalar( $answer ) && (int) $question > 0 && (int) $answer > 0 ) {
			$picks[ (int) $question ] = (int) $answer;
		}
	}
	return $picks;
}

add_action( 'template_redirect', 'sxp_assess_handle', 20 );

/**
 * Runs before our page is drawn: sends a handed-in file that was asked for, shows the line after work was handed
 * in, and deals with a quiz or an assignment that was sent. After the theme's own check that the visitor is
 * logged in (inc/dash.php, earlier in the queue).
 */
function sxp_assess_handle() {
	if ( ! is_page( 'assessment' ) || ! is_user_logged_in() ) {
		return;
	}
	$id      = (int) sxp_asked( 'id' );
	$user_id = get_current_user_id();
	if ( ! sxp_is_post() ) {
		if ( '' !== sxp_asked( 'file' ) ) {
			sxp_work_send( $id );
		}
		// A file of the marked script the tutor returned (inc/marking.php).
		if ( '' !== sxp_asked( 'marked' ) ) {
			sxp_marking_send( $id );
		}
		$lines = array(
			'quiz'       => 'Your quiz was submitted.',
			'assignment' => 'Your assignment was submitted.',
		);
		sxp_assess_state( array( 'said' => $lines[ sxp_asked( 'did' ) ] ?? '' ) );
		return;
	}
	// Only the learner hands work in. A parent looks; staff and tutors use Tutor LMS's own screens.
	$kind = sxp_assess_kind( $id );
	if ( sxp_is_parent( $user_id ) || ! sxp_assess_is_open( $id, $user_id ) ) {
		return;
	}
	$from = 'assessments' === sxp_asked( 'from' ) ? 'assessments' : '';
	$here = sxp_assess_url( $id, $from );
	// Handed in already (the form sent twice, or an old copy of the page): the page shows what was handed in.
	// A quiz the tutor gave more tries is taken again from the page's Try Again (its address then carries again=1).
	$sent  = 'quiz' === $kind ? sxp_quiz_result( $id, $user_id )['sent'] : sxp_assignment_result( $id, $user_id, sxp_step_course_id( $id ) )['sent'];
	$again = $sent && 'quiz' === $kind && '1' === sxp_asked( 'again' ) && sxp_quiz_tries( $id, $user_id )['again'];
	if ( $sent && ! $again ) {
		wp_safe_redirect( $here );
		exit;
	}
	$picks = 'quiz' === $kind ? sxp_assess_posted_picks() : array();
	// The one-time code shows the form came from this person's own page, not from a page elsewhere.
	if ( ! wp_verify_nonce( sxp_posted( 'sxp_assess_nonce' ), 'sxp_assess_' . $id . '_' . $user_id ) ) {
		// PHP drops everything that was sent when the files together are bigger than the server takes.
		// phpcs:ignore WordPress.Security.NonceVerification.Missing -- only asks whether anything arrived.
		$dropped = 'assignment' === $kind && empty( $_POST ) && isset( $_SERVER['CONTENT_LENGTH'] ) && (int) $_SERVER['CONTENT_LENGTH'] > 0;
		sxp_assess_state(
			array(
				'picks' => $picks,
				'error' => $dropped ? 'The files are too big to send together. Please send fewer files, or smaller ones.' : 'Something went wrong while sending the form. Please try again.',
			)
		);
		return;
	}
	if ( 'quiz' === $kind && $again && ! sxp_within_limit( 'quiz-' . $user_id, 30 ) ) {
		$result = new WP_Error( 'sxp_limit', 'Too many tries. Please try again in an hour.' );
	} elseif ( 'quiz' === $kind ) {
		$result = sxp_quiz_hand_in( $id, $user_id, $picks );
	} elseif ( ! sxp_within_limit( 'work-' . $user_id, 20 ) ) {
		$result = new WP_Error( 'sxp_limit', 'Too many tries. Please try again in an hour.' );
	} else {
		$result = sxp_assignment_hand_in( $id, $user_id );
	}
	if ( is_wp_error( $result ) ) {
		sxp_assess_state(
			array(
				'picks' => $picks,
				'open'  => 'sxp_open' === $result->get_error_code() ? (int) $result->get_error_data() : null,
				'error' => $result->get_error_message(),
			)
		);
		return;
	}
	wp_safe_redirect( add_query_arg( array( 'did' => $kind ), $here ) );
	exit;
}
