<?php
/**
 * Help, at /help/: short answers to the common questions, then how to reach the ScienceXperts team.
 * The mock: mock/templates/help.html. The questions and answers are the mock's, word for word.
 *
 * A question shows once every page its answer sends the learner to is built (sxp_dash_is_built()), so that
 * no answer points at something that is not there yet. The parent's questions come with parent accounts.
 * The contact details are the site's own (inc/facts.php).
 * Dashboard Tour sends a learner to Home with ?tour=1, which starts the tour there (assets/js/tour.js). Staff and
 * tutors have Tutor LMS's own dashboard as their Home, with no tour, so the card is left out for them; it is hidden
 * with JavaScript off, when the tour cannot run.
 */

defined( 'ABSPATH' ) || exit;

$sxp_minutes = function_exists( 'sxp_join_minutes' ) ? sxp_join_minutes() : 15;

// Each: the pages the answer leads to, the question, the answer.
$sxp_questions = array(
	array( array( 'live' ), 'How do I join a live lesson?', 'Open Live Lessons, or look at the top of your Home page. The Join button opens ' . $sxp_minutes . ' minutes before the lesson starts. Choose Join On Teams and the lesson opens in Microsoft Teams.' ),
	array( array( 'courses' ), 'Where do I find the recording of a lesson?', 'Open My Courses and choose the course. Pick the lesson from the topic list. The recording is at the top of the lesson, with the notes and files under it.' ),
	array( array( 'assessments', 'assessment' ), 'How do I hand in an assignment?', "Open Assessments and choose the assignment. Add clear photos of each page, or one PDF or Word document, then choose Submit Assignment. Your mark and your tutor's feedback show on the same page once it is marked." ),
	array( array( 'resources' ), 'Where are the past papers and worksheets?', "They are in Resources, grouped by course. A file that belongs to one lesson is on that lesson's page." ),
	array( array( 'account', 'picture' ), 'How do I change my details or my password?', 'Open your profile circle in the top corner and choose Account Settings. Your name, WhatsApp number, email, profile picture and password are all there.' ),
	array( array( 'account', 'parent' ), 'Who can change my package or my subjects?', 'Only your parent or guardian can, from their own dashboard. You can see the package under Account Settings, on the Subscription tab.' ),
);
$sxp_shown     = array();
foreach ( $sxp_questions as $sxp_question ) {
	if ( count( array_filter( $sxp_question[0], 'sxp_dash_is_built' ) ) === count( $sxp_question[0] ) ) {
		$sxp_shown[] = $sxp_question;
	}
}

get_header( 'dash' );
sxp_dash_topbar( 'Help' );
?>
  <div class="narrow">
<?php if ( $sxp_shown ) : ?>
    <section class="sec"><div class="sec-head"><h2>Common Questions</h2></div><div class="card res-card" id="faq">
	<?php foreach ( $sxp_shown as $sxp_question ) : ?>
<details class="fold"><summary><span><?php echo esc_html( $sxp_question[1] ); ?></span><svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary><div class="ans"><p><?php echo esc_html( $sxp_question[2] ); ?></p></div></details>
	<?php endforeach; ?>
    </div></section>
<?php endif; ?>
    <section class="sec"><div class="sec-head"><h2>Talk To Us</h2></div>
      <div class="card info">
        <dl class="info-list">
          <div><dt>WhatsApp</dt><dd><?php echo esc_html( sxp_fact( 'phone' ) ); ?></dd></div>
          <div><dt>Email</dt><dd><?php echo esc_html( sxp_fact( 'email' ) ); ?></dd></div>
        </dl>
        <div class="info-foot help-acts"><a class="btn" href="<?php echo esc_url( sxp_fact( 'whatsapp_link' ) ); ?>" target="_blank" rel="noopener">WhatsApp Us</a><a class="btn btn-ghost" href="<?php echo esc_url( 'mailto:' . sxp_fact( 'email' ) ); ?>">Email Us</a></div>
      </div>
    </section>
<?php if ( ! sxp_dash_is_staff() ) : ?>
    <section class="sec" id="help-tour"><div class="sec-head"><h2>Dashboard Tour</h2></div>
      <div class="card help-tour"><p>A short tour that points out each part of your dashboard.</p><a class="btn btn-ghost" href="<?php echo esc_url( add_query_arg( array( 'tour' => '1' ), sxp_dash_home_url() ) ); ?>">Show Me Around</a></div>
    </section>
    <noscript><style>#help-tour{display:none}</style></noscript>
<?php endif; ?>
  </div>
<?php
get_footer( 'dash' );
