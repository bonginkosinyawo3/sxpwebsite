<?php
/**
 * Small tools the forms share: reading what was typed and slowing down misuse. (Files people send: files.php.)
 */

defined( 'ABSPATH' ) || exit;

/**
 * One value sent by a form, as plain text. $kind: 'text', 'email' or 'message' (text that keeps its line breaks).
 */
function sxp_posted( $name, $kind = 'text' ) {
	// phpcs:disable WordPress.Security.NonceVerification, WordPress.Security.ValidatedSanitizedInput -- public forms, see sxp_form_ok(); cleaned below.
	if ( ! isset( $_POST[ $name ] ) || ! is_string( $_POST[ $name ] ) ) {
		return '';
	}
	$value = wp_unslash( $_POST[ $name ] );
	// phpcs:enable
	if ( 'email' === $kind ) {
		return sanitize_email( $value );
	}
	if ( 'message' === $kind ) {
		return trim( sanitize_textarea_field( $value ) );
	}
	return sanitize_text_field( $value );
}

/**
 * A list of values sent by a form (ticked boxes that share one name), each as plain text. At most 20 are read.
 */
function sxp_posted_list( $name ) {
	// phpcs:disable WordPress.Security.NonceVerification, WordPress.Security.ValidatedSanitizedInput -- public forms, see sxp_form_ok(); cleaned below.
	if ( ! isset( $_POST[ $name ] ) || ! is_array( $_POST[ $name ] ) ) {
		return array();
	}
	$list = array();
	foreach ( array_slice( wp_unslash( $_POST[ $name ] ), 0, 20 ) as $value ) {
		if ( is_string( $value ) ) {
			$list[] = sanitize_text_field( $value );
		}
	}
	// phpcs:enable
	return $list;
}

/**
 * Reads one box of a form and checks it. A box whose name ends in _email must hold an email address, and one
 * ending in _phone a number of at least 10 digits. A problem is added to $errors under the box's name.
 *
 * @param string $field    The box's name.
 * @param string $if_empty The message when the box was left empty.
 * @param array  $errors   The problems found so far.
 * @return string What was typed, cleaned.
 */
function sxp_posted_box( $field, $if_empty, &$errors ) {
	$is_email = '_email' === substr( $field, -6 );
	$value    = sxp_posted( $field, $is_email ? 'email' : 'text' );
	if ( '' === $value ) {
		// An email address that was typed but is not one comes back empty from the clean-up: show what was typed.
		$typed = sxp_posted( $field );
		if ( $is_email && '' !== $typed ) {
			$errors[ $field ] = 'This email address does not look right.';
			return $typed;
		}
		$errors[ $field ] = $if_empty;
	} elseif ( $is_email && ! is_email( $value ) ) {
		$errors[ $field ] = 'This email address does not look right.';
	} elseif ( '_phone' === substr( $field, -6 ) && strlen( preg_replace( '/\D/', '', $value ) ) < 10 ) {
		$errors[ $field ] = 'Enter the full number, with at least 10 digits.';
	}
	return $value;
}

/**
 * A learner and a parent may not use the same email (owner, 17 Dec): each of them gets an account of their own.
 * The wording is Proposed until the owner confirms it. The page scripts hold the same line.
 */
function sxp_same_email_line() {
	return "The parent's email must be different from the learner's.";
}

/**
 * Adds that line under the parent's box when the two emails are the same. Capitals do not count.
 * Nothing is added while either box still has a problem of its own.
 */
function sxp_check_two_emails( $values, &$errors ) {
	$learner = strtolower( trim( (string) ( $values['learner_email'] ?? '' ) ) );
	$parent  = strtolower( trim( (string) ( $values['parent_email'] ?? '' ) ) );
	if ( '' !== $learner && $learner === $parent && ! isset( $errors['learner_email'] ) && ! isset( $errors['parent_email'] ) ) {
		$errors['parent_email'] = sxp_same_email_line();
	}
}

/**
 * A value in the page's address, as plain text.
 */
function sxp_asked( $name ) {
	// phpcs:ignore WordPress.Security.NonceVerification, WordPress.Security.ValidatedSanitizedInput -- only read, and cleaned here.
	return ( isset( $_GET[ $name ] ) && is_string( $_GET[ $name ] ) ) ? sanitize_text_field( wp_unslash( $_GET[ $name ] ) ) : '';
}

/**
 * Was a form sent to this page?
 */
function sxp_is_post() {
	return isset( $_SERVER['REQUEST_METHOD'] ) && 'POST' === $_SERVER['REQUEST_METHOD'];
}

/**
 * The hidden fields every public form carries: an empty box people never see (programs that fill in
 * every box give themselves away) and the time the page was drawn, signed so it cannot be made up.
 * The forms carry no one-time code (nonce): that code runs out, and a saved copy of the page would then
 * refuse everyone. The pages with forms are never saved as a copy.
 */
function sxp_form_guard_fields() {
	$time = (string) time();
	// A page drawn again after its form was sent (a box to fix, or the next step) keeps the first page's time,
	// so a person who then presses the button straight away is not taken for a program.
	$sent = explode( '.', sxp_posted( 'sxp_t' ), 2 );
	if ( 2 === count( $sent ) && ctype_digit( $sent[0] ) && hash_equals( wp_hash( 'sxp-form-' . $sent[0] ), $sent[1] ) && time() - (int) $sent[0] <= DAY_IN_SECONDS && (int) $sent[0] <= time() ) {
		$time = $sent[0];
	}
	echo '<div class="hp" aria-hidden="true"><label>Leave this box empty <input type="text" name="sxp_extra" value="" tabindex="-1" autocomplete="off"></label></div>';
	echo '<input type="hidden" name="sxp_t" value="' . esc_attr( $time . '.' . wp_hash( 'sxp-form-' . $time ) ) . '">';
}

/**
 * Does a sent form look like a person filled it in? The empty box is still empty, and the page was
 * drawn at least three seconds and at most a day ago.
 */
function sxp_form_ok() {
	if ( '' !== sxp_posted( 'sxp_extra' ) ) {
		return false;
	}
	$parts = explode( '.', sxp_posted( 'sxp_t' ), 2 );
	if ( 2 !== count( $parts ) || ! ctype_digit( $parts[0] ) || ! hash_equals( wp_hash( 'sxp-form-' . $parts[0] ), $parts[1] ) ) {
		return false;
	}
	$age = time() - (int) $parts[0];
	return $age >= (int) apply_filters( 'sxp_form_min_seconds', 3 ) && $age <= DAY_IN_SECONDS;
}

/**
 * Counts one use of a form from this connection and says whether it is still within the limit.
 * The address of the connection is not stored, only a scrambled form of it, and only for the hour.
 *
 * @param string $what Which form, for example 'register'.
 * @param int    $max  How many times an hour.
 */
function sxp_within_limit( $what, $max ) {
	$key   = sxp_limit_key( $what );
	$count = (int) get_transient( $key );
	if ( $count >= $max ) {
		return false;
	}
	set_transient( $key, $count + 1, HOUR_IN_SECONDS );
	return true;
}

/**
 * Has this connection used up a limit? Asks without counting a use.
 */
function sxp_limit_reached( $what, $max ) {
	return (int) get_transient( sxp_limit_key( $what ) ) >= $max;
}

/**
 * Where the count for one limit and this connection is kept.
 */
function sxp_limit_key( $what ) {
	$from = isset( $_SERVER['REMOTE_ADDR'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ) ) : '';
	return 'sxp_lim_' . md5( $what . '|' . $from . '|' . wp_salt() );
}

/**
 * A long random code, for an address only its owner knows or a file name nobody can guess.
 */
function sxp_random_code() {
	return bin2hex( random_bytes( 16 ) );
}

/**
 * The address of one of the theme's pages, for example sxp_page_url( 'packages' ). The theme keeps the list.
 */
function sxp_page_url( $key, $args = array() ) {
	return function_exists( 'sxp_url' ) ? sxp_url( $key, $args ) : home_url( '/' );
}
