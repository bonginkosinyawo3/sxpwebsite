<?php
/**
 * Announcements, at /announcements/: every announcement the person may read, in full, newest first.
 * The mock: mock/templates/announcements.html. The first six show; the rest wait behind Show Earlier
 * Announcements, which assets/js/announcements.js opens in place. With JavaScript off the button asks for the
 * page again with all of them showing.
 *
 * Opening this page is reading them: the number beside Announcements in the menu clears (inc/news.php).
 *
 * The team reads the announcements of their courses, the ones sent to parents too. An administrator also gets
 * Post Announcement beside the profile circle and Edit on each one, which open WP Admin (inc/portal.php).
 */

defined( 'ABSPATH' ) || exit;

$sxp_list  = sxp_news_list();
$sxp_first = 6;
// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- only says how much of the person's own list to show.
$sxp_all   = isset( $_GET['earlier'] );
$sxp_more  = ! $sxp_all && count( $sxp_list ) > $sxp_first;

// Before the menu is drawn, so that it carries no number on this page.
if ( function_exists( 'sxp_announcements_seen' ) && is_user_logged_in() ) {
	sxp_announcements_seen( get_current_user_id() );
}

get_header( 'dash' );
sxp_dash_topbar( 'Announcements', '', sxp_portal_top( 'announcements' ) ); // the team: Post Announcement (inc/portal.php)
?>
  <div class="narrow">
    <div id="ann-box">
<?php if ( ! $sxp_list ) : ?>
      <div class="card ann-none">No announcements yet.</div>
<?php else : ?>
      <div class="posts">
	<?php sxp_news_posts( $sxp_list, $sxp_more ? $sxp_first : 0 ); ?>
      </div>
	<?php if ( $sxp_more ) : ?>
      <div class="ann-more"><button class="quiet" type="submit" form="ann-earlier" id="ann-more">Show Earlier Announcements</button></div>
	<?php endif; ?>
<?php endif; ?>
    </div>
<?php if ( $sxp_more ) : ?>
    <form id="ann-earlier" method="get" action="<?php echo esc_url( sxp_url( 'announcements' ) . '#a' . (int) $sxp_list[ $sxp_first ]['id'] ); ?>" hidden><input type="hidden" name="earlier" value="1"></form>
<?php endif; ?>
  </div>
<?php
get_footer( 'dash' );
