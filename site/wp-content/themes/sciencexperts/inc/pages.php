<?php
/**
 * The pages this theme needs to exist on the site.
 *
 * WordPress shows a designed page (page-packages.php, page-log-in.php, page-register.php and the others) only when a page
 * with that address exists. This file adds any that are missing, once, so nobody has to create them by hand.
 * The page's content is left empty: the design and wording come from the theme's file.
 * A page that is there already as a draft is published, and nothing else about it is changed.
 */

defined( 'ABSPATH' ) || exit;

/**
 * Address (slug) => title of each page built in this theme.
 * Tutor LMS makes pages of its own at dashboard, cart, checkout, student-registration and instructor-registration:
 * none of ours may take one of those addresses, or the theme's file would replace Tutor LMS's page.
 */
function sxp_pages() {
	return array(
		'packages'          => sxp_fact( 'year' ) . ' Packages',
		'log-in'            => 'Log In',
		'about-us'          => 'About Us',
		'register'          => 'Register',
		'contact-us'        => 'Contact Us',
		'choose-subjects'   => 'Your Package',
		'package-checkout'  => 'Package Checkout',
		'join-our-team'     => 'Join Our Team',
		'tutor-application' => 'Tutor Application',
		'my-courses'        => 'My Courses',
		'live-lessons'      => 'Upcoming Live Lessons',
		'timetable'         => 'Timetable',
		'announcements'     => 'Announcements',
		'assessments'       => 'Assessments',
		'assessment'        => 'Assessment',
		'resources'         => 'Resources',
		'help'              => 'Help',
		'account-settings'  => 'Account Settings',
		'subscription'      => 'Subscription',
		'class-plans'       => 'Class Plans',
		'demo-reviews'      => 'Demo Reviews',
		'task-log'          => 'Task Log',
		'planner'           => 'Year Planner',
		'payments'          => 'Payments',
		'overview'          => 'Overview',
		'atp'               => 'ATPs',
		'observations'      => 'Observations',
		'marking'           => 'Marking',
	) + sxp_legal_pages();
}

/**
 * Adds the missing pages. Runs again only when the list above changes.
 */
function sxp_ensure_pages() {
	$want = md5( wp_json_encode( sxp_pages() ) );
	if ( get_option( 'sxp_pages_made' ) === $want ) {
		return;
	}
	// Saved first, so two visits at the same moment do not both add the pages.
	update_option( 'sxp_pages_made', $want );

	foreach ( sxp_pages() as $slug => $title ) {
		$page = get_page_by_path( $slug );
		if ( $page && 'page' === $page->post_type ) {
			// A draft holds the address but shows "Page Not Found". A new WordPress site comes with one: a draft
			// "Privacy Policy". It is published so that the theme's page shows; what the draft says is not used.
			if ( in_array( $page->post_status, array( 'draft', 'pending' ), true ) ) {
				wp_update_post(
					array(
						'ID'          => $page->ID,
						'post_status' => 'publish',
					)
				);
			}
			continue;
		}
		wp_insert_post(
			array(
				'post_type'      => 'page',
				'post_status'    => 'publish',
				'post_name'      => $slug,
				'post_title'     => $title,
				'post_content'   => '',
				'comment_status' => 'closed',
				'ping_status'    => 'closed',
			)
		);
	}
}
add_action( 'init', 'sxp_ensure_pages', 20 );
