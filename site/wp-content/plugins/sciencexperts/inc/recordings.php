<?php
/**
 * A recording tied to its live lesson (owner, 22 Dec: close the gaps; a recording was a step the tutor added by
 * hand, and nothing said which live lesson it was of). Proposed.
 *
 * A recording is still a lesson the tutor adds in Tutor LMS. On the dashboard, on that lesson's page, someone who
 * may change the course (its tutor, an administrator) chooses which live lesson it is the recording of, from the
 * course's live lessons of the last 14 days. Learners and parents then read under the lesson's name:
 * "Recording of the live lesson on Monday 8 February at 18:00". One live lesson has one recording.
 *
 * The tie is kept on the step, as the lesson's name in the timetable (sxp_plan_key()). The control and the line are
 * the theme's (dash-course.php).
 *
 * @package ScienceXperts
 */

defined( 'ABSPATH' ) || exit;

/**
 * How many days back a live lesson can still be chosen for a recording.
 */
function sxp_recording_days() {
	return 14;
}

/**
 * The live lesson a step is the recording of.
 *
 * @return array|null key (the lesson's name in the timetable) and words (Monday 8 February at 18:00); null when
 *                    the step is tied to none.
 */
function sxp_recording_of( $step_id ) {
	$key = (string) get_post_meta( (int) $step_id, '_sxp_live_key', true );
	if ( ! preg_match( '/^[a-z0-9-]+-(\d{8})-(\d{4})$/', $key, $found ) ) {
		return null;
	}
	$start = DateTimeImmutable::createFromFormat( '!Ymd Hi', $found[1] . ' ' . $found[2], new DateTimeZone( 'Africa/Johannesburg' ) );
	if ( ! $start ) {
		return null;
	}
	return array(
		'key'   => $key,
		'words' => $start->format( 'l j F' ) . ' at ' . $start->format( 'H:i' ),
	);
}

/**
 * The live lessons a step's recording can be tied to: the course's lessons that ended in the last 14 days, the
 * latest first, and the one it is tied to now, however old.
 *
 * @return array The lesson's name in the timetable => its words (Monday 8 February, 18:00 to 19:30).
 */
function sxp_recording_choices( $course_id, $step_id ) {
	$out = array();
	foreach ( sxp_lessons_before( array( (string) get_post_meta( (int) $course_id, '_sxp_course_key', true ) ), sxp_recording_days() ) as $lesson ) {
		$out[ sxp_plan_key( $lesson ) ] = $lesson['start']->format( 'l j F' ) . ', ' . $lesson['start']->format( 'H:i' ) . ' to ' . $lesson['end']->format( 'H:i' );
	}
	$now = sxp_recording_of( $step_id );
	if ( $now && ! isset( $out[ $now['key'] ] ) ) {
		$out[ $now['key'] ] = $now['words'];
	}
	return $out;
}

/**
 * The one-time code the control's form carries: one for each person and course.
 */
function sxp_recording_code( $user_id, $course_id ) {
	return wp_create_nonce( 'sxp_rec_' . (int) $user_id . '_' . (int) $course_id );
}

/**
 * Saves the choice made on a lesson's page, then shows the page again with a line that says what happened.
 */
function sxp_recording_handle() {
	// phpcs:ignore WordPress.Security.NonceVerification.Missing -- the form's code is checked below.
	if ( ! sxp_is_post() || ! is_user_logged_in() || ! isset( $_POST['sxp_rec_step'] ) || ! is_singular( sxp_step_kinds() ) ) {
		return;
	}
	$here   = (int) get_queried_object_id();
	$course = (int) sxp_step_course_id( $here );
	$me     = get_current_user_id();
	$step   = (int) sxp_posted( 'sxp_rec_step' );
	$wish   = sxp_posted( 'sxp_rec' );
	$did    = 'eye';
	if ( $course && $step === $here && 'lesson' === get_post_type( $step ) && sxp_eye_may( $me, $course ) && wp_verify_nonce( sxp_posted( 'code' ), 'sxp_rec_' . $me . '_' . $course )
		&& ( '' === $wish || isset( sxp_recording_choices( $course, $step )[ $wish ] ) ) ) {
		if ( '' === $wish ) {
			delete_post_meta( $step, '_sxp_live_key' );
			$did = 'untied';
		} else {
			// One live lesson has one recording: another step of the course that was tied to this lesson lets go of it.
			foreach ( sxp_course_steps( $course, true ) as $other ) {
				if ( (int) $other['id'] !== $step && (string) get_post_meta( (int) $other['id'], '_sxp_live_key', true ) === $wish ) {
					delete_post_meta( (int) $other['id'], '_sxp_live_key' );
				}
			}
			update_post_meta( $step, '_sxp_live_key', $wish );
			$did = 'tied';
		}
	}
	nocache_headers();
	wp_safe_redirect( add_query_arg( 'did', $did, (string) get_permalink( $here ) ) );
	exit;
}
add_action( 'template_redirect', 'sxp_recording_handle', 5 );
