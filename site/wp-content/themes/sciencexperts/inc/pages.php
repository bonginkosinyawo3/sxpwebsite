<?php
/**
 * The pages this theme needs to exist on the site.
 *
 * WordPress shows a designed page (page-packages.php, page-log-in.php) only when a page with that address
 * exists. This file adds any that are missing, once, so nobody has to create them by hand.
 * The page's content is left empty: the design and wording come from the theme's file.
 */

defined( 'ABSPATH' ) || exit;

/**
 * Address (slug) => title of each page built in this theme.
 */
function sxp_pages() {
	return array(
		'packages' => sxp_fact( 'year' ) . ' Packages',
		'log-in'   => 'Log In',
	);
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
		if ( get_page_by_path( $slug ) ) {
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
