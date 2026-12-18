<?php
/**
 * Choose Subjects ("Your Package"). From mock/templates/plan-form.html. The wording is the owner's: change it
 * there first, then here. The working parts (checking the steps, saving the choice as a package order) are in
 * the ScienceXperts plugin: plugins/sciencexperts/inc/choose.php.
 *
 * The page opens for one package (?plan=caps-2) and holds six steps, of which it shows one: who is filling in
 * the form, their details, the grade, the subjects, when in the month the card is to be charged (the owner,
 * 18 Dec 2026), and a summary. All six sit in one form.
 * assets/js/choose-subjects.js moves between them without loading the page again; the form is then sent once,
 * from the summary. Without JavaScript every button sends the form and the server draws the next step.
 *
 * Nobody chooses a package before registering (owner, 10 Dec 2026): going on from the details step, the plugin
 * looks for the registration under the emails typed. Without one the step stays, with a line that leads to Register.
 */

defined( 'ABSPATH' ) || exit;

// The working parts come from the ScienceXperts plugin folder. Should it ever be missing from the site, or the
// page be reached without a package, the visitor gets the "not found" page in place of a broken one.
$sxp_state = function_exists( 'sxp_choose_state' ) ? sxp_choose_state() : null;
if ( ! $sxp_state || ! $sxp_state['plan'] ) {
	require get_theme_file_path( '404.php' );
	return;
}

$sxp_plan   = $sxp_state['plan'];
$sxp_step   = $sxp_state['step'];
$sxp_values = $sxp_state['values'];
$sxp_errors = $sxp_state['errors'];
$sxp_curric = sxp_curric_label( $sxp_plan['curric'] );
$sxp_size   = sxp_subject_words( $sxp_plan['subjects'] );
$sxp_price  = sxp_price_words( $sxp_plan['price'] );
$sxp_here   = sxp_url( 'plan_form', array( 'plan' => $sxp_plan['key'] ) );
$sxp_offer  = sxp_choose_offer( $sxp_plan );
$sxp_grades = sxp_choose_grades( $sxp_plan );
$sxp_grade  = $sxp_values['grade'];
$sxp_empty  = sxp_choose_fields();
$sxp_arrow  = '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>';
$sxp_charge = $sxp_values['charge'];
// The summary's line: with a chosen charge day it names the day.
$sxp_billed = function ( $answer ) {
	$day = sxp_charge_day( $answer );
	return 'Billed monthly through Paystack' . ( $day ? ', on the ' . sxp_bill_nth( $day ) . ' of each month' : '' ) . '. Cancel anytime.';
};
// Back to the packages of the same curriculum. The first curriculum is the one the Packages page opens with.
$sxp_back = array_key_first( sxp_plans() ) === $sxp_plan['curric'] ? array() : array( 'curric' => $sxp_plan['curric'] );

/**
 * "Grade 10", "Grade 10 and Grade 11", "Grade 10, Grade 11 and Grade 12".
 */
$sxp_list = function ( $grades ) {
	$names = array();
	foreach ( $grades as $grade ) {
		$names[] = 'Grade ' . $grade;
	}
	$last = array_pop( $names );
	return $names ? implode( ', ', $names ) . ' and ' . $last : (string) $last;
};
// A grade with fewer subjects than the package holds cannot take it. The grade step says so.
$sxp_fits   = array_keys( array_filter( $sxp_grades ) );
$sxp_short  = array_keys( array_diff_key( $sxp_grades, array_flip( $sxp_fits ) ) );
$sxp_reason = $sxp_short ? ' ' . $sxp_curric . ' ' . $sxp_list( $sxp_short ) . ( 1 === count( $sxp_short ) ? ' does' : ' do' ) . ' not have ' . $sxp_size . ', so this package is for ' . $sxp_list( $sxp_fits ) . '.' : '';

/**
 * Prints hidden when this is not the step to show.
 */
$sxp_hidden = function ( $step ) use ( $sxp_step ) {
	echo $step === $sxp_step ? '' : ' hidden';
};

/**
 * Prints one box of the form: its label, the box, and the line under it when it needs fixing.
 */
$sxp_field = function ( $id, $name, $label, $type, $autocomplete = '', $class = 'field' ) use ( $sxp_values, $sxp_errors, $sxp_empty ) {
	$error = $sxp_errors[ $name ] ?? '';
	?>
          <div class="<?php echo esc_attr( $class ); ?>"><label for="<?php echo esc_attr( $id ); ?>"><?php echo esc_html( $label ); ?></label><input id="<?php echo esc_attr( $id ); ?>" name="<?php echo esc_attr( $name ); ?>" type="<?php echo esc_attr( $type ); ?>" value="<?php echo esc_attr( $sxp_values[ $name ] ); ?>" data-empty="<?php echo esc_attr( $sxp_empty[ $name ] ); ?>"<?php echo $autocomplete ? ' autocomplete="' . esc_attr( $autocomplete ) . '"' : ''; ?><?php echo $error ? ' aria-invalid="true"' : ''; ?>><p class="err" role="alert"<?php echo $error ? '' : ' hidden'; ?>><?php echo esc_html( $error ); ?></p></div>
	<?php
};

/**
 * Prints the line of a step that has no box of its own to put it under.
 */
$sxp_line = function ( $name, $class = 'err' ) use ( $sxp_errors ) {
	$error = $sxp_errors[ $name ] ?? '';
	?>
      <p class="<?php echo esc_attr( $class ); ?>" role="alert" data-for="<?php echo esc_attr( $name ); ?>"<?php echo $error ? '' : ' hidden'; ?>><?php echo esc_html( $error ); ?></p>
	<?php
};

get_header();
?>

<main class="flow-page">
<script>document.documentElement.classList.add('js');</script>
<div class="wrap flow">
  <a class="back" href="<?php sxp_link( 'packages', $sxp_back ); ?>">Back to packages</a>
  <div class="plan-chip" id="plan-chip"><span class="chip"><?php echo esc_html( $sxp_curric ); ?></span><span class="chip"><?php echo esc_html( $sxp_size ); ?></span><span class="chip"><?php echo esc_html( $sxp_price ); ?></span></div>

  <form class="plan-form" id="choose" method="post" action="<?php echo esc_url( $sxp_here ); ?>" data-size="<?php echo esc_attr( $sxp_plan['subjects'] ); ?>" data-curric="<?php echo esc_attr( $sxp_curric ); ?>" novalidate>
    <input type="hidden" name="sxp_form" value="choose">
    <input type="hidden" name="plan" value="<?php echo esc_attr( $sxp_plan['key'] ); ?>">
    <input type="hidden" name="sxp_at" value="<?php echo esc_attr( $sxp_step ); ?>">
    <input type="hidden" name="who" value="<?php echo esc_attr( $sxp_values['who'] ); ?>">
    <input type="hidden" name="grade" value="<?php echo esc_attr( $sxp_grade ); ?>">
<?php if ( '' !== $sxp_state['token'] ) : ?>
    <input type="hidden" name="o" value="<?php echo esc_attr( $sxp_state['token'] ); ?>">
<?php endif; ?>
    <?php sxp_form_guard_fields(); ?>

    <?php // Pressing Enter in a box sends a form by its first button. This one, out of sight, means "Continue". ?>
    <button class="hp" type="submit" name="sxp_go" value="enter" tabindex="-1" aria-hidden="true">Continue</button>

  <!-- 1: who -->
  <section class="fstep" data-step="who"<?php $sxp_hidden( 'who' ); ?>>
    <div class="panel">
      <div class="stepbar">Step 1 of 5</div>
      <h2>Who is filling in this form?</h2>
      <p class="sub">Both the parent and the learner get access. Whoever pays is the account holder.</p>
<?php $sxp_line( 'who' ); ?>
      <div class="who">
        <button type="submit" name="sxp_who" value="parent" class="who-btn" data-who="parent"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>I'm the parent</button>
        <button type="submit" name="sxp_who" value="learner" class="who-btn" data-who="learner"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c0 2 3 3 6 3s6-1 6-3v-5"/></svg>I'm the learner</button>
      </div>
    </div>
  </section>

  <!-- 2: details -->
  <section class="fstep" data-step="details"<?php $sxp_hidden( 'details' ); ?>>
    <div class="panel compact">
      <div class="stepbar">Step 2 of 5</div>
      <h2>Your details</h2>
      <p class="sub">Use the same email you registered with, so we can link this package to your registration.</p>
      <p class="msg bad" role="alert" data-for="registration"<?php echo isset( $sxp_errors['registration'] ) ? '' : ' hidden'; ?>>We could not find a registration under this email. Use the same email you registered with, or <a href="<?php sxp_link( 'register' ); ?>">register first</a>.</p>
<?php $sxp_line( 'details', 'msg bad' ); ?>
      <div id="parent-fields"<?php echo 'learner' === $sxp_values['who'] ? ' hidden' : ''; ?>>
        <h3 class="group">Parent (Account Holder)</h3>
        <div class="grid2">
<?php
$sxp_field( 'pf-name', 'parent_name', 'Parent Full Name', 'text', 'name' );
$sxp_field( 'pf-email', 'parent_email', 'Parent Email', 'email', 'email' );
?>
        </div>
      </div>
      <h3 class="group">Learner</h3>
      <div class="grid2">
<?php
$sxp_field( 'lf-first', 'learner_first', 'Learner First Name', 'text' );
$sxp_field( 'lf-last', 'learner_last', 'Learner Last Name', 'text' );
$sxp_field( 'lf-email', 'learner_email', 'Learner Email', 'email', '', 'field full' );
?>
      </div>
      <div class="actions"><button class="btn btn-ghost" type="submit" name="sxp_go" value="who" data-go="who">Back</button><button class="btn btn-blue" type="submit" name="sxp_go" value="grade" data-go="grade">Continue<?php echo $sxp_arrow; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button></div>
    </div>
  </section>

  <!-- 3: grade -->
  <section class="fstep" data-step="grade"<?php $sxp_hidden( 'grade' ); ?>>
    <div class="panel">
      <div class="stepbar">Step 3 of 5</div>
      <h2>Which grade in <?php echo esc_html( sxp_fact( 'year' ) ); ?>?</h2>
      <p class="sub" id="grade-sub">Your package is for the <?php echo esc_html( $sxp_curric ); ?> curriculum.<?php echo esc_html( $sxp_reason ); ?></p>
<?php $sxp_line( 'grade' ); ?>
      <div class="grades-pick">
<?php foreach ( $sxp_grades as $sxp_g => $sxp_ok ) : ?>
        <button type="submit" name="sxp_grade" value="<?php echo esc_attr( $sxp_g ); ?>" class="grade-btn" data-grade="<?php echo esc_attr( $sxp_g ); ?>"<?php echo $sxp_ok ? '' : ' disabled'; ?>>Grade <?php echo esc_html( $sxp_g ); ?></button>
<?php endforeach; ?>
      </div>
      <div class="actions"><button class="btn btn-ghost" type="submit" name="sxp_go" value="details" data-go="details">Back</button><span></span></div>
    </div>
  </section>

  <!-- 4: subjects -->
  <section class="fstep" data-step="subjects"<?php $sxp_hidden( 'subjects' ); ?>>
    <div class="panel">
      <div class="stepbar">Step 4 of 5</div>
      <h2 id="subj-title">Choose <?php echo esc_html( $sxp_size ); ?></h2>
      <p class="sub" id="subj-sub"><?php echo '' === $sxp_grade ? '' : esc_html( $sxp_curric . ' Grade ' . $sxp_grade . '. ' . count( $sxp_values['subjects'] ) . ' of ' . $sxp_plan['subjects'] . ' chosen.' ); ?></p>
<?php $sxp_line( 'subjects' ); ?>
<?php
// One list for each grade. Only the chosen grade's list shows, and only its boxes are sent with the form.
foreach ( $sxp_offer as $sxp_g => $sxp_subjects ) :
	if ( ! $sxp_grades[ $sxp_g ] ) {
		continue;
	}
	$sxp_on = (string) $sxp_g === $sxp_grade;
	?>
      <div class="subject-list" data-grade="<?php echo esc_attr( $sxp_g ); ?>"<?php echo $sxp_on ? '' : ' hidden'; ?>>
	<?php
	foreach ( $sxp_subjects as $sxp_subject ) :
		$sxp_ticked = $sxp_on && in_array( $sxp_subject, $sxp_values['subjects'], true );
		?>
        <label class="opt<?php echo $sxp_ticked ? ' sel' : ''; ?>"><input type="checkbox" name="subjects[]" value="<?php echo esc_attr( $sxp_subject ); ?>"<?php echo $sxp_ticked ? ' checked' : ''; ?><?php echo $sxp_on ? '' : ' disabled'; ?>><span class="t"><?php echo esc_html( $sxp_subject ); ?></span></label>
	<?php endforeach; ?>
      </div>
<?php endforeach; ?>
      <div class="actions"><button class="btn btn-ghost" type="submit" name="sxp_go" value="grade" data-go="grade">Back</button><button class="btn btn-blue" type="submit" name="sxp_go" value="charge" id="to-charge">Continue<?php echo $sxp_arrow; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button></div>
    </div>
  </section>

  <!-- 5: when to be charged -->
  <section class="fstep" data-step="charge"<?php $sxp_hidden( 'charge' ); ?>>
    <div class="panel">
      <div class="stepbar">Step 5 of 5</div>
      <h2>When would you like to be charged?</h2>
      <p class="sub">Choose the days that line up with when you get paid.</p>
<?php $sxp_line( 'charge' ); ?>
      <div class="opts" id="charge-opts">
<?php foreach ( sxp_charge_options() as $sxp_answer => $sxp_option ) : ?>
        <label class="opt<?php echo (string) $sxp_answer === $sxp_charge ? ' sel' : ''; ?>"><input type="radio" name="charge" value="<?php echo esc_attr( $sxp_answer ); ?>" data-day="<?php echo esc_attr( $sxp_option['day'] ); ?>"<?php echo (string) $sxp_answer === $sxp_charge ? ' checked' : ''; ?>><span><span class="t"><?php echo esc_html( $sxp_option['label'] ); ?></span><br><span class="d"><?php echo esc_html( $sxp_option['about'] ); ?></span></span></label>
<?php endforeach; ?>
      </div>
      <div class="actions"><button class="btn btn-ghost" type="submit" name="sxp_go" value="subjects" data-go="subjects">Back</button><button class="btn btn-blue" type="submit" name="sxp_go" value="summary" id="to-summary">Continue<?php echo $sxp_arrow; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button></div>
    </div>
  </section>

  <!-- 6: summary -->
  <section class="fstep" data-step="summary"<?php $sxp_hidden( 'summary' ); ?>>
    <div class="panel">
      <div class="stepbar">Summary</div>
      <h2>You'll be enrolled in</h2>
      <ul class="summary" id="summary">
<?php foreach ( '' === $sxp_grade ? array() : sxp_order_lines( $sxp_plan['curric'], $sxp_grade, $sxp_values['subjects'] ) as $sxp_item ) : ?>
        <li><?php echo esc_html( $sxp_item ); ?></li>
<?php endforeach; ?>
      </ul>
      <p class="sub" id="billed"><?php echo esc_html( $sxp_billed( $sxp_charge ) ); ?></p>
      <div class="total"><span>Monthly total</span><strong id="total"><?php echo esc_html( $sxp_price ); ?></strong></div>
<?php $sxp_line( 'form', 'msg bad' ); ?>
      <div class="actions"><button class="btn btn-ghost" type="submit" name="sxp_go" value="charge" data-go="charge">Back</button><button class="btn btn-blue" type="submit" name="sxp_go" value="checkout" id="checkout">Pay with Paystack<?php echo $sxp_arrow; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button></div>
    </div>
  </section>
  </form>
</div>
</main>

<?php
get_footer();
