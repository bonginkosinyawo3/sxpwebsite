<?php
/**
 * The working parts of the Choose Subjects page (the theme's page-choose-subjects.php) and of Checkout
 * (page-package-checkout.php).
 *
 * Choose Subjects opens for one package (?plan=caps-2) and asks, a step at a time: who is filling in the form,
 * their details, the grade, the subjects, as many as the package holds, and when in the month the card is to be
 * charged (the owner, 18 Dec 2026; the answers are in sxp_charge_options(), inc/subs.php). Then a summary.
 * The whole page is one form. With JavaScript the steps change in the page and the form is sent once, from
 * the summary. Without it every button sends the form and the server draws the next step.
 * From the summary the choice is saved as a package order (inc/orders.php) and the person goes to Checkout,
 * with a long random code in their address (?o=...) that stands for the order.
 *
 * Nobody chooses a package before registering (owner, 10 Dec 2026). The details step asks for the email the
 * person registered with. Going on from it, the learner's and the parent's email are looked up among the
 * registrations for the year whose fee is paid or has a Proof of Payment. Without one the form stays on the
 * details step and says so, with a link to Register. Nothing is saved without a registration.
 *
 * Checkout (at /package-checkout/; /checkout/ is Tutor LMS's own page) shows the saved order, and "Pay with
 * Paystack" takes the package's first payment on Paystack's own page (inc/billing-do.php, since 17 Dec 2026).
 */

defined( 'ABSPATH' ) || exit;

/**
 * The steps of the Choose Subjects page, in order.
 */
function sxp_choose_steps() {
	return array( 'who', 'details', 'grade', 'subjects', 'charge', 'summary' );
}

/**
 * What the Choose Subjects page shows for this visit. Call with an array to change some of it.
 */
function sxp_choose_state( $set = null ) {
	static $state = null;
	if ( null === $state ) {
		$state = array(
			'step'   => 'who',
			'plan'   => null,       // the package, from the theme's sxp_plan().
			'values' => array(
				'who'           => '',
				'parent_name'   => '',
				'parent_email'  => '',
				'learner_first' => '',
				'learner_last'  => '',
				'learner_email' => '',
				'grade'         => '',
				'subjects'      => array(),
				'charge'        => '',
			),
			'errors' => array(),    // a message for each box or step that needs fixing.
			'token'  => '',         // set when the choices of a saved order are being changed.
		);
	}
	if ( is_array( $set ) ) {
		$state = array_merge( $state, $set );
	}
	return $state;
}

/**
 * The name of the cookie that remembers which registration this browser made.
 */
function sxp_registered_cookie_name() {
	return 'sxp_registered';
}

if ( ! function_exists( 'sxp_registered_cookie' ) ) {
	/**
	 * Remembers, for a week, the registration this browser has just made: its private code, the one in the
	 * address of Register's last step. Scripts cannot read it. (The test stand-in has one of its own in place of
	 * this, to see what is kept.)
	 *
	 * @param string $token The registration's private code.
	 */
	function sxp_registered_cookie( $token ) {
		if ( headers_sent() ) {
			return;
		}
		setcookie(
			sxp_registered_cookie_name(),
			(string) $token,
			array(
				'expires'  => time() + WEEK_IN_SECONDS,
				'path'     => '/',
				'domain'   => defined( 'COOKIE_DOMAIN' ) && COOKIE_DOMAIN ? (string) COOKIE_DOMAIN : '',
				'secure'   => is_ssl(),
				'httponly' => true,
				'samesite' => 'Lax',
			)
		);
	}
}

/**
 * The registration this browser made, from its cookie: this year's, with its fee paid or a Proof of Payment sent.
 * Null when there is none. Only the browser that registered holds the code, so its details may be shown to it;
 * a typed email alone never shows anyone's details (sxp_choose_find_registration()).
 */
function sxp_registered_here() {
	$name   = sxp_registered_cookie_name();
	$token  = ( isset( $_COOKIE[ $name ] ) && is_string( $_COOKIE[ $name ] ) ) ? sanitize_text_field( wp_unslash( $_COOKIE[ $name ] ) ) : '';
	$record = '' !== $token ? sxp_registration_by_token( $token ) : null;
	return ( $record && $record['year'] === sxp_fact( 'year' ) && sxp_registration_settled( $record ) ) ? $record : null;
}

/**
 * The boxes of the details step, each with the message shown when it is left empty.
 * The parent's boxes are asked for only when the parent fills in the form.
 */
function sxp_choose_fields() {
	return array(
		'parent_name'   => "Enter the parent's full name.",
		'parent_email'  => "Enter the parent's email address.",
		'learner_first' => "Enter the learner's first name.",
		'learner_last'  => "Enter the learner's last name.",
		'learner_email' => "Enter the learner's email address.",
	);
}

/**
 * The subjects offered in each grade for a package's curriculum: grade => list of subjects.
 */
function sxp_choose_offer( $plan ) {
	$catalogue = sxp_catalogue();
	return isset( $catalogue[ $plan['curric'] ] ) ? $catalogue[ $plan['curric'] ]['grades'] : array();
}

/**
 * Which grades can take a package: grade => true when the grade has at least as many subjects as the package holds.
 */
function sxp_choose_grades( $plan ) {
	$grades = array();
	foreach ( sxp_choose_offer( $plan ) as $grade => $subjects ) {
		$grades[ $grade ] = count( $subjects ) >= $plan['subjects'];
	}
	return $grades;
}

/**
 * The step a box belongs to.
 */
function sxp_choose_step_of( $field ) {
	return in_array( $field, array( 'who', 'grade', 'subjects', 'charge' ), true ) ? $field : 'details';
}

/**
 * Checks the grade and the subjects against what the package and the grade allow. Problems are added to $errors.
 *
 * @return array The chosen subjects, in the order the grade lists them.
 */
function sxp_choose_check_classes( $plan, $grade, $subjects, &$errors ) {
	$grades = sxp_choose_grades( $plan );
	if ( empty( $grades[ $grade ] ) ) {
		$errors['grade'] = 'Choose a grade.';
		return array();
	}
	$offer  = sxp_choose_offer( $plan );
	$chosen = array_values( array_intersect( $offer[ $grade ], $subjects ) );
	if ( count( $chosen ) !== $plan['subjects'] || count( array_unique( $subjects ) ) !== count( $chosen ) ) {
		$errors['subjects'] = 'Choose ' . sxp_subject_words( $plan['subjects'] ) . '.';
	}
	return $chosen;
}

/**
 * The registration a package is linked to: the year's registration, with its fee paid or a Proof of Payment
 * sent, that holds one of the emails typed on the details step. 0 when there is none.
 *
 * The learner's email is tried first. Both the learner's and the parent's box of a registration are searched,
 * because people do not always remember which of the two emails they gave where. A parent with two children
 * registered gets the child whose first name was typed.
 */
function sxp_choose_registration( $values ) {
	$year   = sxp_fact( 'year' );
	$emails = array( $values['learner_email'] );
	if ( 'parent' === $values['who'] ) {
		$emails[] = $values['parent_email'];
	}
	$found = array();
	foreach ( array_unique( array_filter( $emails ) ) as $email ) {
		foreach ( array( 'learner_email', 'parent_email' ) as $field ) {
			foreach ( sxp_registration_find( $field, $email, 20 ) as $id ) {
				$record = sxp_registration_get( $id );
				if ( ! $record || $record['year'] !== $year || ! sxp_registration_settled( $record ) ) {
					continue;
				}
				if ( 'learner_email' === $field || 0 === strcasecmp( $record['learner_first'], $values['learner_first'] ) ) {
					return $id;
				}
				$found[] = $id;
			}
		}
	}
	return $found ? $found[0] : 0;
}

/**
 * Looks for the registration, counting the look-ups that find nothing: after 30 in an hour from one connection
 * no more are answered, so the form cannot be used to find out whose email is registered.
 * A problem is added to $errors: 'registration' when there is none, 'details' when the limit is reached.
 *
 * @return int The registration, or 0.
 */
function sxp_choose_find_registration( $values, &$errors ) {
	if ( sxp_limit_reached( 'registration_lookup', 30 ) ) {
		$errors['details'] = 'Too many forms were sent from this connection. Please try again in an hour.';
		return 0;
	}
	$id = sxp_choose_registration( $values );
	if ( ! $id ) {
		sxp_within_limit( 'registration_lookup', 30 );
		// The page holds this line's words, with the link to Register in it.
		$errors['registration'] = 'We could not find a registration under this email. Use the same email you registered with, or register first.';
	}
	return $id;
}

/**
 * Sends the visitor to another of the theme's pages and stops.
 */
function sxp_choose_leave( $key, $args = array() ) {
	wp_safe_redirect( sxp_page_url( $key, $args ) );
	exit;
}

add_action( 'template_redirect', 'sxp_choose_handle' );

/**
 * Runs before the Choose Subjects page is drawn: finds the package, and deals with a form that was sent.
 */
function sxp_choose_handle() {
	if ( ! is_page( 'choose-subjects' ) || ! function_exists( 'sxp_plan' ) ) {
		return;
	}
	// What this page shows depends on the visit, so no copy of it is saved, and search engines leave it out.
	nocache_headers();
	if ( ! defined( 'DONOTCACHEPAGE' ) ) {
		define( 'DONOTCACHEPAGE', true );
	}
	add_filter( 'wp_robots', 'wp_robots_sensitive_page' );

	$sent  = sxp_is_post() && 'choose' === sxp_posted( 'sxp_form' );
	$order = sxp_order_by_token( $sent ? sxp_posted( 'o' ) : sxp_asked( 'o' ) );
	if ( $order && 'awaiting_payment' !== $order['status'] ) {
		// Paid for or cancelled: there is nothing left to change here.
		if ( 'paid' === $order['status'] ) {
			sxp_choose_leave( 'checkout', array( 'o' => $order['token'] ) );
		}
		sxp_choose_leave( 'packages' );
	}
	$plan = sxp_plan( $sent ? sxp_posted( 'plan' ) : sxp_asked( 'plan' ) );
	if ( ! $plan && $order && ! $sent ) {
		$plan = sxp_plan( $order['plan'] );
	}
	// No such package, one whose price is not confirmed, or one no grade can take: back to the packages.
	if ( ! $plan || null === $plan['price'] || ! in_array( true, sxp_choose_grades( $plan ), true ) ) {
		sxp_choose_leave( 'packages' );
	}
	// The code of a saved order counts only for the package it was saved for.
	if ( $order && $order['plan'] !== $plan['key'] ) {
		$order = null;
	}
	sxp_choose_state(
		array(
			'plan'  => $plan,
			'token' => $order ? $order['token'] : '',
		)
	);

	if ( $sent ) {
		sxp_choose_submit( $plan, $order );
		return;
	}
	if ( ! $order ) {
		// The family registered in this browser: their details are filled in already, to check and change
		// (22 Dec, closing gap F4: they were typed twice).
		$mine = sxp_registered_here();
		if ( $mine ) {
			sxp_choose_state( array( 'values' => array_merge( sxp_choose_state()['values'], array_intersect_key( $mine, sxp_choose_fields() ) ) ) );
		}
	}
	if ( $order ) {
		// Back from Checkout: show the summary of what was saved, ready to change.
		$values = array_intersect_key( $order, sxp_choose_state()['values'] );
		$errors = array();
		$values['subjects'] = sxp_choose_check_classes( $plan, $values['grade'], $order['subject_list'], $errors );
		if ( isset( $errors['grade'] ) ) {
			$values['grade'] = '';
		}
		// An order saved before the question about the charge date was asked has no answer to it yet.
		$charge_done      = isset( sxp_charge_options()[ $values['charge'] ] );
		$values['charge'] = $charge_done ? $values['charge'] : '';
		sxp_choose_state(
			array(
				'values' => $values,
				// Should the subjects on offer have changed since, the person chooses again.
				'step'   => isset( $errors['grade'] ) ? 'grade' : ( $errors ? 'subjects' : ( $charge_done ? 'summary' : 'charge' ) ),
			)
		);
	}
}

/**
 * The form was sent: by one of its buttons when the page runs without JavaScript, or from the summary.
 */
function sxp_choose_submit( $plan, $order ) {
	$steps  = array_merge( sxp_choose_steps(), array( 'checkout' ) );
	$errors = array();
	$values = sxp_choose_state()['values'];

	// Who is filling in the form, and the grade: each from the button just pressed, or as chosen earlier.
	$values['who'] = '' !== sxp_posted( 'sxp_who' ) ? sxp_posted( 'sxp_who' ) : sxp_posted( 'who' );
	if ( ! in_array( $values['who'], array( 'parent', 'learner' ), true ) ) {
		$values['who'] = '';
		$errors['who'] = 'Choose who is filling in this form.';
	}
	foreach ( sxp_choose_fields() as $field => $if_empty ) {
		if ( 'parent_' === substr( $field, 0, 7 ) && 'parent' !== $values['who'] ) {
			continue;
		}
		$values[ $field ] = sxp_posted_box( $field, $if_empty, $errors );
	}
	if ( 'parent' === $values['who'] ) {
		sxp_check_two_emails( $values, $errors );
	}
	$grade_before       = sxp_posted( 'grade' );
	$values['grade']    = '' !== sxp_posted( 'sxp_grade' ) ? sxp_posted( 'sxp_grade' ) : $grade_before;
	// The ticked subjects belong to the grade they were ticked for.
	$ticked             = $values['grade'] === $grade_before ? sxp_posted_list( 'subjects' ) : array();
	$values['subjects'] = sxp_choose_check_classes( $plan, $values['grade'], $ticked, $errors );
	if ( isset( $errors['grade'] ) ) {
		$values['grade'] = '';
	}
	$values['charge'] = sxp_posted( 'charge' );
	if ( ! isset( sxp_charge_options()[ $values['charge'] ] ) ) {
		$values['charge'] = '';
		$errors['charge'] = 'Choose when you would like to be charged.';
	}

	// The page's script asks, before it leaves the details step, whether the details are right and registered.
	$asking = '' !== sxp_posted( 'sxp_check' );

	// Where the button leads.
	$at = array_search( sxp_posted( 'sxp_at' ), $steps, true );
	$at = false === $at ? 0 : (int) $at;
	$go = sxp_posted( 'sxp_go' );
	if ( '' !== sxp_posted( 'sxp_who' ) ) {
		$to = 1;
	} elseif ( '' !== sxp_posted( 'sxp_grade' ) ) {
		$to = 3;
	} elseif ( in_array( $go, $steps, true ) ) {
		$to = (int) array_search( $go, $steps, true );
	} else {
		// Enter was pressed in a box: the same as Continue on the step being shown.
		$to = min( $at + 1, count( $steps ) - 1 );
	}

	// Going on from the details, the person must be registered. Looked up once the details themselves are right.
	$registration = 0;
	$details_done = '' !== $values['who'];
	foreach ( array_keys( $errors ) as $field ) {
		$details_done = $details_done && 'details' !== sxp_choose_step_of( $field );
	}
	if ( $details_done && ( $asking || $to > 1 ) ) {
		$registration = sxp_choose_find_registration( $values, $errors );
	}
	if ( $asking ) {
		$shown = array();
		foreach ( $errors as $field => $message ) {
			if ( in_array( sxp_choose_step_of( $field ), array( 'who', 'details' ), true ) ) {
				$shown[ $field ] = $message;
			}
		}
		nocache_headers();
		wp_send_json(
			array(
				'ok'     => ! $shown,
				'errors' => (object) $shown,
			)
		);
	}

	// Going on, every step before the one asked for must be right. Going back, nothing is checked.
	$stop = null;
	foreach ( array_keys( $errors ) as $field ) {
		$step = (int) array_search( sxp_choose_step_of( $field ), $steps, true );
		if ( $step < $to && ( null === $stop || $step < $stop ) ) {
			$stop = $step;
		}
	}
	sxp_choose_state( array( 'values' => $values ) );
	if ( null !== $stop ) {
		$shown = array();
		foreach ( $errors as $field => $message ) {
			if ( sxp_choose_step_of( $field ) === $steps[ $stop ] ) {
				$shown[ $field ] = $message;
			}
		}
		sxp_choose_state(
			array(
				'step'   => $steps[ $stop ],
				'errors' => $shown,
			)
		);
		return;
	}
	if ( 'checkout' !== $steps[ $to ] ) {
		sxp_choose_state( array( 'step' => $steps[ $to ] ) );
		return;
	}

	// From here on the choice is being saved. First: is it a person, and within the hourly limit?
	$refusal = '';
	if ( ! sxp_form_ok() ) {
		$refusal = 'Something went wrong while sending the form. Please try again.';
	} elseif ( ! sxp_within_limit( 'order', 30 ) ) {
		$refusal = 'Too many forms were sent from this connection. Please try again in an hour.';
	}
	$saved = '' === $refusal ? sxp_choose_save( $plan, $values, $order, $registration ) : null;
	if ( ! $saved ) {
		sxp_choose_state(
			array(
				'step'   => 'summary',
				'errors' => array( 'form' => '' !== $refusal ? $refusal : 'We could not save your choice just now. Please try again in a few minutes.' ),
			)
		);
		return;
	}
	sxp_choose_leave( 'checkout', array( 'o' => $saved['token'] ) );
}

/**
 * Saves the choice as a package order: a new one, or the saved one the person came back to change.
 * An order always belongs to a registration: without one nothing is saved.
 *
 * @param int $registration The learner's registration, from sxp_choose_find_registration().
 * @return array|null The order, or null when it could not be saved.
 */
function sxp_choose_save( $plan, $values, $order, $registration ) {
	if ( ! $registration ) {
		return null;
	}
	$year = sxp_fact( 'year' );
	$data = array(
		'plan'     => $plan['key'],
		'curric'   => $plan['curric'],
		'size'     => $plan['subjects'],
		// The price is the package's own, never one that came with the form.
		'price'    => $plan['price'],
		'grade'    => $values['grade'],
		'subjects' => implode( '|', $values['subjects'] ),
		'year'     => $year,
		'status'   => 'awaiting_payment',
	);
	foreach ( array( 'who', 'parent_name', 'parent_email', 'learner_first', 'learner_last', 'learner_email', 'charge' ) as $field ) {
		$data[ $field ] = $values[ $field ];
	}
	if ( 'parent' !== $values['who'] ) {
		$data['parent_name']  = '';
		$data['parent_email'] = '';
	}
	$data['registration'] = (string) (int) $registration;
	if ( $order ) {
		// Saved again: the day it waits at Checkout before a reminder starts again.
		$data['made_at'] = (string) sxp_now()->getTimestamp();
		sxp_order_set( $order['id'], $data );
		wp_update_post(
			array(
				'ID'         => $order['id'],
				'post_title' => sxp_order_title( $data ),
			)
		);
		return sxp_order_get( $order['id'] );
	}
	$id = sxp_order_create( $data );
	return $id ? sxp_order_get( $id ) : null;
}

// ---------- Checkout ----------

/**
 * What the Checkout page shows for this visit: the order, the step ('pay' or 'done'), the line under the button
 * ('' for none), and whether the payment is in and the package is still being set up (the button is then off).
 */
function sxp_checkout_state( $set = null ) {
	static $state = array(
		'step'       => 'pay',
		'order'      => null,
		'note'       => '',
		'setting_up' => false,
		// after "send the link again" on a paid order: the line that says what happened
		'again'      => '',
	);
	if ( is_array( $set ) ) {
		$state = array_merge( $state, $set );
	}
	return $state;
}

/**
 * Can a package be paid for on the website? Yes once a Paystack key is saved and staff have switched package
 * payments on (Registrations, Settings). Until then Checkout shows the order and says so.
 */
function sxp_checkout_ready() {
	return function_exists( 'sxp_paystack_ready' ) && sxp_paystack_ready() && '1' === sxp_setting( 'packages_on' );
}

add_action( 'template_redirect', 'sxp_checkout_handle' );

/**
 * Runs before the Checkout page is drawn: finds the order the code in the address stands for, starts the
 * payment when the button was pressed, and asks Paystack about it when the person comes back.
 */
function sxp_checkout_handle() {
	if ( ! is_page( 'package-checkout' ) || ! function_exists( 'sxp_plan' ) ) {
		return;
	}
	nocache_headers();
	if ( ! defined( 'DONOTCACHEPAGE' ) ) {
		define( 'DONOTCACHEPAGE', true );
	}
	add_filter( 'wp_robots', 'wp_robots_sensitive_page' );
	$order = sxp_order_by_token( sxp_asked( 'o' ) );
	if ( ! $order || 'cancelled' === $order['status'] ) {
		sxp_choose_leave( 'packages' );
	}
	if ( sxp_is_post() && 'pay' === sxp_posted( 'sxp_form' ) ) {
		sxp_bill_checkout_pay( $order );
	}
	if ( sxp_is_post() && 'again' === sxp_posted( 'sxp_form' ) ) {
		sxp_checkout_send_again( $order );
	}
	if ( '' !== sxp_asked( 'back' ) && 'awaiting_payment' === $order['status'] ) {
		sxp_bill_checkout_back( $order );
	}
	// Paid, with the accounts and classes still to be made (it is tried again every hour): nobody pays twice.
	$first      = 'awaiting_payment' === $order['status'] ? sxp_bill_first_payment( $order, false ) : null;
	$setting_up = $first && 'paid' === $first['status'];
	$lines      = sxp_checkout_lines();
	$word       = $setting_up ? 'setting_up' : sxp_asked( 'pay' );
	sxp_checkout_state(
		array(
			'order'      => $order,
			'step'       => 'paid' === $order['status'] ? 'done' : 'pay',
			'note'       => ( 'paid' !== $order['status'] && isset( $lines[ $word ] ) && ( $setting_up || 'setting_up' !== $word ) ) ? $lines[ $word ] : '',
			'setting_up' => (bool) $setting_up,
			'again'      => 'paid' === $order['status'] ? (string) ( sxp_checkout_again_lines()[ sxp_asked( 'again' ) ] ?? '' ) : '',
		)
	);
}

/**
 * What Checkout says after "send the link again".
 */
function sxp_checkout_again_lines() {
	$phone = function_exists( 'sxp_fact' ) ? sxp_fact( 'phone' ) : '';
	return array(
		'sent'        => 'We have sent the link again. It can take a few minutes to arrive.',
		'wait'        => 'We have sent the link a few times already. Check your spam folder, or WhatsApp us on ' . $phone . '.',
		'unavailable' => 'We could not send the link just now. Please try again in a few minutes.',
	);
}

/**
 * "Send the link again" on a paid order (22 Dec): the emails with the link to set a password go out once more,
 * to the learner's account and to the parent's when a parent paid. The page never shows an address, and whoever
 * holds the order's code learns nothing new: the email goes to the addresses the order was made with. Five times
 * for an order at most, and five an hour from one connection.
 */
function sxp_checkout_send_again( $order ) {
	$go = function ( $word = '' ) use ( $order ) {
		sxp_choose_leave( 'checkout', array( 'o' => $order['token'] ) + ( '' !== $word ? array( 'again' => $word ) : array() ) );
	};
	if ( 'paid' !== $order['status'] ) {
		$go();
	}
	if ( ! sxp_form_ok() ) {
		$go( 'unavailable' );
	}
	$count = (int) get_post_meta( $order['id'], '_sxp_again', true );
	if ( $count >= 5 || ! sxp_within_limit( 'checkout-again', 5 ) ) {
		$go( 'wait' );
	}
	$sub = function_exists( 'sxp_sub_get' ) ? sxp_sub_get( (int) get_post_meta( $order['id'], '_sxp_sub', true ) ) : null;
	$ids = $sub ? array_values( array_unique( array_filter( array( (int) $sub['learner'], (int) $sub['holder'] ) ) ) ) : array();
	if ( ! $ids ) {
		$go( 'unavailable' );
	}
	update_post_meta( $order['id'], '_sxp_again', (string) ( $count + 1 ) );
	sxp_family_welcome( $ids );
	$go( 'sent' );
}
