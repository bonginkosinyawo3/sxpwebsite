<?php
/**
 * The learner's dashboard: the frame every dashboard page shares (side menu, top bar, the phone's tab bar)
 * and the rules for who sees which page.
 *
 * The look is the mock's (mock/dash.css, copied to assets/css/dash.css by site/build.py). The mock draws its
 * pages in the browser from sample data; here each page is drawn on the server from the learner's own records.
 *
 * Home is Tutor LMS's dashboard page at /dashboard/. For a learner this theme draws it (dash-home.php);
 * staff and tutors keep Tutor LMS's own dashboard there, with its course tools. My Courses is a page of ours.
 * A lesson keeps Tutor LMS's address too: for a learner enrolled in its course this theme draws the course page
 * around it (dash-course.php), and everyone else is left with what Tutor LMS shows them.
 * Tutor LMS's other screens (its own pages under /dashboard/, its course list) are closed in inc/closed.php.
 * The menu's other pages are built later (plan/tech-stack.md, step 6): until then their links are switched off.
 */

defined( 'ABSPATH' ) || exit;

/**
 * Tutor LMS's dashboard page, or 0 when Tutor LMS is off or the page is not published.
 */
function sxp_dash_home_id() {
	if ( ! function_exists( 'tutor_utils' ) || ! is_callable( array( tutor_utils(), 'dashboard_page_id' ) ) ) {
		return 0;
	}
	$id = (int) tutor_utils()->dashboard_page_id();
	return ( $id && 'publish' === get_post_status( $id ) ) ? $id : 0;
}

/**
 * The address of the dashboard's Home.
 */
function sxp_dash_home_url() {
	$id = sxp_dash_home_id();
	return $id ? (string) get_permalink( $id ) : home_url( '/' );
}

/**
 * Is the person a member of staff, a tutor or a Subject Advisor? They are the team: the dashboard is their portal
 * (sxp_dash_is_team() below), and they are never treated as a learner, a parent or an applicant.
 */
function sxp_dash_is_staff() {
	// sxp_office: a director or a VA (the plugin's inc/va.php; owner, 23 Dec).
	return current_user_can( 'manage_options' ) || current_user_can( 'sxp_office' ) || current_user_can( 'edit_tutor_course' ) || ( function_exists( 'sxp_is_advisor' ) && sxp_is_advisor( get_current_user_id() ) );
}

/**
 * Is the person a member of the team, with the plugin there to say which courses are theirs? Their Home is the
 * team's (dash-team.php), the other pages show their courses as their learners see them, and each page carries the
 * way into Tutor LMS or WP Admin where what it shows is changed (inc/portal.php; owner, 18 Dec).
 * While the plugin is off they keep Tutor LMS's own dashboard, as before.
 */
function sxp_dash_is_team() {
	return is_user_logged_in() && sxp_dash_is_staff() && function_exists( 'sxp_team_course_ids' );
}

/**
 * Does the person only look at this live lesson, with no Join? A parent does, as in the mock. So does the team,
 * but for a tutor on a lesson of their own course and a Subject Advisor on a lesson of their subjects (owner,
 * 18 Dec: "Tutors should get join on teams", then "they should as well"; the plugin's sxp_team_may_join()), and
 * for an administrator on every lesson (owner, 19 Dec: "see and access everything").
 *
 * @param array|null $lesson The lesson, from the plugin's sxp_lesson_on(). Without one, the team never joins.
 */
function sxp_dash_no_join( $lesson = null ) {
	if ( sxp_dash_is_parent() ) {
		return true;
	}
	if ( ! sxp_dash_is_team() ) {
		return false;
	}
	return ! ( is_array( $lesson ) && function_exists( 'sxp_team_may_join' ) && sxp_team_may_join( get_current_user_id(), $lesson ) );
}

/**
 * Is the person logged in a parent (an account with the role Parent, the plugin's inc/parents.php)? A parent sees
 * their learner's dashboard, and cannot join a lesson, mark one done or hand in work.
 */
function sxp_dash_is_parent() {
	return is_user_logged_in() && ! sxp_dash_is_staff() && function_exists( 'sxp_is_parent' ) && sxp_is_parent( get_current_user_id() );
}

/**
 * Is the person logged in a tutor applicant (an account with the role Tutor Applicant, the plugin's
 * inc/applicants.php)? Their Home is their application's page (dash-applicant.php), and it is their only page:
 * the menu has Home alone, and every other dashboard page sends them back to it.
 */
function sxp_dash_is_applicant() {
	return is_user_logged_in() && ! sxp_dash_is_staff() && function_exists( 'sxp_is_applicant' ) && sxp_is_applicant( get_current_user_id() );
}

/**
 * Whose courses, lessons, announcements and marks the dashboard shows: the learner's own, or, for a parent, their
 * learner's (0 while the parent's account has no learner). What the person does on the page (their name, picture,
 * Account Settings, the announcements they have seen) stays their own.
 */
function sxp_dash_learner_id() {
	if ( sxp_dash_is_parent() ) {
		return function_exists( 'sxp_parent_child' ) ? (int) sxp_parent_child( get_current_user_id() ) : 0;
	}
	return get_current_user_id();
}

/**
 * The dashboard pages that are pages of this theme: the page's address => its name in the menu and in inc/links.php.
 */
function sxp_dash_own_pages() {
	return array(
		'my-courses'    => 'courses',
		'live-lessons'  => 'live',
		'timetable'     => 'timetable',
		'announcements' => 'announcements',
		'assessments'   => 'assessments',
		'assessment'    => 'assessment',
		'resources'     => 'resources',
		'help'          => 'help',
		'account-settings' => 'account',
		'subscription'  => 'subscription',
		'class-plans'   => 'plans',
		'demo-reviews'  => 'reviews',
		'task-log'      => 'tasklog',
		'planner'       => 'planner',
		'payments'      => 'payments',
		'overview'      => 'overview',
		'atp'           => 'atp',
		'observations'  => 'observations',
		'marking'       => 'marking',
	);
}

/**
 * Which dashboard page of ours is being shown: 'home', a name from sxp_dash_own_pages(), 'course' (a lesson, a quiz
 * or an assignment on the course page) or '' for any other page.
 * Home counts only for the dashboard's first page, not Tutor LMS's pages under it.
 * The course page counts only for a learner who may open the step: a lesson (the plugin's sxp_lesson_is_open()),
 * or a quiz or an assignment that is done on our own page (its sxp_assess_is_open()). A quiz our page cannot show
 * keeps Tutor LMS's own page.
 * The team gets both for their own courses: a lesson, and a quiz or an assignment of ours, which the course page
 * only previews for them. Anything else of theirs (a step not published yet, a course outside the year's) keeps
 * Tutor LMS's own page.
 */
function sxp_dash_page() {
	foreach ( sxp_dash_own_pages() as $slug => $key ) {
		if ( is_page( $slug ) ) {
			return $key;
		}
	}
	if ( ! is_user_logged_in() || ( sxp_dash_is_staff() && ! sxp_dash_is_team() ) ) {
		return '';
	}
	$home = sxp_dash_home_id();
	if ( $home && is_page( $home ) && '' === (string) get_query_var( 'tutor_dashboard_page' ) ) {
		return 'home';
	}
	if ( is_singular( 'lesson' ) && function_exists( 'sxp_lesson_is_open' ) && sxp_dash_learner_id() && sxp_lesson_is_open( get_queried_object_id(), sxp_dash_learner_id() ) ) {
		return 'course';
	}
	if ( is_singular( array( 'tutor_quiz', 'tutor_assignments' ) ) && function_exists( 'sxp_assess_is_open' ) && sxp_dash_learner_id() && sxp_assess_is_open( get_queried_object_id(), sxp_dash_learner_id() ) ) {
		return 'course';
	}
	if ( sxp_dash_is_team() && is_singular( array( 'tutor_quiz', 'tutor_assignments' ) ) && function_exists( 'sxp_assess_ours' ) && sxp_assess_ours( get_queried_object_id() )
		&& in_array( (int) sxp_step_course_id( get_queried_object_id() ), sxp_team_course_ids( get_current_user_id() ), true ) ) {
		return 'course';
	}
	return '';
}

/**
 * Does the person logged in have Demo Reviews? A Subject Advisor reviews the demo videos of their subjects, and an
 * administrator sees every review; a director among them records the outcome (the plugin's inc/demo-reviews.php).
 */
function sxp_dash_reviews() {
	return sxp_dash_is_team() && function_exists( 'sxp_demo_list' ) && ( current_user_can( 'sxp_office' ) || sxp_is_advisor( get_current_user_id() ) );
}

/**
 * Does the person logged in have the Task Log? A tutor and a Subject Advisor keep one, and an administrator sees
 * everyone's (the plugin's inc/task-log.php).
 */
function sxp_dash_tasklog() {
	return sxp_dash_is_team() && function_exists( 'sxp_log_kind' ) && ( current_user_can( 'sxp_payments' ) || '' !== sxp_log_kind( get_current_user_id() ) );
}

/**
 * Does the person logged in have the Payments page? A Payments VA and a director (the plugin's inc/payments.php).
 */
function sxp_dash_payments() {
	return sxp_dash_is_team() && function_exists( 'sxp_pay_tabs' ) && current_user_can( 'sxp_payments' );
}

/**
 * Does the person logged in have Overview? A director alone (the plugin's inc/oversight.php).
 */
function sxp_dash_overview() {
	return sxp_dash_is_team() && function_exists( 'sxp_oversight_tabs' ) && current_user_can( 'manage_options' );
}

/**
 * Does the person logged in have the ATPs? Everyone on the team: a Subject Advisor and a director write them, a
 * tutor and a VA read the ones shared with them (the plugin's inc/atp.php).
 */
function sxp_dash_atp() {
	return sxp_dash_is_team() && function_exists( 'sxp_atp_view' );
}

/**
 * Does the person logged in have Observations? A Subject Advisor and a director observe live lessons, and a tutor
 * reads the observations of their own. A VA has none: they are about a person's work (the plugin's inc/observe.php).
 */
function sxp_dash_observe() {
	return sxp_dash_is_team() && function_exists( 'sxp_observe_list' ) && ! sxp_is_va( get_current_user_id() );
}

/**
 * Does the person logged in have Marking? A tutor, a Subject Advisor and a director mark the scripts learners hand
 * in and return them. A VA has none (the plugin's inc/marking.php).
 */
function sxp_dash_marking() {
	return sxp_dash_is_team() && function_exists( 'sxp_marking_list' ) && ! sxp_is_va( get_current_user_id() );
}

/**
 * Does the person logged in have the Year Planner? Everyone on the team (the plugin's inc/planner.php).
 */
function sxp_dash_planner() {
	return sxp_dash_is_team() && function_exists( 'sxp_planner_group' ) && '' !== sxp_planner_group( get_current_user_id() );
}

/**
 * The dashboard's menu for a learner, in the mock's order, or for a parent.
 * Each: the page's name in the menu, its shorter name in the phone's bar ('' when it is not in the bar),
 * its address ('' until the page is built) and its icon.
 */
function sxp_dash_menu() {
	if ( sxp_dash_is_applicant() ) {
		return array(
			'home' => array( 'Home', 'Home', sxp_dash_home_url(), '<path d="M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z"/>' ),
		);
	}
	if ( sxp_dash_is_team() ) {
		// The team's menu: the pages that show their courses. Assessments and Help are a learner's, and so is Live
		// Lessons, but for an administrator: every course's lessons of the next two weeks, each with Join (owner,
		// 19 Dec: administrators "see and access everything, so courses, meeting links, timetables, everything").
		// Class Plans is there for those who post them: a tutor and an administrator (inc/plans.php).
		// Demo Reviews is there for a Subject Advisor and an administrator. The phone's bar holds four pages: Demo
		// Reviews is one of them for a Subject Advisor, and under More for an administrator, who has Class Plans there.
		// So it is for someone who is a Subject Advisor and a tutor (owner, 25 Dec), who has every page of both.
		// The Task Log (owner, 19 Dec) is a tutor's and a Subject Advisor's own; an administrator has everyone's, as
		// Task Logs. On a phone it is under More. The Year Planner (owner, 19 Dec) is everyone's on the team, under
		// More on a phone as well.
		// Since 23 Dec the office is the directors and the VAs (the plugin's inc/va.php): where these lines say an
		// administrator, a VA has the same pages, and Task Logs only with Payments ticked (a VA has no log of their own).
		// Payments (23 Dec) is a Payments VA's and a director's, under More on a phone. Overview is a director's.
		// The ATPs (23 Dec) are everyone's on the team, under More on a phone. Observations (23 Dec) are a tutor's, a
		// Subject Advisor's and a director's, under More on a phone.
		// Since 25 Dec the menu is in the groups of the team's look (owner: "Put the trial look on the website"), told
		// apart by a little space, in the mock's order: Home; the people and the money (Demo Reviews, Payments, and Task
		// Logs for those who approve them); teaching (Class Plans, Marking, ATPs, Observations); the year (Planner, a
		// person's own Task Log, Overview). The pages the mock's team menu does not have are a fifth group, last, where
		// they were (Proposed): My Courses, Live Lessons, Timetable, Announcements, Resources. The fifth value of each
		// link is its group; sxp_dash_menu_gaps() says which links start one.
		$logs = current_user_can( 'sxp_payments' );
		$log  = sxp_dash_tasklog() ? array(
			'tasklog'       => array( $logs ? 'Task Logs' : 'Task Log', '', sxp_url( 'tasklog' ), '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', $logs ? 1 : 3 ),
		) : array();
		return array(
			'home'          => array( 'Home', 'Home', sxp_dash_home_url(), '<path d="M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z"/>', 0 ),
		) + ( sxp_dash_reviews() ? array(
			'reviews'       => array( 'Demo Reviews', sxp_dash_plans() ? '' : 'Reviews', sxp_url( 'reviews' ), '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M10 9.5v5l4.5-2.5z"/>', 1 ),
		) : array() ) + ( sxp_dash_payments() ? array(
			'payments'      => array( 'Payments', '', sxp_url( 'payments' ), '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18M7 15h3"/>', 1 ),
		) : array() ) + ( $logs ? $log : array() ) + ( sxp_dash_plans() ? array(
			'plans'         => array( 'Class Plans', 'Plans', sxp_url( 'plans' ), '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/>', 2 ),
		) : array() ) + ( sxp_dash_marking() ? array(
			'marking'       => array( 'Marking', '', sxp_url( 'marking' ), '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>', 2 ),
		) : array() ) + ( sxp_dash_atp() ? array(
			'atp'           => array( 'ATPs', '', sxp_url( 'atp' ), '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>', 2 ),
		) : array() ) + ( sxp_dash_observe() ? array(
			'observations'  => array( 'Observations', '', sxp_url( 'observations' ), '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/>', 2 ),
		) : array() ) + ( sxp_dash_planner() ? array(
			'planner'       => array( 'Planner', '', sxp_url( 'planner' ), '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2"/>', 3 ),
		) : array() ) + ( $logs ? array() : $log ) + ( sxp_dash_overview() ? array(
			'overview'      => array( 'Overview', '', sxp_url( 'overview' ), '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', 3 ),
		) : array() ) + array(
			'courses'       => array( 'My Courses', 'Courses', sxp_url( 'courses' ), '<path d="M4 5a2 2 0 012-2h12a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2zM8 7h8M8 11h8M8 15h5"/>', 4 ),
		) + ( current_user_can( 'sxp_office' ) ? array(
			'live'          => array( 'Live Lessons', '', sxp_url( 'live' ), '<path d="M15 10l5-3v10l-5-3z"/><rect x="3" y="6" width="12" height="12" rx="2"/>', 4 ),
		) : array() ) + array(
			'timetable'     => array( 'Timetable', 'Timetable', sxp_url( 'timetable' ), '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', 4 ),
			'announcements' => array( 'Announcements', '', sxp_url( 'announcements' ), '<path d="M3 11l18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 11-5.8-1.6"/>', 4 ),
			'resources'     => array( 'Resources', '', sxp_url( 'resources' ), '<path d="M4 7a2 2 0 012-2h4l2 2.5h6a2 2 0 012 2V17a2 2 0 01-2 2H6a2 2 0 01-2-2z"/>', 4 ),
		);
	}
	if ( sxp_dash_is_parent() ) {
		// A parent's menu, as the mock's: no Live Lessons, and Subscription last.
		return array(
			'home'          => array( 'Home', 'Home', sxp_dash_home_url(), '<path d="M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z"/>' ),
			'courses'       => array( 'Courses', 'Courses', sxp_url( 'courses' ), '<path d="M4 5a2 2 0 012-2h12a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2zM8 7h8M8 11h8M8 15h5"/>' ),
			'timetable'     => array( 'Timetable', 'Timetable', sxp_url( 'timetable' ), '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>' ),
			'announcements' => array( 'Announcements', '', sxp_url( 'announcements' ), '<path d="M3 11l18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 11-5.8-1.6"/>' ),
			'assessments'   => array( 'Assessments', '', sxp_url( 'assessments' ), '<path d="M9 12l2 2 4-4"/><rect x="4" y="3" width="16" height="18" rx="2"/>' ),
			'resources'     => array( 'Resources', '', sxp_url( 'resources' ), '<path d="M4 7a2 2 0 012-2h4l2 2.5h6a2 2 0 012 2V17a2 2 0 01-2 2H6a2 2 0 01-2-2z"/>' ),
			'subscription'  => array( 'Subscription', 'Subscription', sxp_url( 'subscription' ), '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18M7 15h3"/>' ),
		);
	}
	return array(
		'home'          => array( 'Home', 'Home', sxp_dash_home_url(), '<path d="M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z"/>' ),
		'courses'       => array( 'My Courses', 'Courses', sxp_url( 'courses' ), '<path d="M4 5a2 2 0 012-2h12a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2zM8 7h8M8 11h8M8 15h5"/>' ),
		'live'          => array( 'Live Lessons', 'Live', sxp_url( 'live' ), '<path d="M15 10l5-3v10l-5-3z"/><rect x="3" y="6" width="12" height="12" rx="2"/>' ),
		'timetable'     => array( 'Timetable', 'Timetable', sxp_url( 'timetable' ), '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>' ),
		'announcements' => array( 'Announcements', '', sxp_url( 'announcements' ), '<path d="M3 11l18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 11-5.8-1.6"/>' ),
		'assessments'   => array( 'Assessments', '', sxp_url( 'assessments' ), '<path d="M9 12l2 2 4-4"/><rect x="4" y="3" width="16" height="18" rx="2"/>' ),
		'resources'     => array( 'Resources', '', sxp_url( 'resources' ), '<path d="M4 7a2 2 0 012-2h4l2 2.5h6a2 2 0 012 2V17a2 2 0 01-2 2H6a2 2 0 01-2-2z"/>' ),
	);
}

/**
 * The two links at the foot of the menu.
 */
function sxp_dash_foot_menu() {
	if ( sxp_dash_is_applicant() ) {
		return array(
			'logout' => array( 'Log Out', '', wp_logout_url( home_url( '/' ) ), '<path d="M10 17l5-5-5-5M15 12H3M21 4v16"/>' ),
		);
	}
	if ( sxp_dash_is_team() ) {
		// The way into Tutor LMS, for those who have one: it opens already logged in (the plugin's inc/portal.php).
		// Help has the team's own questions (22 Dec), each role's about its own pages.
		$lms  = sxp_team_tutor_lms_url();
		$foot = array( 'help' => array( 'Help', '', sxp_url( 'help' ), '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 015 0c0 1.5-2.5 2-2.5 3.5M12 17h.01"/>' ) );
		$foot = $foot + ( '' !== $lms ? array( 'tutorlms' => array( 'Go To Tutor LMS', '', $lms, '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/>' ) ) : array() );
		return $foot + array(
			'logout' => array( 'Log Out', '', wp_logout_url( home_url( '/' ) ), '<path d="M10 17l5-5-5-5M15 12H3M21 4v16"/>' ),
		);
	}
	return array(
		'help'   => array( 'Help', '', sxp_url( 'help' ), '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 015 0c0 1.5-2.5 2-2.5 3.5M12 17h.01"/>' ),
		'logout' => array( 'Log Out', '', wp_logout_url( home_url( '/' ) ), '<path d="M10 17l5-5-5-5M15 12H3M21 4v16"/>' ),
	);
}

/**
 * Is a page of the menu built? It is once the menu has an address for it. So are Account Settings ('account'),
 * which is reached from the profile circle, its profile picture ('picture'), the parent's dashboard ('parent')
 * the Subscription page and tab ('subscription') and the page for doing a quiz or an assignment ('assessment').
 * Any other name counts as not built.
 * The Help page asks, so that no answer sends a learner to something that is not there yet.
 */
function sxp_dash_is_built( $key ) {
	if ( in_array( $key, array( 'account', 'picture', 'parent', 'subscription', 'assessment' ), true ) ) {
		return true;
	}
	$menu = sxp_dash_menu() + sxp_dash_foot_menu();
	return isset( $menu[ $key ] ) && '' !== $menu[ $key ][2];
}

/**
 * The page of the menu the person is in. On the course page that is My Courses. So it is on the page for one quiz
 * or assignment, unless the person came from Assessments: then the menu follows, as in the mock.
 */
function sxp_dash_menu_page() {
	$page = sxp_dash_page();
	if ( 'course' === $page ) {
		return 'courses';
	}
	if ( 'assessment' === $page ) {
		return ( function_exists( 'sxp_asked' ) && 'assessments' === sxp_asked( 'from' ) ) ? 'assessments' : 'courses';
	}
	return $page;
}

/**
 * Prints one menu link. A page that is not built yet is printed switched off: it looks it, and cannot be followed.
 *
 * @param string $key   The page's name in sxp_dash_menu().
 * @param array  $item  From sxp_dash_menu().
 * @param bool   $short True for the phone's bar, which shows the shorter name under the icon.
 * @param bool   $gap   True for a link that starts a group of the team's menu: it stands a little apart.
 */
function sxp_dash_menu_link( $key, $item, $short = false, $gap = false ) {
	list( $name, $bar_name, $url, $icon ) = $item;
	$label = $short ? '<span>' . esc_html( $bar_name ) . '</span>' : esc_html( $name );
	// How many announcements are new: a number beside Announcements, and nowhere else (inc/news.php).
	if ( 'announcements' === $key && ! $short ) {
		$new    = sxp_news_new();
		$label .= $new ? '<span class="count" data-ann-count aria-label="' . (int) $new . ' new">' . (int) $new . '</span>' : '';
	}
	$svg   = '<svg class="nav-ic" viewBox="0 0 24 24">' . $icon . '</svg>'; // The icons are written in this file.
	$attrs = ' data-key="' . esc_attr( $key ) . '"';
	if ( '' === $url ) {
		$attrs .= ' aria-disabled="true"';
	} else {
		$attrs .= ' href="' . esc_url( $url ) . '"';
	}
	$class  = trim( ( '' !== $url && sxp_dash_menu_page() === $key ? 'active' : '' ) . ( $gap ? ' nav-gap' : '' ) );
	$attrs .= '' !== $class ? ' class="' . esc_attr( $class ) . '"' : '';
	echo '<a' . $attrs . '>' . $svg . $label . '</a>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- each part is escaped above.
}

/**
 * The links of a menu that start a group, for the team's look: the first of each group but the menu's first. A group
 * of one link joins the group of one before it, so that no link stands alone twice in a row (a VA's Demo Reviews,
 * ATPs and Planner are one group). A menu whose links name no group has none. The mock's partials/team-side.html
 * works out the same.
 *
 * @param array $menu From sxp_dash_menu().
 * @return string[] The links' names.
 */
function sxp_dash_menu_gaps( $menu ) {
	$groups = array();
	foreach ( $menu as $key => $item ) {
		$group = isset( $item[4] ) ? (int) $item[4] : 0;
		$last  = count( $groups ) - 1;
		if ( $last < 0 || $groups[ $last ]['group'] !== $group ) {
			$groups[] = array(
				'group' => $group,
				'keys'  => array(),
			);
			++$last;
		}
		$groups[ $last ]['keys'][] = $key;
	}
	$gaps = array();
	$one  = false;
	foreach ( $groups as $at => $group ) {
		if ( 0 === $at ) {
			continue;
		}
		$alone = 1 === count( $group['keys'] );
		if ( ! ( $alone && $one ) ) {
			$gaps[] = $group['keys'][0];
		}
		$one = $alone;
	}
	return $gaps;
}

/**
 * Prints the side menu. On the course page it is a drawer that slides in over the page, with a cross to close it.
 */
function sxp_dash_side() {
	?>
<aside class="side">
  <button class="side-close" type="button" aria-label="Close menu"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
  <a href="<?php echo esc_url( sxp_dash_home_url() ); ?>" aria-label="Dashboard home"><img class="logo" src="<?php sxp_img( 'logo.svg' ); ?>" alt="ScienceXperts eTutoring"></a>
  <nav aria-label="Dashboard">
	<?php
	$menu = sxp_dash_menu();
	$gaps = sxp_dash_menu_gaps( $menu );
	foreach ( $menu as $key => $item ) {
		echo '    ';
		sxp_dash_menu_link( $key, $item, false, in_array( $key, $gaps, true ) );
		echo "\n";
	}
	?>
  </nav>
  <div class="side-foot">
	<?php
	foreach ( sxp_dash_foot_menu() as $key => $item ) {
		echo '    ';
		sxp_dash_menu_link( $key, $item );
		echo "\n";
	}
	?>
  </div>
</aside>
	<?php
}

/**
 * Prints "Mark As Complete" for a lesson: Tutor LMS's own form, so Tutor LMS records the lesson as done
 * exactly as its own page would, and brings the person back to the lesson.
 *
 * @return bool False when Tutor LMS's form cannot be made; nothing is printed then.
 */
function sxp_dash_done_form( $lesson_id ) {
	if ( ! function_exists( 'tutor_nonce_field' ) ) {
		return false;
	}
	echo '<form method="post" class="done-form">';
	tutor_nonce_field();
	echo '<input type="hidden" name="tutor_action" value="tutor_complete_lesson"><input type="hidden" name="lesson_id" value="' . (int) $lesson_id . '">';
	echo '<button class="btn done-btn" type="submit">Mark As Complete</button></form>';
	return true;
}

/**
 * The struck-through eye: the sign of a step hidden from learners (the mock's EYE_OFF, in course.html).
 */
function sxp_dash_eye_off() {
	return '<svg class="eye-ic" viewBox="0 0 24 24"><path d="M10.6 5.6A9.7 9.7 0 0112 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 01-2.4 3.2M6.5 6.9A15.6 15.6 0 002.5 12S6 18.5 12 18.5a9.5 9.5 0 004.6-1.2M9.9 10a2.8 2.8 0 004 4M4 4l16 16"/></svg>';
}

/**
 * One file in a list of files (a lesson's files, Resources), from sxp_lesson_files() or sxp_resource(): a link that
 * opens the file in a new tab. A PDF, Word, PowerPoint or Excel file also carries data-file, so the file viewer
 * (assets/js/viewer.js, copied from the mock) opens it inside the dashboard instead. A learner can type in an Excel
 * file there (data-edit), as in the mock; what they type stays in that browser and goes into the file they download.
 *
 * @return string The <li>, escaped.
 */
function sxp_dash_file( $file ) {
	$url  = (string) $file['url'];
	$ext  = sxp_dash_viewable( $url );
	$view = '' !== $ext ? ' data-file="' . esc_url( $url ) . '"' . ( 'xlsx' === $ext ? ' data-edit' : '' ) . ' data-name="' . esc_attr( $file['name'] ) . '"' : '';
	return '<li><a href="' . esc_url( $url ) . '" target="_blank" rel="noopener"' . $view . '><span class="ft">' . esc_html( $file['word'] ) . '</span>' . esc_html( $file['name'] ) . '</a></li>';
}

/**
 * The kind of file the file viewer can show (pdf, docx, pptx or xlsx), from the file's address; '' for any other.
 */
function sxp_dash_viewable( $url ) {
	$ext = strtolower( pathinfo( (string) wp_parse_url( (string) $url, PHP_URL_PATH ), PATHINFO_EXTENSION ) );
	return in_array( $ext, array( 'pdf', 'docx', 'pptx', 'xlsx' ), true ) ? $ext : '';
}

/**
 * A lesson that is one file (no recording, no text, and one file the viewer can show) shows the file on the page,
 * as the mock's file step does: the box below, which the file viewer fills as it starts (data-doc), with the
 * lesson's title as the file's name. With JavaScript off the lesson shows the file's link instead, as any lesson does.
 *
 * @param array $step  The step, as sxp_course_view() gives it.
 * @param array $files The lesson's files, from sxp_lesson_files().
 * @return string The box and the link for JavaScript off, escaped; '' when the lesson is not one such file.
 */
function sxp_dash_doc( $step, $files ) {
	if ( 'file' !== $step['icon'] || 1 !== count( $files ) ) {
		return '';
	}
	$ext = sxp_dash_viewable( $files[0]['url'] );
	if ( '' === $ext ) {
		return '';
	}
	return '<div class="doc" id="doc" data-doc="' . esc_url( $files[0]['url'] ) . '"' . ( 'xlsx' === $ext ? ' data-edit' : '' ) . ' data-name="' . esc_attr( $step['title'] ) . '"></div>'
		. '<noscript><h3>Resources</h3><ul class="resources">' . sxp_dash_file( $files[0] ) . '</ul></noscript>';
}

/**
 * The person's first name, for the greeting and the profile circle.
 */
function sxp_dash_first_name() {
	$user = wp_get_current_user();
	$name = trim( (string) ( $user->first_name ?? '' ) );
	if ( '' === $name ) {
		$parts = preg_split( '/\s+/', trim( (string) ( $user->display_name ?? '' ) ) );
		$name  = (string) ( $parts[0] ?? '' );
	}
	return $name;
}

/**
 * The hour of the day in South Africa, 0 to 23, for the greeting.
 */
function sxp_dash_hour() {
	$now = new DateTimeImmutable( 'now', new DateTimeZone( 'Africa/Johannesburg' ) );
	return (int) apply_filters( 'sxp_hour', (int) $now->format( 'G' ) );
}

/**
 * The first letter of the person's first name, shown in the profile circle when they have no picture.
 */
function sxp_dash_initial() {
	$first = sxp_dash_first_name();
	return function_exists( 'mb_substr' ) ? mb_substr( $first, 0, 1 ) : substr( $first, 0, 1 );
}

/**
 * The person's own profile picture, ready to print into this page as a data: address, or '' when they have none.
 * The plugin keeps it locked (inc/profile.php); it has no address of its own. 'small' is for the profile circle,
 * 'big' for Account Settings.
 */
function sxp_dash_picture( $size = 'small' ) {
	$data = function_exists( 'sxp_profile_picture_data' ) ? (string) sxp_profile_picture_data( get_current_user_id(), $size ) : '';
	return 1 === preg_match( '#^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$#', $data ) ? $data : '';
}

/**
 * Prints the top bar: the page's title, an optional line under it, and the profile circle with its menu.
 *
 * @param string $title The page's heading.
 * @param string $sub   A line under it, or ''.
 * @param array  $more  'chip': words in a rounded box under the heading. 'link': array( words, address ) for a
 *                      link beside the profile circle; with a third part, shorter words for a phone.
 */
function sxp_dash_topbar( $title, $sub = '', $more = array() ) {
	$user  = wp_get_current_user();
	$pic   = sxp_dash_picture( 'small' );
	$icons = array(
		'user' => '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
		'card' => '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18M7 15h3"/>',
		'out'  => '<path d="M10 17l5-5-5-5M15 12H3M21 4v16"/>',
	);
	?>
  <header class="topbar">
    <div>
      <h1><?php echo esc_html( $title ); ?></h1>
<?php if ( '' !== $sub ) : ?>
      <p class="sub"><?php echo esc_html( $sub ); ?></p>
<?php endif; ?>
<?php if ( ! empty( $more['chip'] ) ) : ?>
      <div class="chips"><span class="chip"><?php echo esc_html( $more['chip'] ); ?></span></div>
<?php endif; ?>
    </div>
    <div class="right has-acct"><?php if ( ! empty( $more['link'] ) ) : ?><a class="tour-link" href="<?php echo esc_url( $more['link'][1] ); ?>"><?php echo empty( $more['link'][2] ) ? esc_html( $more['link'][0] ) : '<span class="full">' . esc_html( $more['link'][0] ) . '</span><span class="short">' . esc_html( $more['link'][2] ) . '</span>'; ?></a><?php endif; ?><?php if ( ! empty( $more['tour'] ) ) : ?><button class="tour-link" type="button"<?php echo 'first' === $more['tour'] ? ' data-first="yes"' : ''; ?>><span class="full">Show Me Around</span><span class="short">Tour</span></button><?php endif; ?><?php if ( '' !== $pic ) : ?><button class="avatar has-pic" type="button" aria-label="Account" aria-haspopup="true" aria-expanded="false" style="background-image:url(&quot;<?php echo esc_attr( $pic ); ?>&quot;)"></button><?php else : ?><button class="avatar" type="button" aria-label="Account" aria-haspopup="true" aria-expanded="false"><?php echo esc_html( sxp_dash_initial() ); ?></button><?php endif; ?>
      <div class="acct-menu" role="menu" hidden>
        <div class="acct-who"><b><?php echo esc_html( (string) ( $user->display_name ?? '' ) ); ?></b><span><?php echo esc_html( (string) ( $user->user_email ?? '' ) ); ?></span></div>
<?php if ( sxp_dash_is_team() ) : // The team: their own details, picture and password (22 Dec). Subscription is a family's. ?>
        <a role="menuitem" href="<?php echo esc_url( sxp_url( 'account' ) ); ?>"><svg class="nav-ic" viewBox="0 0 24 24"><?php echo $icons['user']; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- written above. ?></svg>Account Settings</a>
        <a role="menuitem" href="<?php echo esc_url( sxp_url( 'help' ) ); ?>"><svg class="nav-ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 015 0c0 1.5-2.5 2-2.5 3.5M12 17h.01"/></svg>Help</a>
<?php elseif ( ! sxp_dash_is_applicant() ) : // Account Settings and Subscription belong to learners and parents. ?>
        <a role="menuitem" href="<?php echo esc_url( sxp_url( 'account' ) ); ?>"><svg class="nav-ic" viewBox="0 0 24 24"><?php echo $icons['user']; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- written above. ?></svg>Account Settings</a>
        <a role="menuitem" href="<?php echo esc_url( sxp_dash_is_parent() ? sxp_url( 'subscription' ) : sxp_url( 'account', array( 'tab' => 'subscription' ) ) ); ?>"><svg class="nav-ic" viewBox="0 0 24 24"><?php echo $icons['card']; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></svg>Subscription</a>
<?php endif; ?>
        <a role="menuitem" href="<?php echo esc_url( wp_logout_url( home_url( '/' ) ) ); ?>"><svg class="nav-ic" viewBox="0 0 24 24"><?php echo $icons['out']; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></svg>Log Out</a>
      </div>
    </div>
  </header>
	<?php
}

/**
 * Is this the learner's first sight of the dashboard tour? True once for each learner; Home asks when it is drawn
 * for a learner who has a course, and then starts the tour by itself (assets/js/tour.js). After that the tour
 * starts only when asked for: Show Me Around in Home's top bar and on the Help page.
 * The mock, which has no accounts, remembers on the device; here it is kept with the learner's account, so the
 * tour does not start again on their phone after they have seen it on a laptop.
 */
function sxp_dash_tour_first() {
	$id = get_current_user_id();
	if ( ! $id || '' !== (string) get_user_meta( $id, 'sxp_tour_seen', true ) ) {
		return false;
	}
	update_user_meta( $id, 'sxp_tour_seen', (string) time() );
	return true;
}

/**
 * The address of a course's topics (owner, 26 Dec): My Courses with the course named, as the mock's topics.html.
 *
 * @param string $key The course's key, such as caps-11-mathematics.
 */
function sxp_dash_topics_url( $key ) {
	return sxp_url( 'courses', array( 'course' => (string) $key ) );
}

/**
 * The picture on a course's card (owner, 26 Dec): the course's own banner, drawn in its subject's colour and
 * kept in the theme under the course's key (assets/img/courses/caps-11-mathematics.jpg). A course with no banner of
 * its own, such as a new subject, takes the picture it was given in Tutor LMS (its featured image) or its subject's
 * stand-in photo: the style sheet washes either of those in the subject's colour.
 *
 * @param array $course One of sxp_learner_courses().
 * @return array The picture's address, and whether it is a banner (shown as it is) and not a photo to wash.
 */
function sxp_dash_course_pic( $course ) {
	$file = 'assets/img/courses/' . sanitize_title( (string) ( $course['key'] ?? '' ) ) . '.jpg';
	if ( ! empty( $course['key'] ) && file_exists( get_theme_file_path( $file ) ) ) {
		return array( get_theme_file_uri( $file ), true );
	}
	$own = function_exists( 'get_the_post_thumbnail_url' ) ? (string) get_the_post_thumbnail_url( (int) $course['id'], 'medium_large' ) : '';
	if ( '' !== $own ) {
		return array( $own, false );
	}
	$look = sxp_subject_look( $course['subject'] );
	return array( get_theme_file_uri( 'assets/img/' . $look['pic'] ), false );
}

/**
 * Prints a person's course cards, as on the mock's Home and My Courses (owner, 26 Dec): the course's picture in its
 * subject's colour, its name and the way in. The picture and the name open the course's topics. A card has no
 * progress: the topics' cards carry it.
 *
 * @param array[] $courses From sxp_learner_courses().
 * @param string  $button  The words on each card's button: "Continue" on Home, "View Course" on My Courses.
 * @param bool    $live    True to say on each card when the course's next live lesson is, as My Courses does.
 * @param bool    $resume  True for a button that goes straight on with the step the learner is at, as Home's
 *                         "Continue" does. Otherwise the button opens the course's topics too.
 */
function sxp_dash_course_cards( $courses, $button, $live = false, $resume = false ) {
	if ( ! $courses ) {
		echo '<div class="card empty">' . esc_html( sxp_dash_no_courses() ) . '</div>';
		return;
	}
	$doc = '<svg viewBox="0 0 24 24"><path d="M4 5a2 2 0 012-2h12a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2zM8 7h8M8 11h8M8 15h5"/></svg>';
	$cam = '<svg viewBox="0 0 24 24"><path d="M15 10l5-3v10l-5-3z"/><rect x="3" y="6" width="12" height="12" rx="2"/></svg>';
	foreach ( $courses as $course ) {
		$look   = sxp_subject_look( $course['subject'] );
		$topics = sxp_dash_topics_url( $course['key'] );
		$go     = $resume ? $course['link'] : $topics;
		$count  = (int) ( $course['topics'] ?? 0 );
		$next   = $live ? sxp_live_next_in( $course['key'] ) : null;
		if ( $next ) {
			sxp_live_drawn( $next );
		}
		$pic  = sxp_dash_course_pic( $course );
		$when = $next ? '<div class="fact">' . $cam . '<span>Next live lesson <b>' . esc_html( sxp_live_day_in_words( $next['start'] ) . ' at ' . $next['start']->format( 'H:i' ) ) . '</b></span></div>' : '';
		$team = sxp_dash_is_team();
		if ( $team ) {
			// The team has no progress of their own: the card says how much the course holds, and leads into Tutor LMS.
			$edit  = sxp_team_edit_url( $course['id'] );
			$for   = (int) $course['total'] - (int) $course['hidden']; // a step hidden with the eye is not one for learners
			$class = function_exists( 'sxp_class_list_url' ); // the class list (22 Dec): who is in the course
			$fact  = $course['total'] ? '<b>' . (int) $for . '</b> ' . ( 1 === $for ? 'lesson' : 'lessons' ) . ' for learners' : 'No lessons yet';
			$foot  = '<div class="foot team">' . ( $class ? '<a class="edit-link" href="' . esc_url( sxp_class_list_url( $course['key'] ) ) . '">Class List</a>' : '' )
				. ( '' !== $edit ? '<a class="edit-link" href="' . esc_url( $edit ) . '">Edit In Tutor LMS</a>' : ( $class ? '' : '<span></span>' ) );
		} else {
			$fact = '' !== $course['topic'] ? 'Working through <b>' . esc_html( $course['topic'] ) . '</b>' : '';
			$foot = '<div class="foot"><span>' . ( $course['total'] ? esc_html( $count . ( 1 === $count ? ' topic' : ' topics' ) ) : 'No lessons yet' ) . '</span>';
		}
		?>
    <article class="card course has-cv" style="--sub:<?php echo esc_attr( $look['colour'] ); ?>">
      <a class="cv<?php echo $pic[1] ? ' art' : ''; ?>" <?php echo $course['total'] ? 'href="' . esc_url( $topics ) . '"' : ''; ?> tabindex="-1" aria-hidden="true"><img src="<?php echo esc_url( $pic[0] ); ?>" alt="" loading="lazy"></a>
      <div class="cbody">
        <h3><?php echo $course['total'] ? '<a href="' . esc_url( $topics ) . '">' . esc_html( $course['title'] ) . '</a>' : esc_html( $course['title'] ); ?></h3>
        <div class="facts"><?php echo '' !== $fact ? '<div class="fact">' . $doc . '<span>' . $fact . '</span></div>' : ''; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- built above, each part escaped. ?>

        <?php echo $when; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- built above, escaped. ?></div>
        <?php echo $foot; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- built above, each part escaped. ?><a class="btn btn-blue" <?php echo $course['total'] ? 'href="' . esc_url( $go ) . '"' : 'aria-disabled="true"'; ?>><?php echo esc_html( $button ); ?></a></div>
      </div>
    </article>
		<?php
	}
}

/**
 * The line in place of the course cards when there are none (Proposed for a parent).
 */
function sxp_dash_no_courses() {
	if ( sxp_dash_is_team() ) {
		return current_user_can( 'sxp_office' ) ? 'The year\'s courses will show here once they are published in Tutor LMS.' : 'Your courses will show here once you are listed on a published course.';
	}
	if ( ! sxp_dash_is_parent() ) {
		return 'Your courses will show here once your package is active.';
	}
	$child = sxp_dash_child_first();
	return '' !== $child ? $child . '\'s courses will show here once the package is active.' : 'Your child\'s courses will show here once we have linked your account to theirs.';
}

/**
 * A parent's learner: the first name ('' when the parent's account has no learner yet), as the mock's {first}.
 */
function sxp_dash_child_first() {
	$user = sxp_dash_is_parent() && sxp_dash_learner_id() ? get_userdata( sxp_dash_learner_id() ) : null;
	if ( ! $user ) {
		return '';
	}
	$name = trim( (string) ( $user->first_name ?? '' ) );
	if ( '' === $name ) {
		$parts = preg_split( '/\s+/', trim( (string) ( $user->display_name ?? '' ) ) );
		$name  = (string) ( $parts[0] ?? '' );
	}
	return $name;
}

/**
 * A page's heading: as it is for a learner, or, for a parent, with their learner's first name ("Thabo's Courses",
 * as the mock's data-parent words).
 *
 * @param string $learner The heading for a learner.
 * @param string $parent  The heading for a parent, with {first} where the learner's first name goes.
 */
function sxp_dash_whose( $learner, $parent ) {
	$first = sxp_dash_child_first();
	return '' !== $first ? str_replace( '{first}', $first, $parent ) : $learner;
}

/**
 * The line under the greeting: the curriculum and grade the learner's courses share, for example "CAPS Grade 11".
 */
function sxp_dash_who( $courses ) {
	$sets = array();
	foreach ( $courses as $course ) {
		$sets[ $course['curric'] . ' Grade ' . $course['grade'] ] = true;
	}
	return 1 === count( $sets ) ? (string) array_key_first( $sets ) : '';
}

// A learner's Home, and a lesson on the course page: this theme's files in place of Tutor LMS's own.
// It runs after Tutor LMS has chosen its file.
add_filter(
	'template_include',
	function ( $template ) {
		$page = sxp_dash_page();
		if ( 'home' === $page ) {
			if ( sxp_dash_is_team() ) {
				return get_theme_file_path( 'dash-team.php' );
			}
			if ( sxp_dash_is_applicant() ) {
				return get_theme_file_path( 'dash-applicant.php' );
			}
			return get_theme_file_path( sxp_dash_is_parent() ? 'dash-parent.php' : 'dash-home.php' );
		}
		return 'course' === $page ? get_theme_file_path( 'dash-course.php' ) : $template;
	},
	1000
);

// Before a dashboard page is drawn: who may see it, and that no copy of it is kept.
add_action(
	'template_redirect',
	function () {
		// Home is the dashboard's first page. Tutor LMS's own pages under it are closed in inc/closed.php.
		$home = sxp_dash_home_id();
		$back = '';
		$own  = sxp_dash_page();
		if ( in_array( $own, sxp_dash_own_pages(), true ) ) {
			$back = sxp_url( $own );
			// One demo video's review: the application asked for is kept, so the link in an email leads to it.
			if ( 'reviews' === $own && function_exists( 'sxp_asked' ) && 1 === preg_match( '/^[0-9]{1,12}$/', sxp_asked( 'id' ) ) ) {
				$back = sxp_url( $own, array( 'id' => sxp_asked( 'id' ) ) );
			}
			// One event on the Year Planner: the one asked for is kept, so the link in an email leads to it.
			if ( 'planner' === $own && function_exists( 'sxp_asked' ) && 1 === preg_match( '/^[0-9]{1,12}$/', sxp_asked( 'event' ) ) ) {
				$back = sxp_url( $own, array( 'event' => sxp_asked( 'event' ) ) );
			}
			// One quiz or assignment: the one asked for is kept, and a handed-in file with it, so a tutor who
			// follows a file's link comes back to the file after logging in.
			if ( 'assessment' === $own && function_exists( 'sxp_asked' ) ) {
				$kept = array();
				foreach ( array( 'id', 'from', 'learner', 'file', 'marked' ) as $sxp_name ) {
					$sxp_value = sxp_asked( $sxp_name );
					if ( 1 === preg_match( '/^[a-z0-9]{1,20}$/', $sxp_value ) ) {
						$kept[ $sxp_name ] = $sxp_value;
					}
				}
				$back = sxp_url( $own, $kept );
			}
		} elseif ( $home && is_page( $home ) && '' === (string) get_query_var( 'tutor_dashboard_page' ) ) {
			$back = sxp_dash_home_url();
		} elseif ( function_exists( 'sxp_is_year_course' ) && is_singular( sxp_step_kinds() ) && sxp_is_year_course( sxp_step_course_id( get_queried_object_id() ) ) ) {
			// A lesson, a quiz or an assignment of one of the year's courses.
			$back = (string) get_permalink( get_queried_object_id() );
		}
		if ( '' === $back ) {
			return;
		}
		// Someone who is not logged in is sent to the Log In page, and comes back here afterwards.
		if ( ! is_user_logged_in() ) {
			wp_safe_redirect( sxp_url( 'login', array( 'redirect_to' => rawurlencode( $back ) ) ) );
			exit;
		}
		// A tutor applicant has one page, their Home.
		if ( sxp_dash_is_applicant() && in_array( $own, sxp_dash_own_pages(), true ) ) {
			wp_safe_redirect( sxp_dash_home_url() );
			exit;
		}
		// The team marks in Tutor LMS, so Assessments is not the team's. Their Home has the ways into Tutor LMS.
		// Help is theirs since 22 Dec, with the team's own questions.
		if ( sxp_dash_is_team() && 'assessments' === $own ) {
			wp_safe_redirect( sxp_dash_home_url() );
			exit;
		}
		// Class Plans is for those who post them. Anyone else has the plan in Class Details, and goes Home.
		if ( 'plans' === $own && ! sxp_dash_plans() ) {
			wp_safe_redirect( sxp_dash_home_url() );
			exit;
		}
		// Demo Reviews is for a Subject Advisor and an administrator.
		if ( 'reviews' === $own && ! sxp_dash_reviews() ) {
			wp_safe_redirect( sxp_dash_home_url() );
			exit;
		}
		// The Task Log is for a tutor, a Subject Advisor and an administrator.
		if ( 'tasklog' === $own && ! sxp_dash_tasklog() ) {
			wp_safe_redirect( sxp_dash_home_url() );
			exit;
		}
		// Payments is a Payments VA's and a director's.
		if ( 'payments' === $own && ! sxp_dash_payments() ) {
			wp_safe_redirect( sxp_dash_home_url() );
			exit;
		}
		// The ATPs are the team's.
		if ( 'atp' === $own && ! sxp_dash_atp() ) {
			wp_safe_redirect( sxp_dash_home_url() );
			exit;
		}
		// Observations are a tutor's, a Subject Advisor's and a director's.
		if ( 'observations' === $own && ! sxp_dash_observe() ) {
			wp_safe_redirect( sxp_dash_home_url() );
			exit;
		}
		// Marking is a tutor's, a Subject Advisor's and a director's.
		if ( 'marking' === $own && ! sxp_dash_marking() ) {
			wp_safe_redirect( sxp_dash_home_url() );
			exit;
		}
		// Overview is a director's.
		if ( 'overview' === $own && ! sxp_dash_overview() ) {
			wp_safe_redirect( sxp_dash_home_url() );
			exit;
		}
		// The Year Planner is the team's.
		if ( 'planner' === $own && ! sxp_dash_planner() ) {
			wp_safe_redirect( sxp_dash_home_url() );
			exit;
		}
		// The Subscription page is a parent's. Anyone else sees their subscription under Account Settings.
		if ( 'subscription' === $own && ! sxp_dash_is_parent() ) {
			$more = array();
			foreach ( array( 'did', 'back', 'sheet' ) as $word ) {
				$said = function_exists( 'sxp_asked' ) ? sxp_asked( $word ) : '';
				if ( '' !== $said ) {
					$more[ $word ] = $said;
				}
			}
			wp_safe_redirect( sxp_url( 'account', array( 'tab' => 'subscription' ) + $more ) );
			exit;
		}
		// The page for one quiz or assignment is for a learner it is open to, and for their parent. A member of
		// staff or a tutor gets Tutor LMS's own page for it; anyone else goes back to Assessments. A handed-in file
		// asked for at this address, or a file of the marked script the tutor returned, is answered by the plugin,
		// which checks who is asking (its sxp_work_send() and sxp_marking_send()).
		if ( 'assessment' === $own && ! ( function_exists( 'sxp_work_send' ) && ( '' !== sxp_asked( 'file' ) || '' !== sxp_asked( 'marked' ) ) ) ) {
			$step = function_exists( 'sxp_asked' ) ? (int) sxp_asked( 'id' ) : 0;
			if ( ! function_exists( 'sxp_assess_is_open' ) || sxp_dash_is_staff() || ! sxp_assess_is_open( $step, sxp_dash_learner_id() ) ) {
				$kept = sxp_dash_is_staff() && function_exists( 'sxp_assess_kind' ) && '' !== sxp_assess_kind( $step ) ? get_permalink( $step ) : '';
				wp_safe_redirect( $kept ? $kept : sxp_url( 'assessments' ) );
				exit;
			}
		}
		if ( '' !== sxp_dash_page() ) {
			// The page shows one person's own details.
			if ( ! defined( 'DONOTCACHEPAGE' ) ) {
				define( 'DONOTCACHEPAGE', true );
			}
			nocache_headers();
			add_filter( 'wp_robots', 'wp_robots_sensitive_page' );
		}
	}
);

// The dashboard's frame fills the screen: WordPress's own bar across the top is left out on these pages.
add_filter(
	'show_admin_bar',
	function ( $show ) {
		return ( ! is_admin() && '' !== sxp_dash_page() ) ? false : $show;
	}
);

// The course page without JavaScript: the topic list cannot be opened by its buttons, so it shows in full,
// and the buttons that need JavaScript are left out.
add_action(
	'wp_head',
	function () {
		if ( 'course' === sxp_dash_page() ) {
			echo '<noscript><style>.topic ul{display:grid;gap:2px}.icon-btn.focus-btn,.menu-btn,.icon-btn.topics-btn,body.cpage .side{display:none}@media (max-width:900px){.rail{position:static;width:auto;transform:none;visibility:visible;border-radius:0;box-shadow:none;border-bottom:1px solid #eef2f8}.rail-x{display:none}}</style></noscript>' . "\n";
		}
	}
);

// The signed agreement and the policies are asked for from the dashboard's own address.
add_filter( 'sxp_agreement_base', 'sxp_dash_home_url' );

/**
 * The Download Signed Agreement button for an application's agreement. assets/js/agreement.js asks the plugin for
 * the agreement's words and draws the PDF; the plugin answers only the tutor it belongs to and a director.
 *
 * @param int    $id    The application.
 * @param string $class The button's classes.
 */
function sxp_agreement_button( $id, $class = 'btn' ) {
	if ( ! function_exists( 'sxp_agreement_data_url' ) ) {
		return '';
	}
	$libs = array(
		get_theme_file_uri( 'assets/js/vendor/jspdf.umd.min.js' ),
		get_theme_file_uri( 'assets/js/vendor/logo-print.js' ),
		add_query_arg( 'ver', sxp_asset_version( 'assets/js/agreement-pdf.js' ), get_theme_file_uri( 'assets/js/agreement-pdf.js' ) ),
	);
	return '<button class="' . esc_attr( $class ) . '" type="button" data-ag-get data-src="' . esc_url( sxp_agreement_data_url( get_current_user_id(), $id ) ) . '" data-libs="' . esc_attr( implode( '|', $libs ) ) . '"><span>Download Signed Agreement</span></button>';
}
