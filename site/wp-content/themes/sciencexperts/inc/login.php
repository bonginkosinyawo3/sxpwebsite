<?php
/**
 * The working parts of the Log In page (page-log-in.php): logging in, and sending a link to set a new password.
 *
 * Both use WordPress's own functions, so its checks and any login protection on the site still apply:
 *   wp_signon()          checks the email and password and keeps the person logged in
 *   retrieve_password()  sends WordPress's "set a new password" email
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
		'tutor'   => 'Tutor',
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
			'step'        => 'login', // login, forgot or sent.
			'role'        => 'learner',
			'error'       => '',
			'email'       => '',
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
 * Where a person goes after logging in: back to the page that sent them here if it is on this site,
 * staff to the admin area, everyone else to their dashboard.
 */
function sxp_after_login_url( $user, $requested = '' ) {
	$requested = $requested ? wp_validate_redirect( $requested, '' ) : '';
	if ( $requested && false === strpos( $requested, wp_parse_url( sxp_url( 'login' ), PHP_URL_PATH ) ) ) {
		return $requested;
	}
	if ( user_can( $user, 'manage_options' ) ) {
		return admin_url();
	}
	// Tutor LMS's dashboard page, when Tutor LMS is on and that page is published.
	if ( function_exists( 'tutor_utils' ) && is_callable( array( tutor_utils(), 'dashboard_page_id' ) ) ) {
		$page_id = (int) tutor_utils()->dashboard_page_id();
		if ( $page_id && 'publish' === get_post_status( $page_id ) ) {
			return get_permalink( $page_id );
		}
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
			'step'        => 'forgot' === $step ? 'forgot' : 'login',
			'redirect_to' => $back ? wp_validate_redirect( $back, '' ) : '',
		)
	);
	$state = sxp_login_state();

	$posted = isset( $_SERVER['REQUEST_METHOD'] ) && 'POST' === $_SERVER['REQUEST_METHOD'];
	$form   = $posted ? sanitize_key( sxp_login_input( 'sxp_form' ) ) : '';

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
		// wp_signon() reads the email (log), password (pwd) and "Keep Me Logged In" (rememberme) itself, as WordPress's own form does.
		$user = wp_signon();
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
