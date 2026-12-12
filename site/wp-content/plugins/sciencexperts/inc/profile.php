<?php
/**
 * The working parts of Account Settings (the theme's page-account-settings.php): a person's own profile picture,
 * name, WhatsApp number, email and password.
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
 * The profile picture is a photo of the person, so it is kept the way the other files people send are kept
 * (inc/files.php): locked, in a folder of its own, with no address. It is printed into the person's own pages
 * only, as a small picture inside the page itself (sxp_profile_picture_data()).
 *
 * Changing the email takes the person's current password, as changing the password does (owner, 11 Dec).
 * WordPress sends its own short notices: to the old address when the email changes, and to the person when the
 * password changes. A new password logs the person out everywhere but on the device they changed it on.
 */

defined( 'ABSPATH' ) || exit;

/**
 * How many wrong current passwords one connection may send in an hour before the forms stop checking: Change
 * Password's and those sent to change the email, together.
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
		'details'         => 'Personal details saved.',
		'password'        => 'Password changed.',
		'picture'         => 'Profile picture saved.',
		'picture-removed' => 'Profile picture removed.',
	);
}

/**
 * A person's WhatsApp number, or '' when there is none yet: the number they saved here, or else the learner's
 * number given on Register, found by the account's email (the newest registration with it as the learner's email).
 * For a parent: the parent's number given on their learner's newest registration, when that registration names
 * the parent's own email as the parent's.
 */
function sxp_profile_phone( $user_id ) {
	$phone = trim( (string) get_user_meta( (int) $user_id, 'sxp_phone', true ) );
	if ( '' !== $phone ) {
		return $phone;
	}
	$user = get_userdata( (int) $user_id );
	if ( ! $user ) {
		return '';
	}
	$child = function_exists( 'sxp_parent_child' ) ? sxp_parent_child( (int) $user_id ) : 0;
	if ( $child ) {
		$learner = get_userdata( $child );
		$ids     = $learner ? sxp_registration_find( 'learner_email', (string) $learner->user_email ) : array();
		$record  = $ids ? sxp_registration_get( $ids[0] ) : null;
		return ( $record && 0 === strcasecmp( trim( $record['parent_email'] ), trim( (string) $user->user_email ) ) ) ? trim( $record['parent_phone'] ) : '';
	}
	if ( function_exists( 'sxp_is_parent' ) && sxp_is_parent( $user ) ) {
		return '';
	}
	$ids    = sxp_registration_find( 'learner_email', (string) $user->user_email );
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

/**
 * What is wrong with a new password, or '' when it will do: at least 8 characters, not counting spaces at either end,
 * and not more than WordPress takes. Account Settings and the Log In page's Set Your Password both ask this.
 *
 * @param string $typed The password as the form sent it.
 * @return string
 */
function sxp_password_problem( $typed ) {
	$length = strlen( trim( wp_unslash( (string) $typed ) ) );
	if ( $length < 8 ) {
		return 'Use at least 8 characters.';
	}
	return $length > 4096 ? 'This password is too long.' : '';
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
	$forms = array( 'details', 'password', 'picture' );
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
	$save   = array(
		'details'  => 'sxp_profile_save_details',
		'password' => 'sxp_profile_save_password',
		'picture'  => 'sxp_profile_save_picture',
	);
	$errors = call_user_func( $save[ $form ], $user );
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
	$done = ( 'picture' === $form && '' !== sxp_posted( 'sxp_remove' ) ) ? 'picture-removed' : $form;
	wp_safe_redirect( sxp_page_url( 'account', array( 'saved' => $done ) ) );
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
 * Checks and saves Edit Personal Details. The messages are the mock's. A new email also needs the person's current
 * password (owner, 11 Dec): it is what they log in with.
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
	// A new email is a new log in, so it takes the person's password (owner, 11 Dec).
	$moving = strtolower( $typed['email'] ) !== strtolower( (string) $user->user_email );
	$pass   = $moving ? sxp_profile_posted_password( 'sxp_pw' ) : '';
	if ( $moving && '' === $pass ) {
		$errors['pw'] = 'Enter your current password to change your email.';
	}
	if ( $errors ) {
		return $errors;
	}
	if ( $moving ) {
		// Wrong passwords count with Change Password's, for the same hour.
		$limit = 'password-' . $id;
		if ( sxp_limit_reached( $limit, sxp_profile_password_tries() ) ) {
			return array( 'pw' => 'Too many tries. Please try again in an hour.' );
		}
		$known = get_userdata( $id );
		if ( ! $known || ! wp_check_password( $pass, (string) $known->user_pass, $id ) ) {
			sxp_within_limit( $limit, sxp_profile_password_tries() ); // counts this try
			return array( 'pw' => 'That password is not right. Please try again.' );
		}
	}

	// The first word is the first name, as the greeting on Home uses it; the rest is the last name.
	$parts = explode( ' ', $typed['name'], 2 );
	$new   = array(
		'ID'           => $id,
		'display_name' => $typed['name'],
		'first_name'   => $parts[0],
		'last_name'    => $parts[1] ?? '',
	);
	if ( $moving ) {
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
	$problem = sxp_password_problem( $new );
	if ( '' !== $problem ) {
		$errors['new'] = $problem;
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

/**
 * The sizes a profile picture is kept in, as squares: the one Account Settings shows, and the one in the profile
 * circle at the top of every dashboard page. The mock keeps a 320px square.
 */
function sxp_profile_picture_sizes() {
	return array(
		'big'   => 320,
		'small' => 144,
	);
}

/**
 * How many pictures one connection may send in an hour.
 */
function sxp_profile_picture_tries() {
	return 20;
}

/**
 * Where a person's picture is kept, or null when they have none: each size as sxp_file_lock() gave it back.
 */
function sxp_profile_picture( $user_id ) {
	$kept = get_user_meta( (int) $user_id, 'sxp_picture', true );
	if ( ! is_array( $kept ) ) {
		return null;
	}
	foreach ( array_keys( sxp_profile_picture_sizes() ) as $size ) {
		if ( ! isset( $kept[ $size ] ) || ! sxp_file_is_kept( $kept[ $size ] ) ) {
			return null;
		}
	}
	return $kept;
}

/**
 * A person's picture in one size, ready to print into their own page (a data: address), or '' when there is none
 * or it cannot be opened. Never give it for anyone but the person whose page is being drawn.
 *
 * @param int    $user_id The person.
 * @param string $size    big or small (sxp_profile_picture_sizes()).
 */
function sxp_profile_picture_data( $user_id, $size ) {
	static $made = array();
	$at = (int) $user_id . '-' . $size;
	if ( ! isset( $made[ $at ] ) ) {
		$kept        = sxp_profile_picture( $user_id );
		$plain       = ( $kept && isset( $kept[ $size ] ) ) ? sxp_file_open( $kept[ $size ], 'sxp-pictures' ) : null;
		$type        = $kept ? (string) $kept[ $size ]['type'] : '';
		$made[ $at ] = ( null !== $plain && in_array( $type, array( 'image/jpeg', 'image/png', 'image/webp' ), true ) )
			// phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode -- a picture printed into the page as a data: address.
			? 'data:' . $type . ';base64,' . base64_encode( $plain )
			: '';
	}
	return $made[ $at ];
}

/**
 * Takes a person's picture away: its files and the note of where they are.
 */
function sxp_profile_forget_picture( $user_id ) {
	$kept = get_user_meta( (int) $user_id, 'sxp_picture', true );
	if ( is_array( $kept ) ) {
		sxp_file_remove( array_values( array_filter( $kept, 'is_array' ) ), 'sxp-pictures' );
	}
	delete_user_meta( (int) $user_id, 'sxp_picture' );
}

// An account that is deleted takes its picture with it.
add_action( 'delete_user', 'sxp_profile_forget_picture' );

/**
 * Makes the kept pictures from a photo that was sent: cut to a square from its middle, turned the right way up,
 * made small, saved afresh as a JPEG (which leaves behind anything else the photo carried, such as where it was
 * taken), then locked.
 *
 * @param string $photo The photo as PHP received it.
 * @return array|WP_Error Each size as sxp_file_lock() gave it back, or why it could not be done
 *                        (sxp_picture_open: the photo could not be opened; sxp_picture_keep: it could not be kept).
 */
function sxp_profile_make_picture( $photo ) {
	// A photo far bigger than any camera makes would need more memory to open than the site has.
	$size = function_exists( 'wp_getimagesize' ) ? wp_getimagesize( $photo ) : false;
	if ( ! is_array( $size ) || empty( $size[0] ) || empty( $size[1] ) || (int) $size[0] * (int) $size[1] > 50000000 ) {
		return new WP_Error( 'sxp_picture_open', 'open' );
	}
	$made  = array();
	$from  = $photo;
	$temps = array();
	$fail  = function ( $code ) use ( &$made, &$temps ) {
		sxp_file_remove( array_values( $made ), 'sxp-pictures' );
		array_map( 'wp_delete_file', $temps );
		return new WP_Error( $code, 'picture' );
	};
	// The sizes are made one from the other, biggest first. The site's own choice of format is set aside: a JPEG.
	$plain = function () {
		return array();
	};
	add_filter( 'image_editor_output_format', $plain, 99 );
	foreach ( sxp_profile_picture_sizes() as $name => $side ) {
		$editor = wp_get_image_editor( $from );
		if ( is_wp_error( $editor ) ) {
			remove_filter( 'image_editor_output_format', $plain, 99 );
			return $fail( 'sxp_picture_open' );
		}
		if ( $from === $photo && method_exists( $editor, 'maybe_exif_rotate' ) ) {
			$editor->maybe_exif_rotate();
		}
		$now    = $editor->get_size();
		$square = min( (int) $now['width'], (int) $now['height'] );
		$to     = min( $side, $square );
		$cut    = $square > 0 ? $editor->crop( (int) floor( ( $now['width'] - $square ) / 2 ), (int) floor( ( $now['height'] - $square ) / 2 ), $square, $square, $to, $to ) : false;
		if ( true !== $cut ) {
			remove_filter( 'image_editor_output_format', $plain, 99 );
			return $fail( 'sxp_picture_open' );
		}
		$editor->set_quality( 86 );
		$saved = $editor->save( trailingslashit( get_temp_dir() ) . 'sxp-picture-' . sxp_random_code() . '.jpg', 'image/jpeg' );
		if ( is_wp_error( $saved ) || empty( $saved['path'] ) || 'image/jpeg' !== ( $saved['mime-type'] ?? '' ) ) {
			remove_filter( 'image_editor_output_format', $plain, 99 );
			return $fail( 'sxp_picture_keep' );
		}
		$temps[] = $saved['path'];
		$kept    = sxp_file_lock(
			array(
				'tmp'  => $saved['path'],
				'ext'  => 'jpg',
				'type' => 'image/jpeg',
			),
			'sxp-pictures'
		);
		if ( ! $kept ) {
			remove_filter( 'image_editor_output_format', $plain, 99 );
			return $fail( 'sxp_picture_keep' );
		}
		$made[ $name ] = $kept;
		$from          = $saved['path'];
	}
	remove_filter( 'image_editor_output_format', $plain, 99 );
	array_map( 'wp_delete_file', $temps );
	return $made;
}

/**
 * Saves or removes the profile picture. The words are the mock's, but for "Choose a picture first.", which only
 * shows when a picture is sent without the page's script (the script keeps Save Picture switched off until then).
 *
 * @param WP_User $user The person logged in.
 * @return string[] A line for the form ('form') when something needs fixing; empty when it was done.
 */
function sxp_profile_save_picture( $user ) {
	$id = (int) $user->ID;
	if ( '' !== sxp_posted( 'sxp_remove' ) ) {
		sxp_profile_forget_picture( $id );
		return array();
	}
	$limit = 'picture-' . $id;
	if ( sxp_limit_reached( $limit, sxp_profile_picture_tries() ) ) {
		return array( 'form' => 'Too many tries. Please try again in an hour.' );
	}
	$sent = sxp_upload_check( 'sxp_picture', sxp_file_kinds( true ) );
	if ( null === $sent ) {
		return array( 'form' => 'Choose a picture first.' );
	}
	$cannot = 'This picture could not be opened. Please try a JPG or PNG.';
	if ( is_wp_error( $sent ) ) {
		return array( 'form' => 'sxp_file_type' === $sent->get_error_code() ? $cannot : $sent->get_error_message() );
	}
	sxp_within_limit( $limit, sxp_profile_picture_tries() ); // counts this picture
	$made = sxp_profile_make_picture( $sent['tmp'] );
	if ( is_wp_error( $made ) ) {
		return array( 'form' => 'sxp_picture_open' === $made->get_error_code() ? $cannot : 'We could not save your changes just now. Please try again in a few minutes.' );
	}
	$old = get_user_meta( $id, 'sxp_picture', true );
	update_user_meta( $id, 'sxp_picture', $made );
	if ( is_array( $old ) ) {
		sxp_file_remove( array_values( array_filter( $old, 'is_array' ) ), 'sxp-pictures' );
	}
	return array();
}
