<?php
/**
 * The top of a dashboard page: the side menu, then the page's own part begins.
 * The phone's tab bar and the end of the page are in footer-dash.php.
 */

defined( 'ABSPATH' ) || exit;
?><!doctype html>
<html <?php language_attributes(); ?>>
<head>
<meta charset="<?php bloginfo( 'charset' ); ?>">
<meta name="viewport" content="width=device-width, initial-scale=1">
<?php wp_head(); ?>
</head>
<body <?php body_class( 'dash' ); ?> data-role="learner">
<?php wp_body_open(); ?>
<div class="app">
<aside class="side">
  <a href="<?php echo esc_url( sxp_dash_home_url() ); ?>" aria-label="Dashboard home"><img class="logo" src="<?php sxp_img( 'logo.svg' ); ?>" alt="ScienceXperts eTutoring"></a>
  <nav aria-label="Dashboard">
<?php
foreach ( sxp_dash_menu() as $sxp_key => $sxp_item ) {
	echo '    ';
	sxp_dash_menu_link( $sxp_key, $sxp_item );
	echo "\n";
}
?>
  </nav>
  <div class="side-foot">
<?php
foreach ( sxp_dash_foot_menu() as $sxp_key => $sxp_item ) {
	echo '    ';
	sxp_dash_menu_link( $sxp_key, $sxp_item );
	echo "\n";
}
?>
  </div>
</aside>
<main class="content">
