<?php
/**
 * Help, at /help/: short answers to the common questions, then how to reach the ScienceXperts team.
 * The mock: mock/templates/help.html. The questions and answers are the mock's, word for word.
 *
 * A question shows once every page its answer sends the learner to is built (sxp_dash_is_built()), so that
 * no answer points at something that is not there yet. A parent gets the mock's questions for a parent (12 Dec).
 * The contact details are the site's own (inc/facts.php).
 * Dashboard Tour sends a learner to Home with ?tour=1, which starts the tour there (assets/js/tour.js). Staff and
 * tutors have Tutor LMS's own dashboard as their Home, with no tour, so the card is left out for them; it is hidden
 * with JavaScript off, when the tour cannot run. A parent has no tour, as in the mock.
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
// The answer about the package holds only for a learner whose parent or guardian pays: one who pays for
// themself changes it on the Subscription tab, and one with no package on the website has nothing there to see.
$sxp_view = sxp_sub_current();
if ( ! $sxp_view || $sxp_view['can_manage'] ) {
	array_pop( $sxp_questions );
}
if ( sxp_dash_is_parent() ) {
	$sxp_who       = '' !== sxp_dash_child_first() ? sxp_dash_child_first() : 'your child';
	$sxp_questions = array(
		array( array( 'courses', 'assessments' ), 'How do I see how ' . $sxp_who . ' is doing?', 'Courses shows how far ' . $sxp_who . " is in each course. Assessments shows every quiz and assignment, with the marks and the tutor's feedback." ),
		array( array( 'subscription' ), 'How do I change the package or the subjects?', 'Open Subscription and choose Change Package. Tick the subjects ' . $sxp_who . ' takes. The package follows the number of subjects.' ),
		array( array( 'subscription' ), 'A payment did not go through. What now?', 'A notice shows on your Home page and on the Subscription page. Choose Retry Payment. If the card has changed, edit the payment method first.' ),
		array( array( 'subscription' ), 'Where do I find my receipts?', 'Open Subscription. Each payment in the Payments list has a receipt that you can download as a PDF.' ),
		$sxp_questions[4],
	);
	// With no package on the website, the answers about the Subscription page would lead nowhere.
	if ( ! $sxp_view ) {
		array_splice( $sxp_questions, 1, 3 );
	}
}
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
<?php if ( ! sxp_dash_is_staff() && ! sxp_dash_is_parent() ) : ?>
    <section class="sec" id="help-tour"><div class="sec-head"><h2>Dashboard Tour</h2></div>
      <div class="card help-tour"><p>A short tour that points out each part of your dashboard.</p><a class="btn btn-ghost" href="<?php echo esc_url( add_query_arg( array( 'tour' => '1' ), sxp_dash_home_url() ) ); ?>">Show Me Around</a></div>
    </section>
    <noscript><style>#help-tour{display:none}</style></noscript>
<?php endif; ?>
  </div>
<?php
get_footer( 'dash' );
