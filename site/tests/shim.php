<?php
/**
 * A small stand-in for WordPress, written for this project's tests.
 *
 * It defines only the WordPress functions the ScienceXperts theme calls, so a template can be
 * run from the command line and its HTML compared with the mock. It is not WordPress: it proves
 * that the templates run without errors and print the right page, not that WordPress agrees.
 *
 * Usage: php site/tests/shim.php <theme folder> <front|404|page|packages> <out.html> [admin-bar] [curric=IEB] [today=2026-12-15]
 *        (site/tests/run.sh does this)
 */

error_reporting( E_ALL );
ini_set( 'display_errors', 'stderr' );
set_error_handler(
	function ( $no, $str, $file, $line ) {
		fwrite( STDERR, "PHP notice: $str in $file:$line\n" );
		$GLOBALS['shim_notices'] = ( $GLOBALS['shim_notices'] ?? 0 ) + 1;
		return true;
	}
);

define( 'ABSPATH', __DIR__ . '/' );
$shim = array(
	'theme'   => rtrim( $argv[1], '/' ),
	'view'    => $argv[2],
	'out'     => $argv[3],
	'bar'     => in_array( 'admin-bar', $argv, true ),
	'uri'     => '/wp-content/themes/sciencexperts',
	'hooks'   => array(),
	'styles'  => array(),
	'scripts' => array(),
	'posts'   => 'page' === $argv[2] ? array( array( 'title' => 'Sample Page', 'content' => '<p>This is a sample page with one paragraph of text.</p><h2>A Heading</h2><p>Another paragraph.</p>' ) ) : array(),
	'post'    => null,
	'options' => array(),
	'made'    => array(),
	'today'   => null,
);
foreach ( $argv as $shim_arg ) {
	if ( 0 === strpos( $shim_arg, 'curric=' ) ) {
		$_GET['curric'] = substr( $shim_arg, 7 );
	}
	if ( 0 === strpos( $shim_arg, 'today=' ) ) {
		$shim['today'] = substr( $shim_arg, 6 );
	}
}

function add_action( $hook, $fn, $priority = 10 ) {
	global $shim;
	$shim['hooks'][ $hook ][ $priority ][] = $fn;
}
function do_action( $hook ) {
	global $shim;
	if ( empty( $shim['hooks'][ $hook ] ) ) {
		return;
	}
	ksort( $shim['hooks'][ $hook ] );
	foreach ( $shim['hooks'][ $hook ] as $fns ) {
		foreach ( $fns as $fn ) {
			$fn();
		}
	}
}
function apply_filters( $hook, $value ) {
	global $shim;
	// The one filter the tests use: the date the theme takes as today.
	return ( 'sxp_today' === $hook && null !== $shim['today'] ) ? $shim['today'] : $value;
}
function add_theme_support() {}
function get_theme_file_path( $path = '' ) {
	global $shim;
	return $shim['theme'] . '/' . ltrim( $path, '/' );
}
function get_theme_file_uri( $path = '' ) {
	global $shim;
	return $shim['uri'] . '/' . ltrim( $path, '/' );
}
function wp_get_theme() {
	return new class() {
		public function get( $key ) {
			global $shim;
			preg_match( '/^' . preg_quote( $key, '/' ) . ':\s*(.+)$/mi', file_get_contents( $shim['theme'] . '/style.css' ), $m );
			return isset( $m[1] ) ? trim( $m[1] ) : '';
		}
	};
}
function wp_enqueue_style( $handle, $src = '', $deps = array(), $ver = false ) {
	global $shim;
	$shim['styles'][ $handle ] = array( $src, $ver );
}
function wp_dequeue_style( $handle ) {
	global $shim;
	unset( $shim['styles'][ $handle ] );
}
function wp_enqueue_script( $handle, $src = '', $deps = array(), $ver = false, $args = array() ) {
	global $shim;
	$shim['scripts'][ $handle ] = array( $src, $ver, $args );
}
function is_front_page() {
	global $shim;
	return 'front' === $shim['view'];
}
function is_404() {
	global $shim;
	return '404' === $shim['view'];
}
function is_page( $slug = '' ) {
	global $shim;
	if ( 'packages' === $shim['view'] ) {
		return '' === $slug || in_array( 'packages', (array) $slug, true );
	}
	return 'page' === $shim['view'] && '' === $slug;
}
function get_option( $name ) {
	global $shim;
	return $shim['options'][ $name ] ?? false;
}
function update_option( $name, $value ) {
	global $shim;
	$shim['options'][ $name ] = $value;
	return true;
}
function get_page_by_path( $slug ) {
	return null;
}
function wp_insert_post( $post ) {
	global $shim;
	$shim['made'][] = $post['post_name'] . ' "' . $post['post_title'] . '" ' . $post['post_status'];
	return count( $shim['made'] );
}
function wp_json_encode( $value ) {
	return json_encode( $value );
}
function sanitize_key( $key ) {
	return preg_replace( '/[^a-z0-9_\-]/', '', strtolower( (string) $key ) );
}
function wp_unslash( $value ) {
	return $value;
}
function home_url( $path = '' ) {
	return '/' . ltrim( $path, '/' );
}
function add_query_arg( $args, $url ) {
	return $url . ( strpos( $url, '?' ) === false ? '?' : '&' ) . http_build_query( $args );
}
function esc_url( $url ) {
	return htmlspecialchars( $url, ENT_QUOTES );
}
function esc_html( $text ) {
	return htmlspecialchars( (string) $text, ENT_QUOTES );
}
function esc_attr( $text ) {
	return htmlspecialchars( (string) $text, ENT_QUOTES );
}
function language_attributes() {
	echo 'lang="en-ZA"';
}
function bloginfo( $what ) {
	echo 'charset' === $what ? 'UTF-8' : 'ScienceXperts eTutoring';
}
function wp_date( $format ) {
	return date( $format );
}
function body_class() {
	global $shim;
	$classes = array( 'front' === $shim['view'] ? 'home blog' : ( '404' === $shim['view'] ? 'error404' : 'page' ), 'wp-theme-sciencexperts' );
	if ( 'packages' === $shim['view'] ) {
		$classes[] = 'page-id-2';
	}
	if ( $shim['bar'] ) {
		$classes[] = 'logged-in admin-bar';
	}
	echo 'class="' . implode( ' ', $classes ) . '"';
}
function wp_head() {
	global $shim;
	do_action( 'after_setup_theme' );
	do_action( 'wp_enqueue_scripts' );
	echo "<title>ScienceXperts eTutoring</title>\n";
	foreach ( $shim['styles'] as $handle => $s ) {
		echo '<link rel="stylesheet" id="' . $handle . '-css" href="' . $s[0] . '?ver=' . $s[1] . "\">\n";
	}
	if ( $shim['bar'] ) {
		// What WordPress adds for a signed-in user: room for its toolbar, which is fixed above 600px and scrolls below.
		echo "<style>html{margin-top:32px!important}#wpadminbar{position:fixed;top:0;left:0;right:0;height:32px;background:#1d2327;z-index:99999}@media screen and (max-width:782px){html{margin-top:46px!important}#wpadminbar{height:46px}}@media screen and (max-width:600px){#wpadminbar{position:absolute}}</style>\n";
	}
}
function wp_body_open() {
	global $shim;
	if ( $shim['bar'] ) {
		echo '<div id="wpadminbar"></div>';
	}
}
function wp_footer() {
	global $shim;
	foreach ( $shim['scripts'] as $handle => $s ) {
		echo '<script id="' . $handle . '-js" src="' . $s[0] . '?ver=' . $s[1] . '"' . ( ( $s[2]['strategy'] ?? '' ) === 'defer' ? ' defer' : '' ) . "></script>\n";
	}
}
function get_header() {
	global $shim;
	require $shim['theme'] . '/header.php';
}
function get_footer() {
	global $shim;
	require $shim['theme'] . '/footer.php';
}
function have_posts() {
	global $shim;
	return ! empty( $shim['posts'] );
}
function the_post() {
	global $shim;
	$shim['post'] = array_shift( $shim['posts'] );
}
function the_title() {
	global $shim;
	echo esc_html( $shim['post']['title'] );
}
function the_content() {
	global $shim;
	echo $shim['post']['content'];
}

require $shim['theme'] . '/functions.php';

// WordPress fires "init" on every visit. The theme adds its missing pages there; run it twice to see it adds them once.
do_action( 'init' );
do_action( 'init' );

$template = array(
	'front' => 'front-page.php',
	'404'   => '404.php',
	'page'  => 'index.php',
	'packages' => 'page-packages.php',
)[ $shim['view'] ];

ob_start();
require $shim['theme'] . '/' . $template;
file_put_contents( $shim['out'], ob_get_clean() );
fwrite( STDERR, 'rendered ' . $template . ' -> ' . basename( $shim['out'] ) . ', notices: ' . ( $GLOBALS['shim_notices'] ?? 0 ) . ', pages added: ' . implode( '; ', $shim['made'] ) . "\n" );
exit( empty( $GLOBALS['shim_notices'] ) ? 0 : 1 );
