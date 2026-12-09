<?php
/**
 * The holding page. Every address shows this until the pages from the mock are added.
 */

defined( 'ABSPATH' ) || exit;
?><!doctype html>
<html <?php language_attributes(); ?>>
<head>
<meta charset="<?php bloginfo( 'charset' ); ?>">
<meta name="viewport" content="width=device-width, initial-scale=1">
<?php wp_head(); ?>
</head>
<body <?php body_class(); ?>>
<?php wp_body_open(); ?>
<main class="hold">
	<h1>ScienceXperts eTutoring</h1>
	<p>Our new website is being built.</p>
</main>
<?php wp_footer(); ?>
</body>
</html>
