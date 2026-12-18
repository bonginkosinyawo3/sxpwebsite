<?php
/**
 * Tutor LMS's own screens that are not part of this site, and where each one sends a visitor.
 *
 * Tutor LMS comes with screens of its own that our site has a page for, or does not want at all: a list of
 * every course and a front page for each (ours are 2027 Packages and My Courses), two registration pages
 * (ours are Register and Join Our Team), account pages under its dashboard, and a public page for every member.
 * A link in one of Tutor LMS's emails, a search engine or a typed address could still lead to them, so each
 * is sent to the page of ours that does its job. Nothing is switched off inside Tutor LMS.
 *
 * Staff and tutors are left alone: they keep every screen as Tutor LMS made it, to build and preview courses.
 * Tutor LMS's cart and checkout are left alone too until the way packages are paid for is chosen
 * (plan/tech-stack.md, step 5).
 *
 * WP Admin is closed to learners and parents here as well (17 Dec): see sxp_closed_admin_target() at the end.
 */

defined( 'ABSPATH' ) || exit;

/**
 * The pages under Tutor LMS's dashboard that stay open to everyone: Tutor LMS's own log out address. (Its page for
 * a lost password sends the visitor to the Log In page's: see sxp_closed_target().)
 */
function sxp_closed_dash_open() {
	return array( 'logout' );
}

/**
 * One of Tutor LMS's settings, or '' when Tutor LMS is off.
 */
function sxp_closed_tutor_option( $name ) {
	$tools = function_exists( 'sxp_tutor_tools' ) ? sxp_tutor_tools( 'get_option' ) : null;
	return $tools ? $tools->get_option( $name ) : '';
}

/**
 * Where the visitor is sent from the screen they asked for, or '' when the screen is left as it is.
 */
function sxp_closed_target() {
	if ( sxp_dash_is_staff() ) {
		return '';
	}
	$in = is_user_logged_in();

	// A member's public page: Tutor LMS's profile, and WordPress's list of what a person wrote.
	// Learners are children; nobody's name is shown to the public.
	if ( '' !== (string) get_query_var( 'tutor_profile_username' ) || is_author() ) {
		return $in ? sxp_dash_home_url() : home_url( '/' );
	}

	// Tutor LMS's registration pages. Ours take the registration, the fee and the tutor's application.
	$pages = array(
		'student_register_page'    => array( 'register', 'register' ),
		'instructor_register_page' => array( 'join', 'join-our-team' ),
	);
	foreach ( $pages as $option => $ours ) {
		$id = (int) sxp_closed_tutor_option( $option );
		// Not when Tutor LMS was pointed at our own page: it would be sent to itself.
		if ( $id && is_page( $id ) && ! is_page( $ours[1] ) ) {
			return sxp_url( $ours[0] );
		}
	}

	// The pages under Tutor LMS's dashboard. Home is ours (inc/dash.php); the rest have no part in our dashboard.
	$home = sxp_dash_home_id();
	$page = (string) get_query_var( 'tutor_dashboard_page' );

	// Tutor LMS's page for a lost password, where its own reset email's link leads: ours is on the Log In page
	// (inc/login.php). A link with a key carries it along; WordPress checks it there.
	if ( $home && is_page( $home ) && 'retrieve-password' === $page ) {
		// phpcs:disable WordPress.Security.NonceVerification.Recommended, WordPress.Security.ValidatedSanitizedInput -- passed on as it is, to be checked by WordPress.
		$key    = ( isset( $_GET['reset_key'] ) && is_string( $_GET['reset_key'] ) ) ? wp_unslash( $_GET['reset_key'] ) : '';
		$person = isset( $_GET['user_id'] ) && is_string( $_GET['user_id'] ) ? get_userdata( absint( $_GET['user_id'] ) ) : false;
		// phpcs:enable
		return ( '' !== $key && $person ) ? sxp_login_reset_link( $key, $person->user_login ) : sxp_login_forgot_url();
	}
	if ( $home && is_page( $home ) && '' !== $page && ! in_array( $page, sxp_closed_dash_open(), true ) ) {
		if ( $in ) {
			return sxp_dash_home_url();
		}
		// A tutor who is not logged in yet comes back to the page they asked for.
		return sxp_url( 'login', array( 'redirect_to' => rawurlencode( trailingslashit( sxp_dash_home_url() ) . rawurlencode( $page ) . '/' ) ) );
	}

	$type = function_exists( 'sxp_tutor_course_type' ) ? sxp_tutor_course_type() : '';
	if ( '' === $type ) {
		return ''; // Tutor LMS is off: there are no courses
	}

	// Tutor LMS's list of every course, and its lists by category and tag.
	if ( is_post_type_archive( $type ) || is_tax( array( 'course-category', 'course-tag' ) ) ) {
		return $in ? sxp_url( 'courses' ) : sxp_url( 'packages' );
	}

	// A step its tutor has hidden from learners (owner, 9 Dec; the plugin's inc/learning.php): a learner or a parent
	// who asks for it by its address goes to the step they are at in that course; anyone else to their own courses.
	// The team sees it on the course page, and staff who are not on the team keep Tutor LMS's own page.
	if ( $in && function_exists( 'sxp_step_hidden' ) && is_singular( sxp_step_kinds() ) && sxp_step_hidden( get_queried_object_id() ) && ! sxp_dash_is_team() && ! sxp_dash_is_staff() ) {
		$course = (int) sxp_step_course_id( get_queried_object_id() );
		foreach ( sxp_learner_courses( sxp_dash_learner_id() ) as $one ) {
			if ( $one['id'] === $course && $one['total'] ) {
				return $one['link'];
			}
		}
		return sxp_url( 'courses' );
	}

	// A parent who opens one of their learner's quizzes or assignments sees it on the course page, as the learner
	// does, when it is one our own page shows (inc/dash.php, sxp_dash_page()). For one it cannot show (a quiz with
	// other kinds of question, or a time limit) the parent is shown Assessments, where its mark is (Proposed):
	// Tutor LMS's own page would ask the parent to enrol.
	if ( $in && sxp_dash_is_parent() && 'course' !== sxp_dash_page() && function_exists( 'sxp_step_kinds' ) && is_singular( array_diff( sxp_step_kinds(), array( 'lesson' ) ) ) && sxp_is_year_course( sxp_step_course_id( get_queried_object_id() ) ) ) {
		return sxp_url( 'assessments' );
	}

	// The front page Tutor LMS draws for a course, with its "Enrol" button. Only for the year's courses:
	// a course made by hand is left to Tutor LMS, as its lessons are.
	if ( is_singular( $type ) && sxp_is_year_course( get_queried_object_id() ) ) {
		$id = (int) get_queried_object_id();
		if ( ! $in ) {
			// As with a lesson: log in first, then come back.
			return sxp_url( 'login', array( 'redirect_to' => rawurlencode( (string) get_permalink( $id ) ) ) );
		}
		// Someone enrolled goes on to the lesson they are at. Anyone else sees their own courses.
		foreach ( sxp_learner_courses( sxp_dash_learner_id() ) as $course ) {
			if ( $course['id'] === $id && $course['total'] ) {
				return $course['link'];
			}
		}
		return sxp_url( 'courses' );
	}
	return '';
}

// Before anything of Tutor LMS's runs for the screen.
add_action(
	'template_redirect',
	function () {
		$to = sxp_closed_target();
		if ( '' !== $to ) {
			nocache_headers(); // where a person is sent depends on who they are
			wp_safe_redirect( $to );
			exit;
		}
	},
	1
);

// The lists WordPress makes for search engines: no courses, lessons, quizzes or assignments in them, and no people.
add_filter(
	'wp_sitemaps_post_types',
	function ( $types ) {
		$ours = function_exists( 'sxp_step_kinds' ) ? array_merge( array( sxp_tutor_course_type() ), sxp_step_kinds() ) : array();
		return array_diff_key( (array) $types, array_flip( $ours ) );
	}
);
add_filter(
	'wp_sitemaps_taxonomies',
	function ( $taxonomies ) {
		return array_diff_key( (array) $taxonomies, array( 'course-category' => 1, 'course-tag' => 1 ) );
	}
);
add_filter(
	'wp_sitemaps_add_provider',
	function ( $provider, $name ) {
		return 'users' === $name ? false : $provider;
	},
	10,
	2
);

// ---------- WP Admin ----------

/**
 * Is WP Admin, with WordPress's bar across the top of a page, for the person logged in? It is for staff, tutors and
 * Subject Advisors, and for anyone WordPress lets write posts. A learner and a parent have nothing there: everything
 * of theirs is on the dashboard. This does not lean on Tutor LMS Pro's own setting for it, which shuts tutors out
 * too, and tutors add resources in WP Admin (the plugin's inc/resources.php).
 */
function sxp_closed_admin_is_theirs() {
	return sxp_dash_is_staff() || current_user_can( 'edit_posts' );
}

/**
 * Where a screen of WP Admin sends the person logged in, or '' when it is left as it is. A learner or a parent who
 * opens WP Admin (a typed address, an old link, WordPress's own profile screen) is sent to their dashboard.
 * admin-post.php is left alone: it answers forms and links to files, and each of those checks who is asking.
 * Someone not logged in is left to WordPress, which sends them to log in.
 *
 * @param string $screen The file of WP Admin that was asked for, such as index.php or profile.php.
 */
function sxp_closed_admin_target( $screen = '' ) {
	if ( ! is_user_logged_in() || sxp_closed_admin_is_theirs() || 'admin-post.php' === $screen ) {
		return '';
	}
	return sxp_dash_home_url();
}

add_action(
	'admin_init',
	function () {
		// Pages of the site ask WP Admin for things in the background (Tutor LMS's quizzes do): those are not screens.
		if ( function_exists( 'wp_doing_ajax' ) && wp_doing_ajax() ) {
			return;
		}
		$to = sxp_closed_admin_target( isset( $GLOBALS['pagenow'] ) ? (string) $GLOBALS['pagenow'] : '' );
		if ( '' !== $to ) {
			nocache_headers();
			wp_safe_redirect( $to );
			exit;
		}
	}
);

// WordPress's bar across the top leads into WP Admin: a learner and a parent do not get it on any page.
add_filter(
	'show_admin_bar',
	function ( $show ) {
		return ( is_user_logged_in() && ! sxp_closed_admin_is_theirs() ) ? false : $show;
	}
);
