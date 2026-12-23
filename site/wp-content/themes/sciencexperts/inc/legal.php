<?php
/**
 * The four legal pages: Terms & Conditions, Privacy Policy, Cancellation Policy and Refund Policy.
 *
 * Each one is a title above one column of text. The text of each is a file in the content folder,
 * carried over word for word from the previous website. To change a policy, change its file.
 */

defined( 'ABSPATH' ) || exit;

/**
 * Address (slug) => title of each legal page. The slug is also the name of its file in the content folder.
 */
function sxp_legal_pages() {
	return array(
		'terms-and-conditions' => 'Terms & Conditions',
		'privacy-policy'       => 'Privacy Policy',
		'cancellation-policy'  => 'Cancellation Policy',
		'refund-policy'        => 'Refund Policy',
	);
}

/**
 * A policy's text with the late payment fee, our phone number and our email address as they are now. The files
 * are written with R60, 063 881 8244 and the first email address; when a director has changed one of them under
 * Registrations, Settings, the policy says the new one, so that the site never says two different things.
 */
function sxp_legal_follow( $html ) {
	$late = function_exists( 'sxp_late_fee_rand' ) ? (int) sxp_late_fee_rand() : 60;
	if ( 60 !== $late && $late > 0 ) {
		$html = (string) preg_replace( '/\bR60(?![0-9])/', 'R' . $late, $html );
	}
	$swap = array();
	if ( '063 881 8244' !== sxp_fact( 'phone' ) ) {
		$swap['063 881 8244'] = esc_html( sxp_fact( 'phone' ) );
	}
	if ( 'sciencexpertstutoring@gmail.com' !== sxp_fact( 'email' ) && is_email( sxp_fact( 'email' ) ) ) {
		$swap['sciencexpertstutoring@gmail.com'] = esc_attr( sxp_fact( 'email' ) );
	}
	return $swap ? strtr( $html, $swap ) : $html;
}

/**
 * Prints a whole legal page. Called by page-<slug>.php.
 *
 * @param string $slug One of the addresses in sxp_legal_pages().
 */
function sxp_legal_page( $slug ) {
	$pages = sxp_legal_pages();
	$file  = get_theme_file_path( 'content/' . $slug . '.html' );

	get_header();
	?>

<main>
<section class="plain doc">
  <div class="wrap">
    <div class="col">
      <h1><?php echo esc_html( $pages[ $slug ] ); ?></h1>
	<?php
	// The policy's own text: a file in this theme, written as HTML, so it is printed as it is, but for the three
	// things in it that a director can change in WP Admin (see sxp_legal_follow()).
	echo sxp_legal_follow( (string) file_get_contents( $file ) ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents, WordPress.Security.EscapeOutput.OutputNotEscaped -- a file of this theme; what is put into it is escaped below.
	?>
    </div>
  </div>
</section>
</main>

	<?php
	get_footer();
}
