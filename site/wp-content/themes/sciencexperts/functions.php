<?php
/**
 * ScienceXperts theme set-up.
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'after_setup_theme',
	function () {
		add_theme_support( 'title-tag' );
		add_theme_support( 'html5', array( 'search-form', 'gallery', 'caption', 'style', 'script' ) );
	}
);

add_action(
	'wp_enqueue_scripts',
	function () {
		wp_enqueue_style( 'sciencexperts', get_stylesheet_uri(), array(), wp_get_theme()->get( 'Version' ) );
	}
);
