<?php
/**
 * Example content, loaded and removed with one button each under Registrations, Course Set-Up (owner, 19 Dec:
 * "Set up 2 example sections on grade 10 maths caps course that utilises all features, quiz, assignment etc …
 * Load example 2 sessions as a tutor for this class and caps grade 10 life sciences for sunday and monday both
 * at 3pm - 4:30pm").
 *
 * What the button makes:
 *   - two topics in CAPS Grade 10 Mathematics, with every kind of step a learner meets: a lesson with a recording
 *     and text, a lesson that is only text, a lesson with text and a file, a lesson that is only a file, a quiz
 *     our own page shows (one answer to pick, and true or false) and an assignment, one with a question paper;
 *   - two live lessons in the timetable: CAPS Grade 10 Mathematics on Sunday and CAPS Grade 10 Life Sciences on
 *     Monday, both 15:00 to 16:30, with the Teams link staff give;
 *   - the tutor staff choose listed on both courses, and a class plan for the next lesson of each.
 *
 * Everything is saved the way Tutor LMS saves it (read in Tutor LMS 4.2.4: its own sample course maker,
 * classes/SampleCourse.php), so its course builder opens the topics and steps like any other. A record of what
 * was made is kept (the option sxp_example), and Remove Example Content takes away exactly that and nothing else.
 * The four files come with the plugin (its examples folder) and are copied into the Media Library.
 *
 * @package ScienceXperts
 */

defined( 'ABSPATH' ) || exit;

/**
 * The two courses the example touches: the one that gets the topics, and the second one with a live lesson.
 */
function sxp_example_courses() {
	return array(
		'maths' => sxp_course_key( 'caps', 10, 'Mathematics' ),
		'life'  => sxp_course_key( 'caps', 10, 'Life Sciences' ),
	);
}

/**
 * The two live lessons: which course, the day (1 is Monday, 7 is Sunday), and from when to when.
 */
function sxp_example_slots() {
	$courses = sxp_example_courses();
	return array(
		array(
			'course' => $courses['maths'],
			'day'    => 7,
			'start'  => '15:00',
			'end'    => '16:30',
		),
		array(
			'course' => $courses['life'],
			'day'    => 1,
			'start'  => '15:00',
			'end'    => '16:30',
		),
	);
}

/**
 * The files that come with the plugin: name in the examples folder => the name it gets in the Media Library.
 */
function sxp_example_files() {
	return array(
		'example-recording.mp4'            => 'Example Recording',
		'worksheet-number-patterns.pdf'    => 'Worksheet: Number Patterns',
		'assignment-arithmetic-series.pdf' => 'Assignment: Arithmetic Series',
		'worksheet-algebra.pdf'            => 'Worksheet: Products And Factors',
	);
}

/**
 * A question with one answer to pick. The first answer given is the right one; $order says where each lands.
 */
function sxp_example_pick( $text, $answers, $order, $why ) {
	$options = array();
	foreach ( $order as $from ) {
		$options[] = array( $answers[ $from ], 0 === $from );
	}
	return array(
		'type'    => 'single_choice',
		'text'    => $text,
		'options' => $options,
		'why'     => $why,
	);
}

/**
 * A true or false question.
 */
function sxp_example_true_false( $text, $is_true, $why ) {
	return array(
		'type'    => 'true_false',
		'text'    => $text,
		'options' => array( array( 'True', (bool) $is_true ), array( 'False', ! $is_true ) ),
		'why'     => $why,
	);
}

/**
 * The two topics and their steps. A step: kind (lesson, quiz or assignment), title, text, and for a lesson
 * video (true for the example recording) and files; for a quiz its questions; for an assignment its marks and files.
 */
function sxp_example_topics() {
	return array(
		array(
			'title' => 'Number Patterns: Arithmetic Sequences And Series',
			'about' => 'Linear number patterns: the common difference, the general term and adding the terms.',
			'steps' => array(
				array(
					'kind'  => 'lesson',
					'title' => 'What Is A Number Pattern?',
					'video' => true,
					'text'  => "<p>A number pattern is a list of numbers that follows a rule. Each number in the list is called a term.</p>\n"
						. "<p>In a linear pattern, also called an arithmetic sequence, you add the same number each time. That number is the common difference, d.</p>\n"
						. "<p><strong>Example.</strong> 3; 7; 11; 15; …</p>\n"
						. "<p>Here d = 7 − 3 = 4, so the next three terms are 19; 23; 27.</p>\n"
						. '<p>Watch the recording first, then work through the example on your own before you go on.</p>',
				),
				array(
					'kind'  => 'lesson',
					'title' => 'The General Term',
					'text'  => "<p>The general term gives any term of a pattern without writing out all the terms before it.</p>\n"
						. "<p><strong>T<sub>n</sub> = a + (n − 1)d</strong>, where a is the first term, d is the common difference and n is the term's place in the pattern.</p>\n"
						. "<p><strong>Example 1.</strong> Find the general term of 2; 5; 8; 11; …</p>\n"
						. "<p>a = 2 and d = 3, so T<sub>n</sub> = 2 + (n − 1)(3) = 3n − 1.</p>\n"
						. "<p>The 20th term is T<sub>20</sub> = 3(20) − 1 = 59.</p>\n"
						. "<p><strong>Example 2.</strong> Which term of the pattern is equal to 149?</p>\n"
						. '<p>3n − 1 = 149, so 3n = 150 and n = 50. It is the 50th term.</p>',
				),
				array(
					'kind'  => 'lesson',
					'title' => 'Adding The Terms: Arithmetic Series',
					'text'  => "<p>When you add the terms of an arithmetic sequence you get an arithmetic series.</p>\n"
						. "<p>The sum of the first n terms is <strong>S<sub>n</sub> = n/2 [2a + (n − 1)d]</strong>.</p>\n"
						. "<p><strong>Example.</strong> Find the sum of the first 10 terms of 2; 5; 8; 11; …</p>\n"
						. "<p>S<sub>10</sub> = 10/2 [2(2) + (10 − 1)(3)] = 5 × 31 = 155.</p>\n"
						. '<p>Check it another way: the 10th term is 29, the average of the first and last terms is (2 + 29) ÷ 2 = 15,5, and 15,5 × 10 = 155.</p>',
				),
				array(
					'kind'  => 'lesson',
					'title' => 'Practice Worksheet',
					'text'  => '',
					'files' => array( 'worksheet-number-patterns.pdf' ),
				),
				array(
					'kind'      => 'quiz',
					'title'     => 'Quiz: Number Patterns',
					'text'      => 'Five questions on the common difference, the general term and the sum of a pattern.',
					'questions' => array(
						sxp_example_pick( 'What is the common difference of the pattern 4; 9; 14; 19; …?', array( '5', '4', '9', '14' ), array( 1, 0, 2, 3 ), 'Each term is 5 more than the one before it: 9 − 4 = 5.' ),
						sxp_example_pick( 'What is the next term of the pattern 20; 17; 14; 11; …?', array( '8', '9', '7', '10' ), array( 1, 3, 0, 2 ), 'The common difference is −3, so the next term is 11 − 3 = 8.' ),
						sxp_example_pick( 'Which is the general term of 2; 5; 8; 11; …?', array( 'Tn = 3n − 1', 'Tn = 2n + 1', 'Tn = 3n + 2', 'Tn = n + 3' ), array( 0, 1, 2, 3 ), 'a = 2 and d = 3, so Tn = 2 + (n − 1)(3) = 3n − 1.' ),
						sxp_example_true_false( 'The pattern 1; 4; 9; 16; … is a linear pattern.', false, 'The differences are 3; 5; 7, which are not the same. These are the square numbers.' ),
						sxp_example_pick( 'What is the sum of the first 10 terms of 2; 5; 8; 11; …?', array( '155', '145', '165', '290' ), array( 1, 2, 0, 3 ), 'S10 = 10/2 [2(2) + 9(3)] = 5 × 31 = 155.' ),
					),
				),
				array(
					'kind'  => 'assignment',
					'title' => 'Assignment: Arithmetic Series',
					'text'  => "<p>Open the question paper under this text and answer every question on paper. Show your working.</p>\n"
						. '<p>When you are done, take a clear photo of each page, or scan your work to one PDF, and hand it in here.</p>',
					'marks' => 20,
					'files' => array( 'assignment-arithmetic-series.pdf' ),
				),
			),
		),
		array(
			'title' => 'Algebra: Products And Factors',
			'about' => 'Multiplying out brackets, and factorising: common factors, the difference of two squares and trinomials.',
			'steps' => array(
				array(
					'kind'  => 'lesson',
					'title' => 'Multiplying Out Brackets',
					'video' => true,
					'text'  => "<p>To multiply out a bracket, multiply each term inside it by what stands in front: a(b + c) = ab + ac.</p>\n"
						. "<p><strong>Example 1.</strong> 3(x + 4) = 3x + 12.</p>\n"
						. "<p>With two brackets, multiply each term of the first by each term of the second, then add the like terms.</p>\n"
						. "<p><strong>Example 2.</strong> (x + 2)(x + 5) = x² + 5x + 2x + 10 = x² + 7x + 10.</p>\n"
						. "<p><strong>Example 3.</strong> (x − 3)² = (x − 3)(x − 3) = x² − 6x + 9.</p>\n"
						. '<p>A common mistake is to write (x − 3)² as x² − 9 or x² + 9. Write the bracket out twice and you will not lose the middle term.</p>',
				),
				array(
					'kind'  => 'lesson',
					'title' => 'Factorising',
					'text'  => "<p>Factorising is multiplying out in reverse: you write an expression as a product of its factors.</p>\n"
						. "<p><strong>A common factor.</strong> 6x + 9 = 3(2x + 3).</p>\n"
						. "<p><strong>The difference of two squares.</strong> x² − 9 = (x − 3)(x + 3).</p>\n"
						. "<p><strong>A trinomial.</strong> x² + 7x + 12 = (x + 3)(x + 4), because 3 × 4 = 12 and 3 + 4 = 7.</p>\n"
						. "<p>Always take out a common factor first: 2x² − 8 = 2(x² − 4) = 2(x − 2)(x + 2).</p>\n"
						. '<p>The worksheet under Resources has more to practise on.</p>',
					'files' => array( 'worksheet-algebra.pdf' ),
				),
				array(
					'kind'      => 'quiz',
					'title'     => 'Quiz: Products And Factors',
					'text'      => 'Five questions on multiplying out brackets and factorising.',
					'questions' => array(
						sxp_example_pick( 'Expand (x + 2)(x + 5).', array( 'x² + 7x + 10', 'x² + 10', 'x² + 7x + 7', '2x + 7' ), array( 1, 0, 2, 3 ), 'x² + 5x + 2x + 10 = x² + 7x + 10.' ),
						sxp_example_pick( 'Expand (x − 3)².', array( 'x² − 6x + 9', 'x² − 9', 'x² + 9', 'x² − 3x + 9' ), array( 1, 2, 3, 0 ), '(x − 3)(x − 3) = x² − 3x − 3x + 9 = x² − 6x + 9.' ),
						sxp_example_pick( 'Factorise x² − 9.', array( '(x − 3)(x + 3)', '(x − 3)²', '(x − 9)(x + 1)', 'x(x − 9)' ), array( 1, 0, 2, 3 ), 'It is a difference of two squares: x² − 3² = (x − 3)(x + 3).' ),
						sxp_example_true_false( '6x + 9 = 3(2x + 3)', true, '3 is a factor of both terms: 3 × 2x = 6x and 3 × 3 = 9.' ),
						sxp_example_pick( 'Factorise x² + 7x + 12.', array( '(x + 3)(x + 4)', '(x + 2)(x + 6)', '(x + 1)(x + 12)', '(x − 3)(x − 4)' ), array( 2, 1, 0, 3 ), '3 × 4 = 12 and 3 + 4 = 7, so the factors are (x + 3)(x + 4).' ),
					),
				),
				array(
					'kind'  => 'assignment',
					'title' => 'Assignment: Products And Factors',
					'text'  => "<p>Answer every question on paper and show your working. Then take a clear photo of each page, or scan your work to one PDF, and hand it in here.</p>\n"
						. "<p><strong>1. Expand and simplify.</strong></p>\n"
						. "<p>1.1 2(x + 5) + 3(x − 1) (2)<br>1.2 (x + 4)(x − 2) (3)<br>1.3 (2x + 1)² (3)</p>\n"
						. "<p><strong>2. Factorise fully.</strong></p>\n"
						. "<p>2.1 5x + 15 (2)<br>2.2 x² − 25 (2)<br>2.3 x² + 5x + 6 (3)<br>2.4 3x² − 12 (3)</p>\n"
						. '<p><strong>3.</strong> Show that (x + 1)² − (x − 1)² = 4x. (2)</p>',
					'marks' => 20,
				),
			),
		),
	);
}

/**
 * The class plan for the next lesson of each of the two courses: topic, about, the points, what to do before, files.
 */
function sxp_example_plans() {
	$courses = sxp_example_courses();
	return array(
		$courses['maths'] => array(
			'topic'   => 'Number Patterns: The General Term',
			'about'   => 'We find the rule behind a linear number pattern and use it to get any term.',
			'outline' => array( 'The common difference', 'The general term, Tn = a + (n − 1)d', 'Finding which term has a given value' ),
			'prep'    => 'Read the lesson What Is A Number Pattern? and bring a pen and paper.',
			'files'   => array( 'worksheet-number-patterns.pdf' ),
		),
		$courses['life']  => array(
			'topic'   => 'The Chemistry Of Life',
			'about'   => 'We look at the molecules living things are made of: water, carbohydrates, lipids and proteins.',
			'outline' => array( 'Organic and inorganic compounds', 'Carbohydrates, lipids and proteins', 'Food tests' ),
			'prep'    => 'Bring your notes on the molecules for life.',
			'files'   => array(),
		),
	);
}

/**
 * What the example made, as kept: posts, files (name => attachment), quizzes, slots, tutor, listed (the courses
 * the tutor was listed on by us), published (the courses we published), missed (files that could not be copied).
 * An empty array while nothing is loaded.
 */
function sxp_example_state() {
	$state = get_option( 'sxp_example', array() );
	return ( is_array( $state ) && ! empty( $state['posts'] ) ) ? $state : array();
}

/**
 * The example's two courses, as their keys, while the example is loaded; none otherwise. The whole team sees
 * these courses on the dashboard for as long (owner, 19 Dec: "Change the content example so that it can be seen
 * by the entire team"): sxp_team_course_keys() in inc/portal.php adds them for every tutor and Subject Advisor.
 *
 * @return string[]
 */
function sxp_example_shown_keys() {
	return sxp_example_state() ? array_values( sxp_example_courses() ) : array();
}

/**
 * Is this live lesson one of the example's two, as the example added them to the timetable? The whole team may
 * join those (owner, 19 Dec: "The whole team should be able to join them too"): sxp_team_may_join() in
 * inc/portal.php asks. A lesson staff moved to another day or time since is no longer one of them.
 *
 * @param array $lesson From sxp_lesson_on().
 */
function sxp_example_lesson( $lesson ) {
	$state = sxp_example_state();
	if ( ! $state || ! is_array( $lesson ) || empty( $lesson['course'] ) || empty( $lesson['start'] ) || ! ( $lesson['start'] instanceof DateTimeInterface ) ) {
		return false;
	}
	foreach ( (array) ( $state['slots'] ?? array() ) as $slot ) {
		if ( is_array( $slot ) && ( $slot['course'] ?? '' ) === $lesson['course'] && (int) ( $slot['day'] ?? 0 ) === (int) $lesson['start']->format( 'N' ) && ( $slot['start'] ?? '' ) === $lesson['start']->format( 'H:i' ) ) {
			return true;
		}
	}
	return false;
}

/**
 * The accounts that can be the example's tutor: tutors (not administrators), by name.
 *
 * @return WP_User[]
 */
function sxp_example_tutors() {
	$found = get_users(
		array(
			'capability' => 'edit_tutor_course',
			'number'     => 200,
			'orderby'    => 'display_name',
		)
	);
	return array_values( array_filter( is_array( $found ) ? $found : array(), 'sxp_is_tutor' ) );
}

/**
 * Copies one of the plugin's example files into the Media Library. Returns the attachment's number, or 0.
 */
function sxp_example_file( $name, $title ) {
	$from = SXP_PLUGIN_DIR . '/examples/' . $name;
	if ( ! is_readable( $from ) ) {
		return 0;
	}
	if ( ! function_exists( 'media_handle_sideload' ) ) {
		require_once ABSPATH . 'wp-admin/includes/file.php';
		require_once ABSPATH . 'wp-admin/includes/image.php';
		require_once ABSPATH . 'wp-admin/includes/media.php';
	}
	$copy = wp_tempnam( $name );
	// phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_copy -- a file of the plugin's own, copied to a temporary file.
	if ( ! $copy || ! copy( $from, $copy ) ) {
		return 0;
	}
	$id = media_handle_sideload(
		array(
			'name'     => $name,
			'tmp_name' => $copy,
		),
		0,
		null,
		wp_slash( array( 'post_title' => $title ) )
	);
	if ( is_wp_error( $id ) || ! $id ) {
		if ( file_exists( $copy ) ) {
			wp_delete_file( $copy );
		}
		return 0;
	}
	update_post_meta( (int) $id, '_sxp_example', '1' );
	return (int) $id;
}

/**
 * Saves one quiz's questions and answers in Tutor LMS's two tables, as its builder does.
 *
 * @return bool False when a question could not be saved.
 */
function sxp_example_questions( $quiz_id, $questions ) {
	global $wpdb;
	foreach ( $questions as $n => $question ) {
		$saved = $wpdb->insert(
			$wpdb->prefix . 'tutor_quiz_questions',
			array(
				'quiz_id'              => (int) $quiz_id,
				'question_title'       => $question['text'],
				'question_description' => '',
				'answer_explanation'   => '<p>' . esc_html( $question['why'] ) . '</p>',
				'question_type'        => $question['type'],
				'question_mark'        => 1,
				'question_settings'    => maybe_serialize(
					array(
						'question_type'      => $question['type'],
						'question_mark'      => 1,
						'answer_required'    => 1,
						'randomize_question' => 0,
						'show_question_mark' => 1,
					)
				),
				'question_order'       => $n + 1,
			)
		);
		if ( false === $saved || ! $wpdb->insert_id ) {
			return false;
		}
		$question_id = (int) $wpdb->insert_id;
		foreach ( $question['options'] as $place => $option ) {
			$wpdb->insert(
				$wpdb->prefix . 'tutor_quiz_question_answers',
				array(
					'belongs_question_id'   => $question_id,
					'belongs_question_type' => $question['type'],
					'answer_title'          => $option[0],
					'is_correct'            => $option[1] ? 1 : 0,
					// Tutor LMS keeps "true" or "false" here for a true or false question.
					'answer_two_gap_match'  => 'true_false' === $question['type'] ? strtolower( $option[0] ) : '',
					'answer_view_format'    => 'text',
					'answer_order'          => $place + 1,
				)
			);
		}
	}
	return true;
}

/**
 * The next date a weekly lesson is on: today when it has not ended yet, else the coming one. A lesson from sxp_lesson_on().
 */
function sxp_example_next_lesson( $slot ) {
	$now = sxp_now();
	for ( $ahead = 0; $ahead <= 7; $ahead++ ) {
		$day = $now->modify( '+' . $ahead . ' days' );
		if ( (int) $day->format( 'N' ) !== (int) $slot['day'] ) {
			continue;
		}
		$lesson = sxp_lesson_on( $slot + array( 'join' => '', 'link' => '' ), $day->format( 'Y-m-d' ) );
		if ( $lesson['end'] > $now ) {
			return $lesson;
		}
	}
	return null;
}

/**
 * Loads the example. Nothing is made twice: while an example is loaded, the call does nothing.
 *
 * @param int    $tutor_id The tutor to list on the two courses, or 0 for none.
 * @param string $link     The Teams link for the two live lessons, or ''.
 * @return string '' when it went well, else what stopped it, in a line for staff.
 */
function sxp_example_load( $tutor_id, $link ) {
	if ( sxp_example_state() ) {
		return 'The example content is already loaded.';
	}
	if ( '' === sxp_tutor_course_type() ) {
		return 'Tutor LMS is not switched on, so the example cannot be loaded yet.';
	}
	$keys    = sxp_example_courses();
	$courses = array();
	foreach ( $keys as $name => $key ) {
		$courses[ $name ] = sxp_course_id( $key );
	}
	if ( in_array( 0, $courses, true ) ) {
		sxp_courses_create();
		foreach ( $keys as $name => $key ) {
			$courses[ $name ] = sxp_course_id( $key );
		}
	}
	if ( in_array( 0, $courses, true ) ) {
		return 'The two courses could not be found or made. Press Create the Missing Courses first.';
	}
	$tutor_id = ( $tutor_id && sxp_is_tutor( $tutor_id ) ) ? (int) $tutor_id : 0;
	$author   = $tutor_id ? $tutor_id : get_current_user_id();
	$state    = array(
		'posts'     => array(),
		'files'     => array(),
		'quizzes'   => array(),
		'slots'     => array(),
		'tutor'     => $tutor_id,
		'listed'    => array(),
		'published' => array(),
		'missed'    => array(),
	);

	// A learner only sees a published course.
	foreach ( $courses as $course_id ) {
		if ( in_array( get_post_status( $course_id ), array( 'draft', 'pending', 'auto-draft' ), true ) ) {
			wp_update_post(
				array(
					'ID'          => $course_id,
					'post_status' => 'publish',
				)
			);
			$state['published'][] = (int) $course_id;
		}
	}

	// The files.
	foreach ( sxp_example_files() as $name => $title ) {
		$id = sxp_example_file( $name, $title );
		if ( $id ) {
			$state['files'][ $name ] = $id;
		} else {
			$state['missed'][] = $title;
		}
	}
	$files = function ( $names ) use ( $state ) {
		$ids = array();
		foreach ( (array) $names as $name ) {
			if ( isset( $state['files'][ $name ] ) ) {
				$ids[] = (int) $state['files'][ $name ];
			}
		}
		return $ids;
	};

	// The topics and their steps, after any topics the course already has.
	$kinds = array(
		'lesson'     => 'lesson',
		'quiz'       => 'tutor_quiz',
		'assignment' => 'tutor_assignments',
	);
	$after = count(
		get_posts(
			array(
				'post_type'        => 'topics',
				'post_parent'      => $courses['maths'],
				'post_status'      => array( 'publish', 'private', 'draft', 'pending', 'future' ),
				'posts_per_page'   => 200,
				'fields'           => 'ids',
				'no_found_rows'    => true,
				'suppress_filters' => true,
			)
		)
	);
	foreach ( sxp_example_topics() as $t => $topic ) {
		$topic_id = wp_insert_post(
			wp_slash(
				array(
					'post_type'    => 'topics',
					'post_status'  => 'publish',
					'post_title'   => $topic['title'],
					'post_content' => $topic['about'],
					'post_parent'  => $courses['maths'],
					'post_author'  => $author,
					'menu_order'   => $after + $t + 1,
				)
			)
		);
		if ( ! $topic_id || is_wp_error( $topic_id ) ) {
			continue;
		}
		$topic_id         = (int) $topic_id;
		$state['posts'][] = $topic_id;
		update_post_meta( $topic_id, '_sxp_example', '1' );
		foreach ( $topic['steps'] as $s => $step ) {
			$step_id = wp_insert_post(
				wp_slash(
					array(
						'post_type'    => $kinds[ $step['kind'] ],
						'post_status'  => 'publish',
						'post_title'   => $step['title'],
						'post_content' => $step['text'],
						'post_parent'  => $topic_id,
						'post_author'  => $author,
						'menu_order'   => $s + 1,
					)
				)
			);
			if ( ! $step_id || is_wp_error( $step_id ) ) {
				continue;
			}
			$step_id          = (int) $step_id;
			$state['posts'][] = $step_id;
			update_post_meta( $step_id, '_sxp_example', '1' );
			$attached = $files( $step['files'] ?? array() );
			if ( 'lesson' === $step['kind'] ) {
				update_post_meta( $step_id, '_tutor_course_id_for_lesson', $courses['maths'] );
				$recording = ! empty( $step['video'] ) ? $files( 'example-recording.mp4' ) : array();
				if ( $recording ) {
					update_post_meta(
						$step_id,
						'_video',
						array(
							'source'              => 'html5',
							'source_video_id'     => $recording[0],
							'poster'              => '',
							'source_external_url' => '',
							'source_shortcode'    => '',
							'source_youtube'      => '',
							'source_vimeo'        => '',
							'source_embedded'     => '',
							'runtime'             => array(
								'hours'   => '00',
								'minutes' => '00',
								'seconds' => '06',
							),
							'duration_sec'        => 6,
							'playtime'            => '00:06',
						)
					);
				}
				if ( $attached ) {
					update_post_meta( $step_id, '_tutor_attachments', $attached );
				}
			} elseif ( 'quiz' === $step['kind'] ) {
				// No time limit, and every question in the tutor's order: a quiz our own page shows (inc/assess-do.php).
				update_post_meta(
					$step_id,
					'tutor_quiz_option',
					array(
						'time_limit'               => array(
							'time_type'  => 'minutes',
							'time_value' => 0,
						),
						'attempts_allowed'         => 10,
						'limit_attempts_allowed'   => '0',
						'passing_grade'            => 50,
						'max_questions_for_answer' => count( $step['questions'] ),
						'questions_order'          => 'sorting',
						'question_layout_view'     => '',
					)
				);
				$state['quizzes'][] = $step_id;
				sxp_example_questions( $step_id, $step['questions'] );
			} else {
				update_post_meta(
					$step_id,
					'assignment_option',
					array(
						'time_duration'          => array(
							'value' => '0',
							'time'  => 'weeks',
						),
						'total_mark'             => (int) $step['marks'],
						'pass_mark'              => (int) ( $step['marks'] / 2 ),
						'upload_files_limit'     => 10,
						'upload_file_size_limit' => 8,
					)
				);
				update_post_meta( $step_id, '_tutor_course_id_for_assignments', $courses['maths'] );
				if ( $attached ) {
					update_post_meta( $step_id, '_tutor_assignment_attachments', $attached );
				}
			}
		}
	}

	// The two live lessons, unless the timetable already has a lesson of that course at that time.
	$link  = sxp_teams_link( (string) $link );
	$saved = get_option( 'sxp_timetable', array() );
	$saved = is_array( $saved ) ? $saved : array();
	$slots = ( isset( $saved['slots'] ) && is_array( $saved['slots'] ) ) ? $saved['slots'] : array();
	foreach ( sxp_example_slots() as $slot ) {
		$there = false;
		foreach ( $slots as $had ) {
			if ( is_array( $had ) && ( $had['course'] ?? '' ) === $slot['course'] && (int) ( $had['day'] ?? 0 ) === $slot['day'] && ( $had['start'] ?? '' ) === $slot['start'] ) {
				$there = true;
			}
		}
		if ( ! $there ) {
			$slot            += array(
				'join' => '',
				'link' => $link,
			);
			$slots[]          = $slot;
			$state['slots'][] = $slot;
		}
	}
	$saved['slots'] = $slots;
	update_option( 'sxp_timetable', $saved );

	// The tutor, listed on both courses as Tutor LMS lists an instructor.
	if ( $tutor_id ) {
		$listed = array_map( 'intval', (array) get_user_meta( $tutor_id, '_tutor_instructor_course_id', false ) );
		foreach ( $courses as $course_id ) {
			if ( ! in_array( (int) $course_id, $listed, true ) ) {
				add_user_meta( $tutor_id, '_tutor_instructor_course_id', (int) $course_id );
				$state['listed'][] = (int) $course_id;
			}
		}
	}

	// A class plan for the next lesson of each course, unless that lesson has one.
	$plans = sxp_example_plans();
	foreach ( sxp_example_slots() as $slot ) {
		$lesson = sxp_example_next_lesson( $slot );
		$plan   = $plans[ $slot['course'] ] ?? null;
		if ( ! $lesson || ! $plan || sxp_plan_for( $lesson ) ) {
			continue;
		}
		$plan_id = wp_insert_post(
			wp_slash(
				array(
					'post_type'   => sxp_plan_type(),
					'post_status' => 'publish',
					'post_title'  => $plan['topic'],
					'post_author' => $author,
				)
			)
		);
		if ( ! $plan_id || is_wp_error( $plan_id ) ) {
			continue;
		}
		$plan_id          = (int) $plan_id;
		$state['posts'][] = $plan_id;
		update_post_meta( $plan_id, '_sxp_example', '1' );
		update_post_meta( $plan_id, '_sxp_plan_key', wp_slash( sxp_plan_key( $lesson ) ) );
		update_post_meta(
			$plan_id,
			'_sxp_plan',
			wp_slash(
				array(
					'about'   => $plan['about'],
					'outline' => $plan['outline'],
					'prep'    => $plan['prep'],
					'files'   => $files( $plan['files'] ),
				)
			)
		);
	}

	update_option( 'sxp_example', $state, false );
	return $state['posts'] ? '' : 'Nothing could be saved. Please try again.';
}

/**
 * Removes exactly what the example made: its topics and steps (with any learner's attempts, hand-ins and ticks on
 * them), its class plans, its files, its two live lessons and the tutor's place on the two courses.
 * The two courses stay as they are, published.
 *
 * @return bool False when there was nothing to remove.
 */
function sxp_example_remove() {
	global $wpdb;
	$state = sxp_example_state();
	if ( ! $state ) {
		return false;
	}
	foreach ( array_map( 'intval', (array) ( $state['quizzes'] ?? array() ) ) as $quiz_id ) {
		$questions = $wpdb->get_col( $wpdb->prepare( "SELECT question_id FROM {$wpdb->prefix}tutor_quiz_questions WHERE quiz_id = %d", $quiz_id ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery -- Tutor LMS's own table, read once.
		foreach ( array_map( 'intval', (array) $questions ) as $question_id ) {
			$wpdb->delete( $wpdb->prefix . 'tutor_quiz_question_answers', array( 'belongs_question_id' => $question_id ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
		}
		$wpdb->delete( $wpdb->prefix . 'tutor_quiz_questions', array( 'quiz_id' => $quiz_id ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
		$wpdb->delete( $wpdb->prefix . 'tutor_quiz_attempt_answers', array( 'quiz_id' => $quiz_id ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
		$wpdb->delete( $wpdb->prefix . 'tutor_quiz_attempts', array( 'quiz_id' => $quiz_id ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
	}
	foreach ( array_map( 'intval', (array) ( $state['posts'] ?? array() ) ) as $post_id ) {
		// Only what still carries the example's mark: a record staff have since made their own is not ours to delete.
		if ( $post_id && '1' === (string) get_post_meta( $post_id, '_sxp_example', true ) ) {
			// The tick a learner has on a lesson (Tutor LMS keeps it on the learner's account).
			delete_metadata( 'user', 0, '_tutor_completed_lesson_id_' . $post_id, '', true );
			wp_delete_post( $post_id, true );
		}
	}
	foreach ( array_map( 'intval', (array) ( $state['files'] ?? array() ) ) as $file_id ) {
		if ( $file_id && '1' === (string) get_post_meta( $file_id, '_sxp_example', true ) ) {
			wp_delete_attachment( $file_id, true );
		}
	}

	// The two live lessons, as they were added. One staff have changed since is no longer the example's.
	$saved = get_option( 'sxp_timetable', array() );
	if ( is_array( $saved ) && isset( $saved['slots'] ) && is_array( $saved['slots'] ) ) {
		$ours = array();
		foreach ( (array) ( $state['slots'] ?? array() ) as $slot ) {
			$ours[] = wp_json_encode( array( $slot['course'] ?? '', (int) ( $slot['day'] ?? 0 ), $slot['start'] ?? '', $slot['end'] ?? '', $slot['link'] ?? '' ) );
		}
		$kept = array();
		foreach ( $saved['slots'] as $slot ) {
			$as   = is_array( $slot ) ? wp_json_encode( array( $slot['course'] ?? '', (int) ( $slot['day'] ?? 0 ), $slot['start'] ?? '', $slot['end'] ?? '', $slot['link'] ?? '' ) ) : '';
			$mine = array_search( $as, $ours, true );
			if ( false !== $mine ) {
				unset( $ours[ $mine ] );
				continue;
			}
			$kept[] = $slot;
		}
		$saved['slots'] = $kept;
		update_option( 'sxp_timetable', $saved );
	}

	$tutor_id = (int) ( $state['tutor'] ?? 0 );
	foreach ( array_map( 'intval', (array) ( $state['listed'] ?? array() ) ) as $course_id ) {
		if ( $tutor_id && $course_id ) {
			delete_user_meta( $tutor_id, '_tutor_instructor_course_id', $course_id );
		}
	}
	delete_option( 'sxp_example' );
	return true;
}

// ---------- The part of the screen: Registrations, Course Set-Up ----------

/**
 * The Example Content part of Course Set-Up. Called by sxp_courses_page().
 */
function sxp_example_section() {
	$state = sxp_example_state();
	$said  = sxp_asked( 'sxp_example' );
	$days  = sxp_timetable_days();
	$known = sxp_courses_expected();
	$lines = array();
	foreach ( sxp_example_slots() as $slot ) {
		$lines[] = $known[ $slot['course'] ]['title'] . ' on ' . $days[ $slot['day'] ] . ', ' . $slot['start'] . ' to ' . $slot['end'];
	}
	?>
	<h2 style="margin-top:28px">Example Content</h2>
	<?php if ( 'loaded' === $said && $state ) : ?>
		<div class="notice notice-success inline"><p>The example content is loaded.</p></div>
	<?php elseif ( 'removed' === $said ) : ?>
		<div class="notice notice-success inline"><p>The example content is removed.</p></div>
	<?php elseif ( 'failed' === $said ) : ?>
		<div class="notice notice-error inline"><p><?php echo esc_html( (string) get_transient( 'sxp_example_said_' . get_current_user_id() ) ? (string) get_transient( 'sxp_example_said_' . get_current_user_id() ) : 'The example content could not be loaded. Please try again.' ); ?></p></div>
	<?php endif; ?>
	<?php if ( $state ) : ?>
		<?php
		$tutor   = ! empty( $state['tutor'] ) ? get_userdata( (int) $state['tutor'] ) : false;
		$first   = (string) ( get_option( 'sxp_timetable', array() )['first'] ?? '' );
		$waiting = sxp_is_date( $first ) && $first > sxp_now()->format( 'Y-m-d' );
		?>
		<p style="max-width:720px">Loaded: two topics in <?php echo esc_html( $known[ sxp_example_courses()['maths'] ]['title'] ); ?> (lessons with a recording, text and files, two quizzes and two assignments), a class plan for the next lesson of each course, and these live lessons in the timetable:</p>
		<ul style="list-style:disc;margin-left:20px;max-width:720px">
			<?php foreach ( $lines as $line ) : ?>
				<li><?php echo esc_html( $line ); ?></li>
			<?php endforeach; ?>
		</ul>
		<p style="max-width:720px">
			<?php echo esc_html( $tutor ? 'Tutor: ' . $tutor->display_name . '. Log in as this tutor to see the lessons, Join On Teams and Class Plans.' : 'No tutor was chosen. To try it as a tutor, remove the example and load it again with a tutor.' ); ?>
			Everyone on the team sees both courses on their dashboard while the example is loaded, and can join the two live lessons: every tutor, Subject Advisor and administrator. Only this tutor and an administrator can change the courses.
			To see it as a learner, the learner must be enrolled in <?php echo esc_html( $known[ sxp_example_courses()['maths'] ]['title'] ); ?>.
			<?php echo esc_html( empty( $state['slots'][0]['link'] ) ? 'No Teams link was given: add one for each lesson under Registrations, Timetable.' : '' ); ?>
		</p>
		<?php if ( $waiting ) : ?>
			<div class="notice notice-warning inline"><p>The timetable's First Day Of Lessons is <?php echo esc_html( $first ); ?>, so no live lesson shows before that day. Change it under Registrations, Timetable to see the example lessons sooner.</p></div>
		<?php endif; ?>
		<?php if ( ! empty( $state['missed'] ) ) : ?>
			<div class="notice notice-warning inline"><p>These files could not be copied into the Media Library, so the steps that use them show without them: <?php echo esc_html( implode( ', ', array_map( 'strval', (array) $state['missed'] ) ) ); ?>.</p></div>
		<?php endif; ?>
		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" onsubmit="return confirm('Remove the example topics, lessons, quizzes, assignments, class plans, files and the two live lessons?');">
			<input type="hidden" name="action" value="sxp_example_remove">
			<?php wp_nonce_field( 'sxp_example_remove' ); ?>
			<p><button type="submit" class="button">Remove Example Content</button></p>
		</form>
	<?php elseif ( '' === sxp_tutor_course_type() ) : ?>
		<p style="max-width:720px">Switch Tutor LMS on to load the example content.</p>
	<?php else : ?>
		<p style="max-width:720px">One button adds two example topics to <?php echo esc_html( $known[ sxp_example_courses()['maths'] ]['title'] ); ?>, with every kind of step: lessons with a recording, text and files, a quiz and an assignment in each. It also adds these live lessons to the timetable, with a class plan for the next one of each:</p>
		<ul style="list-style:disc;margin-left:20px;max-width:720px">
			<?php foreach ( $lines as $line ) : ?>
				<li><?php echo esc_html( $line ); ?></li>
			<?php endforeach; ?>
		</ul>
		<p style="max-width:720px">The two courses are published if they are still drafts. Remove Example Content takes all of it away again.</p>
		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
			<input type="hidden" name="action" value="sxp_example_load">
			<?php wp_nonce_field( 'sxp_example_load' ); ?>
			<table class="form-table" role="presentation" style="max-width:720px">
				<tr>
					<th scope="row"><label for="sxp-example-tutor">Tutor</label></th>
					<td>
						<select name="sxp_tutor" id="sxp-example-tutor">
							<option value="0">No tutor yet</option>
							<?php foreach ( sxp_example_tutors() as $tutor ) : ?>
								<option value="<?php echo esc_attr( (string) $tutor->ID ); ?>"><?php echo esc_html( $tutor->display_name . ' (' . $tutor->user_email . ')' ); ?></option>
							<?php endforeach; ?>
						</select>
						<p class="description">The tutor is listed on both courses, so can change them, post their class plans and join their live lessons. The rest of the team sees both courses without changing them, and can join the two live lessons. An administrator is not a tutor: choose a tutor's account.</p>
					</td>
				</tr>
				<tr>
					<th scope="row"><label for="sxp-example-link">Teams Link</label></th>
					<td>
						<input type="url" name="sxp_link" id="sxp-example-link" class="regular-text" placeholder="https://teams.microsoft.com/...">
						<p class="description">For both live lessons. Leave it empty to add it later under Registrations, Timetable.</p>
					</td>
				</tr>
			</table>
			<p><button type="submit" class="button button-primary">Load Example Content</button></p>
		</form>
	<?php endif; ?>
	<?php
}

add_action(
	'admin_post_sxp_example_load',
	function () {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( 'You are not allowed to load the example content.' );
		}
		check_admin_referer( 'sxp_example_load' );
		// phpcs:disable WordPress.Security.ValidatedSanitizedInput -- the link is kept only as a clean https address (sxp_teams_link()).
		$tutor = isset( $_POST['sxp_tutor'] ) && is_scalar( $_POST['sxp_tutor'] ) ? absint( $_POST['sxp_tutor'] ) : 0;
		$link  = isset( $_POST['sxp_link'] ) && is_string( $_POST['sxp_link'] ) ? trim( wp_unslash( $_POST['sxp_link'] ) ) : '';
		// phpcs:enable
		$said = sxp_example_load( $tutor, $link );
		if ( '' !== $said ) {
			set_transient( 'sxp_example_said_' . get_current_user_id(), $said, 5 * MINUTE_IN_SECONDS );
		}
		wp_safe_redirect( admin_url( 'edit.php?post_type=sxp_registration&page=sxp-courses&sxp_example=' . ( '' === $said ? 'loaded' : 'failed' ) ) );
		exit;
	}
);

add_action(
	'admin_post_sxp_example_remove',
	function () {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( 'You are not allowed to remove the example content.' );
		}
		check_admin_referer( 'sxp_example_remove' );
		sxp_example_remove();
		wp_safe_redirect( admin_url( 'edit.php?post_type=sxp_registration&page=sxp-courses&sxp_example=removed' ) );
		exit;
	}
);
