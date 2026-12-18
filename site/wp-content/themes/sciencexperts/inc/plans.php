<?php
/**
 * Class plans on the dashboard (owner, 18 Dec; the plugin's inc/class-plans.php keeps them): the rows a tutor
 * sees on Class Plans and on their Home, as in the mock's class-plans.html and tutor.html. What learners and
 * parents read of a plan is in Class Details (inc/live.php).
 */

defined( 'ABSPATH' ) || exit;

/**
 * Prints lessons as rows with their class plan: the topic, or that there is none yet, and the way to the form.
 *
 * @param array[] $lessons From the plugin's sxp_plan_lessons().
 * @param string  $kind    'page': the lesson's end under its time. 'home': the day under its time.
 */
function sxp_plan_rows( $lessons, $kind ) {
	foreach ( $lessons as $lesson ) {
		$plan = sxp_plan_for( $lesson );
		echo '      <div class="lesson cplan"><div class="when"><b>' . esc_html( $lesson['start']->format( 'H:i' ) ) . '</b><span>' . esc_html( 'home' === $kind ? sxp_live_day( $lesson['start'] ) : 'to ' . $lesson['end']->format( 'H:i' ) ) . '</span></div>' . "\n";
		echo '        <div><h3>' . esc_html( $lesson['title'] ) . '</h3><p>' . esc_html( $plan ? $plan['topic'] : 'No class plan yet' ) . '</p></div>' . "\n";
		echo '        <a class="btn' . ( $plan ? ' btn-ghost' : '' ) . '" href="' . esc_url( sxp_url( 'plans', array( 'plan' => sxp_plan_key( $lesson ) ) ) ) . '">' . ( $plan ? 'Edit Plan' : 'Add Plan' ) . '</a></div>' . "\n";
	}
}

/**
 * May the person logged in post class plans? A tutor and an administrator may (the plugin's sxp_plan_poster()).
 */
function sxp_dash_plans() {
	return sxp_dash_is_team() && function_exists( 'sxp_plan_poster' ) && sxp_plan_poster( get_current_user_id() );
}
