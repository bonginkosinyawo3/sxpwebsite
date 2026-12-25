<?php
/**
 * Home for the team, at /dashboard/: a tutor, a Subject Advisor, a VA, a Payments VA and a director (owner,
 * 18 Dec: the site is the team's one portal; 23 Dec: who the office is, the plugin's inc/va.php). The mock: mock/templates/team.html, and the tutor's part of tutor.html.
 *
 * What waits for them comes first (the demo videos to review or decide on, from the plugin's inc/portal.php), then
 * their courses, each with Open Course (the course as its learners see it) and Edit In Tutor LMS, then the
 * shortcuts into Tutor LMS and WP Admin. Those screens use the same log in, so they open at once.
 * A tutor's Home starts with their next live lesson and Join On Teams, as the mock's tutor Home does (owner,
 * 18 Dec: "Tutors should get join on teams"), then the class plans of their next three lessons, and is as wide as
 * the mock's. A Subject Advisor's Home starts with the next live lesson of their subjects and Join On Teams too
 * (owner, 18 Dec: "they should as well"), and an administrator's with the next live lesson of any course, with
 * View All leading to every lesson of the next two weeks (owner, 19 Dec: "see and access everything").
 * Someone who is a Subject Advisor and a tutor (owner, 25 Dec) has both on one Home, as the mock's team.html: the
 * next live lesson, one list of what waits for them (the reviews with the tutor's rows), their class plans, and
 * their courses, where the ones they tutor say so.
 *
 * Since 22 Dec (the owner asked to close the gaps in each person's way through the site) Home also says what else
 * waits, from the plugin's inc/office.php. A tutor: class plans not posted for the lessons ahead and a task log
 * that is due or was sent back, under Awaiting Your Action. A Subject Advisor: the same task log rows, with their
 * reviews. The office's rows (proofs to check, new applications, task logs to approve and more, each with its
 * count) are split since 23 Dec, as the mock's team.html:
 * - A VA has the office's rows under Awaiting Your Action, and a Payments VA the money's rows with them.
 * - A director has their own decisions under Awaiting Your Action (the reviews to decide, the refunds to approve,
 *   and any row nobody else on the team may deal with), then Waiting For The VAs: the VAs' rows, each with how
 *   long its oldest item has waited, then Set-Up To Finish (what is not set up yet, and why it matters).
 * - While no account has the role Virtual Assistant, the directors do the office's work themselves, so the list
 *   is theirs, as Waiting For The Office.
 *
 * Since 25 Dec Home has the team's look (owner: "Put the trial look on the website"). It is written in the order a
 * phone reads it: the next live lesson, then the lists, then the month's numbers and the shortcuts. From a wide
 * laptop assets/css/dash.css sets the first and the last in a column beside the lists (.tk-cols, .tk-rail, .tk-main).
 * The heading of each list says how much is in it (.tk-n). The mock builds the same in partials/team-scripts.html.
 */

defined( 'ABSPATH' ) || exit;

$sxp_me      = get_current_user_id();
$sxp_hour    = sxp_dash_hour();
$sxp_greet   = $sxp_hour < 12 ? 'Good morning' : ( $sxp_hour < 18 ? 'Good afternoon' : 'Good evening' );
$sxp_first   = sxp_dash_first_name();
$sxp_waiting = sxp_team_waiting( $sxp_me );
$sxp_courses = sxp_team_courses( $sxp_me );
$sxp_links   = sxp_team_shortcuts();
$sxp_tutor   = sxp_is_tutor( $sxp_me );
$sxp_both    = $sxp_tutor && sxp_is_advisor( $sxp_me ) && ! current_user_can( 'sxp_office' );
// The lessons ahead that the person may join: a tutor's own, a Subject Advisor's subjects' (owner, 18 Dec), and
// every course's for a director (owner, 19 Dec) and a VA (Proposed, 23 Dec).
$sxp_dir     = current_user_can( 'manage_options' );
$sxp_admin   = current_user_can( 'sxp_office' ); // a director or a VA
$sxp_joins   = $sxp_tutor || $sxp_admin || sxp_is_advisor( $sxp_me );
$sxp_ahead   = $sxp_joins ? array_values(
	array_filter(
		sxp_live_lessons( 7 ),
		function ( $lesson ) {
			return ! sxp_dash_no_join( $lesson );
		}
	)
) : array();
$sxp_next    = $sxp_ahead ? $sxp_ahead[0] : null;
// Class plans are a tutor's, for the lessons of their own courses.
$sxp_own     = $sxp_tutor ? array_values(
	array_filter(
		$sxp_ahead,
		function ( $lesson ) use ( $sxp_me ) {
			return sxp_team_teaches( $sxp_me, (string) $lesson['course'] );
		}
	)
) : array();

// What else waits for a tutor and a Subject Advisor (not for a director or a VA, whose list is the office's).
$sxp_mine = ! $sxp_admin && function_exists( 'sxp_tutor_waiting' ) ? sxp_tutor_waiting( $sxp_me ) : array();
// The changes tutors asked for to the ATPs this person writes (the plugin's inc/atp.php).
$sxp_asks = function_exists( 'sxp_atp_waiting' ) ? sxp_atp_waiting( $sxp_me ) : array();
if ( ! $sxp_admin ) {
	// With the scripts a tutor has still to mark (inc/marking.php) and the observations of their lessons they have
	// not read yet (inc/observe.php).
	$sxp_mine = array_merge( $sxp_mine, $sxp_asks, function_exists( 'sxp_marking_waiting' ) ? sxp_marking_waiting( $sxp_me ) : array(), function_exists( 'sxp_observe_waiting' ) ? sxp_observe_waiting( $sxp_me ) : array() );
}
if ( $sxp_waiting && ! $sxp_admin ) {
	// A Subject Advisor: with the reviews, in one list.
	$sxp_waiting['rows'] = array_merge( $sxp_waiting['rows'], $sxp_mine );
	$sxp_mine            = null;
}
$sxp_office = $sxp_admin && function_exists( 'sxp_office_waiting' ) ? sxp_office_waiting() : array();
$sxp_setup  = $sxp_dir && function_exists( 'sxp_office_setup' ) ? sxp_office_setup() : array();
// A director: which of the rows a VA deals with, and which nobody but a director may.
$sxp_has    = array(
	'office' => $sxp_dir && function_exists( 'sxp_va_ids' ) && sxp_va_ids(),
	'money'  => $sxp_dir && function_exists( 'sxp_va_ids' ) && sxp_va_ids( true ),
);
$sxp_shared = (bool) $sxp_has['office']; // there are VAs to wait for
$sxp_theirs = array();
if ( $sxp_dir ) {
	// With the observation reports no director has opened yet (inc/observe.php).
	$sxp_own_rows = array_merge( function_exists( 'sxp_pay_director_rows' ) ? sxp_pay_director_rows() : array(), $sxp_asks, function_exists( 'sxp_observe_director_rows' ) ? sxp_observe_director_rows() : array() );
	foreach ( $sxp_office as $sxp_at => $sxp_one ) {
		$sxp_one['line'] = trim( $sxp_one['line'] . ' ' . sxp_office_ago( $sxp_one['at'] ) );
		if ( $sxp_shared && $sxp_has[ $sxp_one['for'] ] ) {
			$sxp_one['ghost'] = true;
			$sxp_theirs[]     = $sxp_one;
		} elseif ( $sxp_shared ) {
			$sxp_own_rows[] = $sxp_one;
		} else {
			$sxp_office[ $sxp_at ] = $sxp_one;
		}
	}
	if ( $sxp_waiting ) {
		$sxp_waiting['rows'] = array_merge( $sxp_waiting['rows'], $sxp_own_rows );
	}
}
// The month in numbers, for a director (the plugin's inc/oversight.php).
$sxp_month = $sxp_dir && function_exists( 'sxp_oversight_month' ) ? sxp_oversight_month() : null;

// One row of something that waits: the subject's square and who and what for a demo video, or a count in a quiet
// square for anything else, then the button that opens it.
$sxp_row = function ( $row ) {
	if ( isset( $row['count'] ) ) {
		echo '      <li class="as-row"><div class="ic n">' . (int) $row['count'] . '</div><div><h3>' . esc_html( $row['title'] ) . '</h3><p>' . esc_html( $row['line'] ) . '</p></div>' . "\n";
	} else {
		$look = sxp_subject_look( $row['subject'] );
		echo '      <li class="as-row"><div class="ic" style="background:' . esc_attr( $look['grad'] ) . '">' . esc_html( $look['letter'] ) . '</div><div><h3>' . esc_html( $row['name'] ) . '</h3><p>' . esc_html( $row['line'] ) . '</p></div>' . "\n";
	}
	echo '        <div class="act">' . ( '' !== $row['button'] ? '<a class="btn' . ( $row['ghost'] ? ' btn-ghost' : '' ) . '" href="' . esc_url( $row['link'] ) . '">' . esc_html( $row['button'] ) . '</a>' : '' ) . '</div></li>' . "\n";
};

// How much is in a list, beside its heading (the team's look, 25 Dec): the numbers in its rows' squares, or one for
// each row. Nothing for an empty list.
$sxp_n = function ( $rows ) {
	$sxp_sum = 0;
	foreach ( (array) $rows as $sxp_each ) {
		$sxp_sum += ( is_array( $sxp_each ) && isset( $sxp_each['count'] ) && (int) $sxp_each['count'] > 0 ) ? (int) $sxp_each['count'] : 1;
	}
	return $sxp_sum ? ' <span class="tk-n">' . $sxp_sum . '</span>' : '';
};

get_header( 'dash' );
sxp_dash_topbar( $sxp_greet . ( '' !== $sxp_first ? ', ' . $sxp_first : '' ), sxp_team_title( $sxp_me ) );
?>
  <div class="<?php echo $sxp_tutor ? '' : 'narrow '; ?>tk-two" id="home">
  <div class="tk-cols">
<?php if ( $sxp_joins ) : ?>
  <div class="tk-rail">
    <div class="sec-head"><h2>Upcoming Live Lessons</h2><?php echo $sxp_admin ? '<a href="' . esc_url( sxp_url( 'live' ) ) . '">View All</a>' : ''; ?></div>
	<?php
	if ( $sxp_next ) :
		sxp_live_drawn( $sxp_next );
		$sxp_state = sxp_live_state( $sxp_next );
		$sxp_times = $sxp_next['start']->format( 'H:i' ) . ' to ' . $sxp_next['end']->format( 'H:i' );
		$sxp_lead  = $sxp_state['started'] ? 'Live now, until ' . $sxp_next['end']->format( 'H:i' ) : ( $sxp_admin ? 'The' : 'Your' ) . ' next live lesson is ' . sxp_live_day_in_words( $sxp_next['start'] ) . ', ' . $sxp_times;
		list( $sxp_status, $sxp_count ) = sxp_live_status( $sxp_next, false );
		?>
    <section class="next"><div><h2><?php echo esc_html( $sxp_next['title'] ); ?></h2>
      <p<?php echo $sxp_count; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- sxp_live_count() escapes what it prints. ?>><?php echo esc_html( $sxp_lead ); ?><br><?php echo esc_html( $sxp_status ); ?></p></div>
      <?php sxp_live_join( $sxp_next, 'btn', 'btn', 'Join On Teams', '<svg viewBox="0 0 24 24"><path d="M15 10l5-3v10l-5-3z"/><rect x="3" y="6" width="12" height="12" rx="2"/></svg>', 'Opens in Microsoft Teams' ); ?></section>
	<?php else : ?>
    <section class="next none"><div><h2>No Live Lessons In The Next 7 Days</h2></div></section>
	<?php endif; ?>
  </div>
<?php endif; ?>
  <div class="tk-main">
<?php if ( is_array( $sxp_mine ) && $sxp_tutor ) : ?>
    <section class="sec"><div class="sec-head"><h2>Awaiting Your Action<?php echo $sxp_n( $sxp_mine ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- a number in our own markup. ?></h2></div>
	<?php if ( $sxp_mine ) : ?>
      <ul class="card as-rows">
		<?php array_map( $sxp_row, $sxp_mine ); ?>
      </ul>
	<?php else : ?>
      <div class="card ann-none">You are all caught up.</div>
	<?php endif; ?>
    </section>
<?php endif; ?>
<?php
// A tutor's class plans come under what waits for them. For someone who is a Subject Advisor as well, that list is
// the one further down, so the section is kept and drawn after it.
ob_start();
if ( $sxp_tutor ) :
	?>
    <section class="sec"><div class="sec-head"><h2>Class Plans</h2><a href="<?php echo esc_url( sxp_url( 'plans' ) ); ?>">View All</a></div><div class="card lessons">
	<?php
	if ( $sxp_own ) {
		sxp_plan_rows( array_slice( $sxp_own, 0, 3 ), 'home' );
	} else {
		echo '<div class="empty">No Live Lessons In The Next 7 Days</div>';
	}
	?>
    </div></section>
	<?php
endif;
$sxp_plans = ob_get_clean();
if ( ! $sxp_both ) {
	echo $sxp_plans; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- drawn and escaped just above.
}
?>
<?php if ( $sxp_admin && ! $sxp_dir ) : ?>
    <section class="sec"><div class="sec-head"><h2>Awaiting Your Action<?php echo $sxp_n( $sxp_office ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- a number in our own markup. ?></h2></div>
	<?php if ( $sxp_office ) : ?>
      <ul class="card as-rows">
		<?php array_map( $sxp_row, $sxp_office ); ?>
      </ul>
	<?php else : ?>
      <div class="card ann-none">You are all caught up.</div>
	<?php endif; ?>
    </section>
	<?php if ( $sxp_waiting && $sxp_waiting['late'] ) : ?>
    <section class="sec"><div class="sec-head"><h2>Reviews Running Late<?php echo $sxp_n( $sxp_waiting['late'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- a number in our own markup. ?></h2></div>
      <ul class="card as-rows">
		<?php array_map( $sxp_row, $sxp_waiting['late'] ); ?>
      </ul>
    </section>
	<?php endif; ?>
<?php elseif ( $sxp_waiting ) : ?>
    <section class="sec"><div class="sec-head"><h2><?php echo esc_html( $sxp_waiting['title'] ); ?><?php echo $sxp_n( $sxp_waiting['rows'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- a number in our own markup. ?></h2><?php echo $sxp_dir ? '' : '<a href="' . esc_url( $sxp_waiting['all'] ) . '">View All</a>'; // a director's rows are of more than one kind (reviews, refunds), so the mock gives the list no one page to lead to. ?></div>
	<?php if ( $sxp_waiting['rows'] ) : ?>
      <ul class="card as-rows">
		<?php array_map( $sxp_row, $sxp_waiting['rows'] ); ?>
      </ul>
	<?php else : ?>
      <div class="card ann-none"><?php echo esc_html( $sxp_waiting['none'] ); ?></div>
	<?php endif; ?>
    </section>
	<?php if ( $sxp_waiting['late'] ) : ?>
    <section class="sec"><div class="sec-head"><h2>Reviews Running Late<?php echo $sxp_n( $sxp_waiting['late'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- a number in our own markup. ?></h2></div>
      <ul class="card as-rows">
		<?php array_map( $sxp_row, $sxp_waiting['late'] ); ?>
      </ul>
    </section>
	<?php endif; ?>
<?php endif; ?>
<?php
if ( $sxp_both ) {
	echo $sxp_plans; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- drawn and escaped above.
}
?>
<?php if ( $sxp_dir ) : ?>
    <section class="sec"><div class="sec-head"><h2><?php echo $sxp_shared ? 'Waiting For The VAs' : 'Waiting For The Office'; ?><?php echo $sxp_n( $sxp_shared ? $sxp_theirs : $sxp_office ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- a number in our own markup. ?></h2></div>
	<?php if ( $sxp_shared ? $sxp_theirs : $sxp_office ) : ?>
      <ul class="card as-rows">
		<?php array_map( $sxp_row, $sxp_shared ? $sxp_theirs : $sxp_office ); ?>
      </ul>
	<?php else : ?>
      <div class="card ann-none"><?php echo $sxp_shared ? 'Nothing is waiting for the VAs.' : 'Nothing is waiting for the office.'; ?></div>
	<?php endif; ?>
    </section>
	<?php if ( $sxp_setup ) : ?>
    <section class="sec"><div class="sec-head"><h2>Set-Up To Finish<?php echo $sxp_n( $sxp_setup ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- a number in our own markup. ?></h2></div>
      <ul class="card as-rows">
		<?php foreach ( $sxp_setup as $sxp_one ) : ?>
      <li class="as-row no-ic"><div><h3><?php echo esc_html( $sxp_one['title'] ); ?></h3><p><?php echo esc_html( $sxp_one['line'] ); ?></p></div>
        <div class="act"><a class="btn btn-ghost" href="<?php echo esc_url( $sxp_one['link'] ); ?>"><?php echo esc_html( $sxp_one['button'] ); ?></a></div></li>
		<?php endforeach; ?>
      </ul>
    </section>
	<?php endif; ?>
<?php endif; ?>
    <section class="sec"><div class="sec-head"><h2>My Courses<?php echo $sxp_n( $sxp_courses ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- a number in our own markup. ?></h2><?php echo $sxp_courses ? '<a href="' . esc_url( sxp_url( 'courses' ) ) . '">View All</a>' : ''; ?></div>
<?php if ( ! $sxp_courses ) : ?>
      <div class="card ann-none"><?php echo esc_html( sxp_dash_no_courses() ); ?></div>
<?php else : ?>
      <ul class="card as-rows">
	<?php
	foreach ( $sxp_courses as $sxp_course ) :
		$sxp_look = sxp_subject_look( $sxp_course['subject'] );
		if ( ! $sxp_course['published'] ) {
			$sxp_line = 'Not published yet. Learners cannot see it.';
		} else {
			// As the mock's tutor Home: how many steps, and how many of them are hidden from learners (the eye).
			$sxp_line = $sxp_course['steps'] ? $sxp_course['steps'] . ( 1 === $sxp_course['steps'] ? ' step' : ' steps' ) . ( $sxp_course['hidden'] ? ', ' . $sxp_course['hidden'] . ' hidden from learners' : '' ) . '.' : 'No lessons yet.';
		}
		// A Subject Advisor who also tutors has the subject's courses here: the ones they tutor say so.
		if ( $sxp_both && ! empty( $sxp_course['teaches'] ) ) {
			$sxp_line = 'You tutor this course. ' . $sxp_line;
		}
		?>
      <li class="as-row"><div class="ic" style="background:<?php echo esc_attr( $sxp_look['grad'] ); ?>"><?php echo esc_html( $sxp_look['letter'] ); ?></div><div><h3><?php echo esc_html( $sxp_course['title'] ); ?></h3><p><?php echo esc_html( $sxp_line ); ?></p></div>
        <div class="act two"><?php echo ( $sxp_course['published'] && function_exists( 'sxp_class_list_url' ) ) ? '<a class="edit-link" href="' . esc_url( sxp_class_list_url( $sxp_course['key'] ) ) . '">Class List</a>' : ''; ?><?php echo '' !== $sxp_course['edit'] ? '<a class="edit-link" href="' . esc_url( $sxp_course['edit'] ) . '">Edit In Tutor LMS</a>' : ''; ?><a class="btn" <?php echo '' !== $sxp_course['open'] ? 'href="' . esc_url( $sxp_course['open'] ) . '"' : 'aria-disabled="true"'; ?>>Open Course</a></div></li>
	<?php endforeach; ?>
      </ul>
<?php endif; ?>
    </section>
  </div>
<?php if ( $sxp_month || $sxp_links ) : ?>
  <div class="tk-rail">
	<?php if ( $sxp_month ) : ?>
    <section class="sec"><div class="sec-head"><h2><?php echo esc_html( $sxp_month['title'] ); ?></h2><a href="<?php echo esc_url( $sxp_month['link'] ); ?>">View Overview</a></div>
      <div class="card nums">
		<?php foreach ( $sxp_month['nums'] as $sxp_one ) : ?>
        <div><b><?php echo esc_html( $sxp_one[0] ); ?></b><span><?php echo esc_html( $sxp_one[1] ); ?></span></div>
		<?php endforeach; ?>
      </div>
    </section>
	<?php endif; ?>
	<?php if ( $sxp_links ) : ?>
    <section class="sec"><div class="sec-head"><h2>Shortcuts</h2></div>
      <div class="card shortcuts">
		<?php foreach ( $sxp_links as $sxp_link ) : ?>
        <a class="btn btn-ghost" href="<?php echo esc_url( $sxp_link[1] ); ?>"><?php echo esc_html( $sxp_link[0] ); ?></a>
		<?php endforeach; ?>
      </div>
    </section>
	<?php endif; ?>
  </div>
<?php endif; ?>
  </div>
  </div>
<?php
get_footer( 'dash' );
