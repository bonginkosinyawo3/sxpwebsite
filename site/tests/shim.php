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
 *   post=name:value     a value sent by a form; any of these makes the visit a form being sent.
 *                       post=subjects[]:Mathematics, given more than once, sends a list of ticked boxes
 *   user=learner|staff|tutor|tutor2|advisor|both|parent|va|pva  the visitor is already logged in (the learner is
 *                       Thabo Nkosi, number 21; tutor2 is a second tutor, number 32; the advisor is a Subject Advisor,
 *                       number 51; both is a Subject Advisor And Tutor, number 52: see both=on; va is a VA, number
 *                       61, and pva a Payments VA, number 62: see vas=on)
 *   both=on             the site has someone who is a Subject Advisor and a tutor (the plugin's role Subject Advisor
 *                       And Tutor, with Tutor LMS's instructor role beside it). Without it the site has nobody who
 *                       is both, as before 25 Dec
 *   vas=on              the site has a VA and a Payments VA (the plugin's role Virtual Assistant). Without it the
 *                       site has none: the directors do the office's work themselves, as before 23 Dec
 *   hour=15             the hour of the day the dashboard's greeting goes by
 *   now=2027-02-09T14:10  the moment in South Africa the timetable and live lessons go by; it also sets today= and
 *                       hour= when those are not given
 *   qv=name:value       a value WordPress read from the address itself, for example qv=tutor_dashboard_page:enrolled-courses
 *   tutor               Tutor LMS is on, with its dashboard at /dashboard/
 *   draft=privacy-policy the site already has this page as a draft, as a new WordPress site does
 *   slug=privacy-policy the page asked for, with the named view (a page that has its own file: page-<slug>.php)
 *   slug=step:231       a step of a course (a lesson, a quiz, an assignment) or a course itself by its number, at its
 *                       own address. With no file of the theme's for it, the out file holds one line:
 *                       TUTOR its own page for this step
 *   slug=list:courses   one of Tutor LMS's lists: every course (list:courses), a category (list:course-category)
 *   slug=author:thabo   WordPress's page for one person
 *   slug=student-registration, slug=instructor-registration   Tutor LMS's registration pages (pages 8 and 9)
 *                       For each of these, when the theme leaves the screen be, the out file holds: TUTOR its own screen
 *   tutor-pages=ours    Tutor LMS's settings name our own Register and Join Our Team as its registration pages
 *   db=<file.json>      what a real site keeps between visits (registrations, settings, counters) and what it
 *                       sent (emails, calls to Paystack), kept in this file from one run to the next. Files the
 *                       site keeps are written to a folder named uploads beside this file. With tutor, it also holds what
 *                       Tutor LMS keeps of quizzes and assignments: attempts (shim-quiz.php), submissions (each time an
 *                       assignment was handed in, a note with its meta), quiz_questions (a quiz's number of questions),
 *                       quiz_paper (a quiz's questions with their answers, by the quiz's number) and attempt_answers
 *                       (what was picked in each attempt, as Tutor LMS's marking writes it: shim-quiz-do.php)
 *   post=sxp_q[12]:34   one of several named boxes of a form (here: question 12 was answered with answer 34)
 *   file=sxp_work[]:page1.jpg  one of several files sent in one box; give it once for each file
 *   too-big             a form was sent whose files together were more than the server takes: PHP hands over nothing
 *   notes=down          a note (a comment) cannot be saved
 *   tutor-quiz=old      Tutor LMS has no marking that can be called from outside (an older version)
 *   file=proof:pop.pdf  a file sent with the form, in the box named proof; file=proof:pop.pdf:9000000 gives its size.
 *                       A small file of that kind is really written, so the plugin can read it. A fourth part,
 *                       file=photo:me.jpg::fake, makes it a file that is not what its ending says (a web page);
 *                       file=proof:pop.pdf::zip makes it a zip under that name, which WordPress's own check lets pass
 *   admin-post=<action> staff open an address under WP Admin (a Proof of Payment, a tutor application's file) in place of a page:
 *                       the out file holds what was sent back, or one line: DIED <the message>
 *   admin-page=<function>  a screen of WP Admin is drawn in place of a page: the function that prints it is called;
 *                       admin-page=<function>:101 draws the box on record 101's own screen
 *   tutor               Tutor LMS is switched on (a stand-in that knows its dashboard page and its kind of course)
 *   ask=<function>:<a>,<b>  a function of the plugin is called in place of drawing a page (true, false and whole
 *                       numbers are read as such); the out file holds one line: JSON <every answer, in order>
 *   key=test|live       a Paystack key is saved (a made-up one)
 *   paystack=<answer>   how the stand-in for Paystack answers: success (the default), failed, abandoned, ongoing,
 *                       short (less than the fee), usd, wrongref, down (no answer), refused, evil (a payment page elsewhere),
 *                       first (only the first payment started was paid; later tries were left),
 *                       last (only the newest payment started was paid; the earlier ones were left)
 *                       A payment for a package (its reference starts sxp-pay-) is answered with the card it was
 *                       paid with and, when now= is given, with that moment as the time it was paid.
 *   charge=<answer>     how the stand-in for Paystack answers when a saved card is charged: success (the default),
 *                       failed (the bank said no), pending (the bank has not answered), paused (the bank wants the
 *                       cardholder to approve it), lost (no answer came back, though the card was charged),
 *                       silent (the same, and Paystack cannot be asked about the charge either, for this visit),
 *                       down (Paystack was not reached and took nothing), refused (Paystack turned the call down)
 *   card=visa:4521      the card a payment on Paystack's page is paid with (the default). card=mastercard:8890:once
 *                       is a card that cannot be charged again; card=bank is a payment that was not made by card
 *   refund=down         Paystack cannot be reached for a refund
 *   grace=14            the days classes stay open after a monthly payment fails (the plugin's own figure otherwise)
 *   mail=down           emails fail to send
 *   bank                the banking details are filled in under Registrations, Settings
 *   cron=sxp_recheck_fee:101  run a scheduled check in place of drawing a page
 *   cookie=name:value   a cookie the browser sends back
 *   guard=sum|token|pass   a stand-in for Jetpack's login protection on the Log In page (see shim_guard_fields())
 *   password-rule       a plugin that asks for stronger passwords is on: a new password needs a number in it
 * The stand-in knows two accounts, both with the password "correct-horse": thabo@example.com (a learner)
 * and owner@example.com (staff). blocked@example.com is refused as a login protection plugin would;
 * a reset email to nomail@example.com fails to send. A link to set a password works for any of the three people
 * (usernames thabo, owner and sipho) with the key GoodKey123, once; OldKey456 is more than 24 hours old. A cookie
 * the theme sets is written to the log: cookie <name>: <value>.
 * When the theme sends the visitor to another address, the out file holds one line: REDIRECT <address>.
 * When it answers a page's script in place of drawing a page, the line is: JSON <the answer>.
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
	'bar'     => in_array( 'admin-bar', $argv, true ), // asked for; the theme may still leave it out (show_admin_bar)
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
	'dbfile'  => '',
	'db'      => array( 'posts' => array(), 'meta' => array(), 'options' => array(), 'transients' => array(), 'mail' => array(), 'http' => array(), 'cron' => array(), 'paid' => array() ),
	'paystack' => 'success',
	'charge'   => 'success',
	'card'     => 'visa:4521',
	'refund'   => 'success',
	'maildown' => in_array( 'mail=down', $argv, true ),
	'cron'    => '',
	'adminpost' => '',
	'adminpage' => '',
	'ask'       => array(),
	'hour'      => null,
	'now'       => null,
	'qv'        => array(),
);
// The plugin reads a sent file only when PHP itself received it with a form. The stand-in hands files over differently.
define( 'SXP_TESTING', true );
$_SERVER['REMOTE_ADDR'] = '203.0.113.9';
define( 'MINUTE_IN_SECONDS', 60 );
define( 'HOUR_IN_SECONDS', 3600 );
define( 'DAY_IN_SECONDS', 86400 );
define( 'COOKIEHASH', 'shimhash' );
define( 'MB_IN_BYTES', 1048576 );
define( 'KB_IN_BYTES', 1024 );
// The plugin folder that is sent to the site next to the theme.
define( 'WP_PLUGIN_DIR', dirname( dirname( $shim['theme'] ) ) . '/plugins' );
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
			// a name that ends in [] is one of several ticked boxes: post=subjects[]:Mathematics post=subjects[]:Accounting
			if ( '[]' === substr( $shim_name, -2 ) ) {
				$_POST[ substr( $shim_name, 0, -2 ) ][] = $shim_value;
			} elseif ( preg_match( '/^(\w+)\[([\w-]+)\]$/', $shim_name, $shim_key ) ) {
				// a name with a key is one of several named boxes: post=sxp_q[12]:34 post=price[caps-2]:550
				$_POST[ $shim_key[1] ][ $shim_key[2] ] = $shim_value;
			} else {
				$_POST[ $shim_name ] = $shim_value;
			}
			$_SERVER['REQUEST_METHOD'] = 'POST';
		}
	}
	if ( 0 === strpos( $shim_arg, 'cookie=' ) ) {
		list( $shim_name, $shim_value ) = explode( ':', substr( $shim_arg, 7 ), 2 );
		$_COOKIE[ $shim_name ]           = $shim_value;
	}
	if ( 0 === strpos( $shim_arg, 'user=' ) ) {
		$shim['user'] = substr( $shim_arg, 5 );
		// Logged in as a VA or a Payments VA: the site has its two VAs (see vas=on).
		if ( in_array( $shim['user'], array( 'va', 'pva' ), true ) ) {
			$shim['vas'] = true;
		}
		if ( 'both' === $shim['user'] ) {
			$shim['both'] = true;
		}
	}
	if ( 'both=on' === $shim_arg ) {
		$shim['both'] = true;
	}
	if ( 'vas=on' === $shim_arg ) {
		$shim['vas'] = true;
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
	if ( 0 === strpos( $shim_arg, 'db=' ) ) {
		$shim['dbfile'] = substr( $shim_arg, 3 );
		if ( file_exists( $shim['dbfile'] ) ) {
			$shim['db'] = json_decode( file_get_contents( $shim['dbfile'] ), true );
		}
	}
	if ( 0 === strpos( $shim_arg, 'guard=' ) ) {
		$shim['guard'] = substr( $shim_arg, 6 );
	}
	if ( 0 === strpos( $shim_arg, 'paystack=' ) ) {
		$shim['paystack'] = substr( $shim_arg, 9 );
	}
	if ( 0 === strpos( $shim_arg, 'cron=' ) ) {
		$shim['cron'] = substr( $shim_arg, 5 );
	}
	foreach ( array( 'charge', 'card', 'refund' ) as $shim_name ) {
		if ( 0 === strpos( $shim_arg, $shim_name . '=' ) ) {
			$shim[ $shim_name ] = substr( $shim_arg, strlen( $shim_name ) + 1 );
		}
	}
	if ( 0 === strpos( $shim_arg, 'file=' ) ) {
		$shim_file = explode( ':', substr( $shim_arg, 5 ) );
		// A small file that starts the way a file of its kind does, or, with "fake", a web page under another name.
		$shim_kind = strtolower( pathinfo( $shim_file[1], PATHINFO_EXTENSION ) );
		$shim_body = array( 'pdf' => "%PDF-1.4\n", 'jpg' => "\xFF\xD8\xFF\xE0JFIF", 'jpeg' => "\xFF\xD8\xFF\xE0JFIF", 'png' => "\x89PNG\r\n\x1a\n", 'docx' => "PK\x03\x04\x14\x00\x06\x00", 'pptx' => "PK\x03\x04\x14\x00\x06\x00", 'xlsx' => "PK\x03\x04\x14\x00\x06\x00", 'zip' => "PK\x03\x04\x14\x00\x06\x00" )[ $shim_kind ] ?? '';
		$shim_body = 'fake' === ( $shim_file[3] ?? '' ) ? '<html><script>alert(1)</script></html>' : ( 'zip' === ( $shim_file[3] ?? '' ) ? "PK\x03\x04\x14\x00\x00\x00a zip under another name" : $shim_body . 'stand-in for ' . $shim_file[1] );
		// A box whose name ends in [] takes several files, as PHP hands them over: each part a list.
		$shim_many = '[]' === substr( $shim_file[0], -2 );
		$shim_box  = $shim_many ? substr( $shim_file[0], 0, -2 ) : $shim_file[0];
		$shim_tmp  = dirname( $shim['out'] ) . '/sent-' . $shim_box . '-' . getmypid() . ( $shim_many ? '-' . count( $_FILES[ $shim_box ]['name'] ?? array() ) : '' );
		file_put_contents( $shim_tmp, $shim_body );
		$shim_one = array( 'name' => $shim_file[1], 'type' => '', 'tmp_name' => $shim_tmp, 'error' => 0, 'size' => (int) ( ( $shim_file[2] ?? '' ) ?: 48213 ) );
		if ( $shim_many ) {
			foreach ( $shim_one as $shim_part => $shim_piece ) {
				$_FILES[ $shim_box ][ $shim_part ][] = $shim_piece;
			}
		} else {
			$_FILES[ $shim_box ] = $shim_one;
		}
		$_SERVER['REQUEST_METHOD'] = 'POST';
	}
	// photo=<box>:<name>:<path>: a real file sent with a form, for example a photo for the profile picture.
	if ( 0 === strpos( $shim_arg, 'photo=' ) ) {
		list( $shim_box, $shim_name, $shim_path ) = explode( ':', substr( $shim_arg, 6 ), 3 );
		// A box whose name ends in [] takes several files (photo=materials[]:slides.pdf:<path>, once for each).
		$shim_many = '[]' === substr( $shim_box, -2 );
		$shim_box  = $shim_many ? substr( $shim_box, 0, -2 ) : $shim_box;
		$shim_tmp  = dirname( $shim['out'] ) . '/sent-' . $shim_box . '-' . getmypid() . ( $shim_many ? '-' . count( $_FILES[ $shim_box ]['name'] ?? array() ) : '' );
		copy( $shim_path, $shim_tmp );
		$shim_one = array( 'name' => $shim_name, 'type' => '', 'tmp_name' => $shim_tmp, 'error' => 0, 'size' => filesize( $shim_tmp ) );
		if ( $shim_many ) {
			foreach ( $shim_one as $shim_part => $shim_piece ) {
				$_FILES[ $shim_box ][ $shim_part ][] = $shim_piece;
			}
		} else {
			$_FILES[ $shim_box ] = $shim_one;
		}
		$_SERVER['REQUEST_METHOD'] = 'POST';
	}
	// range=bytes=0-99: the part of a file a video player asks for.
	if ( 0 === strpos( $shim_arg, 'range=' ) ) {
		$_SERVER['HTTP_RANGE'] = substr( $shim_arg, 6 );
	}
	// too-big: a form was sent whose files together were more than the server takes, so PHP hands over nothing.
	if ( 'too-big' === $shim_arg ) {
		$_SERVER['REQUEST_METHOD'] = 'POST';
		$_SERVER['CONTENT_LENGTH'] = '90000000';
	}
	if ( 0 === strpos( $shim_arg, 'admin-post=' ) ) {
		$shim['adminpost'] = substr( $shim_arg, 11 );
	}
	if ( 0 === strpos( $shim_arg, 'ajax=' ) ) {
		$shim['ajax'] = substr( $shim_arg, 5 );
	}
	if ( 0 === strpos( $shim_arg, 'admin-page=' ) ) {
		$shim['adminpage'] = substr( $shim_arg, 11 );
	}
	if ( 0 === strpos( $shim_arg, 'ask=' ) ) {
		$shim['ask'][] = substr( $shim_arg, 4 );
	}
	if ( 0 === strpos( $shim_arg, 'now=' ) ) {
		$shim['now'] = str_replace( 'T', ' ', substr( $shim_arg, 4 ) );
	}
	if ( 0 === strpos( $shim_arg, 'hour=' ) ) {
		$shim['hour'] = (int) substr( $shim_arg, 5 );
	}
	if ( 0 === strpos( $shim_arg, 'qv=' ) ) {
		list( $shim_name, $shim_value ) = explode( ':', substr( $shim_arg, 3 ), 2 );
		$shim['qv'][ $shim_name ]       = $shim_value;
	}
}
$shim['options'] = &$shim['db']['options'];
$shim['options'] += array( 'admin_email' => 'admin@example.com' );
if ( in_array( 'key=test', $argv, true ) || in_array( 'key=live', $argv, true ) ) {
	// Made up, and put together here so that no file holds anything shaped like a real key.
	$shim['options']['sxp_paystack_secret'] = 'sk_' . ( in_array( 'key=live', $argv, true ) ? 'live' : 'test' ) . '_' . str_repeat( 'shim', 4 );
}
if ( in_array( 'bank', $argv, true ) ) {
	$shim['options']['sxp_settings'] = array( 'bank' => 'Example Bank', 'account_name' => 'ScienceXperts eTutoring', 'account_number' => '1234567890', 'branch_code' => '250655', 'notify_email' => 'office@example.com' );
}
// What the site keeps is written back when the run ends, however it ends. The files it was sent are cleared away.
register_shutdown_function(
	function () {
		global $shim;
		foreach ( $_FILES as $shim_sent ) {
			foreach ( (array) $shim_sent['tmp_name'] as $shim_tmp ) {
				if ( is_file( $shim_tmp ) ) {
					unlink( $shim_tmp );
				}
			}
		}
		if ( $shim['dbfile'] ) {
			file_put_contents( $shim['dbfile'], json_encode( $shim['db'], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES ) );
		}
	}
);

function add_action( $hook, $fn, $priority = 10 ) {
	global $shim;
	$shim['hooks'][ $hook ][ $priority ][] = $fn;
}
function do_action( $hook, ...$args ) {
	global $shim;
	if ( empty( $shim['hooks'][ $hook ] ) ) {
		return;
	}
	ksort( $shim['hooks'][ $hook ] );
	$before          = $shim['current'] ?? '';
	$shim['current'] = $hook;
	foreach ( $shim['hooks'][ $hook ] as $fns ) {
		foreach ( $fns as $fn ) {
			$fn( ...$args );
		}
	}
	$shim['current'] = $before;
}
function current_action() {
	global $shim;
	return $shim['current'] ?? '';
}
function apply_filters( $hook, $value, ...$more ) {
	global $shim;
	// What the tests set: the date and the hour the theme takes as now.
	if ( 'sxp_today' === $hook && null !== $shim['today'] ) {
		return $shim['today'];
	}
	if ( 'sxp_hour' === $hook && null !== $shim['hour'] ) {
		return $shim['hour'];
	}
	// grace=14: the days classes stay open after a monthly payment fails (for laying a page beside the mock, whose
	// sample has a payment eight days late with the classes still open).
	if ( 'sxp_billing_grace_days' === $hook ) {
		foreach ( $GLOBALS['argv'] as $shim_given ) {
			if ( 0 === strpos( $shim_given, 'grace=' ) ) {
				return (int) substr( $shim_given, 6 );
			}
		}
	}
	// piece=1024 and videomax=5000: how big a piece of a demo video is, and the biggest video, in bytes (so a test's
	// video can be a few thousand bytes long).
	if ( 'sxp_demo_piece_bytes' === $hook || 'sxp_demo_video_limit' === $hook ) {
		foreach ( $GLOBALS['argv'] as $shim_given ) {
			if ( 0 === strpos( $shim_given, 'sxp_demo_piece_bytes' === $hook ? 'piece=' : 'videomax=' ) ) {
				return (int) substr( $shim_given, strpos( $shim_given, '=' ) + 1 );
			}
		}
	}
	if ( null !== $shim['now'] ) {
		if ( 'sxp_now' === $hook ) {
			return $shim['now'];
		}
		if ( 'sxp_today' === $hook ) {
			return substr( $shim['now'], 0, 10 );
		}
		if ( 'sxp_hour' === $hook ) {
			return (int) substr( $shim['now'], 11, 2 );
		}
	}
	// The filters the stand-in runs as WordPress would, in the order of their priority.
	if ( in_array( $hook, array( 'get_site_icon_url', 'the_title', 'template_include', 'show_admin_bar', 'wp_sitemaps_post_types', 'wp_sitemaps_taxonomies', 'wp_sitemaps_add_provider', 'image_editor_output_format', 'retrieve_password_message', 'retrieve_password_title', 'wp_new_user_notification_email', 'tutor_allow_course_enrollment', 'lostpassword_url', 'tutor_lostpassword_url', 'wp_mail', 'wp_mail_from_name', 'password_change_email', 'email_change_email' ), true ) ) {
		$by_priority = $shim['filter_order'][ $hook ] ?? array();
		ksort( $by_priority );
		foreach ( $by_priority as $fns ) {
			foreach ( $fns as $fn ) {
				$value = $fn( $value, ...$more );
			}
		}
	}
	return $value;
}
function add_filter( $hook, $fn, $priority = 10 ) {
	global $shim;
	$shim['filters'][ $hook ][]                   = $fn;
	$shim['filter_order'][ $hook ][ $priority ][] = $fn;
}
function add_theme_support() {}

// --- what the log in page calls ---
class WP_Error {
	private $code;
	private $message;
	private $data;
	public function __construct( $code = '', $message = '', $data = '' ) {
		$this->code    = $code;
		$this->message = $message;
		$this->data    = $data;
	}
	public function get_error_data() {
		return $this->data;
	}
	public function get_error_code() {
		return $this->code;
	}
	public function get_error_message() {
		return $this->message;
	}
	public function add( $code, $message ) {
		if ( '' === $this->code ) {
			$this->code    = $code;
			$this->message = $message;
		}
	}
	public function has_errors() {
		return '' !== $this->code;
	}
}
function absint( $value ) {
	return abs( (int) $value );
}
function wp_strip_all_tags( $text ) {
	return trim( strip_tags( (string) $text ) );
}
function is_wp_error( $thing ) {
	return $thing instanceof WP_Error;
}
function is_user_logged_in() {
	global $shim;
	return null !== $shim['user'];
}
// The stand-in's three people. What a visit changed about one of them (a name, an email, a password) is kept in
// the site's "users", as is "registered", the moment an account was made. Everyone's password starts as "correct-horse".
function shim_people() {
	global $shim;
	$people = array(
		21 => array( 'role' => 'learner', 'roles' => array( 'subscriber' ), 'user_login' => 'thabo', 'display_name' => 'Thabo Nkosi', 'first_name' => 'Thabo', 'last_name' => 'Nkosi', 'user_email' => 'thabo@example.com' ),
		1  => array( 'role' => 'staff', 'roles' => array( 'administrator' ), 'user_login' => 'owner', 'display_name' => 'Site Owner', 'first_name' => 'Site', 'last_name' => 'Owner', 'user_email' => 'owner@example.com' ),
		31 => array( 'role' => 'tutor', 'roles' => array( 'tutor_instructor' ), 'user_login' => 'sipho', 'display_name' => 'Sipho Mokoena', 'first_name' => 'Sipho', 'last_name' => 'Mokoena', 'user_email' => 'sipho@example.com' ),
		// A second tutor, and a Subject Advisor (the plugin's role, inc/staff.php).
		32 => array( 'role' => 'tutor2', 'roles' => array( 'tutor_instructor' ), 'user_login' => 'kagiso', 'display_name' => 'Kagiso Molefe', 'first_name' => 'Kagiso', 'last_name' => 'Molefe', 'user_email' => 'kagiso.molefe@example.com' ),
		51 => array( 'role' => 'advisor', 'roles' => array( 'sxp_subject_advisor' ), 'user_login' => 'palesa', 'display_name' => 'Palesa Khumalo', 'first_name' => 'Palesa', 'last_name' => 'Khumalo', 'user_email' => 'palesa.khumalo@example.com' ),
		// Thabo's mother, with the role Parent; whose parent she is, is kept with her account (sxp_parent_of).
		41 => array( 'role' => 'parent', 'roles' => array( 'sxp_parent' ), 'user_login' => 'nomsa', 'display_name' => 'Nomsa Nkosi', 'first_name' => 'Nomsa', 'last_name' => 'Nkosi', 'user_email' => 'nomsa@example.com' ),
	);
	// vas=on (and user=va, user=pva): the site has a VA and a Payments VA, with the plugin's role Virtual Assistant
	// (inc/va.php). The second has Payments ticked (get_user_meta()). Without it the site has none, as before 23 Dec.
	if ( ! empty( $shim['vas'] ) ) {
		$people[61] = array( 'role' => 'va', 'roles' => array( 'sxp_va' ), 'user_login' => 'zanele', 'display_name' => 'Zanele Dube', 'first_name' => 'Zanele', 'last_name' => 'Dube', 'user_email' => 'zanele.dube@example.com' );
		$people[62] = array( 'role' => 'pva', 'roles' => array( 'sxp_va' ), 'user_login' => 'busisiwe', 'display_name' => 'Busisiwe Radebe', 'first_name' => 'Busisiwe', 'last_name' => 'Radebe', 'user_email' => 'busisiwe.radebe@example.com' );
	}
	// both=on (and user=both): someone with the plugin's role Subject Advisor And Tutor (inc/staff.php), who is one of
	// Tutor LMS's instructors as well.
	if ( ! empty( $shim['both'] ) ) {
		$people[52] = array( 'role' => 'both', 'roles' => array( 'sxp_advisor_tutor', 'tutor_instructor' ), 'user_login' => 'khanyi', 'display_name' => 'Khanyi Mabaso', 'first_name' => 'Khanyi', 'last_name' => 'Mabaso', 'user_email' => 'khanyi.mabaso@example.com' );
	}
	// An account made in the run (Add New User, shim_user_screen_save()) is kept whole in the site.
	foreach ( (array) ( $shim['db']['users'] ?? array() ) as $id => $made ) {
		if ( ! isset( $people[ $id ] ) && isset( $made['user_email'] ) ) {
			$people[ (int) $id ] = (array) $made + array( 'role' => 'made' . $id, 'roles' => array( 'subscriber' ), 'user_login' => 'made' . $id, 'display_name' => '', 'first_name' => '', 'last_name' => '' );
		}
	}
	foreach ( $people as $id => $person ) {
		$kept          = (array) ( $shim['db']['users'][ $id ] ?? array() );
		$changed       = array_intersect_key( $kept, array_flip( array( 'display_name', 'first_name', 'last_name', 'user_email', 'user_pass', 'roles' ) ) );
		$people[ $id ] = array( 'ID' => $id ) + $changed + $person + array( 'user_pass' => 'shim-hash:correct-horse', 'user_registered' => $kept['registered'] ?? '' );
	}
	return $people;
}
function wp_get_current_user() {
	global $shim;
	foreach ( shim_people() as $person ) {
		if ( $person['role'] === $shim['user'] ) {
			return (object) $person;
		}
	}
	return (object) array( 'role' => $shim['user'], 'ID' => 0, 'display_name' => '', 'first_name' => '', 'user_email' => '' );
}
function get_current_user_id() {
	return (int) wp_get_current_user()->ID;
}
// Staff may do everything; a tutor may work on courses; a learner and a parent neither. A person whose roles were
// changed in the site (users: roles) has the powers of the new role.
// The rights over resources are worked out as WordPress does for a kind of record with rights of its own: no role
// holds them, so they are only there when a user_has_cap filter gives them (an administrator's too), and a right
// over one resource (edit_post, delete_post) becomes the right over one's own or over someone else's.
function user_can( $user, $what, ...$args ) {
	global $shim;
	if ( is_int( $user ) || is_string( $user ) ) {
		$user = get_userdata( (int) $user );
	}
	$roles = (array) ( $user->roles ?? array() );
	$admin = in_array( 'administrator', $roles, true ) || ( ! $roles && 'staff' === ( $user->role ?? '' ) );
	$tutor = in_array( 'tutor_instructor', $roles, true );
	$asks  = array( $what );
	if ( in_array( $what, array( 'edit_post', 'delete_post' ), true ) && $args && 'sxp_resource' === get_post_type( (int) $args[0] ) ) {
		$verb = 'edit_post' === $what ? 'edit' : 'delete';
		$post = get_post( (int) $args[0] );
		$live = in_array( $post->post_status, array( 'publish', 'future' ), true );
		$asks = array( $verb . '_sxp_resources' );
		if ( (int) $post->post_author !== (int) ( $user->ID ?? 0 ) ) {
			$asks[] = $verb . '_others_sxp_resources';
		}
		if ( $live ) {
			$asks[] = $verb . '_published_sxp_resources';
		}
	}
	// The office's two rights (the plugin's inc/va.php) are given by a user_has_cap filter as well.
	if ( ! preg_grep( '/_sxp_resources$/', $asks ) && ! in_array( $what, array( 'sxp_office', 'sxp_payments' ), true ) ) {
		return $admin || ( 'edit_tutor_course' === $what && $tutor );
	}
	$has = array();
	if ( $admin ) {
		$has = array( 'manage_options' => true, 'edit_tutor_course' => true, 'upload_files' => true, 'read' => true );
	} elseif ( $tutor ) {
		$has = array( 'edit_tutor_course' => true, 'edit_posts' => true, 'upload_files' => true, 'read' => true );
	} else {
		foreach ( $roles as $role ) {
			$has += array_filter( (array) ( $shim['db']['roles'][ $role ]['caps'] ?? array() ) );
		}
	}
	$by_priority = $shim['filter_order']['user_has_cap'] ?? array();
	ksort( $by_priority );
	foreach ( $by_priority as $fns ) {
		foreach ( $fns as $fn ) {
			$has = $fn( $has, $asks, array_merge( array( $what, (int) ( $user->ID ?? 0 ) ), $args ), $user );
		}
	}
	foreach ( $asks as $ask ) {
		if ( empty( $has[ $ask ] ) ) {
			return false;
		}
	}
	return true;
}
// The roles the site keeps (WordPress keeps them in the database).
function get_role( $name ) {
	global $shim;
	return in_array( $name, array( 'administrator', 'subscriber', 'tutor_instructor' ), true ) || isset( $shim['db']['roles'][ $name ] ) ? (object) array( 'name' => $name ) : null;
}
function add_role( $name, $label, $caps ) {
	global $shim;
	$shim['db']['roles'][ $name ] = array( 'label' => $label, 'caps' => $caps );
	return get_role( $name );
}
// The accounts with a role, and with a note of a given value (the arguments the plugin uses).
function get_users( $args ) {
	$found = array();
	foreach ( shim_people() as $id => $person ) {
		if ( isset( $args['role'] ) && ! in_array( $args['role'], $person['roles'], true ) ) {
			continue;
		}
		if ( isset( $args['role__in'] ) && ! array_intersect( (array) $args['role__in'], $person['roles'] ) ) {
			continue;
		}
		if ( isset( $args['capability'] ) && ! user_can( (int) $id, $args['capability'] ) ) {
			continue;
		}
		if ( isset( $args['meta_key'] ) && (string) get_user_meta( $id, $args['meta_key'], true ) !== (string) ( $args['meta_value'] ?? '' ) ) {
			continue;
		}
		// as WordPress does: 'fields' => 'ID' gives the account numbers alone
		$found[] = 'ID' === ( $args['fields'] ?? '' ) ? (int) $id : (object) $person;
	}
	return $found;
}
// A note kept on a person's account, for example Tutor LMS's note that a lesson was finished.
function get_user_meta( $id, $key, $single = false ) {
	global $shim;
	$kept = (array) ( $shim['db']['usermeta'][ $id ] ?? array() );
	if ( array_key_exists( $key, $kept ) ) {
		return $kept[ $key ] ?? '';
	}
	// The stand-in's Payments VA starts with Payments ticked.
	return ( 62 === (int) $id && 'sxp_va_payments' === $key ) ? '1' : '';
}
function update_user_meta( $id, $key, $value ) {
	global $shim;
	$shim['db']['usermeta'][ $id ][ $key ] = $value;
	return true;
}
// A person by number.
function delete_user_meta( $id, $key, $value = '' ) {
	global $shim;
	// With a value, only that one of several kept under the name goes (the courses a tutor is listed on).
	if ( '' !== $value && is_array( $shim['db']['usermeta'][ $id ][ $key ] ?? null ) ) {
		$shim['db']['usermeta'][ $id ][ $key ] = array_values( array_filter( $shim['db']['usermeta'][ $id ][ $key ], fn ( $kept ) => (string) $kept !== (string) $value ) );
		return true;
	}
	// The Payments VA's tick taken off stays off: kept as nothing, so get_user_meta() does not give its start again.
	if ( 62 === (int) $id && 'sxp_va_payments' === $key ) {
		$shim['db']['usermeta'][ $id ][ $key ] = null;
		return true;
	}
	unset( $shim['db']['usermeta'][ $id ][ $key ] );
	return true;
}
// One more value under a name that keeps several (the stand-in keeps those as a list).
function add_user_meta( $id, $key, $value ) {
	global $shim;
	$had = $shim['db']['usermeta'][ $id ][ $key ] ?? array();
	$shim['db']['usermeta'][ $id ][ $key ] = array_merge( is_array( $had ) ? $had : ( '' === $had ? array() : array( $had ) ), array( (string) $value ) );
	return true;
}
// A note taken off every account at once (a learner's tick on a lesson that is deleted).
function delete_metadata( $kind, $id, $key, $value = '', $all = false ) {
	global $shim;
	if ( 'user' === $kind && $all ) {
		foreach ( array_keys( $shim['db']['usermeta'] ?? array() ) as $user ) {
			unset( $shim['db']['usermeta'][ $user ][ $key ] );
		}
	}
	return true;
}
function get_userdata( $id ) {
	$people = shim_people();
	return isset( $people[ (int) $id ] ) ? (object) $people[ (int) $id ] : false;
}
// An account with its roles, as WordPress's own: set_role() leaves the one role and says so (set_user_role, with the
// roles the account had), unless that one role is all it has already; add_role() and remove_role() change one.
#[AllowDynamicProperties]
class WP_User {
	public $ID    = 0;
	public $roles = array();
	public function __construct( $id = 0 ) {
		$person = get_userdata( (int) $id );
		if ( $person ) {
			foreach ( get_object_vars( $person ) as $key => $value ) {
				$this->$key = $value;
			}
			$this->roles = array_values( (array) $person->roles );
		}
	}
	private function keep() {
		global $shim;
		$shim['db']['users'][ (int) $this->ID ]['roles'] = array_values( $this->roles );
	}
	public function add_role( $role ) {
		if ( $this->ID && '' !== (string) $role && ! in_array( $role, $this->roles, true ) ) {
			$this->roles[] = $role;
			$this->keep();
		}
	}
	public function remove_role( $role ) {
		if ( $this->ID && in_array( $role, $this->roles, true ) ) {
			$this->roles = array_values( array_diff( $this->roles, array( $role ) ) );
			$this->keep();
		}
	}
	public function set_role( $role ) {
		if ( ! $this->ID || ( 1 === count( $this->roles ) && current( $this->roles ) === $role ) ) {
			return;
		}
		$old         = $this->roles;
		$this->roles = '' !== (string) $role ? array( (string) $role ) : array();
		$this->keep();
		do_action( 'set_user_role', (int) $this->ID, $role, $old );
	}
}
// Whose account an email address belongs to, or false.
function email_exists( $email ) {
	foreach ( shim_people() as $id => $person ) {
		if ( strtolower( $person['user_email'] ) === strtolower( (string) $email ) ) {
			return $id;
		}
	}
	return false;
}
// Is the username taken? And a username cleaned as WordPress cleans it (strictly: letters, digits and _ . - @ only).
function username_exists( $login ) {
	$user = get_user_by( 'login', $login );
	return $user ? (int) $user->ID : false;
}
function sanitize_user( $name, $strict = false ) {
	$name = preg_replace( $strict ? '/[^A-Za-z0-9 _.\-@]/' : '/[<>&%]/', '', (string) $name );
	return trim( preg_replace( '/\s+/', ' ', $name ) );
}
function wp_generate_password( $length = 12 ) {
	return substr( str_repeat( 'Shim-made-password-', 8 ), 0, $length );
}
// A new account, as WordPress makes one: numbered from 61, kept whole in the site's "users". users=down makes it fail.
// An email or username that is taken is refused, as WordPress refuses it.
function wp_insert_user( $userdata ) {
	global $shim;
	if ( in_array( 'users=down', $GLOBALS['argv'], true ) ) {
		return new WP_Error( 'db_insert_error' );
	}
	if ( '' === (string) ( $userdata['user_login'] ?? '' ) ) {
		return new WP_Error( 'empty_user_login' );
	}
	if ( username_exists( $userdata['user_login'] ) ) {
		return new WP_Error( 'existing_user_login' );
	}
	if ( email_exists( $userdata['user_email'] ) ) {
		return new WP_Error( 'existing_user_email' );
	}
	$id = max( array_merge( array( 60 ), array_map( 'intval', array_keys( shim_people() ) ) ) ) + 1;
	$shim['db']['users'][ $id ] = array(
		'user_login'   => $userdata['user_login'],
		'user_email'   => $userdata['user_email'],
		'display_name' => (string) ( $userdata['display_name'] ?? '' ),
		'first_name'   => (string) ( $userdata['first_name'] ?? '' ),
		'last_name'    => (string) ( $userdata['last_name'] ?? '' ),
		'user_pass'    => 'shim-hash:' . (string) ( $userdata['user_pass'] ?? '' ),
		'roles'        => array( (string) ( $userdata['role'] ?? 'subscriber' ) ),
		'registered'   => gmdate( 'Y-m-d H:i:s' ),
	);
	do_action( 'user_register', $id );
	return $id;
}
// WordPress's email to a new account, with its link to set a password: its own text, through the filter the theme
// rewrites it with, then sent.
function wp_new_user_notification( $id, $deprecated = null, $notify = '' ) {
	$user = get_userdata( (int) $id );
	if ( ! $user || ! in_array( $notify, array( 'user', 'both' ), true ) ) {
		return;
	}
	$login = $user->user_login;
	$email = apply_filters(
		'wp_new_user_notification_email',
		array(
			'to'      => $user->user_email,
			'subject' => '[%s] Login Details',
			'message' => "Username: $login\r\n\r\nTo set your password, visit the following address:\r\n\r\n/wp-login.php?action=rp&key=NewKey789&login=" . rawurlencode( $login ) . "\r\n\r\n/wp-login.php\r\n",
			'headers' => '',
		),
		$user,
		'ScienceXperts eTutoring'
	);
	wp_mail( $email['to'], sprintf( $email['subject'], 'ScienceXperts eTutoring' ), $email['message'], $email['headers'] );
}
function wp_check_password( $password, $hash, $user_id = '' ) {
	return 'shim-hash:' . $password === $hash;
}
// Changes a person's account, as WordPress does: the password is scrambled and noted (the wp_set_password hook),
// the person is told by email of a new password, and the old address of a new email.
// WordPress expects every value but the password as a form sends it, through wp_slash(): a caller that forgets
// would save a name such as O'Brien with a stray backslash, so the stand-in checks that it was done.
// users=down makes the change fail.
function wp_update_user( $userdata ) {
	global $shim;
	$id     = (int) ( $userdata['ID'] ?? 0 );
	$people = shim_people();
	if ( ! isset( $people[ $id ] ) ) {
		return new WP_Error( 'invalid_user_id' );
	}
	if ( in_array( 'users=down', $GLOBALS['argv'], true ) ) {
		return new WP_Error( 'db_update_error' );
	}
	$old     = $people[ $id ];
	$slashed = ( $shim['slashed'] ?? '' ) === md5( serialize( $userdata ) );
	if ( isset( $userdata['user_pass'] ) ? $slashed : ! $slashed ) {
		// A password comes from the form with WordPress's slashes already on: slashing it again would change it.
		trigger_error( isset( $userdata['user_pass'] ) ? 'wp_update_user was given a password that went through wp_slash() a second time' : 'wp_update_user was given values that did not go through wp_slash()', E_USER_NOTICE );
	}
	foreach ( array( 'display_name', 'first_name', 'last_name', 'user_email' ) as $field ) {
		if ( isset( $userdata[ $field ] ) ) {
			$shim['db']['users'][ $id ][ $field ] = $userdata[ $field ];
		}
	}
	// a new role takes the place of the old ones
	if ( isset( $userdata['role'] ) ) {
		( new WP_User( $id ) )->set_role( (string) $userdata['role'] );
	}
	if ( ! empty( $userdata['user_pass'] ) ) {
		$shim['db']['users'][ $id ]['user_pass'] = 'shim-hash:' . $userdata['user_pass'];
		do_action( 'wp_set_password', $userdata['user_pass'], $id, (object) $old );
		shim_account_notice( 'password', $old, array_merge( $old, $userdata ) );
	}
	if ( isset( $userdata['user_email'] ) && $userdata['user_email'] !== $old['user_email'] ) {
		shim_account_notice( 'email', $old, array_merge( $old, $userdata ) );
	}
	return $id;
}
function add_meta_box() {}
function checked( $chosen, $current = true, $display = true ) {
	$out = (string) $chosen === (string) $current ? ' checked="checked"' : '';
	if ( $display ) {
		echo $out;
	}
	return $out;
}
function wp_logout_url( $redirect = '' ) {
	return '/wp-login.php?action=logout&redirect_to=' . rawurlencode( $redirect ) . '&_wpnonce=shim';
}
function get_query_var( $name, $default = '' ) {
	global $shim;
	return $shim['qv'][ $name ] ?? $default;
}
function current_user_can( $what, ...$args ) {
	return user_can( wp_get_current_user(), $what, ...$args );
}
// A stand-in for the login protection WordPress.com runs (Jetpack's), switched on with guard=:
//   guard=sum     it asks its sum (3 + 7) on any log in form that fires login_form, and stops a log in without the right answer
//   guard=token   it trusts the visitor: the form gets a hidden token, and a log in without it is stopped to ask the sum
//   guard=pass    the browser holds the day-long pass its own page gives (cookie jpp_math_pass): nothing is added or asked;
//                 with any other value in that cookie the pass has run out, and it stops the log in whatever was answered
// It stops a log in as Jetpack does: wp_die() with its own page (the sum in a form) or a line that the answer was wrong.
function shim_guard_fields() {
	global $shim;
	$mode = $shim['guard'] ?? '';
	echo '<div id="some-other-plugin"><label for="other">Other</label><a class="button" href="/wp-login.php?action=other">Log in with Something Else</a><input type="hidden" name="other_plugin" value="1"></div>';
	if ( 'token' === $mode ) {
		echo '<input type="hidden" name="jetpack_protect_login_attempt" value="' . md5( 'shim-token' ) . '" />';
	}
	if ( 'sum' === $mode || ( 'pass' === $mode && 'good' !== ( $_COOKIE['jpp_math_pass'] ?? '' ) ) || ! empty( $shim['guard_asks'] ) ) {
		echo '<div style="margin: 5px 0 20px;"><p style="font-size: 14px;">Prove your humanity</p><br/>'
			. '<label for="jetpack_protect_answer" style="vertical-align:super;">3 &nbsp; + &nbsp; 7 &nbsp; = &nbsp;</label>'
			. '<input type="number" id="jetpack_protect_answer" name="jetpack_protect_num" value="" size="2" class="input" />'
			. '<input type="hidden" name="jetpack_protect_answer" value="' . md5( 'shim-sum-10' ) . '" /></div>';
	}
}
function shim_guard_check() {
	global $shim;
	$mode = $shim['guard'] ?? '';
	if ( '' === $mode ) {
		return;
	}
	$page = '<h2>Please solve this math problem to prove that you are not a bot. Once you solve it, you will need to enter your password again.</h2><form action="/wp-login.php" method="post"><input type="number" name="jetpack_protect_num" /><input type="hidden" name="jetpack_protect_process_math_form" value="1" /></form>';
	if ( 'token' === $mode ) {
		if ( md5( 'shim-token' ) === ( $_POST['jetpack_protect_login_attempt'] ?? '' ) ) {
			return;
		}
		$shim['guard_asks'] = true; // from here on it wants its sum
	}
	if ( isset( $_COOKIE['jpp_math_pass'] ) ) {
		if ( 'good' !== $_COOKIE['jpp_math_pass'] ) {
			wp_die( $page, '', array( 'response' => 401 ) );
		}
		return;
	}
	if ( 'pass' === $mode ) {
		$shim['guard_asks'] = true;
	}
	$answer = isset( $_POST['jetpack_protect_num'] ) ? (int) $_POST['jetpack_protect_num'] : 0;
	if ( ! $answer || empty( $_POST['jetpack_protect_answer'] ) ) {
		wp_die( $page, '', array( 'response' => 401 ) );
	}
	if ( md5( 'shim-sum-' . $answer ) !== $_POST['jetpack_protect_answer'] ) {
		wp_die( '<strong>You failed to correctly answer the math problem.</strong> Please use your browser\'s back button to return to the login form.', '', array( 'response' => 401 ) );
	}
}
if ( ! empty( $shim['guard'] ) ) {
	add_action( 'login_form', 'shim_guard_fields' );
}
function wp_signon() {
	shim_guard_check();
	if ( empty( $_POST['log'] ) || empty( $_POST['pwd'] ) ) {
		return new WP_Error( empty( $_POST['log'] ) ? 'empty_username' : 'empty_password' );
	}
	if ( 'stopped@example.com' === $_POST['log'] ) {
		wp_die( 'Login blocked.', 'Blocked', array( 'response' => 403 ) ); // a stop that is not about the sum
	}
	if ( 'blocked@example.com' === $_POST['log'] ) {
		return new WP_Error( 'too_many_tries' ); // stands for a refusal by a login protection plugin.
	}
	// The learner, staff, the parent and the Subject Advisor can log in, with their email as it is kept now and their password as it is kept now.
	// WordPress checks the password as the form sent it (it does not take off the slashes it adds), and so does this.
	foreach ( shim_people() as $id => $person ) {
		if ( in_array( $person['role'], array( 'learner', 'staff', 'parent', 'advisor' ), true ) && strtolower( $person['user_email'] ) === strtolower( $_POST['log'] ) ) {
			return wp_check_password( $_POST['pwd'], $person['user_pass'], $id ) ? (object) array( 'role' => $person['role'], 'ID' => (int) $id, 'roles' => $person['roles'] ) : new WP_Error( 'incorrect_password' );
		}
	}
	return new WP_Error( 'invalid_email' );
}
function retrieve_password( $login ) {
	global $shim;
	$shim['sent'][] = $login;
	if ( 'nomail@example.com' === $login ) {
		return new WP_Error( 'retrieve_password_email_failure' );
	}
	return 'thabo@example.com' === $login ? true : new WP_Error( 'invalidcombo' );
}
// A person by username, email or number, or false.
function get_user_by( $field, $value ) {
	foreach ( shim_people() as $id => $person ) {
		if ( ( 'login' === $field && $person['user_login'] === (string) $value ) || ( 'email' === $field && strtolower( $person['user_email'] ) === strtolower( (string) $value ) ) || ( 'id' === $field && $id === (int) $value ) ) {
			return (object) $person;
		}
	}
	return false;
}
// The key in a link to set a password, as WordPress checks it (it keeps only letters and digits of what it is given).
function check_password_reset_key( $key, $login ) {
	global $shim;
	$key  = preg_replace( '/[^a-z0-9]/i', '', (string) $key );
	$user = ( '' !== $key && is_string( $login ) && '' !== $login ) ? get_user_by( 'login', $login ) : false;
	if ( ! $user ) {
		return new WP_Error( 'invalid_key', 'Invalid key.' );
	}
	if ( 'OldKey456' === $key ) {
		return new WP_Error( 'expired_key', 'Invalid key.' );
	}
	return ( 'GoodKey123' === $key && empty( $shim['db']['users'][ $user->ID ]['key_used'] ) ) ? $user : new WP_Error( 'invalid_key', 'Invalid key.' );
}
// Saves a password from a link, as WordPress does: the key is used up, and the change is noted (wp_set_password).
function reset_password( $user, $new_pass ) {
	global $shim;
	do_action( 'password_reset', $user, $new_pass );
	$shim['db']['users'][ $user->ID ]['user_pass'] = 'shim-hash:' . $new_pass;
	$shim['db']['users'][ $user->ID ]['key_used']  = true;
	do_action( 'wp_set_password', $new_pass, $user->ID, $user );
	do_action( 'after_password_reset', $user, $new_pass );
	fwrite( STDERR, 'password set for ' . $user->ID . ': ' . $new_pass . "\n" );
}
// Logging someone in without the form, as after a new password is saved: written to the log.
function wp_set_current_user( $user_id ) {
	global $shim;
	foreach ( shim_people() as $id => $person ) {
		if ( (int) $id === (int) $user_id ) {
			$shim['user'] = $person['role'];
		}
	}
}
function wp_set_auth_cookie( $user_id, $remember = false ) {
	fwrite( STDERR, 'logged in as ' . (int) $user_id . ( $remember ? ', remembered' : '' ) . "\n" );
}
// The plugin's cookie that remembers which registration this browser made: written to the log in place of being sent.
function sxp_registered_cookie( $token ) {
	fwrite( STDERR, 'cookie sxp_registered: ' . $token . "\n" );
}

// The theme's cookie for a link to set a password: written to the log in place of being sent.
function sxp_login_reset_cookie( $value ) {
	fwrite( STDERR, 'cookie ' . sxp_login_reset_cookie_name() . ': ' . ( '' === $value ? '(removed)' : $value ) . "\n" );
}
if ( in_array( 'password-rule', $GLOBALS['argv'], true ) ) {
	add_action(
		'validate_password_reset',
		function ( $errors ) {
			if ( ! preg_match( '/[0-9]/', (string) ( $_POST['sxp_new'] ?? '' ) ) ) {
				$errors->add( 'weak', '<strong>Error:</strong> Use a number in your password.' );
			}
		}
	);
}
// What the theme does with WordPress's two emails that carry a link to set a password (ask=shim_reset_email).
function shim_reset_email() {
	$user = get_user_by( 'login', 'thabo' );
	return array(
		'subject' => apply_filters( 'retrieve_password_title', '[ScienceXperts eTutoring] Password Reset', 'thabo', $user ),
		'message' => apply_filters( 'retrieve_password_message', "Someone has requested a password reset.\r\n\r\n/wp-login.php?action=rp&key=GoodKey123&login=thabo\r\n", 'GoodKey123', 'thabo', $user ),
	);
}
function shim_new_account_email( $message = '' ) {
	$user = get_user_by( 'login', 'thabo' );
	return apply_filters(
		'wp_new_user_notification_email',
		array(
			'to'      => $user->user_email,
			'subject' => '[ScienceXperts eTutoring] Login Details',
			'message' => '' !== $message ? $message : "Username: thabo\r\n\r\nTo set your password, visit the following address:\r\n\r\n/wp-login.php?action=rp&key=NewKey789&login=thabo\r\n\r\n/wp-login.php\r\n",
			'headers' => '',
		),
		$user,
		'ScienceXperts eTutoring'
	);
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
function esc_url_raw( $url, $protocols = null ) {
	if ( $protocols && ! preg_match( '#^(' . implode( '|', $protocols ) . ')://#i', $url ) ) {
		return '';
	}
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
	$shim['died'] = true; // the one line below is the whole answer
	file_put_contents( $shim['out'], 'REDIRECT ' . wp_validate_redirect( $url, '/wp-admin/' ) . "\n" );
	fwrite( STDERR, 'redirect -> ' . $url . ', notices: ' . ( $GLOBALS['shim_notices'] ?? 0 ) . "\n" );
	// The theme stops right after a redirect; so does the stand-in.
	exit( empty( $GLOBALS['shim_notices'] ) ? 0 : 1 );
}
function admin_url( $path = '' ) {
	return '/wp-admin/' . $path;
}
function get_post_status( $id ) {
	global $shim;
	return 7 === $id ? 'publish' : ( $shim['db']['posts'][ $id ]['status'] ?? false );
}
function get_permalink( $id ) {
	global $shim;
	if ( 7 === (int) $id ) {
		return '/dashboard/';
	}
	return isset( $shim['db']['posts'][ $id ] ) ? ( $shim['db']['posts'][ $id ]['link'] ?? '/?p=' . (int) $id ) : false;
}
// The last part of a path, as WordPress's own wp_basename() gives it.
function wp_basename( $path, $suffix = '' ) {
	return urldecode( basename( str_replace( array( '%2F', '%5C' ), '/', urlencode( (string) $path ) ), $suffix ) );
}
// A post's featured image: a course's picture, when the test's data gives the course one ('pic').
function get_the_post_thumbnail_url( $id, $size = 'post-thumbnail' ) {
	global $shim;
	return $shim['db']['posts'][ is_object( $id ) ? $id->ID : $id ]['pic'] ?? false;
}
function get_the_title( $id ) {
	global $shim;
	return $shim['db']['posts'][ is_object( $id ) ? $id->ID : $id ]['title'] ?? '';
}
if ( $shim['tutor'] ) {
	function tutor_utils() {
		return new class() {
			public function dashboard_page_id() {
				return 7;
			}
			// Tutor LMS's own settings: the two registration pages it made.
			// Which attempt gives a quiz's mark comes from its settings too (db options tutor_option, quiz_grade_method).
			public function get_option( $key, $default = false ) {
				global $shim;
				$pages = array( 'student_register_page' => 8, 'instructor_register_page' => 9 ) + ( $shim['db']['options']['tutor_option'] ?? array() );
				return $pages[ $key ] ?? $default;
			}
			// Tutor LMS sends an administrator to the course builder in WP Admin. So it does a tutor, unless its setting
			// keeps instructors out of WP Admin (db options tutor_option, hide_admin_bar_for_users): then the builder on
			// its own dashboard. Asked for 'backend', always WP Admin.
			public function course_edit_link( $id, $where = null ) {
				$kept_out = ! empty( $this->get_option( 'hide_admin_bar_for_users' ) ) && ! current_user_can( 'manage_options' );
				if ( null === $where && $kept_out ) {
					return $this->tutor_dashboard_url( 'create-course?course_id=' . $id );
				}
				return '/wp-admin/admin.php?page=create-course&course_id=' . $id;
			}
			public function tutor_dashboard_url( $sub = '' ) {
				return '/dashboard/' . $sub;
			}
			// The learners of a course, as Tutor LMS lists them: the accounts whose enrolment in it is in force. The
			// database hands numbers back as text.
			public function get_students_data_by_course_id( $course_id = 0, $field_name = 'ID', $all = false ) {
				global $shim;
				$found = array();
				foreach ( $shim['db']['posts'] as $post ) {
					if ( 'tutor_enrolled' === $post['type'] && 'completed' === $post['status'] && (int) ( $post['parent'] ?? 0 ) === (int) $course_id ) {
						$found[] = (string) (int) ( $post['author'] ?? 0 );
					}
				}
				return $found;
			}
			// The courses a person is enrolled in: Tutor LMS keeps one record per enrolment, by the learner, under the course.
			public function get_enrolled_courses_ids_by_user( $user_id = 0 ) {
				global $shim;
				$ids = array();
				foreach ( $shim['db']['posts'] as $post ) {
					if ( 'tutor_enrolled' === $post['type'] && 'completed' === $post['status'] && (int) ( $post['author'] ?? 0 ) === (int) $user_id ) {
						$ids[] = (string) $post['parent'];
					}
				}
				return $ids;
			}
			// Enrols a person in a course, as Tutor LMS 4 does (models/EnrollmentModel.php): the course must be published
			// or private, and Tutor LMS's own gate must agree; someone enrolled already is not enrolled twice. The
			// enrolment is a record by the learner under the course. It answers the enrolment's number, or false.
			public function do_enroll( $course_id = 0, $order_id = 0, $user_id = 0 ) {
				global $shim;
				$course = $shim['db']['posts'][ $course_id ] ?? null;
				if ( ! $course || 'courses' !== $course['type'] || ! in_array( $course['status'], array( 'publish', 'private' ), true ) ) {
					return false;
				}
				if ( true !== apply_filters( 'tutor_allow_course_enrollment', true, $course_id, $user_id ) ) {
					return false;
				}
				if ( in_array( (string) $course_id, $this->get_enrolled_courses_ids_by_user( $user_id ), true ) ) {
					return false;
				}
				$id                         = max( array_merge( array( 100 ), array_map( 'intval', array_keys( $shim['db']['posts'] ) ) ) ) + 1;
				$shim['db']['posts'][ $id ] = array( 'type' => 'tutor_enrolled', 'status' => 'completed', 'title' => 'Course Enrolled', 'author' => (int) $user_id, 'parent' => (int) $course_id );
				return $id;
			}
			public function course_enrol_status_change( $enrol_id = false, $new_status = '' ) {
				global $shim;
				if ( isset( $shim['db']['posts'][ $enrol_id ] ) && 'tutor_enrolled' === $shim['db']['posts'][ $enrol_id ]['type'] ) {
					$shim['db']['posts'][ $enrol_id ]['status'] = $new_status;
				}
			}
			// A quiz: Tutor LMS's own check counts any attempt, even one still being answered.
			public function has_attempted_quiz( $user_id, $quiz_id ) {
				return (bool) \Tutor\Models\QuizModel::rows( $quiz_id, $user_id );
			}
			// How many questions a learner is asked: the quiz's questions (db quiz_questions, by the quiz's number).
			public function total_questions_for_student_by_quiz( $quiz_id ) {
				global $shim;
				return (int) ( $shim['db']['quiz_questions'][ $quiz_id ] ?? 0 );
			}
			// A quiz's questions as its builder saved them (db quiz_paper, by the quiz's number: each question with its
			// answers), in the builder's order, or false when it has none.
			public function get_questions_by_quiz( $quiz_id ) {
				global $shim;
				$found = array();
				foreach ( $shim['db']['quiz_paper'][ $quiz_id ] ?? array() as $question ) {
					$found[] = (object) ( array_diff_key( $question, array( 'answers' => 1 ) ) + array( 'quiz_id' => (int) $quiz_id ) );
				}
				return $found ? $found : false;
			}
			// A quiz's settings as its builder saves them (post meta tutor_quiz_option); a dotted key reads inside.
			public function get_quiz_option( $quiz_id = 0, $key = '', $default = false ) {
				$value = get_post_meta( $quiz_id, 'tutor_quiz_option', true );
				foreach ( '' === $key ? array() : explode( '.', $key ) as $part ) {
					$value = is_array( $value ) && array_key_exists( $part, $value ) ? $value[ $part ] : null;
				}
				return ( null === $value || '' === $value ) ? $default : $value;
			}
			// The attempt the person logged in has started and not ended, or false.
			public function is_started_quiz( $quiz_id = 0 ) {
				foreach ( \Tutor\Models\QuizModel::rows( $quiz_id, get_current_user_id() ) as $row ) {
					if ( 'attempt_started' === $row->attempt_status ) {
						return $row;
					}
				}
				return false;
			}
			public function get_attempt( $attempt_id = 0 ) {
				global $shim;
				foreach ( $shim['db']['attempts'] ?? array() as $row ) {
					if ( (int) $row['attempt_id'] === (int) $attempt_id ) {
						return (object) $row;
					}
				}
				return null;
			}
			// An assignment: each time the learner hands it in is a note on it (db submissions), newest first.
			public function is_assignment_submitted( $assignment_id = 0, $user_id = 0 ) {
				global $shim;
				$found = array();
				foreach ( $shim['db']['submissions'] ?? array() as $note ) {
					if ( (int) $note['comment_post_ID'] === (int) $assignment_id && (int) $note['user_id'] === (int) $user_id && 'submitted' === $note['comment_approved'] ) {
						$found[] = (object) array_diff_key( $note, array( 'meta' => 1 ) );
					}
				}
				usort(
					$found,
					function ( $a, $b ) {
						return $b->comment_ID <=> $a->comment_ID;
					}
				);
				return $found;
			}
			// The assignment's options as the course builder saves them (post meta assignment_option); a dotted key reads inside.
			public function get_assignment_option( $assignment_id = 0, $option_key = '', $default = false ) {
				$value = get_post_meta( $assignment_id, 'assignment_option', true );
				foreach ( '' === $option_key ? array() : explode( '.', $option_key ) as $part ) {
					$value = is_array( $value ) && array_key_exists( $part, $value ) ? $value[ $part ] : false;
				}
				return ( false === $value || '' === $value ) ? $default : $value;
			}
			// As Tutor LMS 4.2.4 works it out: the time the learner has, counted from when the assignment was published
			// or the learner enrolled, whichever came later. In GMT, or the fallback when there is no time limit.
			public function get_assignment_deadline_date_in_gmt( $assignment_id, $fallback = null, $student_id = 0, $course_id = 0 ) {
				global $shim;
				$value = $this->get_assignment_option( $assignment_id, 'time_duration.value' );
				$time  = $this->get_assignment_option( $assignment_id, 'time_duration.time' );
				if ( ! $value ) {
					return $fallback;
				}
				$from = $shim['db']['posts'][ $assignment_id ]['date_gmt'] ?? '2027-01-01 00:00:00';
				foreach ( $shim['db']['posts'] as $post ) {
					if ( 'tutor_enrolled' === $post['type'] && (int) ( $post['parent'] ?? 0 ) === (int) $course_id && (int) ( $post['author'] ?? 0 ) === (int) $student_id && isset( $post['date_gmt'] ) && strtotime( $post['date_gmt'] ) > strtotime( $from ) ) {
						$from = $post['date_gmt'];
					}
				}
				$date = date_create( $from );
				date_add( $date, date_interval_create_from_date_string( $value . ' ' . $time ) );
				return date_format( $date, 'Y-m-d H:i:s' );
			}
		};
	}
	// As Tutor LMS 3.7 and later give it (classes/Config.php): the settings are private and read through __get(),
	// with no __isset(), so empty() and isset() on them say "not set" whatever they hold.
	class Shim_Tutor_Config {
		private $settings = array( 'course_post_type' => 'courses', 'lesson_post_type' => 'lesson', 'quiz_post_type' => 'tutor_quiz', 'assignment_post_type' => 'tutor_assignments', 'instructor_role' => 'tutor_instructor' );
		public function __get( $key ) {
			global $shim;
			// Tutor LMS Pro is on when the site says so (db options: tutor_pro).
			if ( 'has_pro' === $key ) {
				return ! empty( $shim['db']['options']['tutor_pro'] );
			}
			return array_key_exists( $key, $this->settings ) ? $this->settings[ $key ] : null;
		}
	}
	function tutor() {
		static $config = null;
		return $config ? $config : ( $config = new Shim_Tutor_Config() );
	}
	// As Tutor LMS's User::set_user_role(): whoever is given its instructor role, or had it before a change of role,
	// is one of its instructors afterwards (its Utils::add_instructor_role(): the three notes, and the role).
	add_action(
		'set_user_role',
		function ( $user_id, $role, $old_roles ) {
			if ( 'tutor_instructor' === $role || in_array( 'tutor_instructor', (array) $old_roles, true ) ) {
				update_user_meta( $user_id, '_is_tutor_instructor', time() );
				update_user_meta( $user_id, '_tutor_instructor_status', 'approved' );
				update_user_meta( $user_id, '_tutor_instructor_approved', time() );
				( new WP_User( $user_id ) )->add_role( 'tutor_instructor' );
			}
		}
	);
	function get_tutor_option( $key = null, $default = false ) {
		return tutor_utils()->get_option( $key, $default );
	}
	// Tutor LMS's record of quiz attempts (db attempts), in a file of its own because it has a namespace.
	require __DIR__ . '/shim-quiz.php';
	// tutor-quiz=old: a Tutor LMS from before its marking could be called from outside (no \TUTOR\Quiz to call).
	if ( ! in_array( 'tutor-quiz=old', $argv, true ) ) {
		require __DIR__ . '/shim-quiz-do.php';
	}
	// Tutor LMS's own check for its forms, and what it does with "Mark As Complete": for someone enrolled in the
	// lesson's course it notes the lesson on their account and sends them back to the lesson.
	function tutor_nonce_field() {
		echo '<input type="hidden" name="_tutor_nonce" value="' . md5( 'shim-nonce-tutor' . get_current_user_id() ) . '">';
	}
	add_action(
		'template_redirect',
		function () {
			global $shim;
			if ( 'tutor_complete_lesson' !== ( $_POST['tutor_action'] ?? '' ) ) {
				return;
			}
			if ( ( $_POST['_tutor_nonce'] ?? '' ) !== md5( 'shim-nonce-tutor' . get_current_user_id() ) ) {
				wp_die( 'Tutor LMS: the form has expired.' );
			}
			$lesson = (int) ( $_POST['lesson_id'] ?? 0 );
			$course = (int) wp_get_post_parent_id( (int) wp_get_post_parent_id( $lesson ) );
			if ( ! is_user_logged_in() || ! in_array( (string) $course, tutor_utils()->get_enrolled_courses_ids_by_user( get_current_user_id() ), true ) ) {
				wp_die( 'Tutor LMS: not enrolled.' );
			}
			$shim['db']['usermeta'][ get_current_user_id() ][ '_tutor_completed_lesson_id_' . $lesson ] = (string) time();
			wp_safe_redirect( get_permalink( $lesson ) );
		}
	);
	// Tutor LMS adds styles and a script of its own to every page of its dashboard.
	add_action(
		'wp_enqueue_scripts',
		function () {
			wp_enqueue_style( 'tutor-frontend', '/wp-content/plugins/tutor/assets/css/tutor-front.min.css', array(), '4.2.4' );
			wp_enqueue_script( 'tutor-script', '/wp-content/plugins/tutor/assets/js/tutor.js', array(), '4.2.4' );
		}
	);
}
function sanitize_title( $title ) {
	return trim( preg_replace( '/[^a-z0-9]+/', '-', strtolower( (string) $title ) ), '-' );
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
function wp_dequeue_script( $handle ) {
	global $shim;
	unset( $shim['scripts'][ $handle ] );
}
function wp_styles() {
	global $shim;
	return (object) array( 'queue' => array_keys( $shim['styles'] ) );
}
function wp_scripts() {
	global $shim;
	return (object) array( 'queue' => array_keys( $shim['scripts'] ) );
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
	if ( get_queried_object_id() || false !== strpos( (string) $shim['slug'], ':' ) ) {
		return false; // a step of a course, a list or a person's page is not a page
	}
	if ( isset( $slugs[ $shim['view'] ] ) ) {
		// Page 7 is Tutor LMS's dashboard page, at /dashboard/. Pages 8 and 9 are its registration pages,
		// unless its settings were pointed at our own (tutor-pages=ours).
		$ours  = in_array( 'tutor-pages=ours', $GLOBALS['argv'], true );
		$pages = array( 7 => 'dashboard', 8 => $ours ? 'register' : 'student-registration', 9 => $ours ? 'join-our-team' : 'instructor-registration' );
		$asked = array_map(
			function ( $one ) use ( $pages ) {
				return ( is_int( $one ) && isset( $pages[ $one ] ) ) ? $pages[ $one ] : $one;
			},
			(array) $slug
		);
		return '' === $slug || in_array( $slugs[ $shim['view'] ], $asked, true );
	}
	return 'page' === $shim['view'] && '' === $slug;
}
function get_option( $name, $default = false ) {
	global $shim;
	// As WordPress does: a filter may answer in place of what is stored.
	foreach ( $shim['filters'][ 'pre_option_' . $name ] ?? array() as $fn ) {
		$pre = $fn( false, $name, $default );
		if ( false !== $pre ) {
			return $pre;
		}
	}
	return $shim['options'][ $name ] ?? $default;
}
function delete_option( $name ) {
	global $shim;
	unset( $shim['options'][ $name ] );
}
function update_option( $name, $value ) {
	global $shim;
	$shim['options'][ $name ] = $value;
	return true;
}
// like WordPress: saves only when there is no option of this name yet
function add_option( $name, $value = '' ) {
	global $shim;
	if ( isset( $shim['options'][ $name ] ) ) {
		return false;
	}
	$shim['options'][ $name ] = $value;
	return true;
}
function get_page_by_path( $slug ) {
	global $shim;
	return $slug === $shim['draft'] ? (object) array( 'ID' => 3, 'post_type' => 'page', 'post_status' => 'draft' ) : null;
}
function wp_update_post( $post ) {
	global $shim;
	if ( isset( $shim['db']['posts'][ $post['ID'] ] ) ) {
		// a record the plugin keeps: its title, its hidden text or its status is changed, and whatever is left out stays
		foreach ( array( 'post_title' => 'title', 'post_content' => 'content', 'post_status' => 'status' ) as $theirs => $ours ) {
			if ( isset( $post[ $theirs ] ) ) {
				$shim['db']['posts'][ $post['ID'] ][ $ours ] = $post[ $theirs ];
			}
		}
		return $post['ID'];
	}
	$shim['made'][] = 'page ' . $post['ID'] . ' set to ' . $post['post_status'];
	$shim['draft']  = '';
	return $post['ID'];
}
function wp_insert_post( $post ) {
	global $shim;
	if ( 'page' !== $post['post_type'] ) {
		// A record the plugin keeps (a registration or a package order). Numbered from 101, never reusing a number.
		$id                         = max( array_merge( array( 100 ), array_map( 'intval', array_keys( $shim['db']['posts'] ) ) ) ) + 1;
		$shim['db']['posts'][ $id ] = array( 'type' => $post['post_type'], 'status' => $post['post_status'], 'title' => $post['post_title'] );
		// who made it, when one is named (a class plan's tutor)
		if ( ! empty( $post['post_author'] ) ) {
			$shim['db']['posts'][ $id ]['author'] = (int) $post['post_author'];
		}
		if ( '' !== (string) ( $post['post_content'] ?? '' ) ) {
			$shim['db']['posts'][ $id ]['content'] = $post['post_content'];
		}
		// what it belongs to and its place among the others, when given (a topic of a course, a step of a topic)
		if ( ! empty( $post['post_parent'] ) ) {
			$shim['db']['posts'][ $id ]['parent'] = (int) $post['post_parent'];
		}
		if ( isset( $post['menu_order'] ) ) {
			$shim['db']['posts'][ $id ]['order'] = (int) $post['menu_order'];
		}
		// As WordPress does: the details handed over with the record are saved first, then a record that starts
		// out published says so (an announcement the timetable posts about a change for one day).
		foreach ( (array) ( $post['meta_input'] ?? array() ) as $key => $value ) {
			update_post_meta( $id, $key, $value );
		}
		if ( 'publish' === $post['post_status'] ) {
			do_action( 'publish_' . $post['post_type'], $id );
		}
		return $id;
	}
	$shim['made'][] = $post['post_name'] . ' "' . $post['post_title'] . '" ' . $post['post_status'];
	return count( $shim['made'] );
}

// --- what the ScienceXperts plugin calls (registrations, the forms, Paystack, emails) ---
function register_post_type() {}
function remove_filter() {}
// The stand-in keeps no slashes; it remembers what was last "slashed", for wp_update_user() to check.
function wp_slash( $value ) {
	global $shim;
	$shim['slashed'] = md5( serialize( $value ) );
	return $value;
}
function get_post_type( $id ) {
	global $shim;
	return $shim['db']['posts'][ $id ]['type'] ?? false;
}
function update_post_meta( $id, $key, $value ) {
	global $shim;
	$shim['db']['meta'][ $id ][ $key ] = $value;
	return true;
}
function delete_post_meta( $id, $key ) {
	global $shim;
	unset( $shim['db']['meta'][ $id ][ $key ] );
	return true;
}
function add_post_meta( $id, $key, $value, $unique = false ) {
	global $shim;
	if ( $unique && isset( $shim['db']['meta'][ $id ][ $key ] ) ) {
		return false;
	}
	$shim['db']['meta'][ $id ][ $key ] = $value;
	return true;
}
// A note's saved details: here only the notes Tutor LMS makes when an assignment is handed in (db submissions, each with meta).
function get_comment_meta( $id, $key, $single = false ) {
	global $shim;
	foreach ( $shim['db']['submissions'] ?? array() as $note ) {
		if ( (int) $note['comment_ID'] === (int) $id ) {
			return $note['meta'][ $key ] ?? '';
		}
	}
	return '';
}
function add_comment_meta( $id, $key, $value, $unique = false ) {
	global $shim;
	foreach ( $shim['db']['submissions'] ?? array() as $at => $note ) {
		if ( (int) $note['comment_ID'] === (int) $id ) {
			$shim['db']['submissions'][ $at ]['meta'][ $key ] = $value;
			return true;
		}
	}
	return false;
}
function update_comment_meta( $id, $key, $value ) {
	return add_comment_meta( $id, $key, $value );
}
function delete_comment_meta( $id, $key ) {
	global $shim;
	foreach ( $shim['db']['submissions'] ?? array() as $at => $note ) {
		if ( (int) $note['comment_ID'] === (int) $id && isset( $note['meta'][ $key ] ) ) {
			unset( $shim['db']['submissions'][ $at ]['meta'][ $key ] );
			return true;
		}
	}
	return false;
}
// A new note, as WordPress saves a comment: what it is given must have been through wp_slash(). It answers the
// note's number, or false when the note could not be saved (notes=down).
function wp_insert_comment( $data ) {
	global $shim;
	if ( ( $shim['slashed'] ?? '' ) !== md5( serialize( $data ) ) ) {
		trigger_error( 'wp_insert_comment was given values that did not go through wp_slash()', E_USER_WARNING );
	}
	if ( in_array( 'notes=down', $GLOBALS['argv'], true ) ) {
		return false;
	}
	$shim['db']['submissions'] = $shim['db']['submissions'] ?? array();
	$id                        = max( array_merge( array( 900 ), array_map( 'intval', array_column( $shim['db']['submissions'], 'comment_ID' ) ) ) ) + 1;
	$shim['db']['submissions'][] = array( 'comment_ID' => $id ) + $data + array( 'meta' => array() );
	return $id;
}
// The notes that match, as records: here by the person, the kind of note and a detail they must hold.
function get_comments( $args = array() ) {
	global $shim;
	$found = array();
	foreach ( $shim['db']['submissions'] ?? array() as $note ) {
		if ( isset( $args['user_id'] ) && (int) $note['user_id'] !== (int) $args['user_id'] ) {
			continue;
		}
		if ( isset( $args['type'] ) && ( $note['comment_type'] ?? 'tutor_assignment' ) !== $args['type'] ) {
			continue;
		}
		// As WordPress reads a status: 'any' is every note, a word of the plugin's own ('submitted') only the notes
		// that carry it, and anything else the notes people see as comments.
		$status = (string) ( $args['status'] ?? 'all' );
		if ( 'any' !== $status && ( in_array( $status, array( 'all', 'approve', 'hold', '' ), true ) ? ! in_array( (string) $note['comment_approved'], array( '0', '1' ), true ) : (string) $note['comment_approved'] !== $status ) ) {
			continue;
		}
		if ( isset( $args['post_id'] ) && (int) $args['post_id'] && (int) $note['comment_post_ID'] !== (int) $args['post_id'] ) {
			continue;
		}
		if ( isset( $args['meta_key'] ) && ! isset( $note['meta'][ $args['meta_key'] ] ) ) {
			continue;
		}
		$found[] = (object) array_diff_key( $note, array( 'meta' => 1 ) );
	}
	return $found;
}
// The site's own clock as text: South African time, or GMT when asked.
function current_time( $type, $gmt = false ) {
	$at = ( new DateTimeImmutable( '@' . shim_time() ) )->setTimezone( new DateTimeZone( $gmt ? 'UTC' : 'Africa/Johannesburg' ) );
	return $at->format( 'mysql' === $type ? 'Y-m-d H:i:s' : $type );
}
// WordPress's cleaning of text that may hold HTML. The stand-in takes out scripts, anything a tag does on a
// click or on loading, and, for wp_kses(), every tag that is not on the list it was given.
function wp_kses_post( $html ) {
	$html = preg_replace( '#<(script|style|iframe)\b.*?</\1>#is', '', (string) $html );
	return preg_replace( '#\son\w+\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+)#i', '', $html );
}
function wp_kses( $html, $allowed ) {
	$html = wp_kses_post( $html );
	return preg_replace_callback(
		'#<(/?)([a-z][a-z0-9]*)\b([^>]*)>#i',
		function ( $tag ) use ( $allowed ) {
			$name = strtolower( $tag[2] );
			if ( ! is_array( $allowed ) || ! isset( $allowed[ $name ] ) ) {
				return '';
			}
			$kept = '';
			foreach ( array_keys( (array) $allowed[ $name ] ) as $attr ) {
				if ( preg_match( '#\s' . preg_quote( $attr, '#' ) . '\s*=\s*"([^"]*)"#i', $tag[3], $value ) ) {
					$kept .= ' ' . $attr . '="' . $value[1] . '"';
				}
			}
			return '<' . $tag[1] . $name . ( '' === $tag[1] ? $kept : '' ) . '>';
		},
		$html
	);
}
function get_post_meta( $id, $key, $single = false ) {
	global $shim;
	return $shim['db']['meta'][ $id ][ $key ] ?? '';
}
// WordPress's own door to the database. The plugin uses it for one thing: changing a saved detail only if it still
// holds a given value (sxp_claim() in inc/billing.php). As MySQL does, it changes nothing and answers 0 when the
// detail was never saved, holds something else, or already holds the new value.
class Shim_Wpdb {
	public $postmeta  = 'wp_postmeta';
	public $prefix    = 'wp_';
	public $insert_id = 0;
	// Tutor LMS's two tables of quiz questions and their answers are the db's quiz_paper: each quiz's questions,
	// each with its answers. A question's or an answer's number is the biggest so far plus one.
	public function insert( $table, $data ) {
		global $shim;
		$shim['db']['quiz_paper'] = $shim['db']['quiz_paper'] ?? array();
		$top                      = 5000;
		foreach ( $shim['db']['quiz_paper'] as $questions ) {
			foreach ( $questions as $question ) {
				$top = max( $top, (int) $question['question_id'], ...array_map( 'intval', array_column( $question['answers'] ?? array(), 'answer_id' ) ) );
			}
		}
		if ( 'wp_tutor_quiz_questions' === $table && ! empty( $data['quiz_id'] ) ) {
			$this->insert_id = $top + 1;
			$shim['db']['quiz_paper'][ (int) $data['quiz_id'] ][] = array( 'question_id' => $this->insert_id ) + array_diff_key( $data, array( 'quiz_id' => 1 ) ) + array( 'answers' => array() );
			return 1;
		}
		if ( 'wp_tutor_quiz_question_answers' === $table ) {
			foreach ( $shim['db']['quiz_paper'] as $quiz => $questions ) {
				foreach ( $questions as $at => $question ) {
					if ( (int) $question['question_id'] === (int) ( $data['belongs_question_id'] ?? 0 ) ) {
						$this->insert_id = $top + 1;
						$shim['db']['quiz_paper'][ $quiz ][ $at ]['answers'][] = array( 'answer_id' => $this->insert_id ) + $data;
						return 1;
					}
				}
			}
		}
		trigger_error( 'the stand-in only knows $wpdb->insert() on the two quiz tables' );
		return false;
	}
	public function prepare( $query, ...$args ) {
		return vsprintf( str_replace( '%d', '%u', $query ), array_map( 'intval', $args ) );
	}
	public function get_col( $query ) {
		global $shim;
		if ( preg_match( '/^SELECT question_id FROM wp_tutor_quiz_questions WHERE quiz_id = (\d+)$/', $query, $m ) ) {
			return array_column( $shim['db']['quiz_paper'][ (int) $m[1] ] ?? array(), 'question_id' );
		}
		trigger_error( 'the stand-in does not know this $wpdb->get_col()' );
		return array();
	}
	public function delete( $table, $where ) {
		global $shim;
		if ( 'wp_tutor_quiz_questions' === $table && isset( $where['quiz_id'] ) ) {
			unset( $shim['db']['quiz_paper'][ (int) $where['quiz_id'] ] );
			return 1;
		}
		if ( 'wp_tutor_quiz_question_answers' === $table && isset( $where['belongs_question_id'] ) ) {
			foreach ( $shim['db']['quiz_paper'] ?? array() as $quiz => $questions ) {
				foreach ( $questions as $at => $question ) {
					if ( (int) $question['question_id'] === (int) $where['belongs_question_id'] ) {
						$shim['db']['quiz_paper'][ $quiz ][ $at ]['answers'] = array();
					}
				}
			}
			return 1;
		}
		if ( in_array( $table, array( 'wp_tutor_quiz_attempts', 'wp_tutor_quiz_attempt_answers' ), true ) && isset( $where['quiz_id'] ) ) {
			$name = 'wp_tutor_quiz_attempts' === $table ? 'attempts' : 'attempt_answers';
			$shim['db'][ $name ] = array_values( array_filter( $shim['db'][ $name ] ?? array(), fn ( $row ) => (int) $row['quiz_id'] !== (int) $where['quiz_id'] ) );
			return 1;
		}
		trigger_error( 'the stand-in does not know this $wpdb->delete()' );
		return false;
	}
	public function update( $table, $data, $where ) {
		global $shim;
		if ( $table !== $this->postmeta || array( 'meta_value' ) !== array_keys( $data ) || array( 'post_id', 'meta_key', 'meta_value' ) !== array_keys( $where ) ) {
			trigger_error( 'the stand-in only knows $wpdb->update() on one saved detail of one record' );
			return false;
		}
		$id  = $where['post_id'];
		$key = $where['meta_key'];
		if ( ! isset( $shim['db']['meta'][ $id ][ $key ] ) || (string) $shim['db']['meta'][ $id ][ $key ] !== (string) $where['meta_value'] || (string) $data['meta_value'] === (string) $where['meta_value'] ) {
			return 0;
		}
		$shim['db']['meta'][ $id ][ $key ] = $data['meta_value'];
		return 1;
	}
}
$GLOBALS['wpdb'] = new Shim_Wpdb();
function clean_post_cache( $id ) {}
// The moment a record was posted, written the way asked ("at" in the stand-in's records, else the start of 2027).
function get_post_time( $format = 'U', $gmt = false, $post = null ) {
	global $shim;
	$at = (int) ( $shim['db']['posts'][ is_object( $post ) ? $post->ID : $post ]['at'] ?? 0 );
	return gmdate( $format, $at ? $at + ( $gmt ? 0 : 7200 ) : strtotime( '2027-01-01 00:00:00 UTC' ) );
}
function add_submenu_page() {}
function add_menu_page() {}
// The status of an answer that is not a page (206 for a part of a file): noted, so a test can read it.
function status_header( $code ) {
	$GLOBALS['shim_status'] = (int) $code;
}
function wp_convert_hr_to_bytes( $value ) {
	$value = strtolower( trim( (string) $value ) );
	$bytes = (int) $value;
	if ( false !== strpos( $value, 'g' ) ) {
		$bytes *= 1073741824;
	} elseif ( false !== strpos( $value, 'm' ) ) {
		$bytes *= 1048576;
	} elseif ( false !== strpos( $value, 'k' ) ) {
		$bytes *= 1024;
	}
	return $bytes;
}
function sanitize_file_name( $name ) {
	return trim( preg_replace( '/[^A-Za-z0-9._-]+/', '-', (string) $name ), '-' );
}
function get_edit_post_link( $id, $context = 'display' ) {
	return '/wp-admin/post.php?post=' . (int) $id . '&action=edit';
}
// Records as numbers: of one kind or several, with a status, and when asked with one exact saved detail or under one
// parent. Newest first, or in the order their maker gave them (menu_order). posts_per_page -1 gives them all.
function get_posts( $args ) {
	global $shim;
	$found = array();
	foreach ( $shim['db']['posts'] as $id => $post ) {
		if ( ! in_array( $post['type'], (array) $args['post_type'], true ) || ! in_array( $post['status'], (array) $args['post_status'], true ) ) {
			continue;
		}
		if ( isset( $args['meta_key'] ) && ( $shim['db']['meta'][ $id ][ $args['meta_key'] ] ?? null ) !== $args['meta_value'] ) {
			continue;
		}
		// one saved detail that must be one of a list (WordPress's meta_query with compare IN), or must be there (EXISTS)
		foreach ( $args['meta_query'] ?? array() as $shim_need ) {
			if ( 'EXISTS' === ( $shim_need['compare'] ?? '' ) ) {
				if ( ! isset( $shim['db']['meta'][ $id ][ $shim_need['key'] ] ) ) {
					continue 2;
				}
				continue;
			}
			// with no compare, the detail must be exactly the value
			if ( ! in_array( $shim_need['compare'] ?? '=', array( 'IN', '=' ), true ) ) {
				trigger_error( 'the stand-in only knows meta_query with compare IN, EXISTS or none' );
			}
			if ( ! in_array( $shim['db']['meta'][ $id ][ $shim_need['key'] ] ?? null, (array) $shim_need['value'], true ) ) {
				continue 2;
			}
		}
		if ( isset( $args['post_parent'] ) && (int) ( $post['parent'] ?? 0 ) !== (int) $args['post_parent'] ) {
			continue;
		}
		// only the records one person made
		if ( isset( $args['author'] ) && (int) ( $post['author'] ?? 0 ) !== (int) $args['author'] ) {
			continue;
		}
		if ( isset( $args['post_parent__in'] ) && ! in_array( (int) ( $post['parent'] ?? 0 ), array_map( 'intval', $args['post_parent__in'] ), true ) ) {
			continue;
		}
		$found[ (int) $id ] = (int) ( $post['order'] ?? 0 );
	}
	if ( 'menu_order' === ( $args['orderby'] ?? '' ) ) {
		asort( $found );
		$found = array_keys( $found );
	} elseif ( 'date' === ( $args['orderby'] ?? '' ) ) {
		// by the moment each was posted ("at", seconds), the newest first unless asked otherwise
		$found = array_keys( $found );
		usort(
			$found,
			function ( $a, $b ) use ( $shim, $args ) {
				$way = 'ASC' === ( $args['order'] ?? 'DESC' ) ? 1 : -1;
				return $way * ( ( (int) ( $shim['db']['posts'][ $a ]['at'] ?? 0 ) <=> (int) ( $shim['db']['posts'][ $b ]['at'] ?? 0 ) ) ?: ( $a <=> $b ) );
			}
		);
	} else {
		$found = array_keys( $found );
		'ASC' === ( $args['order'] ?? 'DESC' ) ? sort( $found ) : rsort( $found );
	}
	$found = -1 === (int) $args['posts_per_page'] ? $found : array_slice( $found, 0, $args['posts_per_page'] );
	// WordPress hands back whole records unless only their numbers are asked for.
	return 'ids' === ( $args['fields'] ?? '' ) ? $found : array_map( 'get_post', $found );
}
function get_post( $id ) {
	global $shim;
	if ( ! isset( $shim['db']['posts'][ $id ] ) ) {
		return null;
	}
	$post = $shim['db']['posts'][ $id ];
	return (object) array(
		'ID'           => (int) $id,
		'post_type'    => $post['type'],
		'post_status'  => $post['status'],
		'post_title'   => $post['title'] ?? '',
		'post_author'  => (int) ( $post['author'] ?? 0 ),
		'post_parent'  => (int) ( $post['parent'] ?? 0 ),
		'post_content' => $post['content'] ?? '',
		'menu_order'   => (int) ( $post['order'] ?? 0 ),
	);
}
// One detail of a record, such as who made it (post_author).
function get_post_field( $field, $id ) {
	$post = get_post( (int) $id );
	return $post ? ( $post->$field ?? '' ) : '';
}
// The moment a record was posted, in seconds ("at" in the stand-in's records).
function get_post_timestamp( $post ) {
	global $shim;
	return (int) ( $shim['db']['posts'][ is_object( $post ) ? $post->ID : $post ]['at'] ?? 0 );
}
function wp_get_post_parent_id( $id ) {
	global $shim;
	return isset( $shim['db']['posts'][ $id ] ) ? (int) ( $shim['db']['posts'][ $id ]['parent'] ?? 0 ) : false;
}
// A file sent with a form is put in the media library (a class plan's materials): WordPress checks its kind against
// the kinds allowed, keeps it under its own name and hands back its number. A file named "unlucky" fails, as a
// full disk would make it.
function media_handle_upload( $box, $parent, $data = array(), $overrides = array() ) {
	global $shim;
	$file  = $_FILES[ $box ] ?? null;
	$found = is_array( $file ) ? wp_check_filetype_and_ext( $file['tmp_name'], $file['name'], $overrides['mimes'] ?? array() ) : array( 'ext' => false );
	if ( ! $file || empty( $found['ext'] ) ) {
		return new WP_Error( 'upload_error', 'Sorry, you are not allowed to upload this file type.' );
	}
	if ( false !== strpos( $file['name'], 'unlucky' ) ) {
		return new WP_Error( 'upload_error', 'The uploaded file could not be moved.' );
	}
	$id                         = max( array_merge( array( 100 ), array_map( 'intval', array_keys( $shim['db']['posts'] ) ) ) ) + 1;
	$shim['db']['posts'][ $id ] = array(
		'type'   => 'attachment',
		'status' => 'inherit',
		'title'  => (string) ( $data['post_title'] ?? pathinfo( $file['name'], PATHINFO_FILENAME ) ),
		'parent' => (int) $parent,
		'author' => get_current_user_id(),
		'url'    => '/wp-content/uploads/2027/02/' . sanitize_file_name( $file['name'] ),
		'bytes'  => (int) $file['size'],
	);
	return $id;
}
// A temporary file, and a file from the server's own disk taken into the Media Library (the example's files).
// A name with "unlucky" in it is refused, as media_handle_upload() does here. nomedia: every file is refused.
function wp_tempnam( $name = '' ) {
	return tempnam( sys_get_temp_dir(), 'shim' );
}
function media_handle_sideload( $file, $parent = 0, $desc = null, $data = array() ) {
	global $shim;
	if ( ! is_file( $file['tmp_name'] ) || in_array( 'nomedia', $GLOBALS['argv'], true ) || false !== strpos( $file['name'], 'unlucky' ) ) {
		return new WP_Error( 'upload_error', 'The uploaded file could not be moved.' );
	}
	$bytes = filesize( $file['tmp_name'] );
	unlink( $file['tmp_name'] ); // WordPress moves the temporary file into its uploads
	$id                         = max( array_merge( array( 100 ), array_map( 'intval', array_keys( $shim['db']['posts'] ) ) ) ) + 1;
	$shim['db']['posts'][ $id ] = array(
		'type'   => 'attachment',
		'status' => 'inherit',
		'title'  => (string) ( $data['post_title'] ?? pathinfo( $file['name'], PATHINFO_FILENAME ) ),
		'parent' => (int) $parent,
		'author' => get_current_user_id(),
		'url'    => '/wp-content/uploads/2027/02/' . sanitize_file_name( $file['name'] ),
		'bytes'  => (int) $bytes,
	);
	return $id;
}
function wp_delete_attachment( $id, $force = false ) {
	global $shim;
	if ( 'attachment' !== ( $shim['db']['posts'][ $id ]['type'] ?? '' ) ) {
		return false;
	}
	unset( $shim['db']['posts'][ $id ], $shim['db']['meta'][ $id ] );
	return true;
}
function wp_max_upload_size() {
	return 64 * MB_IN_BYTES;
}
// A file in the media library: its address, or false when there is no such file.
// The site's icon, as WordPress works it out and prints it (wp-includes/general-template.php): the icon chosen in
// WP Admin (the option site_icon names its attachment), then whatever a filter answers.
function wp_get_attachment_image_url( $id, $size = 'thumbnail' ) {
	return wp_get_attachment_url( $id );
}
function get_site_icon_url( $size = 512, $url = '', $blog_id = 0 ) {
	$site_icon_id = (int) get_option( 'site_icon' );
	if ( $site_icon_id ) {
		$attachment_url = wp_get_attachment_image_url( $site_icon_id, $size >= 512 ? 'full' : array( $size, $size ) );
		if ( $attachment_url ) {
			$url = $attachment_url;
		}
	}
	return apply_filters( 'get_site_icon_url', $url, $size, $blog_id );
}
function has_site_icon( $blog_id = 0 ) {
	return (bool) get_site_icon_url( 512, '', $blog_id );
}
function wp_site_icon() {
	if ( ! has_site_icon() ) {
		return;
	}
	$icon_32 = get_site_icon_url( 32 );
	if ( $icon_32 ) {
		echo '<link rel="icon" href="' . esc_url( $icon_32 ) . '" sizes="32x32" />' . "\n";
	}
	$icon_192 = get_site_icon_url( 192 );
	if ( $icon_192 ) {
		echo '<link rel="icon" href="' . esc_url( $icon_192 ) . '" sizes="192x192" />' . "\n";
	}
	$icon_180 = get_site_icon_url( 180 );
	if ( $icon_180 ) {
		echo '<link rel="apple-touch-icon" href="' . esc_url( $icon_180 ) . '" />' . "\n";
	}
	$icon_270 = get_site_icon_url( 270 );
	if ( $icon_270 ) {
		echo '<meta name="msapplication-TileImage" content="' . esc_url( $icon_270 ) . '" />' . "\n";
	}
}
function wp_get_attachment_url( $id ) {
	global $shim;
	$post = $shim['db']['posts'][ $id ] ?? null;
	return ( $post && 'attachment' === $post['type'] ) ? $post['url'] : false;
}
function maybe_serialize( $value ) {
	return ( is_array( $value ) || is_object( $value ) ) ? serialize( $value ) : $value;
}
function maybe_unserialize( $value ) {
	// As WordPress: text that is a saved list is read back into the list; anything else stays as it is.
	if ( is_string( $value ) && preg_match( '/^a:\d+:\{.*\}$/s', trim( $value ) ) ) {
		$read = @unserialize( trim( $value ), array( 'allowed_classes' => false ) ); // phpcs:ignore
		return false === $read ? $value : $read;
	}
	return $value;
}
// WordPress's steps for making a post's text ready. The lessons the tests use are saved as finished HTML, so
// each step hands the text on as it is; the last marks the text, so a test can see that the steps were taken.
function has_blocks( $text ) {
	return false !== strpos( $text, '<!-- wp:' );
}
function do_blocks( $text ) {
	return preg_replace( '/<!--\s*\/?wp:[^>]*-->/', '', $text );
}
function wpautop( $text ) {
	return $text;
}
function wptexturize( $text ) {
	return $text;
}
function shortcode_unautop( $text ) {
	return $text;
}
function do_shortcode( $text ) {
	return $text;
}
function wp_filter_content_tags( $text ) {
	return str_replace( '<img ', '<img loading="lazy" ', $text );
}
// The record the address stands for: a step of a course (slug=step:<number>), or nothing the stand-in keeps.
function get_queried_object_id() {
	global $shim;
	return 0 === strpos( (string) $shim['slug'], 'step:' ) ? (int) substr( $shim['slug'], 5 ) : 0;
}
function get_queried_object() {
	return get_queried_object_id() ? get_post( get_queried_object_id() ) : null;
}
// Tutor LMS's lists (slug=list:courses, slug=list:course-category) and a person's page (slug=author:thabo).
function is_post_type_archive( $types = '' ) {
	global $shim;
	return 0 === strpos( (string) $shim['slug'], 'list:' ) && in_array( substr( $shim['slug'], 5 ), array_intersect( (array) $types, array( 'courses' ) ), true );
}
function is_tax( $taxes = '' ) {
	global $shim;
	return 0 === strpos( (string) $shim['slug'], 'list:' ) && 'courses' !== substr( $shim['slug'], 5 ) && in_array( substr( $shim['slug'], 5 ), (array) $taxes, true );
}
function is_author() {
	global $shim;
	return 0 === strpos( (string) $shim['slug'], 'author:' );
}
function trailingslashit( $text ) {
	return rtrim( $text, '/' ) . '/';
}
function is_singular( $types = '' ) {
	$id = get_queried_object_id();
	return $id && ( '' === $types || in_array( get_post_type( $id ), (array) $types, true ) );
}
// The moment the stand-in takes as now, in seconds: the one given with now=, else the real one.
function shim_time() {
	global $shim;
	return null !== $shim['now'] ? ( new DateTimeImmutable( $shim['now'], new DateTimeZone( 'Africa/Johannesburg' ) ) )->getTimestamp() : time();
}
// Something kept for a while. It is gone once its time is up, by the stand-in's clock.
function get_transient( $key ) {
	global $shim;
	if ( isset( $shim['db']['transient_until'][ $key ] ) && $shim['db']['transient_until'][ $key ] <= shim_time() ) {
		unset( $shim['db']['transients'][ $key ], $shim['db']['transient_until'][ $key ] );
	}
	return $shim['db']['transients'][ $key ] ?? false;
}
function set_transient( $key, $value, $seconds = 0 ) {
	global $shim;
	$shim['db']['transients'][ $key ] = $value;
	unset( $shim['db']['transient_until'][ $key ] );
	if ( $seconds > 0 ) {
		$shim['db']['transient_until'][ $key ] = shim_time() + (int) $seconds;
	}
	return true;
}
function delete_transient( $key ) {
	global $shim;
	unset( $shim['db']['transients'][ $key ], $shim['db']['transient_until'][ $key ] );
	return true;
}
function wp_hash( $data ) {
	return md5( 'shim' . $data );
}
function wp_salt() {
	return 'shim-salt';
}
function is_email( $email ) {
	return (bool) preg_match( '/^[A-Za-z0-9._%+\-]+@[A-Za-z0-9\-]+(\.[A-Za-z0-9\-]+)+$/', (string) $email );
}
function sanitize_email( $email ) {
	$email = preg_replace( '/[^A-Za-z0-9._%+\-@]/', '', (string) $email );
	return is_email( $email ) ? $email : '';
}
function sanitize_textarea_field( $text ) {
	return trim( preg_replace( '/[ \t]+/', ' ', strip_tags( (string) $text ) ) );
}
function esc_textarea( $text ) {
	return htmlspecialchars( (string) $text, ENT_QUOTES );
}
// As WordPress does: the wp_mail filter may change any part, and the sender's name is WordPress's unless a filter
// names another. What was sent is kept in the site's "mail", with the sender's name as "from".
function wp_mail( $to, $subject, $message, $headers = '' ) {
	global $shim;
	if ( $shim['maildown'] ) {
		return false;
	}
	$atts = apply_filters( 'wp_mail', array( 'to' => $to, 'subject' => $subject, 'message' => $message, 'headers' => $headers, 'attachments' => array() ) );
	// A designed email goes with a plain text copy, which the plugin hands to WordPress's mailer (inc/mail-design.php):
	// kept here as 'alt'.
	$mailer          = new stdClass();
	$mailer->AltBody = '';
	do_action( 'phpmailer_init', $mailer );
	$shim['db']['mail'][] = array( 'to' => (array) $atts['to'], 'subject' => $atts['subject'], 'message' => $atts['message'], 'alt' => (string) $mailer->AltBody, 'headers' => (array) $atts['headers'], 'from' => apply_filters( 'wp_mail_from_name', 'WordPress' ) );
	return true;
}
// WordPress's notice to a person whose password or email changed (wp_update_user()): its own text, through the
// filter, then its words in ### filled in (the site's admin address among them) and the site's name put in the subject.
function shim_account_notice( $kind, $user, $userdata ) {
	$words = 'password' === $kind ? 'password was changed' : 'email address on ###SITENAME### was changed to ###NEW_EMAIL###';
	$email = array(
		'to'      => $user['user_email'],
		'subject' => 'password' === $kind ? '[%s] Password Changed' : '[%s] Email Changed',
		'message' => "Hi ###USERNAME###,\n\nThis notice confirms that your $words.\n\nIf you did not change it, please contact the Site Administrator at\n###ADMIN_EMAIL###\n\nThis email has been sent to ###EMAIL###\n\nRegards,\nAll at ###SITENAME###\n###SITEURL###",
		'headers' => '',
	);
	$email = apply_filters( 'password' === $kind ? 'password_change_email' : 'email_change_email', $email, $user, $userdata );
	$fill  = array(
		'###USERNAME###'    => $user['user_login'],
		'###ADMIN_EMAIL###' => get_option( 'admin_email' ),
		'###NEW_EMAIL###'   => $userdata['user_email'],
		'###EMAIL###'       => $user['user_email'],
		'###SITENAME###'    => 'ScienceXperts eTutoring',
		'###SITEURL###'     => 'https://sciencexperts.test',
	);
	foreach ( $fill as $from => $to ) {
		$email['message'] = str_replace( $from, $to, $email['message'] );
	}
	wp_mail( $email['to'], sprintf( $email['subject'], 'ScienceXperts eTutoring' ), $email['message'], $email['headers'] );
}
// One such notice for the learner (number 21) with the first name and new email given, for ask=: the email sent.
function shim_account_notice_for( $kind, $first, $new_email ) {
	global $shim;
	$user = shim_people()[21];
	shim_account_notice( $kind, $user, array_merge( $user, array( 'first_name' => $first, 'user_email' => $new_email ) ) );
	return end( $shim['db']['mail'] );
}
// An account's screen in WP Admin sent by staff, as WordPress saves it (edit_user()): the problems first, and only
// when there are none, the account saved (its role, when one was sent and the person saving may choose roles) and
// then profile_update. For ask=: the problem's words, or ''. shim_user_screen_save:0 is Add New User: the new account
// is made as number 42 (user_register).
function shim_user_screen_save( $id ) {
	global $shim;
	$errors = new WP_Error();
	$user   = $id ? get_userdata( $id ) : (object) array( 'ID' => 0 );
	do_action( 'user_profile_update_errors', $errors, (bool) $id, $user );
	if ( $errors->has_errors() ) {
		return $errors->get_error_message();
	}
	$new = ! $id;
	if ( $new ) {
		$id = 42;
		$shim['db']['users'][ $id ] = array( 'user_email' => (string) ( $_POST['email'] ?? 'new@example.com' ), 'display_name' => 'A New Account' );
	}
	if ( isset( $_POST['role'] ) && current_user_can( 'promote_users' ) ) {
		( new WP_User( $id ) )->set_role( (string) $_POST['role'] );
	}
	do_action( $new ? 'user_register' : 'profile_update', $id );
	return '';
}
// The last email sent in this visit, for ask= (wp_mail() itself answers only true or false).
function shim_last_mail() {
	global $shim;
	return $shim['db']['mail'] ? end( $shim['db']['mail'] ) : null;
}
// --- what locked files call: the kind a file really is, the uploads folder, and staff opening a file ---
function wp_check_filetype_and_ext( $file, $filename, $mimes ) {
	$ext   = strtolower( pathinfo( $filename, PATHINFO_EXTENSION ) );
	$start = (string) file_get_contents( $file, false, null, 0, 8 );
	$real  = 0 === strpos( $start, '%PDF-' ) ? 'application/pdf' : ( 0 === strpos( $start, "\xFF\xD8\xFF" ) ? 'image/jpeg' : ( 0 === strpos( $start, "\x89PNG" ) ? 'image/png' : ( 0 === strpos( $start, "PK\x03\x04" ) ? 'application/zip' : 'text/html' ) ) );
	foreach ( $mimes as $endings => $mime ) {
		// As WordPress: a file that reads as a plain zip passes for any "application/" kind its ending names
		// (a Word document is a zip inside); any other file must be exactly the kind its ending names.
		if ( in_array( $ext, explode( '|', $endings ), true ) && ( $mime === $real || ( 'application/zip' === $real && 0 === strpos( $mime, 'application/' ) ) ) ) {
			return array( 'ext' => $ext, 'type' => $mime, 'proper_filename' => false );
		}
	}
	return array( 'ext' => false, 'type' => false, 'proper_filename' => false );
}
// --- WordPress's picture tools, done here with PHP's own image library (GD) ---
// format=webp: the site turns the JPEGs it saves into WebP (WordPress's image_editor_output_format), unless a
// filter says otherwise. imagesave=down: saving a picture fails.
function wp_getimagesize( $file ) {
	return @getimagesize( $file ); // phpcs:ignore -- a file that is not a picture gives false, as in WordPress.
}
function get_temp_dir() {
	global $shim;
	$dir = dirname( $shim['dbfile'] ?: $shim['out'] ) . '/tmp/';
	if ( ! is_dir( $dir ) ) {
		mkdir( $dir, 0777, true );
	}
	return $dir;
}
function wp_get_image_editor( $file ) {
	$editor = new Shim_Image_Editor( $file );
	$loaded = $editor->load();
	return is_wp_error( $loaded ) ? $loaded : $editor;
}
class Shim_Image_Editor {
	private $file;
	private $img;
	private $quality = 82;
	public function __construct( $file ) {
		$this->file = $file;
	}
	public function load() {
		$data = (string) file_get_contents( $this->file );
		$img  = '' !== $data ? @imagecreatefromstring( $data ) : false; // phpcs:ignore -- false for a file that is not a picture.
		if ( ! $img ) {
			return new WP_Error( 'invalid_image', 'File is not an image.' );
		}
		$this->img = $img;
		return true;
	}
	public function maybe_exif_rotate() {
		$GLOBALS['shim']['db']['pictures'][] = 'turned the right way up: ' . basename( $this->file );
		return false;
	}
	public function get_size() {
		return array( 'width' => imagesx( $this->img ), 'height' => imagesy( $this->img ) );
	}
	public function crop( $x, $y, $w, $h, $to_w = null, $to_h = null ) {
		$to_w = $to_w ?: $w;
		$to_h = $to_h ?: $h;
		$made = imagecreatetruecolor( $to_w, $to_h );
		imagecopyresampled( $made, $this->img, 0, 0, $x, $y, $to_w, $to_h, $w, $h );
		$this->img = $made;
		return true;
	}
	public function set_quality( $quality ) {
		$this->quality = $quality;
		return true;
	}
	public function save( $file, $mime ) {
		$map  = apply_filters( 'image_editor_output_format', in_array( 'format=webp', $GLOBALS['argv'], true ) ? array( 'image/jpeg' => 'image/webp' ) : array(), $file, $mime );
		$mime = $map[ $mime ] ?? $mime;
		if ( in_array( 'imagesave=down', $GLOBALS['argv'], true ) ) {
			return new WP_Error( 'image_save_error', 'Image Editor Save Failed' );
		}
		if ( 'image/webp' === $mime ) {
			$file = preg_replace( '/\.jpg$/', '.webp', $file );
			imagewebp( $this->img, $file, $this->quality );
		} else {
			imagejpeg( $this->img, $file, $this->quality );
		}
		$GLOBALS['shim']['db']['pictures'][] = 'saved ' . imagesx( $this->img ) . 'x' . imagesy( $this->img ) . ' ' . $mime;
		return array( 'path' => $file, 'file' => basename( $file ), 'width' => imagesx( $this->img ), 'height' => imagesy( $this->img ), 'mime-type' => $mime, 'filesize' => filesize( $file ) );
	}
}
function wp_upload_dir() {
	global $shim;
	$base = dirname( $shim['dbfile'] ?: $shim['out'] ) . '/uploads';
	return array( 'basedir' => $base, 'baseurl' => 'https://sciencexperts.test/wp-content/uploads' );
}
function wp_mkdir_p( $dir ) {
	// As WordPress does: something else under that name means no folder, without a notice.
	return file_exists( $dir ) ? is_dir( $dir ) : mkdir( $dir, 0777, true );
}
// Deleting a record for good: what hangs on "before_delete_post" runs first, then the record and its details go.
function wp_delete_post( $id, $force = false ) {
	global $shim;
	do_action( 'before_delete_post', (int) $id );
	unset( $shim['db']['posts'][ $id ], $shim['db']['meta'][ $id ] );
	return true;
}
function wp_delete_file( $file ) {
	return is_file( $file ) && unlink( $file );
}
function wp_cache_delete() {
	return true;
}
function wp_nonce_url( $url, $action ) {
	return $url . '&_wpnonce=' . md5( 'shim-nonce' . $action );
}
function wp_nonce_field( $action, $name = '_wpnonce' ) {
	echo '<input type="hidden" name="' . $name . '" value="' . md5( 'shim-nonce' . $action ) . '">';
}
function wp_create_nonce( $action ) {
	return md5( 'shim-nonce' . $action );
}
function wp_verify_nonce( $nonce, $action ) {
	return md5( 'shim-nonce' . $action ) === $nonce ? 1 : false;
}
function check_ajax_referer( $action, $name = '_wpnonce', $stop = true ) {
	$right = ( $_POST[ $name ] ?? $_GET[ $name ] ?? '' ) === md5( 'shim-nonce' . $action );
	if ( ! $right && $stop ) {
		wp_die( '-1' );
	}
	return $right ? 1 : false;
}
function check_admin_referer( $action ) {
	if ( ( $_POST['_wpnonce'] ?? $_GET['_wpnonce'] ?? '' ) !== md5( 'shim-nonce' . $action ) ) {
		wp_die( 'The link you followed has expired.' );
	}
	return 1;
}
function wp_die( $message = '', $title = '', $args = array() ) {
	global $shim;
	// As in WordPress, whoever answers the stop can be changed (wp_die_handler); the stand-in's own answer follows.
	static $inside = false;
	if ( ! $inside && ! empty( $shim['filters']['wp_die_handler'] ) ) {
		$inside  = true;
		$handler = 'wp_die';
		foreach ( $shim['filters']['wp_die_handler'] as $fn ) {
			$handler = $fn( $handler );
		}
		// A handler may draw a page of its own and stop there: that page is then the answer.
		ob_start(
			function ( $drawn, $phase ) {
				global $shim;
				if ( ! ( $phase & PHP_OUTPUT_HANDLER_CLEAN ) && '' !== $drawn ) {
					file_put_contents( $shim['out'], $drawn );
					fwrite( STDERR, 'a page drawn in place of the stop, notices: ' . ( $GLOBALS['shim_notices'] ?? 0 ) . "\n" );
				}
				return '';
			}
		);
		$handler( $message, $title, $args );
		ob_end_clean();
	}
	$shim['died'] = true;
	file_put_contents( $shim['out'], 'DIED ' . $message . "\n" );
	fwrite( STDERR, 'stopped: ' . $message . ', notices: ' . ( $GLOBALS['shim_notices'] ?? 0 ) . "\n" );
	exit( empty( $GLOBALS['shim_notices'] ) ? 0 : 1 );
}
function wp_next_scheduled( $hook, $args = array() ) {
	global $shim;
	foreach ( $shim['db']['cron'] as $job ) {
		if ( $job['hook'] === $hook && $job['args'] === $args ) {
			return $job['in'];
		}
	}
	return false;
}
function wp_schedule_single_event( $when, $hook, $args = array() ) {
	global $shim;
	$shim['db']['cron'][] = array( 'hook' => $hook, 'args' => $args, 'in' => $when - time() );
	return true;
}
// A job that comes round again and again (the hourly run of the monthly payments): noted once, with how often.
function wp_schedule_event( $when, $how_often, $hook, $args = array() ) {
	global $shim;
	$shim['db']['cron'][] = array( 'hook' => $hook, 'args' => $args, 'in' => $when - time(), 'every' => $how_often );
	return true;
}
// The card a payment on Paystack's page was paid with, as Paystack describes it (the card= option), or null for
// a payment that was not made by card.
function shim_paystack_card() {
	global $shim;
	$parts = explode( ':', $shim['card'] );
	if ( 'bank' === $parts[0] ) {
		return array( 'authorization_code' => 'AUTH_shimbank', 'channel' => 'bank', 'reusable' => false );
	}
	$last4 = (string) ( $parts[1] ?? '4521' );
	return array( 'authorization_code' => 'AUTH_shim' . $last4, 'bin' => '408408', 'last4' => $last4, 'exp_month' => '09', 'exp_year' => '2028', 'channel' => 'card', 'card_type' => $parts[0] . ' ', 'bank' => 'TEST BANK', 'country_code' => 'ZA', 'brand' => $parts[0], 'reusable' => 'once' !== ( $parts[2] ?? '' ) );
}
// The moment Paystack says a package's payment was paid: the stand-in's now, as Paystack writes it (in GMT).
function shim_paystack_paid_at() {
	global $shim;
	return null !== $shim['now'] ? gmdate( 'Y-m-d\\TH:i:s.000\\Z', shim_time() ) : '2026-12-10T09:15:00.000Z';
}
// A stand-in for Paystack. It remembers the amount each payment was started for and answers as the paystack= option says.
// A saved card that is charged is answered as the charge= option says, and that answer stays the payment's: asked
// again later, Paystack says the same.
function wp_remote_request( $url, $args ) {
	global $shim;
	$mode = $shim['paystack'];
	$body = isset( $args['body'] ) ? json_decode( $args['body'], true ) : null;
	$shim['db']['http'][] = array(
		'method' => $args['method'],
		'url'    => $url,
		'key'    => ( $args['headers']['Authorization'] ?? '' ) === 'Bearer ' . ( $shim['options']['sxp_paystack_secret'] ?? 'none' ) ? 'sent' : 'missing',
		'body'   => $body,
	);
	if ( 'down' === $mode ) {
		return new WP_Error( 'http_request_failed', 'The connection timed out.' );
	}
	if ( 'refused' === $mode ) {
		return array( 'code' => 401, 'body' => '{"status":false,"message":"Invalid key"}' );
	}
	// A saved card is charged. Paystack takes one payment for a reference: a second call with the same one is turned down.
	if ( 'https://api.paystack.co/transaction/charge_authorization' === $url ) {
		$how       = $shim['charge'];
		$reference = (string) $body['reference'];
		if ( isset( $shim['db']['paid'][ $reference ] ) ) {
			return array( 'code' => 400, 'body' => '{"status":false,"message":"Duplicate Transaction Reference"}' );
		}
		if ( 'down' === $how ) {
			return new WP_Error( 'http_request_failed', 'The connection timed out.' );
		}
		if ( 'refused' === $how || 0 !== strpos( (string) $body['authorization_code'], 'AUTH_shim' ) || 'ZAR' !== ( $body['currency'] ?? '' ) ) {
			return array( 'code' => 400, 'body' => '{"status":false,"message":"Invalid authorization code"}' );
		}
		$status = array( 'success' => 'success', 'lost' => 'success', 'silent' => 'success', 'failed' => 'failed', 'pending' => 'ongoing', 'paused' => 'send_otp' )[ $how ] ?? 'failed';
		$data   = array(
			'status'           => $status,
			'reference'        => $reference,
			'amount'           => (int) $body['amount'],
			'currency'         => 'ZAR',
			'paid_at'          => 'success' === $status ? shim_paystack_paid_at() : null,
			'gateway_response' => array( 'success' => 'Approved', 'failed' => 'Insufficient Funds', 'ongoing' => 'Pending', 'send_otp' => 'Charge attempted' )[ $status ],
			'authorization'    => array( 'authorization_code' => $body['authorization_code'], 'last4' => substr( $body['authorization_code'], 9 ), 'exp_month' => '09', 'exp_year' => '2028', 'channel' => 'card', 'card_type' => 'visa ', 'brand' => 'visa', 'reusable' => true ),
			'customer'         => array( 'email' => $body['email'] ),
		);
		if ( 'paused' === $how ) {
			$data['paused'] = true;
		}
		$shim['db']['paid'][ $reference ]    = (int) $body['amount'];
		$shim['db']['settled'][ $reference ] = $data;
		if ( 'lost' === $how || 'silent' === $how ) {
			return new WP_Error( 'http_request_failed', 'The connection timed out.' );
		}
		return array( 'code' => 200, 'body' => json_encode( array( 'status' => true, 'message' => 'Charge attempted', 'data' => $data ) ) );
	}
	if ( 'https://api.paystack.co/refund' === $url ) {
		if ( 'down' === $shim['refund'] || ! isset( $shim['db']['paid'][ (string) ( $body['transaction'] ?? '' ) ] ) ) {
			return 'down' === $shim['refund'] ? new WP_Error( 'http_request_failed', 'The connection timed out.' ) : array( 'code' => 404, 'body' => '{"status":false,"message":"Transaction not found"}' );
		}
		$shim['db']['refunds'][] = (string) $body['transaction'];
		return array( 'code' => 200, 'body' => json_encode( array( 'status' => true, 'message' => 'Refund has been queued for processing', 'data' => array( 'status' => 'pending', 'transaction' => array( 'reference' => $body['transaction'] ) ) ) ) );
	}
	if ( false !== strpos( $url, 'https://api.paystack.co/transaction/initialize' ) ) {
		$shim['db']['paid'][ $body['reference'] ]  = $body['amount'];
		$shim['db']['payer'][ $body['reference'] ] = (string) ( $body['email'] ?? '' );
		$page = 'evil' === $mode ? 'https://paystack.com.example.org/pay/abc' : 'https://checkout.paystack.com/shim' . count( $shim['db']['paid'] );
		return array( 'code' => 200, 'body' => json_encode( array( 'status' => true, 'message' => 'Authorization URL created', 'data' => array( 'authorization_url' => $page, 'access_code' => 'shim', 'reference' => $body['reference'] ) ) ) );
	}
	if ( preg_match( '#^https://api\.paystack\.co/transaction/verify/(.+)$#', $url, $m ) ) {
		$reference = rawurldecode( $m[1] );
		if ( ! isset( $shim['db']['paid'][ $reference ] ) ) {
			return array( 'code' => 400, 'body' => '{"status":false,"message":"Transaction reference not found"}' );
		}
		// A saved card's charge keeps the answer it was given. A payment still being worked on by the bank is settled
		// by the next question, as the charge= option of that visit says (pending stays pending).
		if ( isset( $shim['db']['settled'][ $reference ] ) ) {
			if ( 'silent' === $shim['charge'] ) {
				return new WP_Error( 'http_request_failed', 'The connection timed out.' );
			}
			$data = $shim['db']['settled'][ $reference ];
			if ( 'ongoing' === $data['status'] && in_array( $shim['charge'], array( 'success', 'failed' ), true ) && in_array( 'settle', $GLOBALS['argv'], true ) ) {
				$data['status']                      = $shim['charge'];
				$data['paid_at']                     = 'success' === $shim['charge'] ? shim_paystack_paid_at() : null;
				$data['gateway_response']            = 'success' === $shim['charge'] ? 'Approved' : 'Declined';
				$shim['db']['settled'][ $reference ] = $data;
			}
			return array( 'code' => 200, 'body' => json_encode( array( 'status' => true, 'message' => 'Verification successful', 'data' => $data ) ) );
		}
		$data = array( 'status' => 'success', 'reference' => $reference, 'amount' => $shim['db']['paid'][ $reference ], 'currency' => 'ZAR', 'paid_at' => '2026-12-10T09:15:00.000Z' );
		// A package's payment made on Paystack's page: the card it was paid with comes back with it.
		if ( 0 === strpos( $reference, 'sxp-pay-' ) ) {
			$data['paid_at']          = shim_paystack_paid_at();
			$data['gateway_response'] = 'Successful';
			$data['authorization']    = shim_paystack_card();
			$data['customer']         = array( 'email' => (string) ( $shim['db']['payer'][ $reference ] ?? '' ) );
		}
		if ( in_array( $mode, array( 'failed', 'abandoned', 'ongoing' ), true ) ) {
			$data['status']  = $mode;
			$data['paid_at'] = null;
		} elseif ( 'short' === $mode ) {
			$data['amount'] = (int) ( $data['amount'] / 2 );
		} elseif ( 'usd' === $mode ) {
			$data['currency'] = 'USD';
		} elseif ( 'wrongref' === $mode ) {
			$data['reference'] = 'someone-elses-payment';
		} elseif ( ( 'first' === $mode && array_key_first( $shim['db']['paid'] ) !== $reference ) || ( 'last' === $mode && array_key_last( $shim['db']['paid'] ) !== $reference ) ) {
			// only the first payment that was started got paid and the later tries were left, or the other way round
			$data['status']  = 'abandoned';
			$data['paid_at'] = null;
		}
		if ( 'success' !== $data['status'] ) {
			unset( $data['authorization'] );
		}
		return array( 'code' => 200, 'body' => json_encode( array( 'status' => true, 'message' => 'Verification successful', 'data' => $data ) ) );
	}
	return array( 'code' => 404, 'body' => '{"status":false}' );
}
function wp_remote_retrieve_response_code( $response ) {
	return $response['code'];
}
function wp_remote_retrieve_body( $response ) {
	return $response['body'];
}
// Sends the visitor to an address without checking it is on this site (the plugin uses it for Paystack's page only).
function wp_redirect( $url ) {
	global $shim;
	file_put_contents( $shim['out'], 'REDIRECT ' . $url . "\n" );
	fwrite( STDERR, 'redirect -> ' . $url . ', notices: ' . ( $GLOBALS['shim_notices'] ?? 0 ) . "\n" );
	exit( empty( $GLOBALS['shim_notices'] ) ? 0 : 1 );
}
// A choice in a list, marked as the one chosen.
function selected( $chosen, $current = true, $display = true ) {
	$mark = (string) $chosen === (string) $current ? " selected='selected'" : '';
	if ( $display ) {
		echo $mark;
	}
	return $mark;
}
function wp_json_encode( $value, $flags = 0 ) {
	return json_encode( $value, $flags );
}
function submit_button( $text = 'Save Changes' ) {
	echo '<p class="submit"><input type="submit" name="submit" id="submit" class="button button-primary" value="' . esc_attr( $text ) . '"></p>';
}
// An answer for a page's script in place of a page: the out file holds one line, JSON and the answer.
function wp_send_json( $value ) {
	global $shim;
	file_put_contents( $shim['out'], 'JSON ' . json_encode( $value ) . "\n" );
	fwrite( STDERR, 'json answer, notices: ' . ( $GLOBALS['shim_notices'] ?? 0 ) . "\n" );
	exit( empty( $GLOBALS['shim_notices'] ) ? 0 : 1 );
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
// As WordPress does: the values are added as they are given, so the caller encodes any that need it. One name and
// its value can be given in place of a list.
function add_query_arg( $args, $url, $to = null ) {
	if ( ! is_array( $args ) ) {
		list( $args, $url ) = array( array( $args => $url ), $to );
	}
	$pairs = array();
	foreach ( $args as $name => $value ) {
		$pairs[] = $name . '=' . $value;
	}
	return $url . ( strpos( $url, '?' ) === false ? '?' : '&' ) . implode( '&', $pairs );
}
function is_admin() {
	global $shim;
	return ! empty( $shim['in_admin'] );
}
// The list of registrations as WP Admin draws it (admin-page=shim_registration_list): the links above the list,
// then a row for each registration with the columns the plugin fills in. get=sxp_mark:first narrows the list the
// way the plugin asks WordPress to, through pre_get_posts.
class Shim_List_Query {
	public $asked = array( 'post_type' => 'sxp_registration' );
	public function is_main_query() {
		return true;
	}
	public function get( $name ) {
		return $this->asked[ $name ] ?? '';
	}
	public function set( $name, $value ) {
		$this->asked[ $name ] = $value;
	}
}
function shim_registration_list() {
	global $shim;
	$shim['in_admin'] = true;
	$views            = array();
	foreach ( $shim['filters']['views_edit-sxp_registration'] ?? array() as $fn ) {
		$views = $fn( $views );
	}
	echo '<ul class="subsubsub">';
	foreach ( $views as $key => $link ) {
		echo '<li class="' . $key . '">' . $link . '</li>';
	}
	echo "</ul>\n";
	$query = new Shim_List_Query();
	do_action( 'pre_get_posts', $query );
	$columns = array( 'cb' => '' );
	foreach ( $shim['filters']['manage_sxp_registration_posts_columns'] ?? array() as $fn ) {
		$columns = $fn( $columns );
	}
	$rows = get_posts(
		array(
			'post_type'      => 'sxp_registration',
			'post_status'    => 'private',
			'meta_query'     => $query->asked['meta_query'] ?? array(),
			'posts_per_page' => -1,
			'fields'         => 'ids',
		)
	);
	echo "<table>\n";
	foreach ( $rows as $id ) {
		echo '<tr data-id="' . (int) $id . '">';
		foreach ( array_keys( $columns ) as $column ) {
			if ( 'cb' === $column || 'date' === $column ) {
				continue;
			}
			echo '<td class="' . $column . '">';
			if ( 'title' === $column ) {
				echo htmlspecialchars( $shim['db']['posts'][ $id ]['title'] ?? '' );
			} else {
				do_action( 'manage_sxp_registration_posts_custom_column', $column, $id );
			}
			echo '</td>';
		}
		echo "</tr>\n";
	}
	echo "</table>\n";
}
// The screen of WP Admin being drawn, when the stand-in draws one (the list of resources); otherwise none.
function get_current_screen() {
	global $shim;
	return $shim['screen'] ?? null;
}
// What the person logged in may do with resources, as WordPress would answer (admin-page=shim_resource_rights):
// the rights that are not about one resource, then for each resource whether they may change it and bin it.
function shim_resource_rights() {
	global $shim;
	$rights = array();
	foreach ( array( 'edit_sxp_resources', 'publish_sxp_resources', 'edit_published_sxp_resources', 'delete_sxp_resources', 'delete_published_sxp_resources', 'edit_others_sxp_resources', 'delete_others_sxp_resources', 'read_private_sxp_resources', 'edit_private_sxp_resources', 'delete_private_sxp_resources', 'manage_options', 'edit_users' ) as $right ) {
		$rights[ $right ] = current_user_can( $right );
	}
	$each = array();
	foreach ( $shim['db']['posts'] as $id => $post ) {
		if ( 'sxp_resource' === $post['type'] ) {
			$each[ $id ] = array( 'edit' => current_user_can( 'edit_post', (int) $id ), 'delete' => current_user_can( 'delete_post', (int) $id ) );
		}
	}
	echo '<script type="application/json" id="rights">' . json_encode( array( 'rights' => $rights, 'each' => $each, 'reach' => sxp_resource_reach( get_current_user_id() ), 'courses' => sxp_resource_course_keys( get_current_user_id() ) ) ) . '</script>';
}
// The list of resources as WP Admin draws it for the person logged in (admin-page=shim_resource_list): what is said
// above the list, WordPress's links above it (All, Published) as the plugin leaves them, then a row for each resource
// the list holds, with the columns the plugin fills in. The plugin narrows the list through pre_get_posts.
function shim_resource_list() {
	global $shim;
	$shim['in_admin'] = true;
	$shim['screen']   = (object) array( 'post_type' => 'sxp_resource', 'base' => 'edit' );
	echo '<div id="notices">';
	do_action( 'admin_notices' );
	echo "</div>\n";
	$views = array( 'all' => 'All', 'publish' => 'Published' );
	foreach ( $shim['filters']['views_edit-sxp_resource'] ?? array() as $fn ) {
		$views = $fn( $views );
	}
	echo '<ul class="subsubsub">';
	foreach ( $views as $key => $link ) {
		echo '<li class="' . $key . '">' . $link . '</li>';
	}
	echo "</ul>\n";
	$query        = new Shim_List_Query();
	$query->asked = array( 'post_type' => 'sxp_resource' );
	do_action( 'pre_get_posts', $query );
	$ask = array(
		'post_type'      => 'sxp_resource',
		'post_status'    => array( 'publish', 'draft', 'future', 'pending', 'private' ),
		'posts_per_page' => -1,
		'order'          => 'ASC',
		'fields'         => 'ids',
	);
	if ( isset( $query->asked['author'] ) ) {
		$ask['author'] = $query->asked['author'];
	}
	$columns = array( 'cb' => '' );
	foreach ( $shim['filters']['manage_sxp_resource_posts_columns'] ?? array() as $fn ) {
		$columns = $fn( $columns );
	}
	echo "<table>\n";
	foreach ( get_posts( $ask ) as $id ) {
		echo '<tr data-id="' . (int) $id . '" data-edit="' . ( current_user_can( 'edit_post', $id ) ? 'yes' : 'no' ) . '">';
		foreach ( array_keys( $columns ) as $column ) {
			if ( 'cb' === $column || 'date' === $column ) {
				continue;
			}
			echo '<td class="' . $column . '">';
			if ( 'title' === $column ) {
				echo htmlspecialchars( $shim['db']['posts'][ $id ]['title'] ?? '' );
			} else {
				do_action( 'manage_sxp_resource_posts_custom_column', $column, $id );
			}
			echo '</td>';
		}
		echo "</tr>\n";
	}
	echo "</table>\n";
}
// The list of subscriptions or of package payments as WP Admin draws it (admin-page=shim_sub_list,
// admin-page=shim_payment_list): the headings of the columns, then a row for each record with the columns the
// plugin fills in. A record's name goes through the_title, as WordPress's own list does.
function shim_plain_list( $type ) {
	global $shim;
	$shim['in_admin'] = true;
	$columns          = array( 'cb' => '' );
	foreach ( $shim['filters'][ 'manage_' . $type . '_posts_columns' ] ?? array() as $fn ) {
		$columns = $fn( $columns );
	}
	unset( $columns['cb'], $columns['date'] );
	echo '<table><tr><th>' . implode( '</th><th>', array_map( 'htmlspecialchars', $columns ) ) . "</th></tr>\n";
	$rows = get_posts(
		array(
			'post_type'      => $type,
			'post_status'    => 'private',
			'posts_per_page' => -1,
			'order'          => 'ASC',
			'fields'         => 'ids',
		)
	);
	foreach ( $rows as $id ) {
		echo '<tr data-id="' . (int) $id . '">';
		foreach ( array_keys( $columns ) as $column ) {
			echo '<td class="' . $column . '">';
			if ( 'title' === $column ) {
				echo apply_filters( 'the_title', htmlspecialchars( $shim['db']['posts'][ $id ]['title'] ?? '' ), (int) $id );
			} else {
				do_action( 'manage_' . $type . '_posts_custom_column', $column, $id );
			}
			echo '</td>';
		}
		echo "</tr>\n";
	}
	echo "</table>\n";
}
function shim_sub_list() {
	shim_plain_list( 'sxp_sub' );
}
function shim_payment_list() {
	shim_plain_list( 'sxp_payment' );
}
function get_edit_user_link( $id ) {
	return '/wp-admin/user-edit.php?user_id=' . (int) $id;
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
function wp_date( $format, $timestamp = null ) {
	$at = new DateTime( '@' . ( null === $timestamp ? time() : (int) $timestamp ) );
	$at->setTimezone( new DateTimeZone( 'Africa/Johannesburg' ) );
	return $at->format( $format );
}
// WordPress's toolbar shows when the visit asks for it (admin-bar) and the theme does not leave it out.
function shim_bar() {
	global $shim;
	return $shim['bar'] && apply_filters( 'show_admin_bar', true );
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
	if ( shim_bar() ) {
		$classes[] = 'logged-in admin-bar';
	}
	echo 'class="' . implode( ' ', $classes ) . '"';
}
function wp_head() {
	global $shim;
	do_action( 'after_setup_theme' );
	do_action( 'wp_enqueue_scripts' );
	// The tab's title, as WordPress puts it together: the page's own part (when a filter of the theme names one), then the site.
	$title = array( 'title' => '', 'site' => 'ScienceXperts eTutoring' );
	foreach ( $shim['filters']['document_title_parts'] ?? array() as $fn ) {
		$title = $fn( $title );
	}
	echo '<title>' . esc_html( implode( ' - ', array_filter( $title ) ) ) . "</title>\n";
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
	if ( shim_bar() ) {
		// What WordPress adds for a signed-in user: room for its toolbar, which is fixed above 600px and scrolls below.
		echo "<style>html{margin-top:32px!important}#wpadminbar{position:fixed;top:0;left:0;right:0;height:32px;background:#1d2327;z-index:99999}@media screen and (max-width:782px){html{margin-top:46px!important}#wpadminbar{height:46px}}@media screen and (max-width:600px){#wpadminbar{position:absolute}}</style>\n";
	}
	// What the theme itself adds to the head, after the styles (as WordPress orders them).
	do_action( 'wp_head' );
	// The site's icon, which WordPress prints last in the head.
	wp_site_icon();
}
function wp_body_open() {
	global $shim;
	if ( shim_bar() ) {
		echo '<div id="wpadminbar"></div>';
	}
}
function wp_footer() {
	global $shim;
	foreach ( $shim['scripts'] as $handle => $s ) {
		echo '<script id="' . $handle . '-js" src="' . $s[0] . '?ver=' . $s[1] . '"' . ( ( $s[2]['strategy'] ?? '' ) === 'defer' ? ' defer' : '' ) . "></script>\n";
	}
}
function get_header( $name = null, $args = array() ) {
	global $shim;
	require $shim['theme'] . '/header' . ( $name ? '-' . $name : '' ) . '.php';
}
function get_footer( $name = null, $args = array() ) {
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

// A scheduled job, run in place of a visit.
if ( $shim['cron'] ) {
	// What follows the colon is handed to the job: a number, or words (the login of someone who logs in).
	$shim_job  = explode( ':', $shim['cron'], 2 );
	$shim_hook = $shim_job[0];
	$shim_id   = (string) ( $shim_job[1] ?? '' );
	do_action( $shim_hook, preg_match( '/^-?\d*$/', $shim_id ) ? (int) $shim_id : $shim_id );
	file_put_contents( $shim['out'], "CRON $shim_hook\n" );
	exit( empty( $GLOBALS['shim_notices'] ) ? 0 : 1 );
}

// What is left in the lists WordPress makes for search engines, once the theme has had its say (ask=shim_sitemap).
function shim_sitemap() {
	$named = function ( $names ) {
		return array_combine( $names, array_map( function ( $name ) { return (object) array( 'name' => $name ); }, $names ) );
	};
	return array(
		'types'      => array_keys( apply_filters( 'wp_sitemaps_post_types', $named( array( 'post', 'page', 'courses', 'lesson', 'tutor_quiz', 'tutor_assignments' ) ) ) ),
		'taxonomies' => array_keys( apply_filters( 'wp_sitemaps_taxonomies', $named( array( 'category', 'post_tag', 'course-category', 'course-tag' ) ) ) ),
		'providers'  => array_values( array_filter( array( 'posts', 'taxonomies', 'users' ), function ( $name ) { return false !== apply_filters( 'wp_sitemaps_add_provider', (object) array(), $name ); } ) ),
	);
}

// Functions of the plugin, asked one after the other.
if ( $shim['ask'] ) {
	$shim_answers = array();
	foreach ( $shim['ask'] as $shim_asked ) {
		list( $shim_fn, $shim_args ) = array_pad( explode( ':', $shim_asked, 2 ), 2, '' );
		$shim_args = '' === $shim_args ? array() : array_map(
			function ( $arg ) {
				if ( 'true' === $arg || 'false' === $arg ) {
					return 'true' === $arg;
				}
				return ctype_digit( $arg ) ? (int) $arg : $arg;
			},
			explode( ',', $shim_args )
		);
		$shim_answers[] = call_user_func_array( $shim_fn, $shim_args );
	}
	file_put_contents( $shim['out'], 'JSON ' . json_encode( $shim_answers ) . "\n" );
	fwrite( STDERR, 'asked, notices: ' . ( $GLOBALS['shim_notices'] ?? 0 ) . "\n" );
	exit( empty( $GLOBALS['shim_notices'] ) ? 0 : 1 );
}

// A screen of WP Admin: what its function prints goes to the out file.
if ( $shim['adminpage'] ) {
	// admin-page=<function>:<record number> hands the function that record, as WordPress hands a box its post.
	list( $shim_screen, $shim_record ) = array_pad( explode( ':', $shim['adminpage'], 2 ), 2, '' );
	ob_start();
	if ( '' === $shim_record ) {
		call_user_func( $shim_screen );
	} elseif ( 0 === strpos( $shim_record, 'user' ) ) {
		// admin-page=<function>:user41 hands it person 41, as WordPress hands an account's screen its account;
		// admin-page=<function>:user-new is the Add New User screen, which hands it a word.
		call_user_func( $shim_screen, 'user-new' === $shim_record ? 'add-new-user' : get_userdata( (int) substr( $shim_record, 4 ) ) );
	} else {
		call_user_func( $shim_screen, (object) array( 'ID' => (int) $shim_record ) );
	}
	file_put_contents( $shim['out'], ob_get_clean() );
	fwrite( STDERR, 'admin screen ' . $shim['adminpage'] . ', notices: ' . ( $GLOBALS['shim_notices'] ?? 0 ) . "\n" );
	exit( empty( $GLOBALS['shim_notices'] ) ? 0 : 1 );
}

// A page's script says something in the background (admin-ajax.php): the answer goes to the out file.
if ( ! empty( $shim['ajax'] ) ) {
	// WordPress runs this for people who are signed in only.
	if ( is_user_logged_in() ) {
		do_action( 'wp_ajax_' . $shim['ajax'] );
	}
	file_put_contents( $shim['out'], "0\n" );
	exit( empty( $GLOBALS['shim_notices'] ) ? 0 : 1 );
}

// Staff open an address under WP Admin: what is sent back goes to the out file.
if ( $shim['adminpost'] ) {
	ob_start(
		function ( $sent ) use ( &$shim ) {
			// a refusal has already written its one line (wp_die below)
			if ( empty( $shim['died'] ) ) {
				file_put_contents( $shim['out'], $sent );
			}
			return '';
		}
	);
	// WordPress runs this for people who are signed in only.
	if ( is_user_logged_in() ) {
		do_action( 'admin_post_' . $shim['adminpost'] );
	}
	wp_die( 'Not signed in.' );
}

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

// Tutor LMS's dashboard page has no file in the theme: Tutor LMS names its own, and then the theme has its say
// (template_include). When the theme leaves it be, the out file holds one line in place of Tutor LMS's page.
// The same goes for a step of a course, and for Tutor LMS's other screens: its lists, its registration pages,
// a member's public page.
$shim_screen = false !== strpos( (string) $shim['slug'], ':' ) || in_array( $shim['slug'], array( 'student-registration', 'instructor-registration' ), true ) || ! empty( $shim['qv']['tutor_profile_username'] );
if ( 'named' === $shim['view'] && ( 'dashboard' === $shim['slug'] || $shim_screen ) ) {
	$shim_file = apply_filters( 'template_include', 'TUTOR' );
	if ( 'TUTOR' === $shim_file ) {
		file_put_contents( $shim['out'], get_queried_object_id() ? "TUTOR its own page for this step\n" : ( $shim_screen ? "TUTOR its own screen\n" : "TUTOR its own dashboard\n" ) );
		fwrite( STDERR, 'left to Tutor LMS, notices: ' . ( $GLOBALS['shim_notices'] ?? 0 ) . "\n" );
		exit( empty( $GLOBALS['shim_notices'] ) ? 0 : 1 );
	}
	$template = substr( $shim_file, strlen( $shim['theme'] ) + 1 );
}

ob_start();
require $shim['theme'] . '/' . $template;
file_put_contents( $shim['out'], ob_get_clean() );
fwrite( STDERR, 'rendered ' . $template . ' -> ' . basename( $shim['out'] ) . ', notices: ' . ( $GLOBALS['shim_notices'] ?? 0 ) . ', pages added: ' . implode( '; ', $shim['made'] ) . ( $shim['sent'] ? ', reset link asked for: ' . implode( '; ', $shim['sent'] ) : '' ) . ( $shim['nocache'] ? ', not to be saved as a copy' : '' ) . "\n" );
exit( empty( $GLOBALS['shim_notices'] ) ? 0 : 1 );
