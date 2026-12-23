<?php
/**
 * An email with a design (the owner, 23 Dec 2026: "if you are able to design it well please do").
 *
 * The frame every designed email shares: our logo, a white sheet on the dashboard's pale background, Arial as on
 * the public pages, the deep blue for headings and the main blue for buttons. The rules are the site's own
 * (context/design-style.md): rounded rectangles and never pills, no small label above a heading, one highlighted
 * box in an email, no red.
 *
 * An email app shows a design only when it is written the old way: tables for the layout and every style on its
 * own tag. Nothing here is loaded from elsewhere but the logo, and the email reads the same when a mail app
 * leaves pictures out. Every designed email goes with a plain text copy for the apps that show no design.
 */

defined( 'ABSPATH' ) || exit;

/**
 * The plain text copy of the designed email being sent now. Given a text, keeps it; given nothing, says it.
 */
function sxp_mail_alt( $text = null ) {
	static $alt = '';
	if ( null !== $text ) {
		$alt = (string) $text;
	}
	return $alt;
}

/**
 * Gives WordPress's mailer the plain text copy, so that the email goes out as both.
 *
 * @param object $mailer WordPress's PHPMailer.
 */
function sxp_mail_alt_set( $mailer ) {
	$alt = sxp_mail_alt();
	if ( '' !== $alt && is_object( $mailer ) ) {
		$mailer->AltBody = $alt; // phpcs:ignore WordPress.NamingConventions.ValidVariableName -- PHPMailer's own name.
	}
}
add_action( 'phpmailer_init', 'sxp_mail_alt_set' );

/**
 * Sends a designed email with its plain text copy.
 */
function sxp_mail_designed( $to, $subject, $html, $text ) {
	sxp_mail_alt( $text );
	$sent = wp_mail( $to, $subject, $html, array( 'Content-Type: text/html; charset=UTF-8' ) );
	sxp_mail_alt( '' );
	return (bool) $sent;
}

/**
 * The colours and the font of a designed email: the dashboard's and the public pages' own.
 */
function sxp_mail_look() {
	return array(
		'ink'    => '#373951',
		'soft'   => '#5f617a',
		'deep'   => '#19578f',
		'blue'   => '#2a72b2',
		'pale'   => '#f4f7fc',
		'tint'   => '#eaf0fa',
		'line'   => '#e6ebf3',
		'box'    => '#767cf0', // the highlighted box where a mail app draws no gradient
		'box_to' => 'linear-gradient(135deg,#7274ef 0%,#7b85f1 100%)', // the dashboard's highlighted box
		'font'   => 'Arial,Helvetica,sans-serif',
	);
}

/**
 * The address of our logo as a picture a mail app can show (the theme's, made from the logo for the PDFs), or
 * '' when the theme does not have it.
 */
function sxp_mail_logo_url() {
	if ( ! function_exists( 'get_theme_file_path' ) || ! function_exists( 'get_theme_file_uri' ) ) {
		return '';
	}
	return file_exists( get_theme_file_path( 'assets/img/logo-email.png' ) ) ? (string) get_theme_file_uri( 'assets/img/logo-email.png' ) : '';
}

/**
 * A paragraph. $more: further styles, or another colour.
 */
function sxp_mail_p( $text, $more = '' ) {
	$look = sxp_mail_look();
	return '<p style="margin:0 0 14px;font-size:16px;line-height:1.6;color:' . $look['ink'] . ';' . $more . '">' . esc_html( $text ) . '</p>';
}

/**
 * A section's heading.
 */
function sxp_mail_h2( $text ) {
	$look = sxp_mail_look();
	return '<h2 style="margin:0 0 14px;font-size:21px;line-height:1.3;font-weight:bold;color:' . $look['deep'] . ';">' . esc_html( $text ) . '</h2>';
}

/**
 * A button: the main blue, or outlined for the second thing to do.
 */
function sxp_mail_button( $label, $url, $outlined = false ) {
	$look  = sxp_mail_look();
	$style = $outlined
		? 'background-color:#ffffff;color:' . $look['blue'] . ';border:2px solid ' . $look['blue'] . ';padding:12px 24px;'
		: 'background-color:' . $look['blue'] . ';color:#ffffff;border:2px solid ' . $look['blue'] . ';padding:12px 26px;';
	return '<a href="' . esc_url( $url ) . '" style="display:inline-block;' . $style . 'border-radius:12px;font-size:16px;line-height:1.3;font-weight:bold;text-decoration:none;">' . esc_html( $label ) . '</a>';
}

/**
 * The whole email around its parts.
 *
 * @param string   $title   The email's subject, for the mail apps that read a title.
 * @param string   $preview The line a mail app shows beside the subject.
 * @param string   $heading The big heading under the logo.
 * @param string[] $parts   Each part's HTML, already escaped.
 * @param string[] $foot    The last lines, as plain text.
 */
function sxp_mail_frame( $title, $preview, $heading, $parts, $foot ) {
	$look = sxp_mail_look();
	$logo = sxp_mail_logo_url();
	$font = 'font-family:' . $look['font'] . ';';
	$html = '<!doctype html>' . "\n" . '<html lang="en-ZA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
		. '<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only"><title>' . esc_html( $title ) . '</title></head>' . "\n"
		. '<body style="margin:0;padding:0;background-color:' . $look['pale'] . ';">' . "\n"
		. '<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px;">' . esc_html( $preview ) . '</div>' . "\n"
		. '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:' . $look['pale'] . ';"><tr><td align="center" style="padding:24px 12px;">' . "\n"
		. '<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:#ffffff;border-radius:22px;">' . "\n"
		. '<tr><td align="center" style="padding:34px 28px 0;' . $font . '">'
		. ( '' !== $logo
			? '<img src="' . esc_url( $logo ) . '" width="150" alt="ScienceXperts eTutoring" style="display:block;border:0;outline:none;width:150px;max-width:150px;height:auto;margin:0 auto;color:' . $look['deep'] . ';font-size:18px;font-weight:bold;">'
			: '<div style="font-size:18px;font-weight:bold;color:' . $look['deep'] . ';">ScienceXperts eTutoring</div>' )
		. '<h1 style="margin:22px 0 0;font-size:28px;line-height:1.25;font-weight:bold;color:' . $look['deep'] . ';">' . esc_html( $heading ) . '</h1></td></tr>' . "\n";
	foreach ( array_values( $parts ) as $at => $part ) {
		$html .= '<tr><td style="padding:' . ( 0 === $at ? '26px' : '34px' ) . ' 28px 0;' . $font . '">' . $part . '</td></tr>' . "\n";
	}
	$last = '';
	foreach ( array_filter( $foot, 'strlen' ) as $line ) {
		$last .= '<p style="margin:0 0 6px;font-size:14px;line-height:1.6;color:' . $look['soft'] . ';">' . esc_html( $line ) . '</p>';
	}
	return $html
		. '<tr><td style="padding:34px 28px 32px;' . $font . '"><div style="border-top:1px solid ' . $look['line'] . ';padding-top:20px;">' . $last . '</div></td></tr>' . "\n"
		. '</table>' . "\n" . '</td></tr></table>' . "\n" . '</body></html>' . "\n";
}
