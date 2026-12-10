<?php
/**
 * The working parts of the Contact Us page (the theme's page-contact-us.php): a short form whose message
 * is emailed to us. Nothing is kept on the site.
 */

defined( 'ABSPATH' ) || exit;

/**
 * What the page shows for this visit. Call with an array to change some of it.
 */
function sxp_contact_state( $set = null ) {
	static $state = null;
	if ( null === $state ) {
		$state = array(
			'sent'   => false,      // true once a message went off: the page says thank you.
			'values' => array(),    // what was typed, to show again after a problem.
			'errors' => array(),    // a message for each box that needs fixing.
		);
	}
	if ( is_array( $set ) ) {
		$state = array_merge( $state, $set );
	}
	return $state;
}

add_action( 'template_redirect', 'sxp_contact_handle' );

/**
 * Runs before the Contact Us page is drawn.
 */
function sxp_contact_handle() {
	if ( ! is_page( 'contact-us' ) || ! function_exists( 'sxp_fact' ) ) {
		return;
	}
	nocache_headers();
	if ( ! defined( 'DONOTCACHEPAGE' ) ) {
		define( 'DONOTCACHEPAGE', true );
	}
	if ( ! sxp_is_post() || 'contact' !== sxp_posted( 'sxp_form' ) ) {
		sxp_contact_state( array( 'sent' => '1' === sxp_asked( 'sent' ) ) );
		return;
	}

	$values = array(
		'name'    => sxp_posted( 'name' ),
		'email'   => sxp_posted( 'email', 'email' ),
		'message' => sxp_posted( 'message', 'message' ),
	);
	$errors = array();
	if ( '' === $values['name'] ) {
		$errors['name'] = 'Enter your name.';
	}
	if ( '' === $values['email'] || ! is_email( $values['email'] ) ) {
		$typed            = sxp_posted( 'email' );
		$errors['email']  = '' === $typed ? 'Enter your email address.' : 'This email address does not look right.';
		$values['email']  = $typed;
	}
	if ( '' === $values['message'] ) {
		$errors['message'] = 'Write your message.';
	} elseif ( strlen( $values['message'] ) > 5000 ) {
		$errors['message'] = 'The message is too long. Please keep it under 5,000 characters.';
	}
	if ( ! $errors ) {
		if ( ! sxp_form_ok() ) {
			$errors['form'] = 'Something went wrong while sending the form. Please try again.';
		} elseif ( ! sxp_within_limit( 'contact', 10 ) ) {
			$errors['form'] = 'Too many messages were sent from this connection. Please try again in an hour, or WhatsApp us.';
		}
	}
	if ( ! $errors ) {
		$lines = array(
			'A message from the Contact Us page.',
			'',
			'Name: ' . $values['name'],
			'Email: ' . $values['email'],
			'',
			$values['message'],
		);
		// The address was checked above and holds no line break, so it is safe in a header. Reply goes to the sender.
		$sent = wp_mail( sxp_setting( 'notify_email' ), 'Website message from ' . $values['name'], implode( "\n", $lines ), array( 'Reply-To: ' . $values['email'] ) );
		if ( $sent ) {
			wp_safe_redirect( sxp_page_url( 'contact', array( 'sent' => '1' ) ) );
			exit;
		}
		$errors['form'] = 'We could not send your message just now. Please try again in a few minutes, or WhatsApp us.';
	}
	sxp_contact_state(
		array(
			'values' => $values,
			'errors' => $errors,
		)
	);
}
