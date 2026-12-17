<?php
/**
 * Tutors and Subject Advisors: who they are on the site, and which courses a tutor tutors.
 *
 * A tutor is a person Tutor LMS lists as an instructor (WP Admin, Tutor LMS, Instructors). A tutor's courses are
 * the ones Tutor LMS lists them on: the courses they made, and the courses they were added to as an instructor.
 * A Subject Advisor is an account with the role Subject Advisor, which staff choose on the account's screen under
 * WP Admin, Users. Which subjects an advisor looks after is not kept yet: it comes with their dashboard.
 *
 * What each may do is said where it is done: adding resources is in inc/resources.php.
 *
 * @package ScienceXperts
 */

defined( 'ABSPATH' ) || exit;

/**
 * The role a Subject Advisor's account has. On its own it lets the person log in to WP Admin and put files in the
 * Media Library, and nothing else; inc/resources.php adds the Resources screen.
 */
function sxp_advisor_role() {
	return 'sxp_subject_advisor';
}

// WordPress keeps roles in the database: the role is added once, the first time the site runs this plugin.
add_action(
	'init',
	function () {
		if ( ! get_role( sxp_advisor_role() ) ) {
			add_role(
				sxp_advisor_role(),
				'Subject Advisor',
				array(
					'read'         => true,
					'upload_files' => true,
				)
			);
		}
	}
);

/**
 * Is this account a Subject Advisor's?
 *
 * @param int|WP_User $user An account, or its number.
 */
function sxp_is_advisor( $user ) {
	$user = is_object( $user ) ? $user : get_userdata( (int) $user );
	return $user && in_array( sxp_advisor_role(), (array) ( $user->roles ?? array() ), true );
}

/**
 * Is this account a tutor's? Tutor LMS's instructors are; an administrator is staff, not a tutor.
 *
 * @param int|WP_User $user An account, or its number.
 */
function sxp_is_tutor( $user ) {
	$user = is_object( $user ) ? $user : get_userdata( (int) $user );
	return $user && user_can( $user, 'edit_tutor_course' ) && ! user_can( $user, 'manage_options' );
}

/**
 * The year's courses a tutor tutors, as their keys (caps-11-mathematics), in the order of the year's list.
 * Tutor LMS keeps a note on a person's account for each course they are an instructor of; a course they made
 * themselves counts too. A course in the bin, or one that is not among the year's courses, is left out.
 *
 * @param int $user_id The tutor's account number.
 * @return string[]
 */
function sxp_tutor_course_keys( $user_id ) {
	$user_id = (int) $user_id;
	$type    = sxp_tutor_course_type();
	if ( ! $user_id || '' === $type ) {
		return array();
	}
	$listed = get_user_meta( $user_id, '_tutor_instructor_course_id', false );
	$ids    = array_map( 'intval', is_array( $listed ) ? $listed : array( $listed ) );
	$made   = get_posts(
		array(
			'post_type'        => $type,
			'post_status'      => array( 'publish', 'private', 'draft', 'pending', 'future' ),
			'author'           => $user_id,
			'posts_per_page'   => 200,
			'fields'           => 'ids',
			'no_found_rows'    => true,
			'suppress_filters' => true,
		)
	);
	$known = sxp_courses_expected();
	$mine  = array();
	foreach ( array_unique( array_merge( $ids, array_map( 'intval', $made ) ) ) as $id ) {
		if ( $id < 1 || $type !== get_post_type( $id ) || in_array( get_post_status( $id ), array( 'trash', 'auto-draft', false ), true ) ) {
			continue;
		}
		$key = (string) get_post_meta( $id, '_sxp_course_key', true );
		if ( isset( $known[ $key ] ) ) {
			$mine[ $key ] = true;
		}
	}
	return array_values( array_filter( array_keys( $known ), function ( $key ) use ( $mine ) { return isset( $mine[ $key ] ); } ) );
}

/**
 * Does Tutor LMS keep tutors out of WP Admin? Tutor LMS Pro has a setting that hides the admin bar and closes
 * WP Admin to its instructors; while it is on, a tutor cannot reach the screens this plugin gives them there.
 */
function sxp_tutors_kept_out() {
	if ( ! function_exists( 'tutor' ) || ! function_exists( 'get_tutor_option' ) ) {
		return false;
	}
	$tutor = tutor();
	// Read straight: tutor() answers through a magic __get() with no __isset() (see sxp_tutor_course_type()).
	$pro = is_object( $tutor ) ? $tutor->has_pro : false;
	return $pro && (bool) get_tutor_option( 'hide_admin_bar_for_users' );
}
