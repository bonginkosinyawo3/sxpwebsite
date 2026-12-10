<?php
/**
 * The top of a page that stands alone, without the site's header bar or menu. Used by the log in page.
 */

defined( 'ABSPATH' ) || exit;
?><!doctype html>
<html <?php language_attributes(); ?>>
<head>
<meta charset="<?php bloginfo( 'charset' ); ?>">
<meta name="viewport" content="width=device-width, initial-scale=1">
<?php wp_head(); ?>
</head>
<body <?php body_class( 'auth' ); ?>>
<?php wp_body_open(); ?>
