<?php
/**
 * A parent's Home, at Tutor LMS's dashboard address (Proposed, 12 Dec; see inc/dash.php for who gets this page).
 * The mock: mock/parent.html. The parent's learner is the one their account is linked to (the plugin's
 * inc/parents.php). Their learner's next live lesson has Class Details and no Join; the latest two announcements
 * sent to parents show in full (left out when there are none, as in the mock); the learner's courses follow.
 * A notice about the month's payment shows under the greeting when there is something to say, and the page ends
 * with the Subscription card (inc/sub.php). Both are left out while the learner has no package on the website.
 * No tour: the mock has it on the learner's Home only.
 */

defined( 'ABSPATH' ) || exit;

$sxp_courses = function_exists( 'sxp_learner_courses' ) && sxp_dash_learner_id() ? sxp_learner_courses( sxp_dash_learner_id() ) : array();
$sxp_hour    = sxp_dash_hour();
$sxp_greet   = $sxp_hour < 12 ? 'Good morning' : ( $sxp_hour < 18 ? 'Good afternoon' : 'Good evening' );
$sxp_first   = sxp_dash_first_name();
$sxp_child   = sxp_dash_learner_id() ? get_userdata( sxp_dash_learner_id() ) : null;
$sxp_kid     = sxp_dash_child_first();
$sxp_set     = sxp_dash_who( $sxp_courses );
$sxp_sub     = $sxp_child ? 'Parent of ' . trim( (string) $sxp_child->display_name ) . ( '' !== $sxp_set ? ', ' . $sxp_set : '' ) : '';
$sxp_ahead   = sxp_live_lessons( 7 );
$sxp_next    = $sxp_ahead ? $sxp_ahead[0] : null;
$sxp_news    = array_slice( sxp_news_list(), 0, 2 );
$sxp_view    = sxp_sub_current();
$sxp_notice  = $sxp_view ? sxp_sub_notice( $sxp_view ) : '';

get_header( 'dash' );
sxp_dash_topbar( $sxp_greet . ( '' !== $sxp_first ? ', ' . $sxp_first : '' ), $sxp_sub );
?>

<?php if ( '' !== $sxp_notice ) : ?>
  <div id="pay-notice"><?php echo $sxp_notice; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- built in inc/sub.php from escaped parts. ?></div>
	<?php sxp_sub_forms(); ?>

<?php endif; ?>
  <div class="sec-head"><h2>Upcoming Live Lessons</h2></div>
<?php
if ( $sxp_next ) :
	$sxp_i     = sxp_live_drawn( $sxp_next, true );
	$sxp_state = sxp_live_state( $sxp_next );
	$sxp_lead  = $sxp_state['started']
		? $sxp_kid . '\'s live lesson is on now, until ' . $sxp_next['end']->format( 'H:i' )
		: $sxp_kid . '\'s next live lesson is ' . sxp_live_day_in_words( $sxp_next['start'] ) . ', ' . $sxp_next['start']->format( 'H:i' ) . ' to ' . $sxp_next['end']->format( 'H:i' );
	?>
  <section class="next"><div><h2><?php echo esc_html( $sxp_next['subject'] ); ?></h2>
        <p><?php echo esc_html( $sxp_lead ); ?></p></div>
        <button class="btn" type="button" data-i="<?php echo (int) $sxp_i; ?>" data-key="<?php echo esc_attr( $sxp_next['course'] . '@' . $sxp_next['start']->getTimestamp() ); ?>">Class Details</button></section>
<?php else : ?>
  <section class="next none"><div><h2>No Live Lessons In The Next 7 Days</h2><p>The timetable shows the full term.</p></div></section>
<?php endif; ?>
<?php if ( $sxp_news ) : ?>

  <section class="sec" id="news">
    <div class="sec-head"><h2>Announcements</h2><a href="<?php echo esc_url( sxp_url( 'announcements' ) ); ?>">View All</a></div>
    <div class="posts two" id="news-list">
	<?php sxp_news_posts( $sxp_news ); ?>
    </div>
  </section>
<?php endif; ?>

  <section class="sec">
    <div class="sec-head"><h2><?php echo esc_html( '' !== $sxp_kid ? $sxp_kid . '\'s Courses' : 'Courses' ); ?></h2></div>
    <div class="courses">
<?php sxp_dash_course_cards( $sxp_courses, 'View Course', true ); ?>
    </div>
  </section>
<?php if ( $sxp_view ) : ?>

  <section class="sec">
    <div class="sec-head"><h2>Subscription</h2></div>
	<?php sxp_sub_summary( $sxp_view ); ?>
  </section>
<?php endif; ?>
<?php
get_footer( 'dash' );
