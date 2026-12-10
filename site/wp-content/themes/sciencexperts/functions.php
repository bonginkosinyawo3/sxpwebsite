<?php
/**
 * ScienceXperts theme set-up.
 */

defined( 'ABSPATH' ) || exit;

require get_theme_file_path( 'inc/facts.php' );
require get_theme_file_path( 'inc/links.php' );
require get_theme_file_path( 'inc/pages.php' );
require get_theme_file_path( 'inc/login.php' );
require get_theme_file_path( 'inc/legal.php' );
require get_theme_file_path( 'inc/team.php' );

add_action(
	'after_setup_theme',
	function () {
		add_theme_support( 'title-tag' );
		add_theme_support( 'html5', array( 'search-form', 'gallery', 'caption', 'style', 'script' ) );
	}
);

/**
 * The time a theme file was last changed, used as its version so browsers fetch a new copy after each deployment.
 */
function sxp_asset_version( $path ) {
	$file = get_theme_file_path( $path );
	return file_exists( $file ) ? (string) filemtime( $file ) : wp_get_theme()->get( 'Version' );
}

add_action(
	'wp_enqueue_scripts',
	function () {
		// site.css and site.js are copied from the mock by site/build.py. wp.css holds what only WordPress needs.
		wp_enqueue_style( 'sxp-site', get_theme_file_uri( 'assets/css/site.css' ), array(), sxp_asset_version( 'assets/css/site.css' ) );
		wp_enqueue_style( 'sxp-wp', get_theme_file_uri( 'assets/css/wp.css' ), array( 'sxp-site' ), sxp_asset_version( 'assets/css/wp.css' ) );
		// The log in page stands alone, without the header and menu that site.js drives. It has its own script.
		$script = is_page( 'log-in' ) ? 'login' : 'site';
		wp_enqueue_script(
			'sxp-' . $script,
			get_theme_file_uri( 'assets/js/' . $script . '.js' ),
			array(),
			sxp_asset_version( 'assets/js/' . $script . '.js' ),
			array(
				'strategy'  => 'defer',
				'in_footer' => true,
			)
		);

		if ( is_page( 'packages' ) ) {
			wp_enqueue_script(
				'sxp-packages',
				get_theme_file_uri( 'assets/js/packages.js' ),
				array( 'sxp-site' ),
				sxp_asset_version( 'assets/js/packages.js' ),
				array(
					'strategy'  => 'defer',
					'in_footer' => true,
				)
			);
		}

		// The pages built in this theme use none of the block editor's styles.
		if ( is_front_page() || is_404() || is_page( array_keys( sxp_pages() ) ) ) {
			wp_dequeue_style( 'wp-block-library' );
			wp_dequeue_style( 'classic-theme-styles' );
			wp_dequeue_style( 'global-styles' );
		}
	},
	20
);
