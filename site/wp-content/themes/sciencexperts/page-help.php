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
 *
 * The team has its own questions since 22 Dec (the mock: mock/templates/team-help.html): a tutor's, a Subject
 * Advisor's, a VA's, a Payments VA's and a director's, each about their own pages and naming the buttons as they
 * are written.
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
if ( sxp_dash_is_team() ) {
	$sxp_account = $sxp_questions[4];
	$sxp_join    = 'Look at the top of your Home page. Join On Teams opens ' . $sxp_minutes . ' minutes before the lesson starts, and stays open until the lesson ends.';
	if ( current_user_can( 'sxp_office' ) ) {
		// The office (owner, 23 Dec; the mock's team-help.html): a VA's questions, then the money's for a Payments
		// VA and a director, then a director's own.
		$sxp_pay       = function_exists( 'sxp_pay_page_url' );
		$sxp_questions = array(
			array( array( 'reviews' ), 'How does an applicant become a tutor?', 'Shortlist the application under Tutor Applications. The Subject Advisor reviews the demo video, and a director decides the outcome in Demo Reviews. Once the tutor has signed the agreement, choose Open The Tutor Dashboard there. A director downloads the signed agreement on the same page, and signs it for ScienceXperts.' ),
			array( array(), 'Where do I change the timetable or a Teams link?', 'Choose Edit Timetable under Shortcuts on your Home page.' ),
			array( array(), 'How do I cancel, move or add one lesson?', 'Choose Edit Timetable under Shortcuts on your Home page, then the tab Changes For One Day. The change is for that date only: the week stays as it is. With the tick on, the class is told by an announcement, which also goes by email.' ),
			array( array(), 'Where do I post an announcement?', 'Choose Post Announcement under Shortcuts on your Home page. With the Email tick on, it also goes by email, once, to the learners and parents it is for.' ),
			array( array(), 'How do I see who is in a class?', 'Choose Class List beside the course on your Home page. It shows each learner, how many steps of the course they have done, and for how many of the live lessons of the last 14 days they pressed Join. The site cannot see who stayed in a lesson on Teams.' ),
		);
		if ( current_user_can( 'sxp_payments' ) ) {
			$sxp_questions[] = $sxp_pay
				? array( array(), 'Where do I check a Proof of Payment?', 'Open Payments. Under To Check, choose Check Proof, compare it with the bank account, then choose Confirm Payment. The family gets an email.' )
				: array( array(), 'Where do I check a Proof of Payment?', 'Choose Registrations under Shortcuts on your Home page. Open the registration, check the proof against the bank account, then choose Confirmed by Staff. The family gets an email.' );
			$sxp_questions[] = array( array(), 'What happens when a package payment fails?', 'The card is tried again by itself on day 2 and day 5, and the family is emailed each time. Classes stay open for 7 days of grace.' . ( $sxp_pay ? ' Payments lists every family that is behind.' : '' ) );
			if ( $sxp_pay ) {
				$sxp_questions[] = array( array(), 'How does a refund work?', 'Open Payments, then Refunds, and choose Record A Refund. A director approves or declines it. Once it is approved, pay the money back in Paystack or by EFT, then choose Mark As Paid Back.' );
			}
			$sxp_questions[] = array( array( 'tasklog' ), 'How do I approve a task log?', 'Open Task Logs and choose the person. Choose Approve, or Reject with a comment and any supporting files. Once the payment is made, choose Mark As Paid.' );
		}
		if ( current_user_can( 'manage_options' ) ) {
			$sxp_questions[] = array( array(), 'How do I make someone a VA?', 'Choose WP Admin under Shortcuts on your Home page, then Users. Give the account the role Virtual Assistant. For a VA who works with payments, tick Payments on the account as well.' );
			$sxp_questions[] = array( array(), 'How do I make someone a Subject Advisor and a tutor?', 'Choose WP Admin under Shortcuts on your Home page, then Users. Give the account the role Subject Advisor And Tutor and save it. Then tick their subjects and their courses on the same screen. They get one dashboard with both sets of work. For someone who is only a Subject Advisor, the role is Subject Advisor.' );
			if ( function_exists( 'sxp_oversight_page_url' ) ) {
				$sxp_questions[] = array( array(), 'Where do I see what the VAs did?', 'Open Overview, then Activity. It lists what was done with money and with people\'s records, who did it and when.' );
				$sxp_questions[] = array( array(), 'Where are the totals?', 'Open Overview. Only the directors see the totals: a VA and a Payments VA do not.' );
			}
		}
		$sxp_questions[] = $sxp_account;
	} else {
		$sxp_sa_q    = array(
			array( array( 'reviews' ), 'How do I review a demo video?', 'Open Demo Reviews and choose Start Review. Rate each part, add your comments and your recommendation, then choose Submit Review. A review is due five days after the video comes in.' ),
			array( array(), 'How do I join a live lesson of my subject?', $sxp_join ),
			array( array(), 'How do I see who is in a class?', 'Choose Class List beside the course on your Home page. It shows each learner, how many steps of the course they have done, and for how many of the live lessons of the last 14 days they pressed Join. The site cannot see who stayed in a lesson on Teams.' ),
			array( array( 'tasklog' ), 'How do I log my tasks and get paid?', 'Open Task Log and choose Add Line for each task. A demo review that you submit adds its own line. Submit the month by the 3rd of the next month, and the invoice goes with it. The month says Paid once the payment is made.' ),
			array( array( 'planner' ), 'How do I add an event to the planner?', 'Open Planner and choose Add Event. Say who it is for, and add a meeting link, files or tasks if it needs them. Everyone it is for gets an email.' ),
			$sxp_account,
		);
		$sxp_tutor_q = array(
			array( array(), 'How do I join my live lesson?', $sxp_join ),
			array( array( 'plans' ), 'How do I post a class plan?', 'Open Class Plans and choose Add Plan beside the lesson. Learners see the topic in their list of live lessons, and the whole plan in Class Details.' ),
			array( array(), 'Who is in my class?', 'Choose Class List beside the course on your Home page. It shows each learner, how many steps of the course they have done, and for how many of the live lessons of the last 14 days they pressed Join. The site cannot see who stayed in a lesson on Teams.' ),
			array( array(), 'How do I send an announcement to my class?', 'Send the words to the admin team. They post it for your course, and it can go to your learners and their parents by email as well.' ),
			array( array( 'tutorlms' ), 'Where do I add or change lessons, quizzes and assignments?', 'In Tutor LMS. Choose Go To Tutor LMS and it opens already logged in. Edit In Tutor LMS, beside each course on your Home page, opens that course.' ),
			array( array( 'tutorlms' ), 'How do I type a formula?', 'In the lesson\'s text, type it between \( and \), for example \( x^2 + 3x - 4 = 0 \). For a formula on a line of its own, use \[ and \]. Write it the LaTeX way: x^2 for a power, \frac{1}{2} for a fraction and \sqrt{x} for a root.' ),
			array( array(), 'What if one of my lessons must move or be cancelled?', 'Tell the admin team as early as you can. They change that one day on the timetable, and your class is told on the dashboard and by email.' ),
			array( array(), 'How do I say which live lesson a recording is of?', 'Open the lesson with the recording on your dashboard. Under its name, choose the live lesson beside Recording Of. Learners then see which live lesson it is the recording of.' ),
			array( array( 'tutorlms' ), 'Where do I mark work?', 'In Tutor LMS. Quiz Attempts, under Shortcuts on your Home page, lists the quizzes learners have written. Assignments to mark are under Assignments in Tutor LMS.' ),
			array( array(), 'Where is my signed tutor agreement?', 'Here on Help, under Your Documents. Download Signed Agreement gives you the agreement with your details, the signatures, and the initials at the bottom of every page. The Important Policies for Tutors are there too.' ),
			array( array( 'tasklog' ), 'How do I log my hours and get paid?', 'Open Task Log and choose Add Line for each lesson or task. Submit the month by the 3rd of the next month, and the invoice goes with it. The admin team approves it, or sends it back with a comment. The month says Paid once the payment is made.' ),
			$sxp_account,
		);
		$sxp_advises = function_exists( 'sxp_is_advisor' ) && sxp_is_advisor( get_current_user_id() );
		if ( $sxp_advises && function_exists( 'sxp_is_both' ) && sxp_is_both( get_current_user_id() ) ) {
			// Someone who is a Subject Advisor and a tutor (owner, 25 Dec): both lists as one, each question once,
			// as the mock's team-help.html. Joining and the Task Log are said once, for both sets of work.
			$sxp_once      = array( 'How do I join my live lesson?', 'How do I log my hours and get paid?' );
			$sxp_questions = array(
				array( array(), 'How do I join a live lesson?', $sxp_join ),
				$sxp_sa_q[0],
			);
			foreach ( $sxp_tutor_q as $sxp_one ) {
				if ( $sxp_one !== $sxp_account && ! in_array( $sxp_one[1], $sxp_once, true ) ) {
					$sxp_questions[] = $sxp_one;
				}
			}
			$sxp_questions[] = array( array( 'tasklog' ), 'How do I log my work and get paid?', 'Open Task Log and choose Add Line for each lesson or task. Your lessons as a tutor and your tasks as a Subject Advisor go in the same log. A demo review that you submit adds its own line. Submit the month by the 3rd of the next month, and the invoice goes with it. The admin team approves it, or sends it back with a comment. The month says Paid once the payment is made.' );
			foreach ( $sxp_sa_q as $sxp_one ) {
				if ( 'How do I add an event to the planner?' === $sxp_one[1] ) {
					$sxp_questions[] = $sxp_one;
				}
			}
			$sxp_questions[] = $sxp_account;
		} else {
			$sxp_questions = $sxp_advises ? $sxp_sa_q : $sxp_tutor_q;
		}
	}
}
// A tutor's documents (owner, 23 Dec): the agreement they signed on the site, as a PDF with the details filled in, each
// signature in its place and the initials at the bottom of every page, and the policies that go with it. The question
// about it is for a tutor who has one.
$sxp_mine = ( sxp_dash_is_team() && function_exists( 'sxp_agreement_mine' ) ) ? sxp_agreement_mine( get_current_user_id() ) : null;
$sxp_pol  = ( $sxp_mine && sxp_agreement_may_read( get_current_user_id() ) ) ? sxp_agreement_policies_url() : '';
if ( ! $sxp_mine ) {
	$sxp_questions = array_values(
		array_filter(
			$sxp_questions,
			function ( $sxp_one ) {
				return 'Where is my signed tutor agreement?' !== $sxp_one[1];
			}
		)
	);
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
<?php
if ( $sxp_mine ) :
	$sxp_note = sxp_agreement_of( $sxp_mine );
	?>
    <section class="sec" id="docs"><div class="sec-head"><h2>Your Documents</h2></div>
      <div class="card info">
        <dl class="info-list" id="docs-list"><div><dt>Tutor Agreement</dt><dd>You signed on <?php echo esc_html( sxp_agreement_when( $sxp_note['tutor']['at'] ?? 0 )['date'] ); ?></dd></div><div><dt>ScienceXperts eTutoring</dt><dd><?php echo esc_html( ! empty( $sxp_note['company']['at'] ) ? 'Signed on ' . sxp_agreement_when( $sxp_note['company']['at'] )['date'] : 'Still to sign' ); ?></dd></div></dl>
        <div class="info-foot help-acts"><?php echo sxp_agreement_button( (int) $sxp_mine['id'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- built and escaped in sxp_agreement_button(). ?><?php if ( '' !== $sxp_pol ) : ?><a class="btn btn-ghost" href="<?php echo esc_url( $sxp_pol ); ?>" id="ag-pol" target="_blank" rel="noopener">Important Policies For Tutors</a><?php endif; ?></div>
      </div>
    </section>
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
