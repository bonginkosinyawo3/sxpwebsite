<?php
/**
 * Every address the theme links to, in one place.
 *
 * A page that is not built yet still has its address here, so its links are ready.
 * Until it is built the address shows the "not found" page.
 * '#' marks a link whose destination has not been decided (listed in site/README.md).
 */

defined( 'ABSPATH' ) || exit;

/**
 * The address for a page by name, for example sxp_url( 'register' ).
 *
 * @param string $key  Name from the list below.
 * @param array  $args Optional query values, for example array( 'curric' => 'CAPS' ).
 */
function sxp_url( $key, $args = array() ) {
	$paths = array(
		'home'         => '/',
		'register'     => '/register/',
		'packages'     => '/packages/',
		'plan_form'    => '/choose-subjects/',
		// Not /checkout/: that address is the page Tutor LMS makes for its own checkout.
		'checkout'     => '/package-checkout/',
		'login'        => '/log-in/',
		'about'        => '/about-us/',
		'team'         => '/about-us/#team',
		'contact'      => '/contact-us/',
		'join'         => '/join-our-team/',
		'apply'        => '/tutor-application/',
		// The learner's dashboard. Its Home is Tutor LMS's page at /dashboard/ (see inc/dash.php).
		'courses'      => '/my-courses/',
		'live'         => '/live-lessons/',
		'timetable'    => '/timetable/',
		'announcements' => '/announcements/',
		'assessments'  => '/assessments/',
		// One quiz or one assignment, with ?id= (the plugin's sxp_assess_url()).
		'assessment'   => '/assessment/',
		'resources'    => '/resources/',
		'help'         => '/help/',
		'account'      => '/account-settings/',
		// A parent's page. A learner sees the same under Account Settings, on the Subscription tab.
		'subscription' => '/subscription/',
		// A tutor's page (and an administrator's): the class plans of the live lessons ahead.
		'plans'        => '/class-plans/',
		// A Subject Advisor's and an administrator's page: the demo videos, each with its review (?id=).
		'reviews'      => '/demo-reviews/',
		// A tutor's and a Subject Advisor's page: the month's task log and invoice (?month=). An administrator sees
		// everyone's there (?who=).
		'tasklog'      => '/task-log/',
		// The team's page: the year's calendar, with its events and their tasks (?view=, ?at=, ?event=).
		'planner'      => '/planner/',
		'payments'     => '/payments/',
		// The directors' page: the year's totals, the team and what the office did (?tab=, ?kind=).
		'overview'     => '/overview/',
		// The team's annual teaching plans, one course at a time (?course=, and ?week=, ?change=, ?ask= for its forms).
		'atp'          => '/atp/',
		// What a Subject Advisor saw in a tutor's live lesson: the lists, and one observation with ?id=.
		'observations' => '/observations/',
		// The scripts learners handed in: the lists, one assignment with ?id=, and a script's form with ?script=.
		'marking'      => '/marking/',
		'terms'        => '/terms-and-conditions/',
		'privacy'      => '/privacy-policy/',
		'cancellation' => '/cancellation-policy/',
		'refund'       => '/refund-policy/',
	);
	if ( ! isset( $paths[ $key ] ) ) {
		return '#';
	}
	$url = home_url( $paths[ $key ] );
	return $args ? add_query_arg( $args, $url ) : $url;
}

/**
 * Prints the address, made safe for an href.
 */
function sxp_link( $key, $args = array() ) {
	echo esc_url( sxp_url( $key, $args ) );
}

/**
 * Prints the address of a picture in the theme's assets/img folder.
 */
function sxp_img( $file ) {
	echo esc_url( get_theme_file_uri( 'assets/img/' . $file ) );
}

/**
 * Prints class="active" for the menu link of the page being shown.
 */
function sxp_active( $key ) {
	$on = false;
	if ( 'home' === $key ) {
		$on = is_front_page();
	} elseif ( 'register' === $key ) {
		$on = is_page( 'register' );
	} elseif ( 'packages' === $key ) {
		$on = is_page( 'packages' );
	}
	if ( $on ) {
		echo ' class="active"';
	}
}
