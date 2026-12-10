<?php
/**
 * What a learner is enrolled in and how far they are, read from Tutor LMS's records for the dashboard.
 *
 * Tutor LMS keeps a course's topics as posts under the course, and a topic's steps (lessons, quizzes,
 * assignments) as posts under the topic, each in the order the tutor gave them. A finished lesson is a note
 * on the learner's account. This file reads those with WordPress's own functions, and asks Tutor LMS only
 * what it alone knows: which courses a person is enrolled in, and whether a quiz or an assignment was handed in.
 * With Tutor LMS switched off, a learner simply has no courses.
 */

defined( 'ABSPATH' ) || exit;

/**
 * Tutor LMS's tools, when Tutor LMS is on and has the tool asked for.
 *
 * @param string $tool The name of one of its functions.
 * @return object|null
 */
function sxp_tutor_tools( $tool ) {
	if ( ! function_exists( 'tutor_utils' ) ) {
		return null;
	}
	$tools = tutor_utils();
	return is_callable( array( $tools, $tool ) ) ? $tools : null;
}

/**
 * The kinds of step a topic can hold, as Tutor LMS and its add-ons list them.
 */
function sxp_step_kinds() {
	$kinds = apply_filters( 'tutor_course_contents_post_types', array( 'lesson', 'tutor_quiz' ) );
	$kinds = is_array( $kinds ) ? array_filter( $kinds, 'is_string' ) : array();
	return array_values( array_unique( array_merge( array( 'lesson', 'tutor_quiz', 'tutor_assignments' ), $kinds ) ) );
}

/**
 * The year's courses a person is enrolled in, in the order of the catalogue. Only courses that are published.
 *
 * @return int[] The courses' numbers.
 */
function sxp_learner_course_ids( $user_id ) {
	$tools = sxp_tutor_tools( 'get_enrolled_courses_ids_by_user' );
	if ( ! $tools || ! $user_id ) {
		return array();
	}
	$enrolled = array_map( 'intval', (array) $tools->get_enrolled_courses_ids_by_user( (int) $user_id ) );
	$ours     = array();
	foreach ( array_keys( sxp_courses_expected() ) as $key ) {
		$id = sxp_course_id( $key );
		if ( $id && in_array( $id, $enrolled, true ) && 'publish' === get_post_status( $id ) ) {
			$ours[] = $id;
		}
	}
	return $ours;
}

/**
 * A course's steps, in order: each with its number, name, kind and the topic it belongs to.
 * Only what is published: a topic or a step still being written does not show.
 *
 * @return array[] Each: id, title, kind (the kind of post), topic (the topic's name).
 */
function sxp_course_steps( $course_id ) {
	$list   = array();
	$common = array(
		'post_status'      => 'publish',
		'posts_per_page'   => -1,
		'orderby'          => 'menu_order',
		'order'            => 'ASC',
		'fields'           => 'ids',
		'no_found_rows'    => true,
		'suppress_filters' => true,
	);
	$topics = get_posts(
		array_merge(
			$common,
			array(
				'post_type'   => 'topics',
				'post_parent' => (int) $course_id,
			)
		)
	);
	foreach ( $topics as $topic ) {
		$steps = get_posts(
			array_merge(
				$common,
				array(
					'post_type'   => sxp_step_kinds(),
					'post_parent' => (int) $topic,
				)
			)
		);
		foreach ( $steps as $step ) {
			$list[] = array(
				'id'    => (int) $step,
				'title' => get_the_title( $step ),
				'kind'  => get_post_type( $step ),
				'topic' => get_the_title( $topic ),
			);
		}
	}
	return $list;
}

/**
 * Has this person finished this step? A lesson: marked complete. A quiz: attempted. An assignment: handed in.
 */
function sxp_step_done( $step, $user_id ) {
	if ( 'tutor_quiz' === $step['kind'] ) {
		$tools = sxp_tutor_tools( 'has_attempted_quiz' );
		return $tools ? (bool) $tools->has_attempted_quiz( (int) $user_id, (int) $step['id'] ) : false;
	}
	if ( 'tutor_assignments' === $step['kind'] ) {
		$tools = sxp_tutor_tools( 'is_assignment_submitted' );
		return $tools ? (bool) $tools->is_assignment_submitted( (int) $step['id'], (int) $user_id ) : false;
	}
	return (bool) get_user_meta( (int) $user_id, '_tutor_completed_lesson_id_' . (int) $step['id'], true );
}

/**
 * A person's courses as the dashboard shows them.
 *
 * @return array[] Each: id, title, curric, grade, subject, total (steps), done (steps finished),
 *                 topic (the topic of the first step not yet finished, or of the last step when all are),
 *                 link (that step's address, or the course's own when it has no steps yet).
 */
function sxp_learner_courses( $user_id ) {
	$courses = array();
	foreach ( sxp_learner_course_ids( $user_id ) as $id ) {
		$steps = sxp_course_steps( $id );
		$done  = 0;
		$next  = null;
		foreach ( $steps as $step ) {
			if ( sxp_step_done( $step, $user_id ) ) {
				++$done;
			} elseif ( null === $next ) {
				$next = $step;
			}
		}
		if ( null === $next && $steps ) {
			$next = $steps[ count( $steps ) - 1 ];
		}
		$courses[] = array(
			'id'      => $id,
			'title'   => get_the_title( $id ),
			'curric'  => (string) get_post_meta( $id, '_sxp_curric', true ),
			'grade'   => (string) get_post_meta( $id, '_sxp_grade', true ),
			'subject' => (string) get_post_meta( $id, '_sxp_subject', true ),
			'total'   => count( $steps ),
			'done'    => $done,
			'topic'   => $next ? $next['topic'] : '',
			'link'    => (string) get_permalink( $next ? $next['id'] : $id ),
		);
	}
	return $courses;
}
