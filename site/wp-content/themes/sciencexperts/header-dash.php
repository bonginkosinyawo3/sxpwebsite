<?php
/**
 * The top of a dashboard page: the side menu, then the page's own part begins.
 * The phone's tab bar and the end of the page are in footer-dash.php.
 * The course page (called with 'course' => true) fills the whole screen: its topic list takes the side menu's
 * place, and the side menu becomes a drawer printed at the end of the page.
 */

defined( 'ABSPATH' ) || exit;

$sxp_course_page = ! empty( $args['course'] );
// The team's look (owner, 25 Dec: "Put the trial look on the website"): a team member's and an applicant's pages
// carry the class tk, which assets/css/dash.css styles. The course page is the learner's, for them too.
$sxp_team_look   = ! $sxp_course_page && ( sxp_dash_is_team() || sxp_dash_is_applicant() );
?><!doctype html>
<html <?php language_attributes(); ?>>
<head>
<meta charset="<?php bloginfo( 'charset' ); ?>">
<meta name="viewport" content="width=device-width, initial-scale=1">
<?php wp_head(); ?>
</head>
<body <?php body_class( $sxp_course_page ? 'dash cpage' : ( $sxp_team_look ? 'dash tk' : 'dash' ) ); ?> data-role="<?php echo sxp_dash_is_team() ? 'team' : ( sxp_dash_is_applicant() ? 'applicant' : ( sxp_dash_is_parent() ? 'parent' : 'learner' ) ); ?>">
<?php wp_body_open(); ?>
<div class="app">
<?php
if ( ! $sxp_course_page ) {
	sxp_dash_side();
	echo '<main class="content">' . "\n";
}
