<?php
/**
 * Checkout for a package, at /package-checkout/ (Tutor LMS has a page of its own at /checkout/, which this is not).
 * From mock/templates/checkout.html. The wording is the owner's: change it there first, then here.
 * It shows the package order saved by the Choose Subjects page; the code in the address (?o=...) stands for
 * the order. The working parts are in the ScienceXperts plugin: plugins/sciencexperts/inc/choose.php.
 *
 * The button sends the person to Paystack's own page to pay the first month by card (the plugin's
 * inc/billing-do.php). It is switched off, with one line that says so, until staff have saved a Paystack key and
 * switched package payments on (Registrations, Settings). "Payment successful" shows once Paystack has confirmed
 * the payment and the accounts and classes are made.
 * Not in the mock: the line about the dates of the payments, and the lines after a payment that did not go through.
 *
 * After the payment (22 Dec): "send the link again" sends the emails with the link to set a password once more,
 * for a family whose first one went astray. The page never says to which address.
 */

defined( 'ABSPATH' ) || exit;

// The working parts come from the ScienceXperts plugin folder. Should it ever be missing from the site, or the
// page be reached without an order, the visitor gets the "not found" page in place of a broken one.
$sxp_state = function_exists( 'sxp_checkout_state' ) ? sxp_checkout_state() : null;
if ( ! $sxp_state || ! $sxp_state['order'] ) {
	require get_theme_file_path( '404.php' );
	return;
}

$sxp_order = $sxp_state['order'];
$sxp_ready = sxp_checkout_ready();
$sxp_can   = $sxp_ready && ! $sxp_state['setting_up'];
$sxp_dates = ( $sxp_can && function_exists( 'sxp_checkout_dates_line' ) ) ? sxp_checkout_dates_line( $sxp_order ) : '';

get_header();
?>

<main class="flow-page">
<div class="wrap flow">
<?php if ( 'done' !== $sxp_state['step'] ) : ?>
  <section class="fstep" data-step="pay">
    <a class="back" id="back" href="<?php sxp_link( 'plan_form', array( 'plan' => $sxp_order['plan'], 'o' => $sxp_order['token'] ) ); ?>">Back</a>
    <div class="panel">
      <div class="stepbar">Checkout</div>
      <h2>Confirm and pay</h2>
      <ul class="summary" id="summary">
<?php foreach ( sxp_order_lines( $sxp_order['curric'], $sxp_order['grade'], $sxp_order['subject_list'] ) as $sxp_item ) : ?>
        <li><?php echo esc_html( $sxp_item ); ?></li>
<?php endforeach; ?>
      </ul>
      <div class="total"><span>Monthly subscription</span><strong id="total"><?php echo esc_html( sxp_price_words( $sxp_order['price'] ) ); ?></strong></div>
      <p class="sub">You'll be taken to Paystack to pay securely by card. Your subscription renews monthly and you can cancel anytime from your dashboard.</p>
<?php if ( '' !== $sxp_dates ) : ?>
      <p class="sub dates"><?php echo esc_html( $sxp_dates ); ?></p>
<?php endif; ?>
      <p class="sub cooling">Access to the courses starts as soon as you pay. You have 7 days to change your mind and get your money back in full, as long as the learner has not attended a live lesson or watched a recording. See our <a href="<?php sxp_link( 'cancellation' ); ?>">Cancellation Policy</a>.</p>
      <form method="post" action="<?php sxp_link( 'checkout', array( 'o' => $sxp_order['token'] ) ); ?>" id="pay-form">
        <input type="hidden" name="sxp_form" value="pay">
        <?php sxp_form_guard_fields(); ?>

        <div class="actions"><span></span><button class="btn btn-paystack" type="submit" id="pay"<?php echo $sxp_can ? '' : ' disabled'; ?>>Pay with <b>Paystack</b></button></div>
      </form>
<?php if ( '' !== $sxp_state['note'] ) : ?>
      <p class="note center" role="status"><?php echo esc_html( $sxp_state['note'] ); ?></p>
<?php elseif ( ! $sxp_ready ) : ?>
      <p class="note center">Online payment for packages is not switched on yet. Your choice is saved.</p>
<?php endif; ?>
    </div>
  </section>
<?php else : ?>
  <section class="fstep" data-step="done">
    <div class="panel done">
      <div class="ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg></div>
      <h2>Payment successful</h2>
      <p class="sub">You're enrolled. We've emailed your receipt and a link for the learner to set a password. Your classes are ready in the dashboard.</p>
      <a class="btn btn-blue" href="<?php sxp_link( 'login' ); ?>">Go to my dashboard<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></a>
<?php if ( '' !== $sxp_state['again'] ) : ?>
      <div class="again"><p class="note" role="status"><?php echo esc_html( $sxp_state['again'] ); ?></p></div>
<?php else : ?>
      <form class="again" id="again" method="post" action="<?php sxp_link( 'checkout', array( 'o' => $sxp_order['token'] ) ); ?>">
        <input type="hidden" name="sxp_form" value="again">
        <?php sxp_form_guard_fields(); ?>

        <p class="note">No email after a few minutes? Check your spam folder, or <button type="submit">send the link again</button>.</p>
      </form>
<?php endif; ?>
    </div>
  </section>
<?php endif; ?>
</div>
</main>

<?php
get_footer();
