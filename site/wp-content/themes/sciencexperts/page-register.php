<?php
/**
 * Register. From mock/templates/register.html. The wording is the owner's: change it there first, then here.
 * The working parts (saving the registration, the Proof of Payment, Paystack, the emails) are in the
 * ScienceXperts plugin: plugins/sciencexperts/inc/register.php.
 *
 * The page holds five steps and shows one: the question, "already registered", the form, the fee, and
 * "Registration Successful". assets/js/register.js moves between them without loading the page again and
 * checks the boxes as the person goes. Without JavaScript the same steps come from the server.
 * The form and the fee are one form, so what was typed is sent together with the payment choice.
 */

defined( 'ABSPATH' ) || exit;

// The working parts come from the ScienceXperts plugin folder. Should it ever be missing from the site,
// the visitor gets the "not found" page in place of a broken one.
if ( ! function_exists( 'sxp_register_state' ) ) {
	require get_theme_file_path( '404.php' );
	return;
}

$sxp_state  = sxp_register_state();
$sxp_step   = $sxp_state['step'];
$sxp_values = $sxp_state['values'];
$sxp_errors = $sxp_state['errors'];
$sxp_here   = sxp_url( 'register' );
$sxp_online = sxp_paystack_ready();
$sxp_eft    = 'eft' === $sxp_state['method'] || ! $sxp_online;
$sxp_later  = '' !== $sxp_state['token'];   // paying for a registration that is already saved.
$sxp_code   = sxp_register_code();          // the payment reference for an EFT: this registration's own.
$sxp_arrow  = '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>';
$sxp_blank  = ' target="_blank" rel="noopener"';

// The lines about an online payment that did not finish.
$sxp_notices = array(
	'failed'      => 'The payment did not go through. Please try again, or pay by EFT.',
	'checking'    => 'We are still waiting for Paystack to confirm the payment. If you have paid, you do not need to pay again: we will email you as soon as it is confirmed.',
	'unavailable' => 'We could not start the payment just now. Please try again in a few minutes, or pay by EFT.',
);

/**
 * Prints hidden when this is not the step to show.
 */
$sxp_hidden = function ( $step ) use ( $sxp_step ) {
	echo $step === $sxp_step ? '' : ' hidden';
};

/**
 * Prints one box of a form: its label, the box, and the line under it when it needs fixing.
 */
$sxp_field = function ( $id, $name, $label, $type, $if_empty, $autocomplete = '', $placeholder = '' ) use ( $sxp_values, $sxp_errors ) {
	$error = $sxp_errors[ $name ] ?? '';
	?>
          <div class="field"><label for="<?php echo esc_attr( $id ); ?>"><?php echo esc_html( $label ); ?></label><input id="<?php echo esc_attr( $id ); ?>" name="<?php echo esc_attr( $name ); ?>" type="<?php echo esc_attr( $type ); ?>" value="<?php echo esc_attr( $sxp_values[ $name ] ?? '' ); ?>" data-empty="<?php echo esc_attr( $if_empty ); ?>"<?php echo $autocomplete ? ' autocomplete="' . esc_attr( $autocomplete ) . '"' : ''; ?><?php echo $placeholder ? ' placeholder="' . esc_attr( $placeholder ) . '"' : ''; ?><?php echo $error ? ' aria-invalid="true"' : ''; ?>><p class="err" role="alert"<?php echo $error ? '' : ' hidden'; ?>><?php echo esc_html( $error ); ?></p></div>
	<?php
};

/**
 * Prints the box for choosing the Proof of Payment file.
 */
$sxp_upload = function ( $id, $error ) {
	?>
        <label class="upload"><input id="<?php echo esc_attr( $id ); ?>" name="proof" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"><span><strong>Upload proof of payment</strong><br>PDF, JPG or PNG</span></label>
        <p class="err" role="alert"<?php echo $error ? '' : ' hidden'; ?>><?php echo esc_html( $error ); ?></p>
	<?php
};

$sxp_empty = sxp_register_fields();

get_header();
?>

<main class="flow-page">
<script>document.documentElement.classList.add('js');</script>
<div class="wrap flow">

  <!-- Step A: registered or not -->
  <section class="fstep" data-step="ask"<?php $sxp_hidden( 'ask' ); ?>>
    <a class="back" href="<?php sxp_link( 'home' ); ?>">Back</a>
    <h1 class="q">Have You Registered<br>With Us Yet?</h1>
    <div class="choice">
      <a class="btn btn-blue" href="<?php sxp_link( 'register', array( 'step' => 'proof' ) ); ?>" data-go="proof">Yes</a>
      <a class="btn btn-blue" href="<?php sxp_link( 'register', array( 'step' => 'form' ) ); ?>" data-go="form">No</a>
    </div>
    <p class="hint">If you want to see our Packages before you register, <a href="<?php sxp_link( 'packages' ); ?>">click here</a>.</p>
  </section>

  <!-- Step B: already registered -->
  <form class="fstep" data-step="proof" method="post" action="<?php echo esc_url( $sxp_here ); ?>" enctype="multipart/form-data" novalidate<?php $sxp_hidden( 'proof' ); ?>>
    <input type="hidden" name="sxp_form" value="proof">
    <?php sxp_form_guard_fields(); ?>

    <a class="back" href="<?php echo esc_url( $sxp_here ); ?>" data-go="ask">Back</a>
    <div class="panel">
      <div class="stepbar">Already registered</div>
      <h2>Welcome back. Let's find your registration.</h2>
      <p class="sub">Enter the email you registered with and attach your proof of payment of the registration fee. We'll match it to your record.</p>
      <p class="msg bad" role="alert"<?php echo ( 'proof' === $sxp_step && isset( $sxp_errors['form'] ) ) ? '' : ' hidden'; ?>><?php echo esc_html( 'proof' === $sxp_step ? ( $sxp_errors['form'] ?? '' ) : '' ); ?></p>
<?php $sxp_field( 'p-email', 'email', 'Email Used When You Registered', 'email', 'Enter the email you registered with.', 'email', 'name@example.com' ); ?>
      <div class="field"><label for="p-proof">Proof of Payment of the Registration Fee</label>
<?php $sxp_upload( 'p-proof', 'proof' === $sxp_step ? ( $sxp_errors['proof'] ?? '' ) : '' ); ?>
      </div>
      <div class="actions"><span></span><button class="btn btn-blue" type="submit">Continue to packages<?php echo $sxp_arrow; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button></div>
    </div>
  </form>

  <form class="reg-form" id="reg" method="post" action="<?php echo esc_url( $sxp_here ); ?>" enctype="multipart/form-data" novalidate>
    <input type="hidden" name="sxp_form" value="<?php echo $sxp_later ? 'pay' : 'register'; ?>">
<?php if ( $sxp_later ) : ?>
    <input type="hidden" name="r" value="<?php echo esc_attr( $sxp_state['token'] ); ?>">
<?php else : ?>
    <?php sxp_form_guard_fields(); ?>
    <input type="hidden" name="sxp_code" value="<?php echo esc_attr( $sxp_code ); ?>">

  <!-- Step C: registration form -->
  <section class="fstep" data-step="form"<?php $sxp_hidden( 'form' ); ?>>
    <a class="back" href="<?php echo esc_url( $sxp_here ); ?>" data-go="ask">Back</a>
    <div class="panel compact">
      <div class="stepbar">Registration, step 1 of 2</div>
      <h2><?php echo esc_html( sxp_fact( 'year' ) ); ?> Registration</h2>
      <p class="sub">A few details to secure your spot. You'll choose your package and subjects after this.</p>

      <div class="pair">
        <div>
          <h3 class="group">Learner</h3>
<?php
$sxp_field( 'l-first', 'learner_first', 'Learner First Name', 'text', $sxp_empty['learner_first'], 'off' );
$sxp_field( 'l-last', 'learner_last', 'Learner Last Name', 'text', $sxp_empty['learner_last'], 'off' );
$sxp_field( 'l-email', 'learner_email', 'Learner Email', 'email', $sxp_empty['learner_email'], 'off' );
$sxp_field( 'l-cell', 'learner_phone', 'Learner WhatsApp Number', 'tel', $sxp_empty['learner_phone'], 'off' );
?>
        </div>
        <div>
          <h3 class="group">Parent or Guardian</h3>
<?php
$sxp_field( 'g-name', 'parent_name', 'Parent Full Name', 'text', $sxp_empty['parent_name'], 'name' );
$sxp_field( 'g-cell', 'parent_phone', 'Parent WhatsApp Number', 'tel', $sxp_empty['parent_phone'], 'tel' );
$sxp_field( 'g-email', 'parent_email', 'Parent Email', 'email', $sxp_empty['parent_email'], 'email' );
?>
        </div>
      </div>

      <label class="check"><input type="checkbox" name="terms" value="1" id="terms"<?php echo empty( $sxp_values['terms'] ) ? '' : ' checked'; ?>><span>I accept the <a href="<?php sxp_link( 'terms' ); ?>"<?php echo $sxp_blank; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>>Terms &amp; Conditions</a> and <a href="<?php sxp_link( 'privacy' ); ?>"<?php echo $sxp_blank; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>>Privacy Policy</a>.</span></label>
      <p class="err" id="terms-err" role="alert"<?php echo isset( $sxp_errors['terms'] ) ? '' : ' hidden'; ?>><?php echo esc_html( $sxp_errors['terms'] ?? '' ); ?></p>

      <div class="actions"><span></span><button class="btn btn-blue" type="submit" name="sxp_next" value="pay" id="next-btn">Continue<?php echo $sxp_arrow; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button></div>
    </div>
  </section>
<?php endif; ?>

  <!-- Step D: pay the fee -->
  <section class="fstep" data-step="pay"<?php $sxp_hidden( 'pay' ); ?>>
<?php if ( ! $sxp_later ) : ?>
    <a class="back" href="<?php sxp_link( 'register', array( 'step' => 'form' ) ); ?>" data-go="form">Back</a>
<?php endif; ?>
    <div class="panel fee">
      <div class="stepbar">Registration, step 2 of 2</div>
      <h2>Registration Fee: Last Step</h2>
      <p class="sub">You need to pay a Registration Fee of <strong id="fee-amount"><?php echo esc_html( sxp_register_fee() ); ?></strong> once-off to register for ScienceXperts eTutoring. <a href="<?php sxp_link( 'terms' ); ?>"<?php echo $sxp_blank; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>>T's &amp; C's Apply.</a></p>
<?php
$sxp_line = 'pay' === $sxp_step ? ( $sxp_errors['form'] ?? ( $sxp_errors['paymethod'] ?? ( $sxp_notices[ $sxp_state['notice'] ] ?? '' ) ) ) : '';
?>
      <p class="msg bad" role="alert"<?php echo $sxp_line ? '' : ' hidden'; ?>><?php echo esc_html( $sxp_line ); ?></p>
      <div class="opts">
<?php if ( $sxp_online ) : ?>
        <label class="opt<?php echo $sxp_eft ? '' : ' sel'; ?>"><input type="radio" name="paymethod" value="online"<?php echo $sxp_eft ? '' : ' checked'; ?>><span><span class="t">Pay Online</span><br><span class="d">Card or instant EFT through Paystack. Confirmed immediately.</span></span></label>
<?php else : ?>
        <label class="opt dis"><input type="radio" name="paymethod" value="online" disabled><span><span class="t">Pay Online</span><br><span class="d">Online payment is not switched on yet.</span></span></label>
<?php endif; ?>
        <label class="opt<?php echo $sxp_eft ? ' sel' : ''; ?>"><input type="radio" name="paymethod" value="eft"<?php echo $sxp_eft ? ' checked' : ''; ?>><span><span class="t">Pay by EFT and Upload Proof</span><br><span class="d">Use our banking details to pay, then come back to upload your Proof of Payment.</span></span></label>
      </div>
<?php if ( 'test' === sxp_paystack_mode() ) : ?>
      <p class="msg">Test mode. No real payment is taken online.</p>
<?php endif; ?>
      <div id="eft-box" class="eft"<?php echo $sxp_eft ? '' : ' hidden'; ?>>
        <dl>
          <div><dt>Bank</dt><dd><?php echo esc_html( sxp_setting( 'bank' ) ?: 'TBD' ); ?></dd></div>
          <div><dt>Account name</dt><dd><?php echo esc_html( sxp_setting( 'account_name' ) ?: 'TBD' ); ?></dd></div>
          <div><dt>Account number</dt><dd><?php echo esc_html( sxp_setting( 'account_number' ) ?: 'TBD' ); ?></dd></div>
<?php if ( '' !== sxp_setting( 'branch_code' ) ) : ?>
          <div><dt>Branch code</dt><dd><?php echo esc_html( sxp_setting( 'branch_code' ) ); ?></dd></div>
<?php endif; ?>
          <div><dt>Reference</dt><dd id="pay-code"><?php echo esc_html( $sxp_code ); ?></dd></div>
        </dl>
<?php $sxp_upload( 'r-proof', 'pay' === $sxp_step ? ( $sxp_errors['proof'] ?? '' ) : '' ); ?>
      </div>
      <div class="actions"><span></span><button class="btn btn-blue" type="submit" id="pay-btn" data-online="Proceed to Payment" data-eft="Upload Proof and Continue"><?php echo $sxp_eft ? 'Upload Proof and Continue' : 'Proceed to Payment'; ?><?php echo $sxp_arrow; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button></div>
    </div>
  </section>
  </form>

  <!-- Step E: done -->
  <section class="fstep" data-step="done"<?php $sxp_hidden( 'done' ); ?>>
    <div class="panel done">
      <div class="ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg></div>
      <h2>Registration Successful, Proceed to Choose Plan</h2>
      <p class="sub">You are registered for <?php echo esc_html( sxp_fact( 'year' ) ); ?> enrolment at ScienceXperts eTutoring. We've sent your proof of registration and payment via email.</p>
      <a class="btn btn-blue" href="<?php sxp_link( 'packages' ); ?>">Continue to Choose Your Plan<?php echo $sxp_arrow; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></a>
<?php if ( ! sxp_on_sale() ) : ?>
      <p class="note" data-hide-from="<?php echo esc_attr( sxp_fact( 'sale_starts' ) ); ?>">Packages go on sale on <?php echo esc_html( sxp_fact( 'sale_date' ) ); ?>.</p>
<?php endif; ?>
    </div>
  </section>

</div>
</main>

<?php
get_footer();
