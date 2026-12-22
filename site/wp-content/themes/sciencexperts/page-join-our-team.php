<?php
/**
 * Join Our Team: the tutor positions that are open, and one page for each position (?job=caps-12-maths).
 *
 * There is no mock of this page. The words are the previous website's (its Jobs List and position pages,
 * 10 Dec 2026), lightly tidied; the set up borrows the mock's parts: the CAPS and IEB switch of the packages
 * page, its Back button and its buttons. The look is Claude's, Proposed, and waits for the owner.
 * The positions are listed in inc/jobs.php. "Apply Now" leads to the application form (page-tutor-application.php).
 */

defined( 'ABSPATH' ) || exit;

$sxp_job   = sxp_job_asked();
$sxp_arrow = '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>';
// The curriculum whose positions show first: the position's own, the one asked for (?curric=IEB), or the first.
$sxp_all = array_keys( sxp_plans() );
// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- a public page reading a display choice.
$sxp_want = $sxp_job ? $sxp_job['curric'] : ( isset( $_GET['curric'] ) && is_string( $_GET['curric'] ) ? sanitize_key( wp_unslash( $_GET['curric'] ) ) : '' );
if ( ! in_array( $sxp_want, $sxp_all, true ) ) {
	$sxp_want = $sxp_all[0];
}
// The first curriculum needs no mention in an address: it is the one the page opens with.
$sxp_back = $sxp_all[0] === $sxp_want ? array() : array( 'curric' => strtoupper( $sxp_want ) );

get_header();

if ( $sxp_job ) :
	$sxp_apply = sxp_url( 'apply', array( 'job' => $sxp_job['key'] ) );
	?>

<main>
<section class="plain doc position">
  <div class="wrap">
    <div class="col">
      <a class="back" href="<?php sxp_link( 'join', $sxp_back ); ?>">Back</a>
      <h1><?php echo esc_html( $sxp_job['title'] ); ?></h1>
      <a class="btn btn-blue" href="<?php echo esc_url( $sxp_apply ); ?>">Apply Now<?php echo $sxp_arrow; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></a>

      <h2>About the Role</h2>
      <p>Here is a broad overview of what your role and responsibilities will look like on a weekly basis. We will teach you how to do most things:</p>
      <ol>
        <li>Conduct sessions every weekend (Friday/Saturday/Sunday) for a group of learners. 2 sessions per week. One live lesson and one facilitated (don't worry, we'll teach you how to conduct live and facilitated sessions).</li>
        <li>Prepare learning material you will use before, during and after the session. For example:
          <ul>
            <li>Preparing slides to use during your session</li>
            <li>Preparing quizzes to assess learners' understanding</li>
            <li>Facilitating quarterly mock exams to assess learners' preparedness for each term</li>
          </ul>
        </li>
        <li>Be a part of a group of tutors that provide support to each other to enhance teaching and learning. This includes attending workshops.</li>
      </ol>

      <div class="doc-summary">
        <h2>Requirements</h2>
        <ul>
          <li>A <strong>minimum of 85%</strong> for the subject you want to tutor.</li>
          <li>Must be a university student.</li>
          <li>Good tutoring skills, able to explain concepts.</li>
          <li>Previous tutoring experience is not a requirement but can work in your favour.</li>
          <li>Have learning material that is in line with the current curriculum.</li>
        </ul>
      </div>

      <h2>A Bit About the Programme</h2>
      <p><?php echo esc_html( sxp_story() ); ?></p>
      <a class="btn btn-blue" href="<?php echo esc_url( $sxp_apply ); ?>">Apply Now<?php echo $sxp_arrow; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></a>
    </div>
  </div>
</section>
</main>

	<?php
else :
	?>

<main>
<section class="tint jobs-page">
  <div class="wrap">
    <div class="center">
      <h1>Become Part Of The ScienceXperts Team</h1>
      <p class="lead">Want to make a positive impact while earning a few bucks? Join our team! We're just uni students who would love to get more helping hands to make the dream work!</p>
      <div class="toggle" role="tablist" aria-label="Curriculum">
	<?php foreach ( $sxp_all as $sxp_curric ) : ?>
        <button type="button" role="tab" aria-pressed="<?php echo $sxp_curric === $sxp_want ? 'true' : 'false'; ?>" data-curric="<?php echo esc_attr( $sxp_curric ); ?>"><?php echo esc_html( sxp_curric_label( $sxp_curric ) ); ?></button>
	<?php endforeach; ?>
      </div>
    </div>
    <?php // Without JavaScript the switch cannot work: both lists show, one under the other. ?>
    <noscript><style>.jobs-page .toggle{display:none}.jobs-set[hidden]{display:block}</style></noscript>
	<?php
	foreach ( $sxp_all as $sxp_curric ) :
		$sxp_list = sxp_jobs_for( $sxp_curric );
		?>
    <div class="jobs-set" data-curric="<?php echo esc_attr( $sxp_curric ); ?>"<?php echo $sxp_curric === $sxp_want ? '' : ' hidden'; ?>>
      <p class="count"><?php echo esc_html( $sxp_list ? sxp_position_words( count( $sxp_list ) ) . ' available for ' . sxp_curric_label( $sxp_curric ) . '.' : 'No ' . sxp_curric_label( $sxp_curric ) . ' positions are open at the moment.' ); ?></p>
      <div class="jobs">
		<?php foreach ( $sxp_list as $sxp_one ) : ?>
        <a class="job" href="<?php sxp_link( 'join', array( 'job' => $sxp_one['key'] ) ); ?>"><h2><?php echo esc_html( $sxp_one['title'] ); ?></h2><span>View Job<?php echo $sxp_arrow; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span></a>
		<?php endforeach; ?>
      </div>
    </div>
	<?php endforeach; ?>
  </div>
</section>
</main>

	<?php
endif;

get_footer();
