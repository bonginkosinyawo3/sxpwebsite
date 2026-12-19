<?php
/**
 * Home for the team, at /dashboard/: a tutor, a Subject Advisor, an administrator and a director (owner, 18 Dec:
 * the site is the team's one portal). The mock: mock/templates/team.html, and the tutor's part of tutor.html.
 *
 * What waits for them comes first (the demo videos to review or decide on, from the plugin's inc/portal.php), then
 * their courses, each with Open Course (the course as its learners see it) and Edit In Tutor LMS, then the
 * shortcuts into Tutor LMS and WP Admin. Those screens use the same log in, so they open at once.
 * A tutor's Home starts with their next live lesson and Join On Teams, as the mock's tutor Home does (owner,
 * 18 Dec: "Tutors should get join on teams"), then the class plans of their next three lessons, and is as wide as
 * the mock's. A Subject Advisor's Home starts with the next live lesson of their subjects and Join On Teams too
 * (owner, 18 Dec: "they should as well"), and an administrator's with the next live lesson of any course, with
 * View All leading to every lesson of the next two weeks (owner, 19 Dec: "see and access everything").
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
// The lessons ahead that the person may join: a tutor's own, a Subject Advisor's subjects' (owner, 18 Dec), and
// every course's for an administrator (owner, 19 Dec).
$sxp_admin   = current_user_can( 'manage_options' );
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

// One row of something that waits: the subject's square, who and what, and the button into Demo Reviews.
$sxp_row = function ( $row ) {
	$look = sxp_subject_look( $row['subject'] );
	echo '      <li class="as-row"><div class="ic" style="background:' . esc_attr( $look['grad'] ) . '">' . esc_html( $look['letter'] ) . '</div><div><h3>' . esc_html( $row['name'] ) . '</h3><p>' . esc_html( $row['line'] ) . '</p></div>' . "\n";
	echo '        <div class="act">' . ( '' !== $row['button'] ? '<a class="btn' . ( $row['ghost'] ? ' btn-ghost' : '' ) . '" href="' . esc_url( $row['link'] ) . '">' . esc_html( $row['button'] ) . '</a>' : '' ) . '</div></li>' . "\n";
};

get_header( 'dash' );
sxp_dash_topbar( $sxp_greet . ( '' !== $sxp_first ? ', ' . $sxp_first : '' ), sxp_team_title( $sxp_me ) );
?>
  <div<?php echo $sxp_tutor ? '' : ' class="narrow"'; ?> id="home">
<?php if ( $sxp_joins ) : ?>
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
<?php endif; ?>
<?php if ( $sxp_tutor ) : ?>
    <section class="sec"><div class="sec-head"><h2>Class Plans</h2><a href="<?php echo esc_url( sxp_url( 'plans' ) ); ?>">View All</a></div><div class="card lessons">
	<?php
	if ( $sxp_own ) {
		sxp_plan_rows( array_slice( $sxp_own, 0, 3 ), 'home' );
	} else {
		echo '<div class="empty">No Live Lessons In The Next 7 Days</div>';
	}
	?>
    </div></section>
<?php endif; ?>
<?php if ( $sxp_waiting ) : ?>
    <section class="sec"><div class="sec-head"><h2><?php echo esc_html( $sxp_waiting['title'] ); ?></h2><a href="<?php echo esc_url( $sxp_waiting['all'] ); ?>">View All</a></div>
	<?php if ( $sxp_waiting['rows'] ) : ?>
      <ul class="card as-rows">
		<?php array_map( $sxp_row, $sxp_waiting['rows'] ); ?>
      </ul>
	<?php else : ?>
      <div class="card ann-none"><?php echo esc_html( $sxp_waiting['none'] ); ?></div>
	<?php endif; ?>
    </section>
	<?php if ( $sxp_waiting['late'] ) : ?>
    <section class="sec"><div class="sec-head"><h2>Reviews Running Late</h2></div>
      <ul class="card as-rows">
		<?php array_map( $sxp_row, $sxp_waiting['late'] ); ?>
      </ul>
    </section>
	<?php endif; ?>
<?php endif; ?>
    <section class="sec"><div class="sec-head"><h2>My Courses</h2><?php echo $sxp_courses ? '<a href="' . esc_url( sxp_url( 'courses' ) ) . '">View All</a>' : ''; ?></div>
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
		?>
      <li class="as-row"><div class="ic" style="background:<?php echo esc_attr( $sxp_look['grad'] ); ?>"><?php echo esc_html( $sxp_look['letter'] ); ?></div><div><h3><?php echo esc_html( $sxp_course['title'] ); ?></h3><p><?php echo esc_html( $sxp_line ); ?></p></div>
        <div class="act two"><?php echo '' !== $sxp_course['edit'] ? '<a class="edit-link" href="' . esc_url( $sxp_course['edit'] ) . '">Edit In Tutor LMS</a>' : ''; ?><a class="btn" <?php echo '' !== $sxp_course['open'] ? 'href="' . esc_url( $sxp_course['open'] ) . '"' : 'aria-disabled="true"'; ?>>Open Course</a></div></li>
	<?php endforeach; ?>
      </ul>
<?php endif; ?>
    </section>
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
<?php
get_footer( 'dash' );
