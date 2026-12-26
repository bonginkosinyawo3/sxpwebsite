<?php
/**
 * A learner's Home, at Tutor LMS's dashboard address (see inc/dash.php for who gets this page).
 * The mock: mock/dashboard.html. The next live lesson and the week's live lessons come from the timetable
 * (inc/live.php). The latest two announcements show in full (inc/news.php); the mock leaves the part out when
 * there are none, and so does this page.
 * The tour (Show Me Around, assets/js/tour.js) goes round the parts that carry data-tour, with the mock's words.
 * It starts by itself the first time a learner who has a course opens Home (sxp_dash_tour_first()).
 */

defined( 'ABSPATH' ) || exit;

$sxp_courses = function_exists( 'sxp_learner_courses' ) ? sxp_learner_courses( sxp_dash_learner_id() ) : array();
$sxp_hour    = sxp_dash_hour();
$sxp_greet   = $sxp_hour < 12 ? 'Good morning' : ( $sxp_hour < 18 ? 'Good afternoon' : 'Good evening' );
$sxp_first   = sxp_dash_first_name();
$sxp_ahead   = sxp_live_lessons( 7 );
$sxp_next    = $sxp_ahead ? $sxp_ahead[0] : null;
$sxp_news    = array_slice( sxp_news_list(), 0, 2 );

get_header( 'dash' );
sxp_dash_topbar( $sxp_greet . ( '' !== $sxp_first ? ', ' . $sxp_first : '' ), sxp_dash_who( $sxp_courses ), array( 'tour' => ( $sxp_courses && sxp_dash_tour_first() ) ? 'first' : 'ask' ) );
$sxp_tour_next = ' data-tour-title="Your Next Live Lesson" data-tour="Your next class is always at the top. When it is about to start, tap Join to open it in Microsoft Teams."';
?>
  <noscript><style>.topbar button.tour-link{display:none}</style></noscript>

  <div class="sec-head"><h2>Upcoming Live Lessons</h2></div>
<?php
if ( $sxp_next ) :
	sxp_live_drawn( $sxp_next );
	$sxp_state = sxp_live_state( $sxp_next );
	$sxp_times = $sxp_next['start']->format( 'H:i' ) . ' to ' . $sxp_next['end']->format( 'H:i' );
	$sxp_lead  = $sxp_state['started'] ? 'Live now, until ' . $sxp_next['end']->format( 'H:i' ) : 'Your next live lesson is ' . sxp_live_day_in_words( $sxp_next['start'] ) . ', ' . $sxp_times;
	list( $sxp_status, $sxp_count ) = sxp_live_status( $sxp_next, false );
	?>
  <section class="next"<?php echo $sxp_tour_next; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- written above. ?>><div><h2><?php echo esc_html( $sxp_next['subject'] ); ?></h2>
      <p<?php echo $sxp_count; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- sxp_live_count() escapes what it prints. ?>><?php echo esc_html( $sxp_lead ); ?><br><?php echo esc_html( $sxp_status ); ?></p></div>
      <?php sxp_live_join( $sxp_next, 'btn', 'btn', 'Join On Teams', '<svg viewBox="0 0 24 24"><path d="M15 10l5-3v10l-5-3z"/><rect x="3" y="6" width="12" height="12" rx="2"/></svg>', 'Opens in Microsoft Teams' ); ?></section>
<?php else : ?>
  <section class="next none"<?php echo $sxp_tour_next; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- written above. ?>><div><h2>No Live Lessons In The Next 7 Days</h2><p>Check your timetable for the full term.</p></div></section>
<?php endif; ?>
<?php if ( $sxp_news ) : ?>

  <section class="sec" id="news" data-tour-title="Announcements" data-tour="The two latest messages from your tutors and the ScienceXperts team show here. View All has the earlier ones.">
    <div class="sec-head"><h2>Announcements</h2><a href="<?php echo esc_url( sxp_url( 'announcements' ) ); ?>">View All</a></div>
    <div class="posts two" id="news-list">
	<?php sxp_news_posts( $sxp_news ); ?>
    </div>
  </section>
<?php endif; ?>

  <section class="sec" data-tour-title="Your Courses" data-tour="Each subject you chose is a course. Open one to watch recordings, download notes and track your progress.">
    <div class="sec-head"><h2>My Courses</h2></div>
    <div class="courses">
<?php sxp_dash_course_cards( $sxp_courses, 'Continue', false, true ); ?>
    </div>
  </section>

  <section class="sec" data-tour-title="Live Lessons This Week" data-tour="All of this week's live lessons, day by day, with their times. Full Timetable opens the whole week on one page.">
    <div class="sec-head"><h2>Live Lessons This Week</h2><a href="<?php echo esc_url( sxp_url( 'timetable' ) ); ?>">Full Timetable</a></div>
    <div class="card lessons"><?php
if ( $sxp_ahead ) {
	echo "\n";
	sxp_live_rows( array_slice( $sxp_ahead, 0, 6 ), 'home' );
	echo '    ';
} else {
	echo '<div class="empty">No live lessons in the next 7 days.</div>';
}
?></div>
  </section>
<?php
get_footer( 'dash' );
