<?php
/**
 * A learner's Home, at Tutor LMS's dashboard address (see inc/dash.php for who gets this page).
 * The mock: mock/dashboard.html. Live lessons and announcements come later (plan/tech-stack.md, step 6);
 * until then the two live lesson parts show the mock's own lines for "none", the link to the timetable is
 * switched off, and Announcements, which the mock leaves out when there are none, is left out.
 */

defined( 'ABSPATH' ) || exit;

$sxp_courses = function_exists( 'sxp_learner_courses' ) ? sxp_learner_courses( get_current_user_id() ) : array();
$sxp_hour    = sxp_dash_hour();
$sxp_greet   = $sxp_hour < 12 ? 'Good morning' : ( $sxp_hour < 18 ? 'Good afternoon' : 'Good evening' );
$sxp_first   = sxp_dash_first_name();

get_header( 'dash' );
sxp_dash_topbar( $sxp_greet . ( '' !== $sxp_first ? ', ' . $sxp_first : '' ), sxp_dash_who( $sxp_courses ) );
?>

  <div class="sec-head"><h2>Upcoming Live Lessons</h2></div>
  <section class="next none"><div><h2>No Live Lessons In The Next 7 Days</h2><p>Check your timetable for the full term.</p></div></section>

  <section class="sec">
    <div class="sec-head"><h2>My Courses</h2></div>
    <div class="courses">
<?php sxp_dash_course_cards( $sxp_courses, 'Continue' ); ?>
    </div>
  </section>

  <section class="sec">
    <div class="sec-head"><h2>Live Lessons This Week</h2><a aria-disabled="true">Full Timetable</a></div>
    <div class="card lessons"><div class="empty">No live lessons in the next 7 days.</div></div>
  </section>
<?php
get_footer( 'dash' );
