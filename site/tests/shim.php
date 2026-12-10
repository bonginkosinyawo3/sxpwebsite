<?php
/**
 * A small stand-in for WordPress, written for this project's tests.
 *
 * It defines only the WordPress functions the ScienceXperts theme calls, so a template can be
 * run from the command line and its HTML compared with the mock. It is not WordPress: it proves
 * that the templates run without errors and print the right page, not that WordPress agrees.
 *
 * Usage: php site/tests/shim.php <theme folder> <front|404|page|packages|login|named> <out.html> [options]
 *        (site/tests/run.sh does this)
 * Options:
 *   admin-bar           draw the page as signed-in staff see it, with WordPress's toolbar
 *   today=2026-12-15    the date the theme takes as today
 *   get=name:value      a value in the page's address, for example get=curric:IEB or get=as:parent
 *   post=name:value     a value sent by a form; any of these makes the visit a form being sent
 *   user=learner|staff  the visitor is already logged in
 *   tutor               Tutor LMS is on, with its dashboard at /dashboard/
 *   draft=privacy-policy the site already has this page as a draft, as a new WordPress site does
 *   slug=privacy-policy the page asked for, with the named view (a page that has its own file: page-<slug>.php)
 * The stand-in knows two accounts, both with the password "correct-horse": thabo@example.com (a learner)
 * and owner@example.com (staff). blocked@example.com is refused as a login protection plugin would;
 * a reset email to nomail@example.com fails to send.
 * When the theme sends the visitor to another address, the out file holds one line: REDIRECT <address>.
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
	'user'    => null,
	'tutor'   => in_array( 'tutor', $argv, true ),
	'filters' => array(),
	'sent'    => array(),
	'nocache' => false,
	'slug'    => '',
	'draft'   => '',
);
foreach ( $argv as $shim_arg ) {
	if ( 0 === strpos( $shim_arg, 'curric=' ) ) {
		$_GET['curric'] = substr( $shim_arg, 7 );
	}
	if ( 0 === strpos( $shim_arg, 'get=' ) || 0 === strpos( $shim_arg, 'post=' ) ) {
		list( $shim_how, $shim_pair ) = explode( '=', $shim_arg, 2 );
		list( $shim_name, $shim_value ) = explode( ':', $shim_pair, 2 );
		if ( 'get' === $shim_how ) {
			$_GET[ $shim_name ] = $shim_value;
		} else {
			$_POST[ $shim_name ]       = $shim_value;
			$_SERVER['REQUEST_METHOD'] = 'POST';
		}
	}
	if ( 0 === strpos( $shim_arg, 'user=' ) ) {
		$shim['user'] = substr( $shim_arg, 5 );
	}
	if ( 0 === strpos( $shim_arg, 'draft=' ) ) {
		$shim['draft'] = substr( $shim_arg, 6 );
	}
	if ( 0 === strpos( $shim_arg, 'slug=' ) ) {
		$shim['slug'] = substr( $shim_arg, 5 );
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
function add_filter( $hook, $fn ) {
	global $shim;
	$shim['filters'][ $hook ][] = $fn;
}
function add_theme_support() {}

// --- what the log in page calls ---
class WP_Error {
	private $code;
	public function __construct( $code = '' ) {
		$this->code = $code;
	}
	public function get_error_code() {
		return $this->code;
	}
}
function is_wp_error( $thing ) {
	return $thing instanceof WP_Error;
}
function is_user_logged_in() {
	global $shim;
	return null !== $shim['user'];
}
function wp_get_current_user() {
	global $shim;
	return (object) array( 'role' => $shim['user'] );
}
function user_can( $user, $what ) {
	return 'staff' === ( $user->role ?? '' );
}
function current_user_can( $what ) {
	return user_can( wp_get_current_user(), $what );
}
function wp_signon() {
	if ( empty( $_POST['log'] ) || empty( $_POST['pwd'] ) ) {
		return new WP_Error( empty( $_POST['log'] ) ? 'empty_username' : 'empty_password' );
	}
	if ( 'blocked@example.com' === $_POST['log'] ) {
		return new WP_Error( 'too_many_tries' ); // stands for a refusal by a login protection plugin.
	}
	$accounts = array( 'thabo@example.com' => 'learner', 'owner@example.com' => 'staff' );
	if ( ! isset( $accounts[ $_POST['log'] ] ) ) {
		return new WP_Error( 'invalid_email' );
	}
	if ( 'correct-horse' !== $_POST['pwd'] ) {
		return new WP_Error( 'incorrect_password' );
	}
	return (object) array( 'role' => $accounts[ $_POST['log'] ] );
}
function retrieve_password( $login ) {
	global $shim;
	$shim['sent'][] = $login;
	if ( 'nomail@example.com' === $login ) {
		return new WP_Error( 'retrieve_password_email_failure' );
	}
	return 'thabo@example.com' === $login ? true : new WP_Error( 'invalidcombo' );
}
function nocache_headers() {
	global $shim;
	$shim['nocache'] = true;
}
function wp_robots_sensitive_page( $robots ) {
	return array( 'noindex' => true, 'noarchive' => true );
}
function sanitize_text_field( $text ) {
	$text = preg_replace( '/%[a-f0-9]{2}/i', '', strip_tags( (string) $text ) );
	return trim( preg_replace( '/\s+/', ' ', $text ) );
}
function esc_url_raw( $url ) {
	return preg_match( '#^(https?://|/)#i', $url ) ? preg_replace( '/[\s<>"\']/', '', $url ) : '';
}
function wp_parse_url( $url, $part = -1 ) {
	return parse_url( $url, $part );
}
// An address is accepted when it is on this site: it starts with one slash, or with the site's own address.
function wp_validate_redirect( $url, $fallback = '' ) {
	return ( preg_match( '#^/(?!/)#', $url ) || 0 === strpos( $url, 'https://sciencexperts.test/' ) ) ? $url : $fallback;
}
function wp_safe_redirect( $url ) {
	global $shim;
	file_put_contents( $shim['out'], 'REDIRECT ' . wp_validate_redirect( $url, '/wp-admin/' ) . "\n" );
	fwrite( STDERR, 'redirect -> ' . $url . ', notices: ' . ( $GLOBALS['shim_notices'] ?? 0 ) . "\n" );
	// The theme stops right after a redirect; so does the stand-in.
	exit( empty( $GLOBALS['shim_notices'] ) ? 0 : 1 );
}
function admin_url() {
	return '/wp-admin/';
}
function get_post_status( $id ) {
	return 7 === $id ? 'publish' : false;
}
function get_permalink( $id ) {
	return 7 === $id ? '/dashboard/' : false;
}
if ( $shim['tutor'] ) {
	function tutor_utils() {
		return new class() {
			public function dashboard_page_id() {
				return 7;
			}
		};
	}
}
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
	$slugs = array( 'packages' => 'packages', 'login' => 'log-in', 'named' => $shim['slug'] );
	if ( isset( $slugs[ $shim['view'] ] ) ) {
		return '' === $slug || in_array( $slugs[ $shim['view'] ], (array) $slug, true );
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
	global $shim;
	return $slug === $shim['draft'] ? (object) array( 'ID' => 3, 'post_type' => 'page', 'post_status' => 'draft' ) : null;
}
function wp_update_post( $post ) {
	global $shim;
	$shim['made'][] = 'page ' . $post['ID'] . ' set to ' . $post['post_status'];
	$shim['draft']  = '';
	return $post['ID'];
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
function body_class( $extra = '' ) {
	global $shim;
	$classes = array( 'front' === $shim['view'] ? 'home blog' : ( '404' === $shim['view'] ? 'error404' : 'page' ), 'wp-theme-sciencexperts' );
	if ( 'packages' === $shim['view'] ) {
		$classes[] = 'page-id-2';
	}
	if ( 'login' === $shim['view'] ) {
		$classes[] = 'page-id-3';
	}
	if ( $extra ) {
		$classes[] = $extra;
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
	$robots = array();
	foreach ( $shim['filters']['wp_robots'] ?? array() as $fn ) {
		$robots = $fn( $robots );
	}
	if ( $robots ) {
		echo '<meta name="robots" content="' . implode( ', ', array_keys( $robots ) ) . "\">\n";
	}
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
function get_header( $name = null ) {
	global $shim;
	require $shim['theme'] . '/header' . ( $name ? '-' . $name : '' ) . '.php';
}
function get_footer( $name = null ) {
	global $shim;
	require $shim['theme'] . '/footer' . ( $name ? '-' . $name : '' ) . '.php';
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

// What WordPress fires once it knows which page was asked for, before any of it is drawn.
do_action( 'template_redirect' );

$template = array(
	'front' => 'front-page.php',
	'404'   => '404.php',
	'page'  => 'index.php',
	'packages' => 'page-packages.php',
	'login'    => 'page-log-in.php',
	'named'    => 'page-' . $shim['slug'] . '.php',
)[ $shim['view'] ];

ob_start();
require $shim['theme'] . '/' . $template;
file_put_contents( $shim['out'], ob_get_clean() );
fwrite( STDERR, 'rendered ' . $template . ' -> ' . basename( $shim['out'] ) . ', notices: ' . ( $GLOBALS['shim_notices'] ?? 0 ) . ', pages added: ' . implode( '; ', $shim['made'] ) . ( $shim['sent'] ? ', reset link asked for: ' . implode( '; ', $shim['sent'] ) : '' ) . ( $shim['nocache'] ? ', not to be saved as a copy' : '' ) . "\n" );
exit( empty( $GLOBALS['shim_notices'] ) ? 0 : 1 );
