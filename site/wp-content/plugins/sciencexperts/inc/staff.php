<?php
/**
 * Tutors and Subject Advisors: who they are on the site, and which courses a tutor tutors.
 *
 * A tutor is a person Tutor LMS lists as an instructor (WP Admin, Tutor LMS, Instructors). A tutor's courses are
 * the ones Tutor LMS lists them on: the courses they made, and the courses they were added to as an instructor.
 * A Subject Advisor is an account with the role Subject Advisor, which staff choose on the account's screen under
 * WP Admin, Users; the subjects they look after are ticked on the same screen (inc/demo-reviews.php). Someone who is
 * both has the role Subject Advisor And Tutor (owner, 25 Dec; sxp_advisor_tutor_role() below).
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

/**
 * The role of someone who is a Subject Advisor and a tutor (owner, 25 Dec: "Subject advisors can also be tutors so
 * add a category where a dashboard accommodates both and you can assign a role that has both roles included").
 * Subject Advisor stays for those who are only that ("some are just subject advisors so keep the single role one").
 *
 * The role itself holds what a Subject Advisor's does. The tutor's side is Tutor LMS's own: an account given this
 * role is made an instructor there as well (sxp_advisor_tutor_sync()), so that every screen of Tutor LMS treats the
 * person as it treats any tutor.
 */
function sxp_advisor_tutor_role() {
	return 'sxp_advisor_tutor';
}

/**
 * The roles that make an account a Subject Advisor's: the single role, and the one with tutor in it.
 *
 * @return string[]
 */
function sxp_advisor_roles() {
	return array( sxp_advisor_role(), sxp_advisor_tutor_role() );
}

// WordPress keeps roles in the database: each role is added once, the first time the site runs this plugin.
add_action(
	'init',
	function () {
		foreach ( array( sxp_advisor_role() => 'Subject Advisor', sxp_advisor_tutor_role() => 'Subject Advisor And Tutor' ) as $role => $name ) {
			if ( ! get_role( $role ) ) {
				add_role(
					$role,
					$name,
					array(
						'read'         => true,
						'upload_files' => true,
					)
				);
			}
		}
		// Someone given the role while Tutor LMS was switched off is made a tutor there the first time they are
		// logged in with it on. Only when Tutor LMS has no note of them yet: a tutor it has blocked stays blocked.
		$me = get_current_user_id();
		if ( $me && function_exists( 'tutor' ) && sxp_has_advisor_tutor_role( $me ) && ! sxp_is_tutor( $me ) && '' === (string) get_user_meta( $me, '_tutor_instructor_status', true ) ) {
			sxp_advisor_tutor_sync( $me );
		}
	}
);

/**
 * Is this account a Subject Advisor's? Someone who is a Subject Advisor and a tutor is one too.
 *
 * @param int|WP_User $user An account, or its number.
 */
function sxp_is_advisor( $user ) {
	$user = is_object( $user ) ? $user : get_userdata( (int) $user );
	return $user && (bool) array_intersect( sxp_advisor_roles(), (array) ( $user->roles ?? array() ) );
}

/**
 * The accounts of every Subject Advisor, those who also tutor among them, as their numbers.
 *
 * @return int[]
 */
function sxp_advisor_ids() {
	return array_map( 'intval', (array) get_users( array( 'role__in' => sxp_advisor_roles(), 'fields' => 'ID' ) ) );
}

/**
 * Does this account carry the role Subject Advisor And Tutor?
 *
 * @param int|WP_User $user An account, or its number.
 */
function sxp_has_advisor_tutor_role( $user ) {
	$user = is_object( $user ) ? $user : get_userdata( (int) $user );
	return $user && in_array( sxp_advisor_tutor_role(), (array) ( $user->roles ?? array() ), true );
}

/**
 * Is this person both a Subject Advisor and a tutor? Whoever has the Subject Advisor's work and is one of Tutor
 * LMS's instructors is, by whichever way the account came to be so: the pages ask this, not which role was picked.
 *
 * @param int|WP_User $user An account, or its number.
 */
function sxp_is_both( $user ) {
	$user = is_object( $user ) ? $user : get_userdata( (int) $user );
	return $user && sxp_is_advisor( $user ) && sxp_is_tutor( $user );
}

/**
 * Makes an account with the role Subject Advisor And Tutor one of Tutor LMS's instructors, as Tutor LMS itself does
 * when it approves one (its Utils::add_instructor_role()): its three notes on the account, and its instructor role
 * beside ours. Nothing happens while Tutor LMS is switched off.
 *
 * @param int $user_id The account.
 * @return bool Was the account made an instructor, or one already?
 */
function sxp_advisor_tutor_sync( $user_id ) {
	$user_id = (int) $user_id;
	if ( ! $user_id || ! function_exists( 'tutor' ) || ! sxp_has_advisor_tutor_role( $user_id ) ) {
		return false;
	}
	$role = (string) tutor()->instructor_role;
	if ( '' === $role || ! get_role( $role ) ) {
		return false;
	}
	$user = new WP_User( $user_id );
	if ( ! in_array( $role, (array) $user->roles, true ) ) {
		$user->add_role( $role );
	}
	if ( 'approved' !== (string) get_user_meta( $user_id, '_tutor_instructor_status', true ) || ! get_user_meta( $user_id, '_is_tutor_instructor', true ) ) {
		$now = time();
		update_user_meta( $user_id, '_is_tutor_instructor', $now );
		update_user_meta( $user_id, '_tutor_instructor_status', 'approved' );
		update_user_meta( $user_id, '_tutor_instructor_approved', $now );
	}
	return true;
}

/**
 * Keeps the tutor's side in step when a director chooses a role under Users in WP Admin, so that each of the two
 * roles means what it says.
 *
 * Given Subject Advisor And Tutor: the account is made a tutor in Tutor LMS. Each time the account's screen is saved
 * WordPress sets the one role again and drops the rest, so this runs then too.
 *
 * The tutor's side goes, unless the new role is Tutor LMS's own, when the account is
 * - taken from Subject Advisor And Tutor to another role, or
 * - changed to Subject Advisor from something else: Subject Advisor alone is for those who are only that (owner,
 *   25 Dec: "some are just subject advisors so keep the single role one").
 * Tutor LMS puts its role back on anyone who had it (its User::set_user_role(), which runs before this), so without
 * this step a tutor made a Subject Advisor would still be a tutor.
 *
 * Left as they are: the courses Tutor LMS lists the person on (giving the role back gives them back), and an account
 * that was a Subject Advisor already and is saved again. Someone made an instructor in Tutor LMS itself while they
 * are a Subject Advisor stays both (sxp_is_both()).
 *
 * @param int      $user_id   The account.
 * @param string   $role      The role it was given.
 * @param string[] $old_roles The roles it had.
 */
function sxp_advisor_tutor_role_set( $user_id, $role, $old_roles ) {
	$user_id   = (int) $user_id;
	$old_roles = (array) $old_roles;
	$was_both = in_array( sxp_advisor_tutor_role(), $old_roles, true );
	if ( sxp_advisor_tutor_role() === $role ) {
		// The month the role was given, for the Task Log: the months before it keep the kind of log they had.
		if ( ! $was_both ) {
			update_user_meta( $user_id, 'sxp_both_since', function_exists( 'sxp_now' ) ? sxp_now()->format( 'Y-m' ) : gmdate( 'Y-m' ) );
		}
		sxp_advisor_tutor_sync( $user_id );
		return;
	}
	$now_only = sxp_advisor_role() === $role && ! in_array( sxp_advisor_role(), $old_roles, true );
	if ( ( ! $was_both && ! $now_only ) || ! function_exists( 'tutor' ) ) {
		return;
	}
	$theirs = (string) tutor()->instructor_role;
	if ( '' === $theirs || $role === $theirs ) {
		return;
	}
	$user = new WP_User( $user_id );
	if ( in_array( $theirs, (array) $user->roles, true ) ) {
		$user->remove_role( $theirs );
	}
	delete_user_meta( $user_id, '_is_tutor_instructor' );
	delete_user_meta( $user_id, '_tutor_instructor_status' );
	delete_user_meta( $user_id, 'sxp_both_since' );
}
add_action( 'set_user_role', 'sxp_advisor_tutor_role_set', 20, 3 );

/**
 * Is this account a tutor's? Tutor LMS's instructors are; an administrator is staff, not a tutor. Someone who is a
 * Subject Advisor and a tutor is one too (sxp_is_both()).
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
