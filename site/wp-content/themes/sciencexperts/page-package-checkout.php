<?php
/**
 * Checkout for a package, at /package-checkout/ (Tutor LMS has a page of its own at /checkout/, which this is not).
 * From mock/templates/checkout.html. The wording is the owner's: change it there first, then here.
 * It shows the package order saved by the Choose Subjects page; the code in the address (?o=...) stands for
 * the order. The working parts are in the ScienceXperts plugin: plugins/sciencexperts/inc/choose.php.
 *
 * Taking the monthly payment is not built yet (plan/tech-stack.md, step 5): the button is there and switched
 * off, with one line that says so. "Payment successful" shows only for an order staff have marked as paid.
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
      <div class="actions"><span></span><button class="btn btn-paystack" type="button" id="pay"<?php echo $sxp_ready ? '' : ' disabled'; ?>>Pay with <b>Paystack</b></button></div>
<?php if ( ! $sxp_ready ) : ?>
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
    </div>
  </section>
<?php endif; ?>
</div>
</main>

<?php
get_footer();
