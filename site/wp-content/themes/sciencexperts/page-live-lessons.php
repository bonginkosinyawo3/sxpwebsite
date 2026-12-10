<?php
/**
 * Upcoming Live Lessons, at /live-lessons/: the learner's live lessons of the next two weeks, day by day.
 * The mock: mock/templates/live.html. A row opens the lesson's Class Details; its button leads to the lesson
 * on Microsoft Teams from the time joining opens (inc/live.php).
 */

defined( 'ABSPATH' ) || exit;

$sxp_ahead = sxp_live_lessons( 14 );
$sxp_days  = array();
foreach ( $sxp_ahead as $sxp_lesson ) {
	$sxp_days[ $sxp_lesson['start']->format( 'Y-m-d' ) ][] = $sxp_lesson;
}

get_header( 'dash' );
sxp_dash_topbar( 'Upcoming Live Lessons', '', array( 'link' => array( 'Full Timetable', sxp_url( 'timetable' ) ) ) );
?>
  <div id="days">
<?php
if ( ! $sxp_days ) {
	echo '<div class="card empty">No Live Lessons In The Next Two Weeks</div>';
}
foreach ( $sxp_days as $sxp_list ) :
	$sxp_date = $sxp_list[0]['start'];
	$sxp_day  = sxp_live_day( $sxp_date );
	?>
    <section class="sec"><div class="sec-head"><h2><?php echo esc_html( in_array( $sxp_day, array( 'Today', 'Tomorrow' ), true ) ? $sxp_day : $sxp_date->format( 'l' ) ); ?></h2><span class="date"><?php echo esc_html( $sxp_date->format( 'l j F' ) ); ?></span></div><div class="card lessons">
<?php sxp_live_rows( $sxp_list, 'page' ); ?>
    </div></section>
<?php endforeach; ?>
  </div>
<?php
get_footer( 'dash' );
