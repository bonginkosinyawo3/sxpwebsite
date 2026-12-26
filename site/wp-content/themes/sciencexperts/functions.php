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
require get_theme_file_path( 'inc/jobs.php' );
require get_theme_file_path( 'inc/dash.php' );
require get_theme_file_path( 'inc/portal.php' );
require get_theme_file_path( 'inc/plans.php' );
require get_theme_file_path( 'inc/live.php' );
require get_theme_file_path( 'inc/news.php' );
require get_theme_file_path( 'inc/account.php' );
require get_theme_file_path( 'inc/sub.php' );
require get_theme_file_path( 'inc/assess.php' );
require get_theme_file_path( 'inc/closed.php' );
require get_theme_file_path( 'inc/icon.php' );

// The Register, Contact Us, Choose Subjects, Checkout and Tutor Application pages get their working parts from the ScienceXperts plugin, which is sent to
// the site together with this theme. When it has not been switched on under Plugins, the theme loads it itself,
// so those pages work either way. (The plugin's own first lines stop it from loading twice.)
if ( ! defined( 'SXP_PLUGIN_DIR' ) && defined( 'WP_PLUGIN_DIR' ) && file_exists( WP_PLUGIN_DIR . '/sciencexperts/sciencexperts.php' ) ) {
	require_once WP_PLUGIN_DIR . '/sciencexperts/sciencexperts.php';
}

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
		// A dashboard page adds the dashboard's styles (dash.css, also copied from the mock) between the two.
		$dash = '' !== sxp_dash_page();
		if ( $dash ) {
			wp_enqueue_style( 'sxp-dash', get_theme_file_uri( 'assets/css/dash.css' ), array( 'sxp-site' ), sxp_asset_version( 'assets/css/dash.css' ) );
		}
		wp_enqueue_style( 'sxp-wp', get_theme_file_uri( 'assets/css/wp.css' ), $dash ? array( 'sxp-site', 'sxp-dash' ) : array( 'sxp-site' ), sxp_asset_version( 'assets/css/wp.css' ) );
		// The log in page and the dashboard stand alone, without the header and menu that site.js drives. Each has its own script.
		$script = is_page( 'log-in' ) ? 'login' : ( $dash ? 'dash' : 'site' );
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

		// A page with a script of its own, after site.js.
		foreach ( array( 'packages', 'register', 'choose-subjects', 'join-our-team', 'tutor-application' ) as $page ) {
			if ( is_page( $page ) ) {
				wp_enqueue_script(
					'sxp-' . $page,
					get_theme_file_uri( 'assets/js/' . $page . '.js' ),
					array( 'sxp-site' ),
					sxp_asset_version( 'assets/js/' . $page . '.js' ),
					array(
						'strategy'  => 'defer',
						'in_footer' => true,
					)
				);
			}
		}

		// The dashboard pages that show live lessons keep their words and Join buttons current (inc/live.php).
		if ( $dash && ! is_page( array( 'timetable', 'help', 'announcements', 'account-settings', 'assessments', 'resources', 'subscription', 'class-plans', 'demo-reviews', 'task-log', 'planner', 'payments', 'overview', 'atp', 'observations', 'marking' ) ) ) {
			wp_enqueue_script(
				'sxp-live',
				get_theme_file_uri( 'assets/js/live.js' ),
				array( 'sxp-dash' ),
				sxp_asset_version( 'assets/js/live.js' ),
				array(
					'strategy'  => 'defer',
					'in_footer' => true,
				)
			);
		}

		// The Timetable page makes its PDF with a script of its own, after dash.js.
		if ( is_page( 'timetable' ) ) {
			wp_enqueue_script(
				'sxp-timetable',
				get_theme_file_uri( 'assets/js/timetable.js' ),
				array( 'sxp-dash' ),
				sxp_asset_version( 'assets/js/timetable.js' ),
				array(
					'strategy'  => 'defer',
					'in_footer' => true,
				)
			);
		}

		// The tutor agreement: signed on an applicant's Home and on Demo Reviews, downloaded there and on Help.
		if ( ( 'home' === sxp_dash_page() && sxp_dash_is_applicant() ) || is_page( 'demo-reviews' ) || ( is_page( 'help' ) && sxp_dash_is_team() ) ) {
			wp_enqueue_script(
				'sxp-agreement-sign',
				get_theme_file_uri( 'assets/js/agreement-sign.js' ),
				array( 'sxp-dash' ),
				sxp_asset_version( 'assets/js/agreement-sign.js' ),
				array(
					'strategy'  => 'defer',
					'in_footer' => true,
				)
			);
			wp_enqueue_script(
				'sxp-agreement',
				get_theme_file_uri( 'assets/js/agreement.js' ),
				array( 'sxp-dash', 'sxp-agreement-sign' ),
				sxp_asset_version( 'assets/js/agreement.js' ),
				array(
					'strategy'  => 'defer',
					'in_footer' => true,
				)
			);
		}

		// Demo Reviews: the review form is checked before it is sent (page-demo-reviews.php).
		if ( is_page( 'demo-reviews' ) ) {
			wp_enqueue_script(
				'sxp-review',
				get_theme_file_uri( 'assets/js/review.js' ),
				array( 'sxp-dash' ),
				sxp_asset_version( 'assets/js/review.js' ),
				array(
					'strategy'  => 'defer',
					'in_footer' => true,
				)
			);
		}

		// A box that takes several files, with its list: the Task Log's proof and the Year Planner's files.
		if ( is_page( array( 'task-log', 'planner' ) ) ) {
			wp_enqueue_script(
				'sxp-file-box',
				get_theme_file_uri( 'assets/js/file-box.js' ),
				array(),
				sxp_asset_version( 'assets/js/file-box.js' ),
				array(
					'strategy'  => 'defer',
					'in_footer' => true,
				)
			);
		}

		// The Task Log: its forms over the page, and the PDF of a month (page-task-log.php).
		if ( is_page( 'task-log' ) ) {
			wp_enqueue_script(
				'sxp-task-log',
				get_theme_file_uri( 'assets/js/task-log.js' ),
				array( 'sxp-dash', 'sxp-file-box' ),
				sxp_asset_version( 'assets/js/task-log.js' ),
				array(
					'strategy'  => 'defer',
					'in_footer' => true,
				)
			);
		}

		// Overview: the list under Activity follows what is chosen under Show (page-overview.php).
		if ( is_page( 'overview' ) ) {
			wp_enqueue_script(
				'sxp-overview',
				get_theme_file_uri( 'assets/js/overview.js' ),
				array( 'sxp-dash' ),
				sxp_asset_version( 'assets/js/overview.js' ),
				array(
					'strategy'  => 'defer',
					'in_footer' => true,
				)
			);
		}

		// ATPs: the line after a save, the course chosen and the form over the page (page-atp.php).
		if ( is_page( 'atp' ) ) {
			wp_enqueue_script(
				'sxp-atp',
				get_theme_file_uri( 'assets/js/atp.js' ),
				array( 'sxp-dash' ),
				sxp_asset_version( 'assets/js/atp.js' ),
				array(
					'strategy'  => 'defer',
					'in_footer' => true,
				)
			);
		}

		// Observations: the form checked before it is sent, a draft saved in place, and the form over the page
		// (page-observations.php).
		if ( is_page( 'observations' ) ) {
			wp_enqueue_script(
				'sxp-observe',
				get_theme_file_uri( 'assets/js/observe.js' ),
				array( 'sxp-dash' ),
				sxp_asset_version( 'assets/js/observe.js' ),
				array(
					'strategy'  => 'defer',
					'in_footer' => true,
				)
			);
		}

		// Marking: the line after a save, the mark checked before it is sent, the marked script's files and the form
		// over the page (page-marking.php).
		if ( is_page( 'marking' ) ) {
			wp_enqueue_script(
				'sxp-marking',
				get_theme_file_uri( 'assets/js/marking.js' ),
				array( 'sxp-dash', 'sxp-file-box' ),
				sxp_asset_version( 'assets/js/marking.js' ),
				array(
					'strategy'  => 'defer',
					'in_footer' => true,
				)
			);
		}

		// Payments: its forms over the page and the list under Find A Learner (page-payments.php).
		if ( is_page( 'payments' ) ) {
			wp_enqueue_script(
				'sxp-payments',
				get_theme_file_uri( 'assets/js/payments.js' ),
				array( 'sxp-dash' ),
				sxp_asset_version( 'assets/js/payments.js' ),
				array(
					'strategy'  => 'defer',
					'in_footer' => true,
				)
			);
		}

		// The Year Planner: its forms over the page (page-planner.php).
		if ( is_page( 'planner' ) ) {
			wp_enqueue_script(
				'sxp-planner',
				get_theme_file_uri( 'assets/js/planner.js' ),
				array( 'sxp-dash', 'sxp-file-box' ),
				sxp_asset_version( 'assets/js/planner.js' ),
				array(
					'strategy'  => 'defer',
					'in_footer' => true,
				)
			);
		}

		// Class Plans: the plan's form, with its list of files (inc/plans.php).
		if ( is_page( 'class-plans' ) ) {
			wp_enqueue_script(
				'sxp-plans',
				get_theme_file_uri( 'assets/js/plans.js' ),
				array( 'sxp-dash' ),
				sxp_asset_version( 'assets/js/plans.js' ),
				array(
					'strategy'  => 'defer',
					'in_footer' => true,
				)
			);
		}

		// Account Settings opens its forms over the page and checks them before they are sent.
		if ( is_page( 'account-settings' ) ) {
			wp_enqueue_script(
				'sxp-account',
				get_theme_file_uri( 'assets/js/account.js' ),
				array( 'sxp-dash' ),
				sxp_asset_version( 'assets/js/account.js' ),
				array(
					'strategy'  => 'defer',
					'in_footer' => true,
				)
			);
		}

		// The subscription: its sheets, the Change Package summary and the receipt's PDF. On the Subscription page,
		// on Account Settings (its Subscription tab, after account.js) and on a parent's Home, which shows the notice.
		if ( is_page( array( 'subscription', 'account-settings' ) ) || ( 'home' === sxp_dash_page() && sxp_dash_is_parent() ) ) {
			wp_enqueue_script(
				'sxp-sub',
				get_theme_file_uri( 'assets/js/sub.js' ),
				array( 'sxp-dash' ),
				sxp_asset_version( 'assets/js/sub.js' ),
				array(
					'strategy'  => 'defer',
					'in_footer' => true,
				)
			);
		}

		// A tutor applicant's Home: its sheets, and the demo video sent in pieces.
		if ( 'home' === sxp_dash_page() && sxp_dash_is_applicant() ) {
			wp_enqueue_script(
				'sxp-applicant',
				get_theme_file_uri( 'assets/js/applicant.js' ),
				array( 'sxp-dash' ),
				sxp_asset_version( 'assets/js/applicant.js' ),
				array(
					'strategy'  => 'defer',
					'in_footer' => true,
				)
			);
		}

		// Home has the dashboard tour (Show Me Around). tour.js is copied from the mock by site/build.py.
		// The tour is a learner's and a parent's: not on an applicant's Home, nor on the team's.
		if ( 'home' === sxp_dash_page() && ! sxp_dash_is_applicant() && ! sxp_dash_is_team() ) {
			wp_enqueue_script(
				'sxp-tour',
				get_theme_file_uri( 'assets/js/tour.js' ),
				array( 'sxp-dash' ),
				sxp_asset_version( 'assets/js/tour.js' ),
				array(
					'strategy'  => 'defer',
					'in_footer' => true,
				)
			);
		}

		// The Announcements page opens its earlier announcements in place.
		if ( is_page( 'announcements' ) ) {
			wp_enqueue_script(
				'sxp-announcements',
				get_theme_file_uri( 'assets/js/announcements.js' ),
				array( 'sxp-dash' ),
				sxp_asset_version( 'assets/js/announcements.js' ),
				array(
					'strategy'  => 'defer',
					'in_footer' => true,
				)
			);
		}

		// The page for one quiz or assignment checks a quiz before it is sent and keeps the list of files to hand in.
		if ( is_page( 'assessment' ) ) {
			wp_enqueue_script(
				'sxp-assessment',
				get_theme_file_uri( 'assets/js/assessment.js' ),
				array( 'sxp-dash' ),
				sxp_asset_version( 'assets/js/assessment.js' ),
				array(
					'strategy'  => 'defer',
					'in_footer' => true,
				)
			);
		}

		// The Assessments page opens its earlier quizzes and assignments in place.
		if ( is_page( 'assessments' ) ) {
			wp_enqueue_script(
				'sxp-assessments',
				get_theme_file_uri( 'assets/js/assessments.js' ),
				array( 'sxp-dash' ),
				sxp_asset_version( 'assets/js/assessments.js' ),
				array(
					'strategy'  => 'defer',
					'in_footer' => true,
				)
			);
		}

		// A lesson, Resources, an assignment's question paper, the announcements (on Home and their own page) and a
		// class plan's materials (in Class Details, on Home, Upcoming Live Lessons and the course page) open their
		// files inside the dashboard.
		// viewer.js is copied from the mock by site/build.py; it fetches its readers from assets/js/vendor/ only when a
		// file of that kind is opened.
		if ( in_array( sxp_dash_page(), array( 'course', 'home' ), true ) || is_page( array( 'resources', 'announcements', 'assessment', 'live-lessons' ) ) ) {
			wp_enqueue_script(
				'sxp-viewer',
				get_theme_file_uri( 'assets/js/viewer.js' ),
				array( 'sxp-dash' ),
				sxp_asset_version( 'assets/js/viewer.js' ),
				array(
					'strategy'  => 'defer',
					'in_footer' => true,
				)
			);
		}

		// Formulas (22 Dec): a lesson, a quiz or an assignment draws what is typed between \( and \). formulas.js
		// fetches KaTeX from assets/js/vendor/katex/ only when the page holds a formula.
		if ( 'course' === sxp_dash_page() || is_page( 'assessment' ) ) {
			wp_enqueue_script(
				'sxp-formulas',
				get_theme_file_uri( 'assets/js/formulas.js' ),
				array(),
				sxp_asset_version( 'assets/js/formulas.js' ),
				array(
					'strategy'  => 'defer',
					'in_footer' => true,
				)
			);
		}

		// The pages built in this theme use none of the block editor's styles.
		if ( $dash || is_front_page() || is_404() || is_page( array_keys( sxp_pages() ) ) ) {
			wp_dequeue_style( 'wp-block-library' );
			wp_dequeue_style( 'classic-theme-styles' );
			wp_dequeue_style( 'global-styles' );
		}
	},
	20
);

// A dashboard page carries this theme's styles and scripts and no others: what Tutor LMS and other plugins
// add for their own pages would change the look. It runs after they have added theirs.
add_action(
	'wp_enqueue_scripts',
	function () {
		if ( '' === sxp_dash_page() ) {
			return;
		}
		foreach ( wp_styles()->queue as $handle ) {
			if ( 0 !== strpos( $handle, 'sxp-' ) ) {
				wp_dequeue_style( $handle );
			}
		}
		foreach ( wp_scripts()->queue as $handle ) {
			if ( 0 !== strpos( $handle, 'sxp-' ) ) {
				wp_dequeue_script( $handle );
			}
		}
	},
	1000
);
