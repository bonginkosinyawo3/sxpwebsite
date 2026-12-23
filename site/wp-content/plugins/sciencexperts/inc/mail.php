<?php
/**
 * The emails this plugin sends, as plain text. Also, for every email the site sends: the sender's name and where a
 * reply goes; and WordPress's own two notices to a person about their account (a new password, a new email) in our
 * words. The emails with a link to set a password are the Log In page's (the theme's inc/login.php).
 */

defined( 'ABSPATH' ) || exit;

/**
 * Every email comes from "ScienceXperts eTutoring", not from "WordPress" (WordPress's own name for itself).
 * A name an email plugin or WordPress.com has set is left as it is.
 */
add_filter(
	'wp_mail_from_name',
	function ( $name ) {
		return 'WordPress' === $name ? 'ScienceXperts eTutoring' : $name;
	}
);

/**
 * A reply to an email for a family, a learner, a tutor or an applicant goes to our email address on the Contact Us page
 * (the theme's inc/facts.php), not to the address the site sends from, which nobody reads. An email that already says
 * where replies go (the Contact Us note to staff) and the notes to the staff address are left as they are.
 *
 * @param array $atts to, subject, message, headers and attachments, as wp_mail() was given them.
 * @return array
 */
function sxp_mail_reply_to( $atts ) {
	$ours = function_exists( 'sxp_fact' ) ? (string) sxp_fact( 'email' ) : '';
	if ( ! is_array( $atts ) || ! is_email( $ours ) ) {
		return $atts;
	}
	$headers = $atts['headers'] ?? array();
	$lines   = is_array( $headers ) ? $headers : array_filter( explode( "\n", str_replace( "\r\n", "\n", (string) $headers ) ) );
	foreach ( $lines as $line ) {
		if ( 0 === stripos( trim( (string) $line ), 'reply-to:' ) ) {
			return $atts;
		}
	}
	$to    = array_map( 'strtolower', array_map( 'trim', is_array( $atts['to'] ?? '' ) ? $atts['to'] : explode( ',', (string) ( $atts['to'] ?? '' ) ) ) );
	$staff = strtolower( trim( (string) sxp_setting( 'notify_email' ) ) );
	if ( '' !== $staff && in_array( $staff, $to, true ) ) {
		return $atts;
	}
	$lines[]         = 'Reply-To: ScienceXperts eTutoring <' . $ours . '>';
	$atts['headers'] = array_values( $lines );
	return $atts;
}
add_filter( 'wp_mail', 'sxp_mail_reply_to' );

/**
 * Text a person typed, made safe for WordPress's two account notices: WordPress fills in words such as
 * ###ADMIN_EMAIL### after our text is in, so a name or an email may not carry three # in a row.
 */
function sxp_mail_typed( $text ) {
	return preg_replace( '/#+/', '#', trim( (string) $text ) );
}

/**
 * The name an account notice greets a person by: the first name (as it is after the change), or the name shown.
 *
 * @param array $user     The account before the change, as WordPress gives it.
 * @param array $userdata The account after it.
 */
function sxp_mail_account_name( $user, $userdata ) {
	foreach ( array( $userdata['first_name'] ?? '', $user['first_name'] ?? '', $userdata['display_name'] ?? '', $user['display_name'] ?? '' ) as $name ) {
		if ( '' !== trim( (string) $name ) ) {
			return sxp_mail_typed( $name );
		}
	}
	return '';
}

/**
 * The end of an account notice: who to tell when it was not the person who made the change, to follow
 * "Then " or "If you did not, ".
 */
function sxp_mail_account_help() {
	$phone = function_exists( 'sxp_fact' ) ? sxp_fact( 'phone' ) : '';
	return '' !== $phone ? 'WhatsApp us on ' . $phone . ' straight away' : 'contact us straight away';
}

/**
 * WordPress's email to a person whose password was changed (in Account Settings, or by staff in WP Admin), in our
 * words. WordPress's own names the site's admin address, which is not for learners and families.
 *
 * @param array $email    to, subject, message and headers.
 * @param array $user     The account before the change.
 * @param array $userdata The account after it.
 */
function sxp_mail_password_changed( $email, $user, $userdata ) {
	$name             = sxp_mail_account_name( (array) $user, (array) $userdata );
	$email['subject'] = 'Your ScienceXperts eTutoring password was changed';
	$email['message'] = implode(
		"\n",
		array(
			'Hello' . ( '' !== $name ? ' ' . $name : '' ) . ',',
			'',
			'The password for your ScienceXperts eTutoring account, ' . sxp_mail_typed( $user['user_email'] ?? '' ) . ', was just changed.',
			'',
			'If you changed it, there is nothing more to do.',
			'',
			'If you did not, set a new password now with Forgot Password? on the Log In page: ' . sxp_page_url( 'login', array( 'step' => 'forgot' ) ),
			'Then ' . sxp_mail_account_help() . ', so we can check your account.',
			'',
			'ScienceXperts eTutoring',
		)
	);
	return $email;
}
add_filter( 'password_change_email', 'sxp_mail_password_changed', 10, 3 );

/**
 * WordPress's email to the old address when a person's email was changed, in our words. The new address is the one
 * they now log in with.
 *
 * @param array $email    to, subject, message and headers.
 * @param array $user     The account before the change.
 * @param array $userdata The account after it.
 */
function sxp_mail_email_changed( $email, $user, $userdata ) {
	$name             = sxp_mail_account_name( (array) $user, (array) $userdata );
	$email['subject'] = 'Your ScienceXperts eTutoring email was changed';
	$email['message'] = implode(
		"\n",
		array(
			'Hello' . ( '' !== $name ? ' ' . $name : '' ) . ',',
			'',
			'The email for your ScienceXperts eTutoring account was changed from ' . sxp_mail_typed( $user['user_email'] ?? '' ) . ' to ' . sxp_mail_typed( $userdata['user_email'] ?? '' ) . '. From now on you log in with the new email.',
			'',
			'If you changed it, there is nothing more to do.',
			'',
			'If you did not, ' . sxp_mail_account_help() . ', so we can put it back.',
			'',
			'ScienceXperts eTutoring',
		)
	);
	return $email;
}
add_filter( 'email_change_email', 'sxp_mail_email_changed', 10, 3 );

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
	$fee     = 'R' . sxp_registration_fee_rand( $record );
	$phone   = function_exists( 'sxp_fact' ) ? sxp_fact( 'phone' ) : '';

	// The registration's own payment reference, such as REG-1042. (One from before references has none.)
	$code = function_exists( 'sxp_code_looks_right' ) && sxp_code_looks_right( $record['code'] ?? '' ) ? $record['code'] : '';
	$ours = '' !== $code ? "\nYour payment reference: $code" : '';
	if ( 'paid' === $record['status'] ) {
		$payment = "Registration fee: $fee, paid online.$ours\nPaystack reference: " . $record['reference'];
	} else {
		$payment = "Registration fee: $fee, paid by EFT.$ours\nWe have your Proof of Payment and will check it against our account.";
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
		'paid'           => 'Paid online through Paystack. Paystack reference: ' . $record['reference'],
		'proof_uploaded' => 'Paid by EFT. The Proof of Payment is waiting to be checked.',
	);
	$staff   = array_merge(
		array(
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
		),
		// The payment reference, and what the site found in a PDF proof: each only when there is something to say.
		array_filter(
			array(
				'' !== $code ? 'Payment reference: ' . $code : '',
				function_exists( 'sxp_proof_check_line' ) ? sxp_proof_check_line( $record ) : '',
			)
		),
		array(
			'',
			'Open it: ' . admin_url( 'post.php?post=' . (int) $record['id'] . '&action=edit' ),
		)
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
 * An application was not shortlisted: the applicant hears, so nobody is left waiting (22 Dec, Proposed). It
 * says no more than that, as the email after a demo video that was not approved does.
 */
function sxp_mail_not_shortlisted( $record ) {
	$first = (string) strtok( trim( $record['full_name'] ), ' ' );
	$phone = function_exists( 'sxp_fact' ) ? sxp_fact( 'phone' ) : '';
	$lines = array(
		'' !== $first ? 'Hello ' . $first . ',' : 'Hello,',
		'',
		'Thank you for applying for the position of ' . $record['job_title'] . ' at ScienceXperts eTutoring.',
		'',
		'Your application was not shortlisted this time. You are welcome to apply again when a position opens:',
		sxp_page_url( 'join' ),
		'',
		'If you have a question, WhatsApp us on ' . $phone . '.',
		'',
		'ScienceXperts eTutoring',
	);
	wp_mail( $record['personal_email'], 'Your application: ' . $record['job_title'], implode( "\n", $lines ) );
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
