<?php
/**
 * The end of a dashboard page: the phone's tab bar, which holds the first four pages and "More".
 * More opens the rest of the menu; assets/js/dash.js fills it from the side menu, so the menu is written once.
 * On the course page (called with 'course' => true) the side menu is printed here, as a drawer.
 * A page that drew live lessons gets their Class Details and the clock for assets/js/live.js (inc/live.php).
 */

defined( 'ABSPATH' ) || exit;
?>
</main>
</div>
<?php
if ( ! empty( $args['course'] ) ) {
	echo '<div class="menu-bg" id="menu-bg"></div>' . "\n";
	sxp_dash_side();
}
?>
<nav class="tabbar" aria-label="Dashboard">
<?php
foreach ( sxp_dash_menu() as $sxp_key => $sxp_item ) {
	if ( '' !== $sxp_item[1] ) {
		echo '  ';
		sxp_dash_menu_link( $sxp_key, $sxp_item, true );
		echo "\n";
	}
}
?>
  <a href="#more" role="button" data-more aria-haspopup="dialog" aria-expanded="false"><svg class="nav-ic" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg><span>More</span></a>
</nav>
<?php sxp_live_foot(); ?>
<?php wp_footer(); ?>
</body>
</html>
