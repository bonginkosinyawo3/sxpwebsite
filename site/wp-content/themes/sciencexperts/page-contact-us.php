<?php
/**
 * Contact Us. There is no mock of this page: the look and the wording are Claude's, Proposed, and wait for the owner.
 * The details come from inc/facts.php. The form's working parts are in the ScienceXperts plugin:
 * plugins/sciencexperts/inc/contact.php. The message is emailed to us; nothing is kept on the site.
 */

defined( 'ABSPATH' ) || exit;

// The working parts come from the ScienceXperts plugin folder. Should it ever be missing from the site,
// the visitor gets the "not found" page in place of a broken one.
if ( ! function_exists( 'sxp_contact_state' ) ) {
	require get_theme_file_path( '404.php' );
	return;
}

$sxp_state  = sxp_contact_state();
$sxp_values = $sxp_state['values'];
$sxp_errors = $sxp_state['errors'];
$sxp_arrow  = '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>';

/**
 * Prints the line under a box that needs fixing.
 */
$sxp_err = function ( $name ) use ( $sxp_errors ) {
	echo '<p class="err" role="alert"' . ( isset( $sxp_errors[ $name ] ) ? '' : ' hidden' ) . '>' . esc_html( $sxp_errors[ $name ] ?? '' ) . '</p>';
};

get_header();
?>

<main>
<section class="tint contact">
  <div class="wrap">
    <div class="row">
      <div>
        <h1>Contact Us</h1>
        <p class="lead">WhatsApp us, or send us a message here and we will reply by email.</p>
        <div class="ways">
          <a href="<?php echo esc_url( sxp_fact( 'whatsapp_link' ) ); ?>"><svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm0 2a8 8 0 110 16 8 8 0 01-4.1-1.1l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 0112 4zm-3 4.5c-.2 0-.5 0-.7.3-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3 2.4 1 2.9.8 3.4.7.5 0 1.7-.7 1.9-1.4.2-.7.2-1.2.2-1.4l-.5-.3-1.9-.9c-.3-.1-.4-.2-.6.1l-.9 1.1c-.2.2-.3.2-.6.1-.3-.2-1.2-.5-2.3-1.5-.9-.8-1.5-1.7-1.6-2-.2-.3 0-.4.1-.6l.4-.5.3-.5v-.5l-.9-2.1c-.2-.5-.4-.4-.6-.4z"/></svg><?php echo esc_html( sxp_fact( 'phone' ) ); ?></a>
          <a href="<?php echo esc_url( 'mailto:' . sxp_fact( 'email' ) ); ?>"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7l8 6 8-6"/><rect x="3" y="5" width="18" height="14" rx="2"/></svg><?php echo esc_html( sxp_fact( 'email' ) ); ?></a>
          <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6.1 7-11.5a7 7 0 00-14 0C5 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg><?php echo esc_html( sxp_fact( 'location' ) ); ?></span>
        </div>
      </div>

<?php if ( $sxp_state['sent'] ) : ?>
      <div class="panel done">
        <div class="ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg></div>
        <h2>Message Sent</h2>
        <p class="sub">Thank you. We will reply by email as soon as we can.</p>
      </div>
<?php else : ?>
      <form class="panel" method="post" action="<?php sxp_link( 'contact' ); ?>" novalidate>
        <input type="hidden" name="sxp_form" value="contact">
        <?php sxp_form_guard_fields(); ?>

        <h2>Send Us a Message</h2>
        <p class="msg bad" role="alert"<?php echo isset( $sxp_errors['form'] ) ? '' : ' hidden'; ?>><?php echo esc_html( $sxp_errors['form'] ?? '' ); ?></p>
        <div class="field"><label for="c-name">Your Name</label><input id="c-name" name="name" type="text" autocomplete="name" value="<?php echo esc_attr( $sxp_values['name'] ?? '' ); ?>"<?php echo isset( $sxp_errors['name'] ) ? ' aria-invalid="true"' : ''; ?>><?php $sxp_err( 'name' ); ?></div>
        <div class="field"><label for="c-email">Your Email</label><input id="c-email" name="email" type="email" autocomplete="email" placeholder="name@example.com" value="<?php echo esc_attr( $sxp_values['email'] ?? '' ); ?>"<?php echo isset( $sxp_errors['email'] ) ? ' aria-invalid="true"' : ''; ?>><?php $sxp_err( 'email' ); ?></div>
        <div class="field"><label for="c-message">Message</label><textarea id="c-message" name="message" rows="6"<?php echo isset( $sxp_errors['message'] ) ? ' aria-invalid="true"' : ''; ?>><?php echo esc_textarea( $sxp_values['message'] ?? '' ); ?></textarea><?php $sxp_err( 'message' ); ?></div>
        <div class="actions"><span></span><button class="btn btn-blue" type="submit">Send Message<?php echo $sxp_arrow; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button></div>
      </form>
<?php endif; ?>
    </div>
  </div>
</section>
</main>

<?php
get_footer();
