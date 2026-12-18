<?php
/**
 * The team's portal on the dashboard: the small links that lead from a page into Tutor LMS or WP Admin, where what
 * the page shows is added or changed (owner, 18 Dec). Who gets which link, and where it leads, is the plugin's
 * inc/portal.php: a link is only printed for someone the screen behind it lets in. Tutor LMS and WP Admin use the
 * same log in as the dashboard, so nobody logs in twice.
 *
 * The team's Home is dash-team.php; who the team are is sxp_dash_is_team() in inc/dash.php.
 */

defined( 'ABSPATH' ) || exit;

/**
 * The link beside the profile circle on a page of the team's: Post Announcement on Announcements, Add Resource on
 * Resources, Edit Timetable on Timetable. Handed to sxp_dash_topbar() as its $more.
 *
 * @param string $page 'announcements', 'resources' or 'timetable'.
 * @return array 'link' => array( words, address ), or nothing.
 */
function sxp_portal_top( $page ) {
	$link = sxp_dash_is_team() && function_exists( 'sxp_team_page_link' ) ? sxp_team_page_link( $page ) : null;
	return $link ? array( 'link' => $link ) : array();
}

/**
 * "Edit" beside one announcement or one resource, for someone who may change it; '' for anyone else.
 *
 * @param string $kind 'announcement' or 'resource'.
 * @param int    $id   Its number.
 * @return string The link, escaped.
 */
function sxp_portal_edit( $kind, $id ) {
	$url = sxp_dash_is_team() && function_exists( 'sxp_team_item_url' ) ? sxp_team_item_url( $kind, $id ) : '';
	return '' !== $url ? '<a class="edit-link" href="' . esc_url( $url ) . '">Edit</a>' : '';
}
