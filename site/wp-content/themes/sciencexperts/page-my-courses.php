<?php
/**
 * My Courses, at /my-courses/: every course the person is enrolled in, with how far they are.
 * The mock: mock/courses.html. Each card also says when the course's next live lesson is (inc/live.php).
 */

defined( 'ABSPATH' ) || exit;

$sxp_courses = function_exists( 'sxp_learner_courses' ) ? sxp_learner_courses( sxp_dash_learner_id() ) : array();

get_header( 'dash' );
sxp_dash_topbar( sxp_dash_whose( 'My Courses', '{first}\'s Courses' ) );
?>
  <div class="courses big">
<?php sxp_dash_course_cards( $sxp_courses, 'View Course', true ); ?>
  </div>
<?php
get_footer( 'dash' );
