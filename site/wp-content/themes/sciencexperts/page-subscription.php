<?php
/**
 * Subscription, at /subscription/: a parent's page about their learner's package, the card that pays for it and
 * the payments, with Change Package, Retry Payment, Cancel and Resume. The mock: mock/templates/subscription.html
 * with mock/partials/dash-sub.html.
 *
 * A learner sees the same under Account Settings, on the Subscription tab, and is sent there from this address
 * (inc/dash.php). Everything on the page is printed by inc/sub.php from what the ScienceXperts plugin keeps
 * (inc/subs.php), and the plugin acts on the buttons before the page is drawn (inc/billing-do.php).
 */

defined( 'ABSPATH' ) || exit;

$sxp_view = sxp_sub_current();

get_header( 'dash' );
sxp_dash_topbar( 'Subscription' );
?>
  <div class="narrow" id="sub">
<?php
if ( $sxp_view ) {
	sxp_sub_section( $sxp_view );
} else {
	sxp_sub_empty();
}
?>
  </div>
<?php
// The sheets and the line after an action are printed after the phone's tab bar, outside the page, as the mock's are.
ob_start();
if ( $sxp_view ) {
	sxp_sub_forms();
	sxp_sub_sheets( $sxp_view );
}
get_footer( 'dash', array( 'after' => ob_get_clean() ) );
