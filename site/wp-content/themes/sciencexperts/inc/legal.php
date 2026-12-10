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
	// The policy's own text: a file in this theme, written as HTML, so it is printed as it is.
	readfile( $file ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_readfile
	?>
    </div>
  </div>
</section>
</main>

	<?php
	get_footer();
}
