<?php
/**
 * The working parts of the Register page (the theme's page-register.php).
 *
 * The page asks "Have You Registered With Us Yet?".
 *   Yes: the email used and a Proof of Payment of the fee. Staff are told; the person goes on to the packages.
 *   No:  the registration form, then the fee: online through Paystack, or by EFT with a Proof of Payment.
 *        Then "Registration Successful", an email to the parent and the learner, and an email to staff.
 *
 * Every person who starts a registration gets a long random code in their own address (?r=...), so they
 * can be sent to Paystack and come back, or come back to pay, without typing everything again.
 * A form that was sent always ends in a new address (a redirect), so pressing Back or reloading the page
 * never sends it twice.
 */

defined( 'ABSPATH' ) || exit;

/**
 * What the page shows for this visit. Call with an array to change some of it.
 */
function sxp_register_state( $set = null ) {
	static $state = null;
	if ( null === $state ) {
		$state = array(
			'step'   => 'ask',      // ask, proof, form, pay or done.
			'values' => array(),    // what was typed, to show again after a problem.
			'errors' => array(),    // a message for each box that needs fixing.
			'notice' => '',         // failed, checking or unavailable: a line about an online payment.
			'method' => '',         // online or eft, as chosen so far.
			'token'  => '',         // set when the payment is for a registration that is already saved.
			'code'   => '',         // the payment reference the fee step shows, once it is known.
		);
	}
	if ( is_array( $set ) ) {
		$state = array_merge( $state, $set );
	}
	return $state;
}

/**
 * The boxes of the registration form, each with the message shown when it is left empty.
 */
function sxp_register_fields() {
	return array(
		'learner_first' => "Enter the learner's first name.",
		'learner_last'  => "Enter the learner's last name.",
		'learner_email' => "Enter the learner's email address.",
		'learner_phone' => "Enter the learner's WhatsApp number.",
		'parent_name'   => "Enter the parent's full name.",
		'parent_phone'  => "Enter the parent's WhatsApp number.",
		'parent_email'  => "Enter the parent's email address.",
	);
}

/**
 * The payment reference the fee step shows, such as REG-1042 (owner, 17 and 18 Dec).
 *
 * For a registration that is already saved it is that registration's own. For a form still being filled in,
 * one is drawn when the page is drawn and travels with the form (the hidden box sxp_code), so the family
 * sees one reference from the moment they open the fee step to the email that says they are registered.
 * Nothing is saved until the fee step is sent: a reference that was shown and never used is simply free again.
 */
function sxp_register_code() {
	$state = sxp_register_state();
	if ( '' !== $state['token'] ) {
		$record = sxp_registration_by_token( $state['token'] );
		return $record ? sxp_registration_code( $record ) : '';
	}
	if ( ! sxp_code_looks_right( $state['code'] ) ) {
		$state = sxp_register_state( array( 'code' => sxp_code_for_new( sxp_posted( 'sxp_code' ) ) ) );
	}
	return $state['code'];
}

/**
 * The fee in cents, as Paystack counts it.
 */
function sxp_fee_cents() {
	return sxp_fee_rand() * 100;
}

/**
 * The fee the Register page asks for, as "R125": the fee of the registration being paid for when it is saved
 * already, else the fee as it is today.
 */
function sxp_register_fee() {
	$state  = sxp_register_state();
	$record = '' !== $state['token'] ? sxp_registration_by_token( $state['token'] ) : null;
	return 'R' . ( $record ? sxp_registration_fee_rand( $record ) : sxp_fee_rand() );
}

/**
 * Sends the visitor to the Register page, at a step of it, and stops.
 */
function sxp_register_go( $args = array() ) {
	wp_safe_redirect( sxp_page_url( 'register', $args ) );
	exit;
}

add_action( 'template_redirect', 'sxp_register_handle' );

/**
 * Runs before the Register page is drawn: works out the step, and deals with a form that was sent.
 */
function sxp_register_handle() {
	if ( ! is_page( 'register' ) || ! function_exists( 'sxp_fact' ) ) {
		return;
	}
	// What this page shows depends on the visit, so no copy of it is saved.
	nocache_headers();
	if ( ! defined( 'DONOTCACHEPAGE' ) ) {
		define( 'DONOTCACHEPAGE', true );
	}

	if ( sxp_is_post() ) {
		$form = sxp_posted( 'sxp_form' );
		if ( 'register' === $form ) {
			sxp_register_submit();
		} elseif ( 'pay' === $form ) {
			sxp_register_pay_later();
		} elseif ( 'proof' === $form ) {
			sxp_register_returning();
		}
		return;
	}

	$step = sxp_asked( 'step' );
	if ( 'return' === $step ) {
		sxp_register_back_from_paystack( sxp_registration_by_token( sxp_asked( 'r' ) ) );
	}
	if ( 'done' === $step || 'pay' === $step ) {
		$record = sxp_registration_by_token( sxp_asked( 'r' ) );
		if ( ! $record ) {
			sxp_register_go();
		}
		if ( sxp_registration_settled( $record ) ) {
			if ( 'done' !== $step ) {
				sxp_register_go( array( 'step' => 'done', 'r' => $record['token'] ) );
			}
			// This browser is remembered as the one that registered, so Choose Subjects need not ask again (inc/choose.php).
			sxp_registered_cookie( $record['token'] );
			sxp_register_state( array( 'step' => 'done' ) );
			return;
		}
		if ( 'pay' !== $step ) {
			sxp_register_go( array( 'step' => 'pay', 'r' => $record['token'] ) );
		}
		$notice = sxp_asked( 'pay' );
		sxp_register_state(
			array(
				'step'   => 'pay',
				'token'  => $record['token'],
				'notice' => in_array( $notice, array( 'failed', 'checking', 'unavailable' ), true ) ? $notice : '',
				'method' => sxp_paystack_ready() ? 'online' : 'eft',
			)
		);
		return;
	}
	sxp_register_state(
		array(
			'step'   => in_array( $step, array( 'proof', 'form' ), true ) ? $step : 'ask',
			'method' => sxp_paystack_ready() ? 'online' : 'eft',
		)
	);
}

/**
 * The payment choice that was sent: 'online' or 'eft'.
 */
function sxp_register_method() {
	$sent = sxp_posted( 'paymethod' );
	// With no choice sent, it is online when that is switched on and EFT when it is not.
	return ( 'eft' === $sent || ( 'online' !== $sent && ! sxp_paystack_ready() ) ) ? 'eft' : 'online';
}

/**
 * Counts this form against the hourly limit for the connection. Returns a message when the limit is reached.
 */
function sxp_register_over_limit() {
	return sxp_within_limit( 'register', 60 ) ? '' : 'Too many forms were sent from this connection. Please try again in an hour.';
}

/**
 * Reads the payment choice that came with a form. For an EFT it looks at the Proof of Payment and returns
 * the checked file, which is kept once the registration itself is saved. A problem is added to $errors.
 */
function sxp_register_payment( $method, &$errors ) {
	if ( 'eft' !== $method ) {
		if ( ! sxp_paystack_ready() ) {
			$errors['paymethod'] = 'Online payment is not switched on yet. Please pay by EFT.';
		}
		return null;
	}
	$proof = sxp_proof_check( 'proof' );
	if ( null === $proof ) {
		$errors['proof'] = 'Attach your Proof of Payment. A PDF, JPG or PNG file.';
	} elseif ( is_wp_error( $proof ) ) {
		$errors['proof'] = $proof->get_error_message();
		return null;
	}
	return $proof;
}

/**
 * The registration form was sent.
 * With "Continue" (only when the page runs without JavaScript) the details are checked and the payment step shown.
 * With the payment button the details are checked again, saved, and the fee is taken.
 */
function sxp_register_submit() {
	$values = array();
	$errors = array();
	foreach ( sxp_register_fields() as $field => $if_empty ) {
		$values[ $field ] = sxp_posted_box( $field, $if_empty, $errors );
	}
	sxp_check_two_emails( $values, $errors );
	$values['terms'] = '' !== sxp_posted( 'terms' ) ? '1' : '';
	if ( '' === $values['terms'] ) {
		$errors['terms'] = 'Tick the box to accept the Terms & Conditions and Privacy Policy.';
	}
	$only_next = '' !== sxp_posted( 'sxp_next' );
	$method    = sxp_register_method();
	$year      = sxp_fact( 'year' );
	sxp_register_state(
		array(
			'values' => $values,
			'method' => $method,
		)
	);
	if ( $errors ) {
		sxp_register_state(
			array(
				'step'   => 'form',
				'errors' => $errors,
			)
		);
		return;
	}
	if ( $only_next ) {
		sxp_register_state( array( 'step' => 'pay' ) );
		return;
	}

	// From here on the form is being sent for good. First: is it a person, and within the hourly limit?
	$refusal = sxp_form_ok() ? sxp_register_over_limit() : 'Something went wrong while sending the form. Please try again.';
	if ( '' !== $refusal ) {
		sxp_register_state(
			array(
				'step'   => 'pay',
				'errors' => array( 'form' => $refusal ),
			)
		);
		return;
	}

	// A learner who is registered already is not registered, or charged, twice.
	foreach ( sxp_registration_find( 'learner_email', $values['learner_email'], 10 ) as $id ) {
		$earlier = sxp_registration_get( $id );
		if ( $earlier && $earlier['year'] === $year && sxp_registration_settled( $earlier ) ) {
			sxp_register_state(
				array(
					'step'   => 'form',
					'errors' => array( 'learner_email' => "This learner is already registered for $year. Go back and choose Yes to continue." ),
				)
			);
			return;
		}
	}

	$proof = sxp_register_payment( $method, $errors );
	if ( $errors ) {
		sxp_register_state(
			array(
				'step'   => 'pay',
				'errors' => $errors,
			)
		);
		return;
	}

	$id     = sxp_registration_create(
		array_merge(
			array_intersect_key( $values, sxp_register_fields() ),
			array(
				'year'     => $year,
				'method'   => $method,
				'status'   => 'awaiting_payment',
				'terms_at' => gmdate( 'Y-m-d H:i' ) . ' UTC',
				'code'     => sxp_register_code(),
			)
		)
	);
	$record = $id ? sxp_registration_get( $id ) : null;
	if ( ! $record ) {
		sxp_register_state(
			array(
				'step'   => 'pay',
				'errors' => array( 'form' => 'We could not save your registration just now. Please try again in a few minutes.' ),
			)
		);
		return;
	}
	if ( 'eft' === $method ) {
		sxp_register_settle_by_proof( $record, $proof );
		return;
	}
	sxp_register_send_to_paystack( $record );
}

/**
 * Someone is paying for a registration that is already saved (an online payment did not go through, or was left).
 * The code in their address stands for the form they filled in earlier.
 */
function sxp_register_pay_later() {
	$record = sxp_registration_by_token( sxp_posted( 'r' ) );
	if ( ! $record ) {
		sxp_register_go();
	}
	if ( sxp_registration_settled( $record ) ) {
		sxp_register_go( array( 'step' => 'done', 'r' => $record['token'] ) );
	}
	$method  = sxp_register_method();
	$errors  = array();
	$proof   = null;
	$refusal = sxp_register_over_limit();
	if ( '' !== $refusal ) {
		$errors['form'] = $refusal;
	} else {
		$proof = sxp_register_payment( $method, $errors );
	}
	if ( $errors ) {
		sxp_register_state(
			array(
				'step'   => 'pay',
				'token'  => $record['token'],
				'method' => $method,
				'errors' => $errors,
			)
		);
		return;
	}
	if ( 'eft' === $method ) {
		sxp_register_settle_by_proof( $record, $proof );
		return;
	}
	sxp_register_send_to_paystack( $record );
}

/**
 * A Proof of Payment came with a registration: lock it away, tell everyone, and show "Registration Successful".
 * If the file cannot be kept, the registration stays saved and waits for its payment, and the person is asked
 * to send the file again.
 */
function sxp_register_settle_by_proof( $record, $proof ) {
	if ( ! sxp_registration_keep_proof( $record['id'], $proof ) ) {
		sxp_register_state(
			array(
				'step'   => 'pay',
				'token'  => $record['token'],
				'method' => 'eft',
				'errors' => array( 'form' => 'We could not save your Proof of Payment just now. Please try again in a few minutes.' ),
			)
		);
		return;
	}
	sxp_registration_set(
		$record['id'],
		array(
			'method' => 'eft',
			'status' => 'proof_uploaded',
		)
	);
	sxp_register_tell( $record['id'] );
	sxp_register_go( array( 'step' => 'done', 'r' => $record['token'] ) );
}

/**
 * Sends the emails for a registration, once: a second visit or a second check sends nothing more.
 */
function sxp_register_tell( $id ) {
	if ( add_post_meta( $id, '_sxp_told', gmdate( 'Y-m-d H:i' ), true ) ) {
		sxp_mail_registered( sxp_registration_get( $id ) );
	}
}

/**
 * Starts an online payment of the fee and sends the person to Paystack's payment page.
 */
function sxp_register_send_to_paystack( $record ) {
	// A new name for every try, so an abandoned try can never be mistaken for this one.
	$reference = 'sxp-reg-' . $record['id'] . '-' . substr( sxp_random_code(), 0, 12 );
	sxp_registration_set(
		$record['id'],
		array(
			'method'    => 'online',
			'reference' => $reference,
			// Every try is kept: a person may still finish an earlier try left open in another tab.
			'tried'     => trim( $record['tried'] . ',' . $reference, ',' ),
		)
	);
	$page = sxp_paystack_start(
		$reference,
		'' !== $record['parent_email'] ? $record['parent_email'] : $record['learner_email'],
		100 * sxp_registration_fee_rand( $record ),
		sxp_page_url( 'register', array( 'step' => 'return', 'r' => $record['token'] ) ),
		array(
			'registration' => (int) $record['id'],
			'paying_for'   => $record['year'] . ' registration fee',
		)
	);
	if ( is_wp_error( $page ) ) {
		sxp_register_go( array( 'step' => 'pay', 'r' => $record['token'], 'pay' => 'unavailable' ) );
	}
	// If the person pays and then closes the page before coming back, the payment is still picked up.
	if ( ! wp_next_scheduled( 'sxp_recheck_fee', array( (int) $record['id'] ) ) ) {
		wp_schedule_single_event( time() + 15 * MINUTE_IN_SECONDS, 'sxp_recheck_fee', array( (int) $record['id'] ) );
	}
	// phpcs:ignore WordPress.Security.SafeRedirect -- Paystack's own payment page; sxp_paystack_start() checked the address.
	wp_redirect( $page );
	exit;
}

/**
 * Asks Paystack about a registration's payment and, when it is paid, marks the registration and sends the emails.
 *
 * @return string 'paid', 'failed', 'pending' or 'unknown' (Paystack could not be asked).
 */
function sxp_register_confirm_payment( $record ) {
	// The latest try first, then up to four earlier ones.
	$tries = array_slice( array_reverse( array_filter( explode( ',', $record['tried'] ) ) ), 0, 5 );
	$seen  = array();
	foreach ( $tries as $reference ) {
		$check = sxp_paystack_check( $reference, 100 * sxp_registration_fee_rand( $record ) );
		if ( is_wp_error( $check ) ) {
			$seen['unknown'] = true;
			continue;
		}
		if ( 'paid' === $check['result'] ) {
			sxp_registration_set(
				$record['id'],
				array(
					'status'    => 'paid',
					'reference' => $reference,
					'amount'    => $check['amount'],
					'paid_at'   => $check['paid_at'],
				)
			);
			sxp_register_tell( $record['id'] );
			return 'paid';
		}
		$seen[ $check['result'] ] = true;
	}
	// Not paid on any try. "Still under way" on one of them counts before "could not ask", and that before "failed".
	foreach ( array( 'pending', 'unknown' ) as $result ) {
		if ( isset( $seen[ $result ] ) ) {
			return $result;
		}
	}
	return 'failed';
}

/**
 * The person is back from Paystack's payment page.
 */
function sxp_register_back_from_paystack( $record ) {
	if ( ! $record ) {
		sxp_register_go();
	}
	$mine = array( 'r' => $record['token'] );
	if ( sxp_registration_settled( $record ) ) {
		sxp_register_go( array( 'step' => 'done' ) + $mine );
	}
	$result = sxp_register_confirm_payment( $record );
	if ( 'paid' === $result ) {
		sxp_register_go( array( 'step' => 'done' ) + $mine );
	}
	sxp_register_go( array( 'step' => 'pay', 'pay' => 'failed' === $result ? 'failed' : 'checking' ) + $mine );
}

add_action(
	'sxp_recheck_fee',
	function ( $id ) {
		$record = sxp_registration_get( $id );
		if ( ! $record || sxp_registration_settled( $record ) ) {
			return;
		}
		$result = sxp_register_confirm_payment( $record );
		// Still not known a quarter of an hour later: look once more in an hour, then leave it to staff.
		if ( in_array( $result, array( 'pending', 'unknown' ), true ) && ! get_post_meta( $id, '_sxp_rechecked', true ) ) {
			update_post_meta( $id, '_sxp_rechecked', '1' );
			wp_schedule_single_event( time() + HOUR_IN_SECONDS, 'sxp_recheck_fee', array( (int) $id ) );
		}
	}
);

/**
 * "Yes, I have registered": the email used and a Proof of Payment of the fee.
 * Whether or not the email is known to us, the answer is the same: on to the packages. Staff match it up.
 */
function sxp_register_returning() {
	$email  = sxp_posted( 'email', 'email' );
	$errors = array();
	$proof  = null;
	if ( '' === $email || ! is_email( $email ) ) {
		$errors['email'] = '' === sxp_posted( 'email' ) ? 'Enter the email you registered with.' : 'This email address does not look right.';
	} else {
		$refusal = sxp_form_ok() ? sxp_register_over_limit() : 'Something went wrong while sending the form. Please try again.';
		if ( '' !== $refusal ) {
			$errors['form'] = $refusal;
		} else {
			$proof = sxp_proof_check( 'proof' );
			if ( null === $proof ) {
				$errors['proof'] = 'Attach your Proof of Payment. A PDF, JPG or PNG file.';
			} elseif ( is_wp_error( $proof ) ) {
				$errors['proof'] = $proof->get_error_message();
			}
		}
	}
	if ( $errors ) {
		sxp_register_state(
			array(
				'step'   => 'proof',
				'values' => array( 'email' => '' !== $email ? $email : sxp_posted( 'email' ) ),
				'errors' => $errors,
			)
		);
		return;
	}

	$ids    = sxp_registration_find( 'learner_email', $email );
	$ids    = $ids ? $ids : sxp_registration_find( 'parent_email', $email );
	$record = $ids ? sxp_registration_get( $ids[0] ) : null;
	$made   = 0;
	if ( ! $record ) {
		// Not in our list: most likely registered on the previous website. Keep the claim for staff to match.
		$made   = sxp_registration_create(
			array(
				'learner_email' => $email,
				'year'          => sxp_fact( 'year' ),
				'method'        => 'returning',
				'status'        => 'proof_uploaded',
			)
		);
		$record = $made ? sxp_registration_get( $made ) : null;
	}
	// A registration that holds five files already takes no more: staff have been told about it before.
	$full = $record && sxp_registration_proofs_full( $record );
	if ( ! $record || ( ! $full && ! sxp_registration_keep_proof( $record['id'], $proof ) ) ) {
		if ( $made ) {
			wp_delete_post( $made, true );
		}
		sxp_register_state(
			array(
				'step'   => 'proof',
				'values' => array( 'email' => $email ),
				'errors' => array( 'form' => 'We could not save your Proof of Payment just now. Please try again in a few minutes.' ),
			)
		);
		return;
	}
	if ( ! $full && 'awaiting_payment' === $record['status'] ) {
		// They filled in the form here earlier and have now paid by EFT: this completes that registration.
		sxp_registration_set(
			$record['id'],
			array(
				'method' => 'eft',
				'status' => 'proof_uploaded',
			)
		);
		sxp_register_tell( $record['id'] );
	} elseif ( ! $full ) {
		sxp_mail_returning( $record );
	}
	wp_safe_redirect( sxp_page_url( 'packages' ) );
	exit;
}
