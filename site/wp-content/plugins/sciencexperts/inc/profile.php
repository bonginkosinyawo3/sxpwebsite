<?php
/**
 * The working parts of Account Settings (the theme's page-account-settings.php): a person's own name,
 * WhatsApp number, email and password.
 *
 * The page shows the details; each card has one button that opens its form. A form that is sent is checked here
 * before the page is drawn. When something needs fixing the page is drawn again with the form open and a line
 * under the box. When it is saved the person is sent back to the page with a short line ("Personal details
 * saved."), so that loading the page again never sends the form twice.
 *
 * What is kept where: the name and the email are WordPress's own (the email is also what the person logs in
 * with); the WhatsApp number is a note on the account (sxp_phone), shown from the registration until one is saved;
 * the password is WordPress's, and the day it last changed is a note of ours (sxp_password_changed), written
 * whichever way the password changes. A registration is not changed by anything saved here.
 *
 * WordPress sends its own short notices: to the old address when the email changes, and to the person when the
 * password changes. A new password logs the person out everywhere but on the device they changed it on.
 */

defined( 'ABSPATH' ) || exit;

/**
 * How many wrong current passwords one connection may send in an hour before the form stops checking.
 */
function sxp_profile_password_tries() {
	return 5;
}

/**
 * What the page shows for this visit. Call with an array to change some of it.
 */
function sxp_profile_state( $set = null ) {
	static $state = null;
	if ( null === $state ) {
		$state = array(
			'open'   => '',       // details or password: the form that is open as the page is drawn.
			'values' => array(),  // what was typed, to show again after a problem (never a password).
			'errors' => array(),  // a message for each box that needs fixing; 'form' for the form as a whole.
			'saved'  => '',       // the line to show after a form was saved.
		);
	}
	if ( is_array( $set ) ) {
		$state = array_merge( $state, $set );
	}
	return $state;
}

/**
 * The lines shown after a form was saved, by the word in the address (?saved=details).
 */
function sxp_profile_saved_lines() {
	return array(
		'details'  => 'Personal details saved.',
		'password' => 'Password changed.',
	);
}

/**
 * A person's WhatsApp number, or '' when there is none yet: the number they saved here, or else the learner's
 * number given on Register, found by the account's email (the newest registration with it as the learner's email).
 */
function sxp_profile_phone( $user_id ) {
	$phone = trim( (string) get_user_meta( (int) $user_id, 'sxp_phone', true ) );
	if ( '' !== $phone ) {
		return $phone;
	}
	$user   = get_userdata( (int) $user_id );
	$ids    = $user ? sxp_registration_find( 'learner_email', (string) $user->user_email ) : array();
	$record = $ids ? sxp_registration_get( $ids[0] ) : null;
	return $record ? trim( $record['learner_phone'] ) : '';
}

/**
 * The day a person's password last changed, in South Africa: the day we noted, or else the day the account was made.
 *
 * @return DateTimeImmutable|null Null when neither is known.
 */
function sxp_profile_password_day( $user_id ) {
	$zone = new DateTimeZone( 'Africa/Johannesburg' );
	$at   = (int) get_user_meta( (int) $user_id, 'sxp_password_changed', true );
	if ( $at > 0 ) {
		return ( new DateTimeImmutable( '@' . $at ) )->setTimezone( $zone );
	}
	$user = get_userdata( (int) $user_id );
	$made = $user ? (string) $user->user_registered : ''; // WordPress keeps it in UTC, as 2027-02-06 10:00:00.
	if ( ! preg_match( '/^[1-9]\d{3}-\d\d-\d\d \d\d:\d\d:\d\d$/', $made ) ) {
		return null;
	}
	return ( new DateTimeImmutable( $made, new DateTimeZone( 'UTC' ) ) )->setTimezone( $zone );
}

// Whichever way a password changes (this page, the reset link from the Log In page, WP Admin), note the day.
add_action(
	'wp_set_password',
	function ( $password, $user_id ) {
		update_user_meta( (int) $user_id, 'sxp_password_changed', sxp_now()->getTimestamp() );
	},
	10,
	2
);

/**
 * A password exactly as the form sent it. WordPress adds slashes to everything a form sends, and its own log in
 * (wp_signon()), password reset and WP Admin's profile screen all use a password with those slashes still on.
 * It is checked and saved here the same way, or a password with a quote or a backslash in it would no longer
 * log in. Nor is it trimmed: the log in does not trim it. It is never printed or kept as typed.
 */
function sxp_profile_posted_password( $name ) {
	// phpcs:ignore WordPress.Security.NonceVerification, WordPress.Security.ValidatedSanitizedInput -- checked in sxp_profile_handle(); used as WordPress's own forms use a password.
	return ( isset( $_POST[ $name ] ) && is_string( $_POST[ $name ] ) ) ? $_POST[ $name ] : '';
}

add_action( 'template_redirect', 'sxp_profile_handle', 20 );

/**
 * Runs before Account Settings is drawn: opens the form asked for, shows the line after a save, and deals with a
 * form that was sent. After the theme's own check that the visitor is logged in (inc/dash.php, earlier in the queue).
 */
function sxp_profile_handle() {
	if ( ! is_page( 'account-settings' ) || ! is_user_logged_in() ) {
		return;
	}
	$forms = array( 'details', 'password' );
	if ( ! sxp_is_post() ) {
		$lines = sxp_profile_saved_lines();
		$open  = sxp_asked( 'edit' );
		$saved = sxp_asked( 'saved' );
		sxp_profile_state(
			array(
				'open'  => in_array( $open, $forms, true ) ? $open : '',
				'saved' => $lines[ $saved ] ?? '',
			)
		);
		return;
	}

	$form = sxp_posted( 'sxp_form' );
	if ( ! in_array( $form, $forms, true ) ) {
		return;
	}
	$user = wp_get_current_user();
	$id   = (int) $user->ID;
	// The one-time code shows the form came from this person's own page, not from a page elsewhere.
	if ( ! wp_verify_nonce( sxp_posted( 'sxp_account_nonce' ), 'sxp_account_' . $id ) ) {
		sxp_profile_state(
			array(
				'open'   => $form,
				'values' => 'details' === $form ? sxp_profile_typed() : array(),
				'errors' => array( 'form' => 'Something went wrong while sending the form. Please try again.' ),
			)
		);
		return;
	}
	$errors = 'details' === $form ? sxp_profile_save_details( $user ) : sxp_profile_save_password( $user );
	if ( $errors ) {
		sxp_profile_state(
			array(
				'open'   => $form,
				'values' => 'details' === $form ? sxp_profile_typed() : array(),
				'errors' => $errors,
			)
		);
		return;
	}
	wp_safe_redirect( sxp_page_url( 'account', array( 'saved' => $form ) ) );
	exit;
}

/**
 * What was typed into Edit Personal Details, cleaned.
 */
function sxp_profile_typed() {
	$email = sxp_posted( 'sxp_email', 'email' );
	return array(
		'name'  => trim( preg_replace( '/\s+/', ' ', sxp_posted( 'sxp_name' ) ) ),
		'phone' => trim( sxp_posted( 'sxp_phone' ) ),
		// An address that is not one comes back empty from the clean-up: show what was typed.
		'email' => '' !== $email ? $email : trim( sxp_posted( 'sxp_email' ) ),
	);
}

/**
 * Checks and saves Edit Personal Details. The messages are the mock's.
 *
 * @param WP_User $user The person logged in.
 * @return string[] A message for each box that needs fixing; empty when everything was saved.
 */
function sxp_profile_save_details( $user ) {
	$id     = (int) $user->ID;
	$typed  = sxp_profile_typed();
	$errors = array();
	$length = function_exists( 'mb_strlen' ) ? mb_strlen( $typed['name'] ) : strlen( $typed['name'] );
	if ( $length < 2 || $length > 100 ) {
		$errors['name'] = 'Enter your full name.';
	}
	$digits = strlen( preg_replace( '/\D/', '', $typed['phone'] ) );
	if ( $digits < 10 || $digits > 15 || ! preg_match( '/^[0-9 +()\-]+$/', $typed['phone'] ) ) {
		$errors['phone'] = 'Enter a 10 digit number.';
	}
	if ( ! is_email( $typed['email'] ) || strlen( $typed['email'] ) > 100 ) {
		$errors['email'] = 'Enter a valid email address.';
	} else {
		$owner = email_exists( $typed['email'] );
		if ( $owner && (int) $owner !== $id ) {
			$errors['email'] = 'This email address is already used by another account.';
		}
	}
	if ( $errors ) {
		return $errors;
	}

	// The first word is the first name, as the greeting on Home uses it; the rest is the last name.
	$parts = explode( ' ', $typed['name'], 2 );
	$new   = array(
		'ID'           => $id,
		'display_name' => $typed['name'],
		'first_name'   => $parts[0],
		'last_name'    => $parts[1] ?? '',
	);
	if ( strtolower( $typed['email'] ) !== strtolower( (string) $user->user_email ) ) {
		$new['user_email'] = $typed['email'];
	}
	// WordPress expects these as a form sends them (with its slashes), and takes them off itself.
	$done = wp_update_user( wp_slash( $new ) );
	if ( is_wp_error( $done ) ) {
		return array( 'form' => 'We could not save your changes just now. Please try again in a few minutes.' );
	}
	update_user_meta( $id, 'sxp_phone', $typed['phone'] );
	return array();
}

/**
 * Checks and saves Change Password. Wrong current passwords are counted for each connection, and after a few the
 * form stops checking for the rest of the hour.
 *
 * @param WP_User $user The person logged in.
 * @return string[] A message for each box that needs fixing; empty when the password was changed.
 */
function sxp_profile_save_password( $user ) {
	$id     = (int) $user->ID;
	$old    = sxp_profile_posted_password( 'sxp_old' );
	$new    = sxp_profile_posted_password( 'sxp_new' );
	$errors = array();
	if ( '' === $old ) {
		$errors['old'] = 'Enter your current password.';
	}
	$length = strlen( trim( wp_unslash( $new ) ) );
	if ( $length < 8 ) {
		$errors['new'] = 'Use at least 8 characters.';
	} elseif ( $length > 4096 ) {
		$errors['new'] = 'This password is too long.';
	}
	if ( $errors ) {
		return $errors;
	}
	$limit = 'password-' . $id;
	if ( sxp_limit_reached( $limit, sxp_profile_password_tries() ) ) {
		return array( 'old' => 'Too many tries. Please try again in an hour.' );
	}
	$known = get_userdata( $id );
	if ( ! $known || ! wp_check_password( $old, (string) $known->user_pass, $id ) ) {
		sxp_within_limit( $limit, sxp_profile_password_tries() ); // counts this try
		return array( 'old' => 'That password is not right. Please try again.' );
	}
	// The password goes in as the form sent it (see sxp_profile_posted_password()): WordPress scrambles it, notes
	// the change (the hook above), tells the person by email and keeps them logged in on this device.
	$done = wp_update_user(
		array(
			'ID'        => $id,
			'user_pass' => $new,
		)
	);
	if ( is_wp_error( $done ) ) {
		return array( 'form' => 'We could not save your changes just now. Please try again in a few minutes.' );
	}
	return array();
}
