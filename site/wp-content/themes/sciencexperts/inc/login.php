<?php
/**
 * The working parts of the Log In page (page-log-in.php): logging in, sending a link to set a new password, and
 * setting the password when that link is opened (Set Your Password). Also the two emails with such a link.
 *
 * They use WordPress's own functions, so its checks and any login protection on the site still apply:
 *   wp_signon()                 checks the email and password and keeps the person logged in
 *   retrieve_password()         sends the "set a new password" email (in our words: sxp_login_reset_email())
 *   check_password_reset_key()  tells whether a link's key is right, unused and less than 24 hours old
 *   reset_password()            saves the new password (WordPress then logs the person out everywhere)
 *
 * A login protection on the site (Jetpack's, on WordPress.com) may ask a short sum before it lets a log in through,
 * and adds its fields to any log in form that fires WordPress's login_form. Ours does (sxp_login_guard()), so the
 * sum is answered on our page, once, together with the email and password (owner, 19 Dec).
 *
 * The forms carry no hidden one-time code (nonce), like WordPress's own log in form. Such a code runs out,
 * and a saved copy of the page would then refuse every log in. The page is also never saved as a copy.
 */

defined( 'ABSPATH' ) || exit;

/**
 * Who can log in, in the order of the switch at the top of the page. One log in serves all three:
 * the choice sets the page's title, and the account decides where the person lands.
 */
function sxp_login_roles() {
	return array(
		'parent'  => 'Parent',
		'learner' => 'Learner',
		'tutor'   => 'Team', // the whole team's log in (owner, 23 Dec); the key in the address stays tutor
	);
}

/**
 * What the page shows for this visit: which step, which role, a message, and the email typed so far.
 * Call with an array to change some of it.
 */
function sxp_login_state( $set = null ) {
	static $state = null;
	if ( null === $state ) {
		$state = array(
			'step'        => 'login', // login, forgot, sent or reset.
			'role'        => 'learner',
			'error'       => '',
			'notice'      => '', // a line that is good news, on the log in form
			'email'       => '',
			'key'         => '', // Set Your Password: the link's key, sent back with the form
			'redirect_to' => '',
		);
	}
	if ( is_array( $set ) ) {
		$state = array_merge( $state, $set );
	}
	return $state;
}

/**
 * A value sent with the page's address or one of its forms, as plain text.
 * Pass 'url' as the second value for an address, which is cleaned as an address instead.
 */
function sxp_login_input( $name, $kind = 'text' ) {
	// phpcs:disable WordPress.Security.NonceVerification, WordPress.Security.ValidatedSanitizedInput -- see the note at the top of this file; cleaned below.
	$value = '';
	if ( isset( $_POST[ $name ] ) && is_string( $_POST[ $name ] ) ) {
		$value = wp_unslash( $_POST[ $name ] );
	} elseif ( isset( $_GET[ $name ] ) && is_string( $_GET[ $name ] ) ) {
		$value = wp_unslash( $_GET[ $name ] );
	}
	// phpcs:enable
	return 'url' === $kind ? esc_url_raw( trim( $value ) ) : trim( sanitize_text_field( $value ) );
}

/**
 * What a login protection adds to a log in form: Jetpack's, which WordPress.com runs. When it does not trust the
 * visitor's address, or cannot reach its own service, it asks a short sum ("3 + 7"), and it only lets a log in
 * through when the answer comes with the email and password. Its fields are printed on WordPress's login_form,
 * which our form fires here, before any of the page is drawn. From what comes back we keep only Jetpack's own
 * fields: the hidden ones as they are, and the two numbers of the sum, which the page then asks in its own words.
 * Anything else a plugin prints there (a "Log in with WordPress.com" button) is left out.
 *
 * Returns the hidden fields (name => value) and the sum to ask ('' when there is none).
 */
function sxp_login_guard() {
	static $guard = null;
	if ( null !== $guard ) {
		return $guard;
	}
	$guard = array(
		'hidden' => array(),
		'sum'    => '',
	);
	ob_start();
	do_action( 'login_form' );
	$html = (string) ob_get_clean();
	if ( false === strpos( $html, 'jetpack_protect_' ) ) {
		return $guard;
	}
	if ( preg_match_all( '/<input\b[^>]*>/i', $html, $tags ) ) {
		foreach ( $tags[0] as $tag ) {
			if ( preg_match( '/\btype=["\']hidden["\']/i', $tag ) && preg_match( '/\bname=["\'](jetpack_protect_[a-z_]+)["\']/', $tag, $name ) && preg_match( '/\bvalue=["\']([A-Za-z0-9_-]+)["\']/', $tag, $value ) ) {
				$guard['hidden'][ $name[1] ] = $value[1];
			}
		}
	}
	// The sum, from the label of Jetpack's answer box: "3 &nbsp; + &nbsp; 7 &nbsp; = &nbsp;".
	if ( false !== strpos( $html, 'name="jetpack_protect_num"' ) && isset( $guard['hidden']['jetpack_protect_answer'] ) && preg_match( '/<label\b[^>]*\bfor=["\']jetpack_protect_answer["\'][^>]*>(.*?)<\/label>/is', $html, $label ) ) {
		$text = str_replace( array( '&amp;nbsp;', '&nbsp;', "\xc2\xa0" ), ' ', $label[1] );
		if ( preg_match( '/(\d{1,3})\s*\+\s*(\d{1,3})/', wp_strip_all_tags( $text ), $sum ) ) {
			$guard['sum'] = $sum[1] . ' + ' . $sum[2];
		}
	}
	return $guard;
}

/**
 * Called when something stops the log in with a page of its own (wp_die) while wp_signon() runs. Jetpack does so
 * when it wants its sum answered and the form did not carry an answer, or the answer was wrong or came too late
 * (an answer is good for two to four minutes). Its own page would then lead on to WordPress's log in screen. We
 * draw our Log In page again in its place, with a fresh sum and a line that says what to do.
 * Returns, leaving the stop to whoever made it, when it is about something else or we have no sum to ask.
 */
function sxp_login_stopped( $message, $args ) {
	// phpcs:ignore WordPress.Security.NonceVerification.Missing -- see the note at the top of this file; only whether an answer came.
	$typed = isset( $_POST['jetpack_protect_num'] ) && is_string( $_POST['jetpack_protect_num'] ) && '' !== trim( $_POST['jetpack_protect_num'] );
	$asks  = is_string( $message ) && false !== strpos( $message, 'jetpack_protect_num' );
	$code  = ( is_array( $args ) && isset( $args['response'] ) ) ? (int) $args['response'] : 0;
	if ( ! $asks && ! ( $typed && 401 === $code ) ) {
		return;
	}
	$guard = sxp_login_guard();
	if ( '' === $guard['sum'] ) {
		return;
	}
	sxp_login_state(
		array(
			'error' => $typed
				? 'That answer was not right, or the page was open too long. Please answer the new question and log in again.'
				: 'Please answer the question below, then log in.',
		)
	);
	require get_theme_file_path( 'page-log-in.php' );
	exit;
}

/**
 * Where a person goes after logging in: back to the page that sent them here if it is on this site, and otherwise
 * to their dashboard. That goes for the team too (owner, 18 Dec): their Home there is their portal, and its
 * shortcuts lead on into Tutor LMS and WP Admin with no second log in (dash-team.php).
 * While Tutor LMS's dashboard page is not there, staff go to the admin area, a Subject Advisor to Resources there,
 * and everyone else to the front page.
 */
function sxp_after_login_url( $user, $requested = '' ) {
	$requested = $requested ? wp_validate_redirect( $requested, '' ) : '';
	if ( $requested && false === strpos( $requested, wp_parse_url( sxp_url( 'login' ), PHP_URL_PATH ) ) ) {
		return $requested;
	}
	// Tutor LMS's dashboard page, when Tutor LMS is on and that page is published.
	if ( function_exists( 'tutor_utils' ) && is_callable( array( tutor_utils(), 'dashboard_page_id' ) ) ) {
		$page_id = (int) tutor_utils()->dashboard_page_id();
		if ( $page_id && 'publish' === get_post_status( $page_id ) ) {
			return get_permalink( $page_id );
		}
	}
	if ( user_can( $user, 'manage_options' ) ) {
		return admin_url();
	}
	if ( function_exists( 'sxp_is_advisor' ) && sxp_is_advisor( $user ) && ! user_can( $user, 'edit_tutor_course' ) ) {
		return admin_url( 'edit.php?post_type=sxp_resource' );
	}
	return home_url( '/' );
}

/**
 * Runs before the Log In page is drawn: reads the address, answers the two forms.
 */
function sxp_login_handle() {
	if ( ! is_page( 'log-in' ) ) {
		return;
	}

	// The page answers a form, so no copy of it may be kept, and search engines leave it out.
	if ( ! defined( 'DONOTCACHEPAGE' ) ) {
		define( 'DONOTCACHEPAGE', true );
	}
	nocache_headers();
	add_filter( 'wp_robots', 'wp_robots_sensitive_page' );

	$roles = sxp_login_roles();
	$role  = sanitize_key( sxp_login_input( 'as' ) );
	$step  = sanitize_key( sxp_login_input( 'step' ) );
	$back  = sxp_login_input( 'redirect_to', 'url' );
	sxp_login_state(
		array(
			'role'        => isset( $roles[ $role ] ) ? $role : 'learner',
			'step'        => in_array( $step, array( 'forgot', 'reset' ), true ) ? $step : 'login',
			'redirect_to' => $back ? wp_validate_redirect( $back, '' ) : '',
		)
	);
	$state = sxp_login_state();

	$posted = isset( $_SERVER['REQUEST_METHOD'] ) && 'POST' === $_SERVER['REQUEST_METHOD'];
	$form   = $posted ? sanitize_key( sxp_login_input( 'sxp_form' ) ) : '';

	// The link in an email to set a password. Its key goes from the address into a cookie, and the page loads again
	// without it, as on WordPress's own screen: so the key is not left in the address bar, the browser's history, or
	// the address a statistics script on the page records.
	// phpcs:disable WordPress.Security.NonceVerification.Recommended, WordPress.Security.ValidatedSanitizedInput -- the key is checked by WordPress, and kept as it is.
	if ( ! $posted && isset( $_GET['key'], $_GET['login'] ) && is_string( $_GET['key'] ) && is_string( $_GET['login'] ) && '' !== $_GET['key'] && '' !== $_GET['login'] ) {
		sxp_login_reset_cookie( wp_unslash( $_GET['login'] ) . ':' . wp_unslash( $_GET['key'] ) );
		wp_safe_redirect( sxp_url( 'login', array( 'step' => 'reset' ) ) );
		exit;
	}
	// phpcs:enable
	if ( 'reset' === $form || ( ! $posted && 'reset' === $state['step'] ) ) {
		sxp_login_reset( 'reset' === $form );
		return; // even for someone logged in: the link may be for another account
	}

	// Someone already logged in has no use for the page. Staff still see it, so they can check it.
	if ( ! $posted && is_user_logged_in() && ! current_user_can( 'manage_options' ) ) {
		wp_safe_redirect( sxp_after_login_url( wp_get_current_user(), $state['redirect_to'] ) );
		exit;
	}

	if ( 'login' === $form ) {
		$email = sxp_login_input( 'log' );
		sxp_login_state(
			array(
				'step'  => 'login',
				'email' => $email,
			)
		);
		// phpcs:ignore WordPress.Security.NonceVerification.Missing -- see the note at the top of this file.
		if ( '' === $email || empty( $_POST['pwd'] ) ) {
			sxp_login_state( array( 'error' => 'Enter your email and your password.' ) );
			return;
		}
		// An answer to the sum only comes when the form asked it, and it asks only when the day-long pass Jetpack's own
		// page gives has run out. Jetpack reads the pass first, so a pass that has run out is set aside for the answer.
		// phpcs:ignore WordPress.Security.NonceVerification.Missing -- see the note at the top of this file.
		if ( isset( $_POST['jetpack_protect_num'], $_COOKIE['jpp_math_pass'] ) ) {
			unset( $_COOKIE['jpp_math_pass'] );
		}
		// If the login protection stops the log in with a page of its own, ours is drawn in its place (sxp_login_stopped()).
		$stopped = static function ( $handler ) {
			return static function ( $message, $title = '', $args = array() ) use ( $handler ) {
				sxp_login_stopped( $message, $args );
				call_user_func( $handler, $message, $title, $args );
			};
		};
		add_filter( 'wp_die_handler', $stopped, 99 );
		// wp_signon() reads the email (log), password (pwd) and "Keep Me Logged In" (rememberme) itself, as WordPress's own form does.
		$user = wp_signon();
		remove_filter( 'wp_die_handler', $stopped, 99 );
		if ( is_wp_error( $user ) ) {
			$wrong = array( 'invalid_username', 'invalid_email', 'incorrect_password', 'empty_username', 'empty_password', 'authentication_failed' );
			sxp_login_state(
				array(
					// The same words whichever of the two is wrong, so the form does not tell who has an account.
					'error' => in_array( $user->get_error_code(), $wrong, true )
						? 'That email or password is not right. Please try again.'
						: 'We could not log you in just now. Please try again in a few minutes.',
				)
			);
			return;
		}
		wp_safe_redirect( sxp_after_login_url( $user, $state['redirect_to'] ) );
		exit;
	}

	if ( 'forgot' === $form ) {
		$email = sxp_login_input( 'sxp_email' );
		sxp_login_state(
			array(
				'step'  => 'forgot',
				'email' => $email,
			)
		);
		if ( '' === $email ) {
			sxp_login_state( array( 'error' => 'Enter the email on your account.' ) );
			return;
		}
		$sent = retrieve_password( $email );
		if ( is_wp_error( $sent ) && 'retrieve_password_email_failure' === $sent->get_error_code() ) {
			sxp_login_state( array( 'error' => 'We could not send the email just now. Please try again in a few minutes.' ) );
			return;
		}
		// The same answer whether or not the email has an account, so the form does not tell who is registered.
		sxp_login_state( array( 'step' => 'sent' ) );
	}
}
add_action( 'template_redirect', 'sxp_login_handle' );

/**
 * The cookie that holds a reset link's login and key while Set Your Password is open.
 */
function sxp_login_reset_cookie_name() {
	return 'sxp-resetpass-' . ( defined( 'COOKIEHASH' ) ? COOKIEHASH : '' );
}

if ( ! function_exists( 'sxp_login_reset_cookie' ) ) {
	/**
	 * Keeps a reset link's "login:key" for this page only, until the browser closes; '' removes it.
	 * (The test stand-in has one of its own in place of this, to see what is kept.)
	 *
	 * @param string $value
	 */
	function sxp_login_reset_cookie( $value ) {
		setcookie(
			sxp_login_reset_cookie_name(),
			'' === $value ? ' ' : $value,
			array(
				'expires'  => '' === $value ? time() - YEAR_IN_SECONDS : 0,
				'path'     => (string) wp_parse_url( sxp_url( 'login' ), PHP_URL_PATH ),
				'domain'   => defined( 'COOKIE_DOMAIN' ) && COOKIE_DOMAIN ? (string) COOKIE_DOMAIN : '',
				'secure'   => is_ssl(),
				'httponly' => true,
				'samesite' => 'Lax',
			)
		);
	}
}

/**
 * The address of this page for a link that sets a password. The first visit moves the key into the cookie.
 *
 * @param string $key   The key WordPress made (get_password_reset_key()).
 * @param string $login The account's username.
 */
function sxp_login_reset_link( $key, $login ) {
	return sxp_url(
		'login',
		array(
			'key'   => rawurlencode( (string) $key ),
			'login' => rawurlencode( (string) $login ),
		)
	);
}

/**
 * Set Your Password: shows the form for a link that is good, or Forgot Your Password? with a line saying the link
 * no longer works. A form that was sent saves the password, then the log in form shows with the email filled in.
 *
 * @param bool $sent Whether the form was sent.
 */
function sxp_login_reset( $sent ) {
	$name = sxp_login_reset_cookie_name();
	// phpcs:ignore WordPress.Security.ValidatedSanitizedInput -- checked by WordPress below, as wp-login.php does.
	$kept = ( isset( $_COOKIE[ $name ] ) && is_string( $_COOKIE[ $name ] ) ) ? wp_unslash( $_COOKIE[ $name ] ) : '';
	$user = new WP_Error( 'invalid_key' );
	$key  = '';
	if ( strpos( $kept, ':' ) ) {
		list( $login, $key ) = explode( ':', $kept, 2 );
		$user                = check_password_reset_key( $key, $login );
	}
	// The form carries the key too, so a form sent from another page cannot use this browser's cookie.
	// phpcs:ignore WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput -- compared with the cookie's key only.
	$sent_key = ( isset( $_POST['sxp_key'] ) && is_string( $_POST['sxp_key'] ) ) ? wp_unslash( $_POST['sxp_key'] ) : '';
	if ( is_wp_error( $user ) || ( $sent && ! hash_equals( $key, $sent_key ) ) ) {
		sxp_login_reset_cookie( '' );
		sxp_login_state(
			array(
				'step'  => 'forgot',
				'error' => 'This link has expired or was already used. Enter your email to get a new one.',
			)
		);
		return;
	}
	sxp_login_state(
		array(
			'step'  => 'reset',
			'email' => (string) $user->user_email,
			'key'   => $key,
		)
	);
	if ( ! $sent ) {
		return;
	}
	// The password exactly as the form sent it, as WordPress's log in reads it (see sxp_profile_posted_password()).
	// phpcs:ignore WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput -- a password is not cleaned: it would change.
	$typed   = ( isset( $_POST['sxp_new'] ) && is_string( $_POST['sxp_new'] ) ) ? $_POST['sxp_new'] : '';
	$problem = function_exists( 'sxp_password_problem' ) ? sxp_password_problem( $typed ) : ( strlen( trim( wp_unslash( $typed ) ) ) < 8 ? 'Use at least 8 characters.' : '' );
	if ( '' === $problem ) {
		// A plugin that asks for stronger passwords says so here, as on WordPress's own screen.
		$errors = new WP_Error();
		do_action( 'validate_password_reset', $errors, $user );
		$problem = $errors->has_errors() ? trim( wp_strip_all_tags( $errors->get_error_message() ) ) : '';
	}
	if ( '' !== $problem ) {
		sxp_login_state( array( 'error' => $problem ) );
		return;
	}
	reset_password( $user, $typed );
	sxp_login_reset_cookie( '' );
	// The person is logged in at once and lands on their dashboard (owner, 19 Dec): the link in the email has
	// already shown that the account is theirs, so a second form asking for the password they just typed adds nothing.
	wp_set_current_user( (int) $user->ID );
	wp_set_auth_cookie( (int) $user->ID, false );
	do_action( 'wp_login', $user->user_login, $user );
	nocache_headers();
	wp_safe_redirect( sxp_after_login_url( $user ) );
	exit;
}

/**
 * The email with a link to set a new password (from Forgot Password? here, or "Send password reset" in WP Admin),
 * in our words and leading to this page. Tutor LMS may have put its own page's link in first: the whole text is ours.
 *
 * @param string       $message    WordPress's text.
 * @param string       $key        The link's key.
 * @param string       $user_login The account's username.
 * @param WP_User|null $user       The account.
 */
function sxp_login_reset_email( $message, $key, $user_login, $user = null ) {
	$user = $user ? $user : get_user_by( 'login', $user_login );
	if ( ! $user || '' === (string) $key ) {
		return $message;
	}
	return implode(
		"\n",
		array(
			'Hello ' . sxp_login_first_name( $user ) . ',',
			'',
			'We got a request to set a new password for your ScienceXperts eTutoring account, ' . $user->user_email . '.',
			'',
			'To choose a new password, open this link. It works once, within 24 hours:',
			sxp_login_reset_link( $key, $user_login ),
			'',
			'If you did not ask for this, you can ignore this email. Your password stays as it is.',
			'',
			'ScienceXperts eTutoring',
		)
	);
}
add_filter( 'retrieve_password_message', 'sxp_login_reset_email', 20, 4 );
add_filter(
	'retrieve_password_title',
	function () {
		return 'Set a new password for ScienceXperts eTutoring';
	},
	20
);

/**
 * The email WordPress sends with a new account made in WP Admin, Users ("Send the new user an email about their
 * account"): in our words, with a link to Set Your Password on this page. Left as WordPress wrote it when its
 * link cannot be found in it.
 *
 * @param array   $email to, subject, message and headers.
 * @param WP_User $user  The new account.
 */
function sxp_login_new_account_email( $email, $user ) {
	if ( ! is_array( $email ) || ! $user || ! preg_match( '/[?&]key=([A-Za-z0-9]+)/', (string) ( $email['message'] ?? '' ), $found ) ) {
		return $email;
	}
	$email['subject'] = 'Your ScienceXperts eTutoring account';
	$email['message'] = implode(
		"\n",
		array(
			'Hello ' . sxp_login_first_name( $user ) . ',',
			'',
			'We have made your ScienceXperts eTutoring account. You log in with your email, ' . $user->user_email . '.',
			'',
			'To choose your password, open this link. It works once, within 24 hours:',
			sxp_login_reset_link( $found[1], $user->user_login ),
			'',
			'If the link has expired, go to ' . sxp_url( 'login' ) . ' and choose Forgot Password? to get a new one.',
			'',
			'ScienceXperts eTutoring',
		)
	);
	return $email;
}
add_filter( 'wp_new_user_notification_email', 'sxp_login_new_account_email', 20, 2 );

/**
 * The name an email greets a person by: their first name, or the name WordPress shows for them.
 *
 * @param WP_User $user
 */
function sxp_login_first_name( $user ) {
	$first = trim( (string) $user->first_name );
	return '' !== $first ? $first : trim( (string) $user->display_name );
}

// Every "Lost your password?" link (WordPress's log in screen, Tutor LMS's log in forms) leads to Forgot Your
// Password? here.
function sxp_login_forgot_url() {
	return sxp_url( 'login', array( 'step' => 'forgot' ) );
}
add_filter( 'lostpassword_url', 'sxp_login_forgot_url', 20, 0 );
add_filter( 'tutor_lostpassword_url', 'sxp_login_forgot_url', 20, 0 );

// WordPress's own screens for a lost password and for a reset link (wp-login.php) send the visitor here. The
// link in an email sent before this page took over carries its key along.
function sxp_login_from_wordpress() {
	// phpcs:disable WordPress.Security.NonceVerification.Recommended, WordPress.Security.ValidatedSanitizedInput -- passed on as it is, to be checked by WordPress.
	if ( isset( $_SERVER['REQUEST_METHOD'] ) && 'POST' === $_SERVER['REQUEST_METHOD'] ) {
		return; // a form sent from WordPress's own screen is left to it
	}
	if ( isset( $_GET['key'], $_GET['login'] ) && is_string( $_GET['key'] ) && is_string( $_GET['login'] ) ) {
		wp_safe_redirect( sxp_login_reset_link( wp_unslash( $_GET['key'] ), wp_unslash( $_GET['login'] ) ) );
		exit;
	}
	// phpcs:enable
	if ( in_array( current_action(), array( 'login_form_lostpassword', 'login_form_retrievepassword' ), true ) ) {
		wp_safe_redirect( sxp_login_forgot_url() );
		exit;
	}
}
foreach ( array( 'lostpassword', 'retrievepassword', 'rp', 'resetpass' ) as $sxp_login_action ) {
	add_action( 'login_form_' . $sxp_login_action, 'sxp_login_from_wordpress' );
}
