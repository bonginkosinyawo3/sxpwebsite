<?php
/**
 * My Courses, at /my-courses/: every course the person is enrolled in, with how far they are.
 * The mock: mock/courses.html. Each card also says when the course's next live lesson is (inc/live.php).
 *
 * For the team, ?class=<a course's key> shows that course's class list in place of the cards (22 Dec, Proposed;
 * the plugin's inc/class-list.php, the mock's class-list.html): each learner's name and how far they are. A key
 * that is not one of the person's courses, or anyone who is not on the team, gets the cards as always.
 */

defined( 'ABSPATH' ) || exit;

$sxp_courses = function_exists( 'sxp_learner_courses' ) ? sxp_learner_courses( sxp_dash_learner_id() ) : array();

// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- only says which of the person's own courses to list.
$sxp_class_key = isset( $_GET['class'] ) ? sanitize_key( wp_unslash( $_GET['class'] ) ) : '';
$sxp_class_id  = ( '' !== $sxp_class_key && function_exists( 'sxp_class_list_course' ) && sxp_dash_is_team() ) ? sxp_class_list_course( get_current_user_id(), $sxp_class_key ) : 0;

if ( $sxp_class_id ) :
	$sxp_rows = sxp_class_list( $sxp_class_id );
	get_header( 'dash' );
	sxp_dash_topbar( 'Class List', (string) get_the_title( $sxp_class_id ) );
	?>
  <div class="narrow" id="class-list">
    <a class="tl-back" href="<?php echo esc_url( sxp_url( 'courses' ) ); ?>">My Courses</a>
    <section class="sec"><div class="sec-head"><h2><?php echo esc_html( 1 === count( $sxp_rows ) ? '1 Learner' : count( $sxp_rows ) . ' Learners' ); ?></h2></div>
	<?php if ( ! $sxp_rows ) : ?>
      <div class="card ann-none">No learner is in this class yet.</div>
	<?php else : ?>
      <ul class="card as-rows">
		<?php foreach ( $sxp_rows as $sxp_row ) : ?>
        <li class="as-row"><div class="ic n"><?php echo esc_html( $sxp_row['initials'] ); ?></div><div><h3><?php echo esc_html( $sxp_row['name'] ); ?></h3><p><?php echo esc_html( trim( sxp_class_line( $sxp_row ) . ' ' . sxp_joined_line( $sxp_row['joined'], $sxp_row['lessons'] ) ) ); ?></p></div></li>
		<?php endforeach; ?>
      </ul>
	<?php endif; ?>
    </section>
  </div>
	<?php
	get_footer( 'dash' );
	return;
endif;

get_header( 'dash' );
sxp_dash_topbar( sxp_dash_whose( 'My Courses', '{first}\'s Courses' ) );
?>
  <div class="courses big">
<?php sxp_dash_course_cards( $sxp_courses, 'View Course', true ); ?>
  </div>
<?php
get_footer( 'dash' );
