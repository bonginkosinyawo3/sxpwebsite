<?php
/**
 * The emails this plugin sends, as plain text.
 */

defined( 'ABSPATH' ) || exit;

/**
 * The fee as a number of rand, from the theme's figures ("R125" becomes 125).
 */
function sxp_fee_rand() {
	return function_exists( 'sxp_fact' ) ? (int) preg_replace( '/\D/', '', sxp_fact( 'fee' ) ) : 0;
}

/**
 * Sends the "you are registered" email to the parent and the learner, and tells staff.
 * Sent once the fee is paid online or the Proof of Payment is in.
 */
function sxp_mail_registered( $record ) {
	$learner = trim( $record['learner_first'] . ' ' . $record['learner_last'] );
	$year    = $record['year'];
	$fee     = 'R' . sxp_fee_rand();
	$phone   = function_exists( 'sxp_fact' ) ? sxp_fact( 'phone' ) : '';

	if ( 'paid' === $record['status'] ) {
		$payment = "Registration fee: $fee, paid online.\nPayment reference: " . $record['reference'];
	} else {
		$payment = "Registration fee: $fee, paid by EFT.\nWe have your Proof of Payment and will check it against our account.";
	}
	$next = 'Next, choose your package: ' . sxp_page_url( 'packages' );
	if ( function_exists( 'sxp_on_sale' ) && ! sxp_on_sale() ) {
		$next .= "\nPackages go on sale on " . sxp_fact( 'sale_date' ) . '.';
	}

	$lines = array(
		'Hello ' . $record['parent_name'] . ' and ' . $record['learner_first'] . ',',
		'',
		"$learner is registered for $year enrolment at ScienceXperts eTutoring.",
		'',
		$payment,
		'',
		$next,
		'',
		'If you have a question, WhatsApp us on ' . $phone . '.',
		'',
		'ScienceXperts eTutoring',
	);
	$to    = array_values( array_unique( array_filter( array( $record['parent_email'], $record['learner_email'] ) ) ) );
	if ( $to ) {
		wp_mail( $to, "You are registered for $year at ScienceXperts eTutoring", implode( "\n", $lines ) );
	}

	$methods = array(
		'paid'           => 'Paid online through Paystack. Reference: ' . $record['reference'],
		'proof_uploaded' => 'Paid by EFT. The Proof of Payment is waiting to be checked.',
	);
	$staff   = array(
		"New $year registration.",
		'',
		'Learner: ' . $learner,
		'Learner email: ' . $record['learner_email'],
		'Learner WhatsApp number: ' . $record['learner_phone'],
		'Parent or guardian: ' . $record['parent_name'],
		'Parent email: ' . $record['parent_email'],
		'Parent WhatsApp number: ' . $record['parent_phone'],
		'',
		$methods[ $record['status'] ] ?? '',
		'',
		'Open it: ' . admin_url( 'post.php?post=' . (int) $record['id'] . '&action=edit' ),
	);
	wp_mail( sxp_setting( 'notify_email' ), "New $year registration: $learner", implode( "\n", $staff ) );
}

/**
 * Tells staff that someone who says they registered before has sent in a Proof of Payment.
 * The file itself is never put in an email: staff open it from the registration's screen.
 */
function sxp_mail_returning( $record ) {
	$lines = array(
		'Someone who says they have registered already sent a Proof of Payment of the registration fee.',
		'',
		'Email they gave: ' . $record['learner_email'],
		'',
		'The file is kept with the registration it was matched to, or the new one made for it. Open it there: ' . admin_url( 'post.php?post=' . (int) $record['id'] . '&action=edit' ),
	);
	wp_mail( sxp_setting( 'notify_email' ), 'Proof of Payment from an earlier registration: ' . $record['learner_email'], implode( "\n", $lines ) );
}

/**
 * A tutor application came in: staff are told, and the applicant gets a short confirmation.
 * The applicant's files are never put in an email. Staff open them from the application's screen.
 */
function sxp_mail_application( $record ) {
	if ( ! $record ) {
		return;
	}
	$phone = function_exists( 'sxp_fact' ) ? sxp_fact( 'phone' ) : '';
	$lines = array(
		'Hello ' . $record['full_name'] . ',',
		'',
		'Thank you for applying for the position of ' . $record['job_title'] . ' at ScienceXperts eTutoring.',
		'Your application number is ' . (int) $record['id'] . '.',
		'',
		'We will go through your application and contact you about the next step.',
		'',
		'If you have a question, WhatsApp us on ' . $phone . '.',
		'',
		'ScienceXperts eTutoring',
	);
	wp_mail( $record['personal_email'], 'We have your application: ' . $record['job_title'], implode( "\n", $lines ) );

	$staff = array(
		'New tutor application.',
		'',
		'Position: ' . $record['job_title'],
		'Name: ' . $record['full_name'],
		'Email: ' . $record['personal_email'],
		'WhatsApp number: ' . $record['whatsapp_phone'],
		'University: ' . $record['university'] . ', ' . $record['degree'] . ', ' . $record['study_year'],
		'Grade 12 final mark for the subject: ' . $record['subject_mark'] . '%',
		'Grade 12 final average: ' . $record['average'] . '%',
		'',
		'The full application and its three files: ' . admin_url( 'post.php?post=' . (int) $record['id'] . '&action=edit' ),
	);
	wp_mail( sxp_setting( 'notify_email' ), 'New tutor application: ' . $record['full_name'] . ', ' . $record['job_title'], implode( "\n", $staff ) );
}
