<?php
/**
 * The class list (22 Dec, Proposed; closing part of gap T7 of STATUS.md): who is in a course, and how far each
 * learner is.
 *
 * A tutor reads it for their own courses, a Subject Advisor for the courses of their subjects, an administrator
 * for every course: the same courses the dashboard shows each of them (sxp_team_course_ids(), inc/portal.php).
 * It shows a learner's name and how many of the course's steps they have finished. Nothing else: no email
 * address, no phone number, no parent. Learners and parents never get it.
 *
 * The page is the theme's My Courses with ?class=<the course's key> (page-my-courses.php).
 */

defined( 'ABSPATH' ) || exit;

/**
 * The most learners one class list shows.
 */
function sxp_class_list_most() {
	return 150;
}

/**
 * The course of a key when this person may read its class list, or 0: a member of the team, and a course they
 * work with.
 */
function sxp_class_list_course( $user_id, $key ) {
	$key = sanitize_key( (string) $key );
	if ( '' === $key || ! sxp_is_team( (int) $user_id ) || ! isset( sxp_courses_expected()[ $key ] ) ) {
		return 0;
	}
	$id = (int) sxp_course_id( $key );
	return ( $id && in_array( $id, array_map( 'intval', sxp_team_course_ids( (int) $user_id ) ), true ) ) ? $id : 0;
}

/**
 * Where a course's class list is.
 */
function sxp_class_list_url( $key ) {
	return add_query_arg( 'class', rawurlencode( (string) $key ), sxp_page_url( 'courses' ) );
}

/**
 * The two letters in a learner's square: the first letters of the first and the last name.
 */
function sxp_class_initials( $name ) {
	$words = preg_split( '/\s+/', trim( (string) $name ), -1, PREG_SPLIT_NO_EMPTY );
	if ( ! $words ) {
		return '';
	}
	$first = function_exists( 'mb_substr' ) ? mb_substr( $words[0], 0, 1 ) : substr( $words[0], 0, 1 );
	$last  = count( $words ) > 1 ? ( function_exists( 'mb_substr' ) ? mb_substr( end( $words ), 0, 1 ) : substr( end( $words ), 0, 1 ) ) : '';
	return function_exists( 'mb_strtoupper' ) ? mb_strtoupper( $first . $last ) : strtoupper( $first . $last );
}

/**
 * A course's learners, by name: each with how many of the steps learners get they have finished.
 *
 * @return array[] Each: id, name, initials, done, total.
 */
function sxp_class_list( $course_id ) {
	$steps = sxp_course_steps( (int) $course_id );
	$rows  = array();
	$ids   = array_slice( sxp_course_learner_ids( (int) $course_id ), 0, sxp_class_list_most() );
	// For how many of the class's recent live lessons each learner pressed Join (inc/joined.php).
	$live = sxp_joined_counts( (string) get_post_meta( (int) $course_id, '_sxp_course_key', true ), $ids );
	foreach ( $ids as $learner ) {
		$user = get_userdata( $learner );
		if ( ! $user ) {
			continue;
		}
		$done = 0;
		foreach ( $steps as $step ) {
			if ( sxp_step_done( $step, $learner ) ) {
				++$done;
			}
		}
		$name   = trim( (string) $user->display_name );
		$rows[] = array(
			'id'       => (int) $learner,
			'name'     => '' !== $name ? $name : 'Learner ' . (int) $learner,
			'initials' => sxp_class_initials( $name ),
			'done'     => $done,
			'total'    => count( $steps ),
			'joined'   => (int) $live['joined'][ (int) $learner ],
			'lessons'  => (int) $live['lessons'],
		);
	}
	usort(
		$rows,
		function ( $a, $b ) {
			return strcasecmp( $a['name'], $b['name'] ) ?: ( $a['id'] <=> $b['id'] );
		}
	);
	return $rows;
}

/**
 * How far a learner is, as the list says it.
 */
function sxp_class_line( $row ) {
	if ( ! $row['total'] ) {
		return 'No steps in this course yet.';
	}
	if ( ! $row['done'] ) {
		return 'No steps done yet.';
	}
	if ( $row['done'] >= $row['total'] ) {
		return 1 === $row['total'] ? 'The 1 step is done.' : 'All ' . $row['total'] . ' steps done.';
	}
	return $row['done'] . ' of ' . $row['total'] . ( 1 === $row['total'] ? ' step' : ' steps' ) . ' done.';
}
