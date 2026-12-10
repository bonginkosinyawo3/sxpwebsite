<?php
/**
 * The tutor application form, reached from "Apply Now" on a position's page under Join Our Team.
 *
 * There is no mock of this page. The questions are the previous website's Application Form (its five pages,
 * 10 Dec 2026). The set up is the mock's: the panel, step line and buttons of the registration form, one part
 * on a screen. The look and the lines under the boxes are Claude's, Proposed, and wait for the owner.
 * The working parts (checking the answers, locking away the three files, saving the application, the emails)
 * are in the ScienceXperts plugin: plugins/sciencexperts/inc/apply.php and inc/applications.php.
 *
 * The five parts sit in one form. assets/js/tutor-application.js shows one at a time and checks each before
 * the next; the form is sent once, from the last part. Without JavaScript the five parts show one under the
 * other, with one button at the end.
 */

defined( 'ABSPATH' ) || exit;

// The working parts come from the ScienceXperts plugin folder. Should it ever be missing from the site,
// the visitor gets the "not found" page in place of a broken one.
if ( ! function_exists( 'sxp_apply_state' ) ) {
	require get_theme_file_path( '404.php' );
	return;
}

$sxp_state   = sxp_apply_state();
$sxp_values  = $sxp_state['values'];
$sxp_errors  = $sxp_state['errors'];
$sxp_empty   = sxp_apply_boxes();
$sxp_choices = sxp_apply_choices();
$sxp_files   = sxp_apply_file_messages();
$sxp_open    = sxp_apply_open_part( $sxp_errors );
$sxp_year    = sxp_fact( 'year' );
$sxp_arrow   = '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>';
$sxp_blank   = ' target="_blank" rel="noopener"';
$sxp_count   = count( sxp_apply_steps() );
// Back leads to the positions of the curriculum the chosen position belongs to.
$sxp_job  = sxp_job( $sxp_values['job'] );
$sxp_back = ( $sxp_job && array_key_first( sxp_plans() ) !== $sxp_job['curric'] ) ? array( 'curric' => strtoupper( $sxp_job['curric'] ) ) : array();

/**
 * Prints the line under a box that needs fixing.
 */
$sxp_err = function ( $name ) use ( $sxp_errors ) {
	echo '<p class="err" role="alert"' . ( isset( $sxp_errors[ $name ] ) ? '' : ' hidden' ) . '>' . esc_html( $sxp_errors[ $name ] ?? '' ) . '</p>';
};

/**
 * Prints the opening of one part of the form: its section, panel, step line and title.
 */
$sxp_part = function ( $name, $number ) use ( $sxp_open, $sxp_count ) {
	$titles = sxp_apply_steps();
	?>
  <section class="fstep<?php echo $name === $sxp_open ? ' on' : ''; ?>" data-step="<?php echo esc_attr( $name ); ?>">
    <div class="panel compact">
      <div class="stepbar">Application, step <?php echo esc_html( $number ); ?> of <?php echo esc_html( $sxp_count ); ?></div>
      <h2><?php echo esc_html( $titles[ $name ] ); ?></h2>
	<?php
};

/**
 * Prints one typed box: its label, the box, a short hint when it has one, and the line under it.
 */
$sxp_box = function ( $id, $name, $label, $type = 'text', $more = array() ) use ( $sxp_values, $sxp_errors, $sxp_empty, $sxp_err ) {
	$more += array(
		'class'        => 'field',
		'autocomplete' => '',
		'placeholder'  => '',
		'inputmode'    => '',
		'hint'         => '',
		'empty'        => $sxp_empty[ $name ] ?? '',
	);
	?>
          <div class="<?php echo esc_attr( $more['class'] ); ?>"><label for="<?php echo esc_attr( $id ); ?>"><?php echo esc_html( $label ); ?></label><input id="<?php echo esc_attr( $id ); ?>" name="<?php echo esc_attr( $name ); ?>" type="<?php echo esc_attr( $type ); ?>" value="<?php echo esc_attr( $sxp_values[ $name ] ); ?>"<?php echo '' !== $more['empty'] ? ' data-empty="' . esc_attr( $more['empty'] ) . '"' : ''; ?><?php echo $more['autocomplete'] ? ' autocomplete="' . esc_attr( $more['autocomplete'] ) . '"' : ''; ?><?php echo $more['placeholder'] ? ' placeholder="' . esc_attr( $more['placeholder'] ) . '"' : ''; ?><?php echo $more['inputmode'] ? ' inputmode="' . esc_attr( $more['inputmode'] ) . '"' : ''; ?><?php echo isset( $sxp_errors[ $name ] ) ? ' aria-invalid="true"' : ''; ?>><?php echo $more['hint'] ? '<p class="tip">' . esc_html( $more['hint'] ) . '</p>' : ''; ?><?php $sxp_err( $name ); ?></div>
	<?php
};

/**
 * Prints one question answered from a list: its label, the list, and the line under it.
 */
$sxp_select = function ( $id, $name, $label, $first, $class = 'field' ) use ( $sxp_values, $sxp_errors, $sxp_choices, $sxp_err ) {
	?>
          <div class="<?php echo esc_attr( $class ); ?>"><label for="<?php echo esc_attr( $id ); ?>"><?php echo esc_html( $label ); ?></label><select id="<?php echo esc_attr( $id ); ?>" name="<?php echo esc_attr( $name ); ?>" data-empty="<?php echo esc_attr( $sxp_choices[ $name ]['empty'] ); ?>"<?php echo isset( $sxp_errors[ $name ] ) ? ' aria-invalid="true"' : ''; ?>><option value=""><?php echo esc_html( $first ); ?></option>
	<?php foreach ( $sxp_choices[ $name ]['choices'] as $sxp_value => $sxp_words ) : ?>
            <option value="<?php echo esc_attr( $sxp_value ); ?>"<?php echo (string) $sxp_value === $sxp_values[ $name ] ? ' selected' : ''; ?>><?php echo esc_html( $sxp_words ); ?></option>
	<?php endforeach; ?>
          </select><?php $sxp_err( $name ); ?></div>
	<?php
};

/**
 * Prints one file box: its label, the box to choose a file with, and the line under it.
 * $kinds is the kinds of file the box takes, as the box and the lines under it say them.
 */
$sxp_upload = function ( $id, $name, $label, $button, $kinds, $class = 'field' ) use ( $sxp_errors, $sxp_files, $sxp_err ) {
	$accept = 'JPG or PNG' === $kinds ? '.jpg,.jpeg,.png,image/jpeg,image/png' : '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';
	?>
          <div class="<?php echo esc_attr( $class ); ?>"><label for="<?php echo esc_attr( $id ); ?>"><?php echo esc_html( $label ); ?></label>
            <label class="upload slim"><input id="<?php echo esc_attr( $id ); ?>" name="<?php echo esc_attr( $name ); ?>" type="file" accept="<?php echo esc_attr( $accept ); ?>" data-empty="<?php echo esc_attr( $sxp_files[ $name ] ); ?>" data-kinds="<?php echo esc_attr( $kinds ); ?>"><span><strong><?php echo esc_html( $button ); ?></strong><br><?php echo esc_html( $kinds ); ?></span></label>
            <?php $sxp_err( $name ); ?>
          </div>
	<?php
};

/**
 * Prints the buttons under a part: Back (not on the first) and Continue, or the button that sends the form.
 */
$sxp_actions = function ( $back, $next ) use ( $sxp_arrow ) {
	?>
      <div class="actions"><?php echo $back ? '<button class="btn btn-ghost" type="button" data-go="' . esc_attr( $back ) . '">Back</button>' : '<span></span>'; ?><?php if ( $next ) : ?><button class="btn btn-blue" type="submit" data-go="<?php echo esc_attr( $next ); ?>">Continue<?php echo $sxp_arrow; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button><?php else : ?><button class="btn btn-blue" type="submit" id="send" data-wait="Sending">Submit Application<?php echo $sxp_arrow; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button><?php endif; ?></div>
    </div>
  </section>
	<?php
};

$sxp_months = array( 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December' );

get_header();
?>

<main class="flow-page">
<script>document.documentElement.classList.add('js');</script>
<div class="wrap flow apply">
<?php if ( $sxp_state['done'] ) : ?>
  <div class="panel done">
    <div class="ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg></div>
    <h2>Application Received</h2>
    <p class="sub">Thank you for applying. We've sent a confirmation to your email, and we will contact you about the next step.</p>
    <a class="btn btn-blue" href="<?php sxp_link( 'home' ); ?>">Back to Home<?php echo $sxp_arrow; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></a>
  </div>
<?php else : ?>
  <a class="back" href="<?php sxp_link( 'join', $sxp_back ); ?>">Back to positions</a>

  <form class="apply-form" id="apply" method="post" action="<?php sxp_link( 'apply' ); ?>" enctype="multipart/form-data" novalidate>
    <input type="hidden" name="sxp_form" value="apply">
    <?php sxp_form_guard_fields(); ?>

    <p class="msg bad" role="alert" data-for="form"<?php echo isset( $sxp_errors['form'] ) ? '' : ' hidden'; ?>><?php echo esc_html( $sxp_errors['form'] ?? '' ); ?></p>

	<?php $sxp_part( 'personal', 1 ); ?>
      <p class="sub">Please complete the form to apply for a position with us. Please be as accurate as possible.</p>
      <div class="grid2">
<?php $sxp_box( 'a-name', 'full_name', 'Name & Surname', 'text', array( 'autocomplete' => 'name' ) ); ?>
          <div class="field"><label for="a-day">Birthday</label>
            <div class="dob" data-empty="Enter your birthday.">
              <input id="a-day" name="birth_day" type="text" inputmode="numeric" maxlength="2" placeholder="Day" aria-label="Day of birth" autocomplete="bday-day" value="<?php echo esc_attr( $sxp_values['birth_day'] ); ?>"<?php echo isset( $sxp_errors['birth'] ) ? ' aria-invalid="true"' : ''; ?>>
              <select name="birth_month" aria-label="Month of birth" autocomplete="bday-month"<?php echo isset( $sxp_errors['birth'] ) ? ' aria-invalid="true"' : ''; ?>><option value="">Month</option>
<?php foreach ( $sxp_months as $sxp_at => $sxp_month ) : ?>
                <option value="<?php echo esc_attr( $sxp_at + 1 ); ?>"<?php echo (string) ( $sxp_at + 1 ) === ltrim( $sxp_values['birth_month'], '0' ) ? ' selected' : ''; ?>><?php echo esc_html( $sxp_month ); ?></option>
<?php endforeach; ?>
              </select>
              <input name="birth_year" type="text" inputmode="numeric" maxlength="4" placeholder="Year" aria-label="Year of birth" autocomplete="bday-year" value="<?php echo esc_attr( $sxp_values['birth_year'] ); ?>"<?php echo isset( $sxp_errors['birth'] ) ? ' aria-invalid="true"' : ''; ?>>
            </div><?php $sxp_err( 'birth' ); ?></div>
<?php
$sxp_box( 'a-gender', 'gender', 'Gender', 'text', array( 'autocomplete' => 'sex' ) );
$sxp_box( 'a-pronouns', 'pronouns', 'Pronouns', 'text', array( 'placeholder' => 'e.g. she/her' ) );
$sxp_box( 'a-whatsapp', 'whatsapp_phone', 'WhatsApp Number', 'tel', array( 'autocomplete' => 'tel' ) );
$sxp_box( 'a-cell', 'cell_phone', 'Cellphone Number', 'tel', array( 'placeholder' => 'Skip if same as WhatsApp' ) );
$sxp_box( 'a-email', 'personal_email', 'Personal Email', 'email', array( 'autocomplete' => 'email', 'placeholder' => 'name@example.com' ) );
$sxp_select( 'a-citizen', 'citizen', 'Are You a South African Citizen?', 'Select' );
$sxp_upload( 'a-id', 'id_copy', 'Copy of Your ID/Passport', 'Upload ID/Passport Copy', 'PDF, JPG or PNG' );
$sxp_upload( 'a-photo', 'photo', 'Headshot or Half-Body Photo', 'Upload Photo', 'JPG or PNG' );
?>
      </div>
	<?php
	$sxp_actions( '', 'university' );

	$sxp_part( 'university', 2 );
	?>
      <div class="grid2">
<?php
$sxp_box( 'a-university', 'university', 'Current University Enrolled at for ' . $sxp_year, 'text', array( 'class' => 'field full', 'autocomplete' => 'organization' ) );
$sxp_box( 'a-degree', 'degree', 'Course/Degree of Study for ' . $sxp_year, 'text' );
$sxp_select( 'a-study-year', 'study_year', 'Current Year of Study for ' . $sxp_year, 'Select' );
$sxp_box( 'a-residence', 'residence', 'Place of Residence for Academic Year ' . $sxp_year, 'text', array( 'class' => 'field full' ) );
$sxp_box( 'a-school-email', 'school_email', 'School Email', 'email', array( 'class' => 'field full', 'placeholder' => 'studentnumber@uni.ac.za', 'hint' => 'The email you use at university.' ) );
?>
      </div>
	<?php
	$sxp_actions( 'personal', 'school' );

	$sxp_part( 'school', 3 );
	?>
      <div class="grid2">
<?php
$sxp_select( 'a-curriculum', 'curriculum', 'Choose Your High School Curriculum', 'Select Curriculum', 'field full' );
$sxp_box( 'a-mark', 'subject_mark', 'Grade 12/Matric Final Mark for the Subject You Want to Tutor', 'text', array( 'class' => 'field full', 'inputmode' => 'decimal', 'placeholder' => 'e.g. 85', 'empty' => 'Enter your final mark for the subject, as a percentage.' ) );
$sxp_box( 'a-average', 'average', 'Grade 12/Matric Final Average', 'text', array( 'class' => 'field full', 'inputmode' => 'decimal', 'placeholder' => 'e.g. 85', 'empty' => 'Enter your final average, as a percentage.' ) );
$sxp_upload( 'a-certificate', 'certificate', 'Grade 12 Matric Certificate/Statement', 'Upload Certificate/Statement', 'PDF, JPG or PNG', 'field full' );
?>
      </div>
	<?php
	$sxp_actions( 'university', 'tutoring' );

	$sxp_part( 'tutoring', 4 );
	?>
      <fieldset class="ticks" data-empty="Choose at least one subject.">
        <legend>Choose All the Subjects You Are Able to Tutor</legend>
        <div class="tick-list">
<?php
foreach ( sxp_apply_subjects() as $sxp_subject ) :
	$sxp_ticked = in_array( $sxp_subject, $sxp_values['can_tutor'], true );
	?>
          <label class="opt<?php echo $sxp_ticked ? ' sel' : ''; ?>"><input type="checkbox" name="can_tutor[]" value="<?php echo esc_attr( $sxp_subject ); ?>"<?php echo $sxp_ticked ? ' checked' : ''; ?>><span class="t"><?php echo esc_html( $sxp_subject ); ?></span></label>
<?php endforeach; ?>
        </div>
        <?php $sxp_err( 'can_tutor' ); ?>
      </fieldset>
<?php $sxp_select( 'a-job', 'job', 'Position You Are Applying For', 'Select Position' ); ?>
	<?php
	$sxp_actions( 'school', 'final' );

	$sxp_part( 'final', 5 );
	?>
      <fieldset class="ticks" data-empty="<?php echo esc_attr( $sxp_choices['experience']['empty'] ); ?>">
        <legend>Do You Have Previous Tutoring Experience?</legend>
        <div class="tick-list">
<?php foreach ( $sxp_choices['experience']['choices'] as $sxp_value => $sxp_words ) : ?>
          <label class="opt<?php echo $sxp_value === $sxp_values['experience'] ? ' sel' : ''; ?>"><input type="radio" name="experience" value="<?php echo esc_attr( $sxp_value ); ?>"<?php echo $sxp_value === $sxp_values['experience'] ? ' checked' : ''; ?>><span class="t"><?php echo esc_html( $sxp_words ); ?></span></label>
<?php endforeach; ?>
        </div>
        <?php $sxp_err( 'experience' ); ?>
      </fieldset>
      <div class="field" id="past"><label for="a-past">Describe Your Past Experience<span class="if-any"> (If Any)</span></label><textarea id="a-past" name="experience_text" rows="3" data-empty="Describe your past experience."<?php echo isset( $sxp_errors['experience_text'] ) ? ' aria-invalid="true"' : ''; ?>><?php echo esc_textarea( $sxp_values['experience_text'] ); ?></textarea><?php $sxp_err( 'experience_text' ); ?></div>
<?php $sxp_box( 'a-start', 'start_date', 'Available Start Date', 'date', array( 'empty' => 'Choose a start date.' ) ); ?>
      <label class="check"><input type="checkbox" name="terms" value="1" id="terms"<?php echo '' === $sxp_values['terms'] ? '' : ' checked'; ?>><span>I accept the <a href="<?php sxp_link( 'terms' ); ?>"<?php echo $sxp_blank; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>>Terms &amp; Conditions</a> and <a href="<?php sxp_link( 'privacy' ); ?>"<?php echo $sxp_blank; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>>Privacy Policy</a>.</span></label>
      <p class="err" id="terms-err" role="alert"<?php echo isset( $sxp_errors['terms'] ) ? '' : ' hidden'; ?>><?php echo esc_html( $sxp_errors['terms'] ?? '' ); ?></p>
	<?php $sxp_actions( 'tutoring', '' ); ?>
  </form>
<?php endif; ?>
</div>
</main>

<?php
get_footer();
