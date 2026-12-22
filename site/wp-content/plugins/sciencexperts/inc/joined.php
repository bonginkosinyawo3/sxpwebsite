<?php
/**
 * Who pressed Join (owner, 22 Dec: close the gaps; the site did not know who came to a live lesson). Proposed.
 *
 * When a learner presses Join On Teams, their browser tells the site in the background, and the site notes the
 * lesson and the moment against the learner's account. Joining never waits for this: the button is still the
 * Teams link itself, so a note that does not arrive costs the learner nothing.
 *
 * What it is: a press of the button. The site cannot see who stayed in the lesson on Teams, or who joined from a
 * link they kept. The team's Class List says for how many of a course's live lessons of the last 14 days each
 * learner pressed Join (inc/class-list.php). Nothing is emailed, and no learner or parent sees it.
 *
 * @package ScienceXperts
 */

defined( 'ABSPATH' ) || exit;

/**
 * How many days of live lessons the Class List looks back over.
 */
function sxp_joined_days() {
	return 14;
}

/**
 * The moment the site began noting presses, so that lessons before it are not counted as missed.
 */
function sxp_joined_since() {
	return (int) get_option( 'sxp_joined_since', 0 );
}

add_action(
	'init',
	function () {
		if ( ! sxp_joined_since() ) {
			update_option( 'sxp_joined_since', time(), true );
		}
	}
);

/**
 * The lessons a learner pressed Join for: the lesson's name (sxp_plan_key()) => the moment of the first press.
 */
function sxp_joined_of( $user_id ) {
	$kept = get_user_meta( (int) $user_id, 'sxp_joined', true );
	$out  = array();
	foreach ( is_array( $kept ) ? $kept : array() as $key => $when ) {
		if ( is_string( $key ) && is_numeric( $when ) ) {
			$out[ $key ] = (int) $when;
		}
	}
	return $out;
}

/**
 * Notes that a learner pressed Join for a lesson. The first press is the one kept; the latest 300 lessons stay.
 *
 * @param int   $user_id The learner's account.
 * @param array $lesson  From sxp_lesson_on().
 */
function sxp_joined_note( $user_id, $lesson ) {
	$kept = sxp_joined_of( $user_id );
	$key  = sxp_plan_key( $lesson );
	if ( isset( $kept[ $key ] ) ) {
		return;
	}
	$kept[ $key ] = time();
	arsort( $kept );
	update_user_meta( (int) $user_id, 'sxp_joined', array_slice( $kept, 0, 300, true ) );
}

// The browser's word that Join was pressed. Only a learner's own lesson, and only while it may be joined.
add_action(
	'wp_ajax_sxp_joined',
	function () {
		$user = get_current_user_id();
		$said = sxp_posted( 'lesson' );
		if ( ! $user || ! check_ajax_referer( 'sxp_joined', 'code', false ) || sxp_is_team( $user ) || sxp_is_parent( $user ) ) {
			wp_send_json( array( 'noted' => false ) );
		}
		foreach ( sxp_learner_lessons( $user, 1 ) as $lesson ) {
			if ( $lesson['course'] . '@' . $lesson['start']->getTimestamp() === $said && sxp_lesson_is_open_now( $lesson ) ) {
				sxp_joined_note( $user, $lesson );
				wp_send_json( array( 'noted' => true ) );
			}
		}
		wp_send_json( array( 'noted' => false ) );
	}
);

/**
 * What a learner's Join button carries so that a press can be noted: where the browser sends its word, and the
 * page's code. An empty list for anyone whose presses are not noted (the team, a parent, nobody logged in).
 */
function sxp_joined_for_page() {
	$user = get_current_user_id();
	if ( ! $user || sxp_is_team( $user ) || sxp_is_parent( $user ) ) {
		return array();
	}
	return array(
		'to'   => admin_url( 'admin-ajax.php' ),
		'code' => wp_create_nonce( 'sxp_joined' ),
	);
}

/**
 * For a course's class: how many live lessons it had in the last 14 days (since presses were first noted), and
 * for how many of them each learner pressed Join.
 *
 * @param string $course_key  The course's key, for example caps-11-mathematics.
 * @param int[]  $learner_ids The learners' accounts.
 * @return array lessons (how many) and joined (account number => how many of them).
 */
function sxp_joined_counts( $course_key, $learner_ids ) {
	$since = sxp_joined_since();
	$keys  = array();
	foreach ( sxp_lessons_before( array( (string) $course_key ), sxp_joined_days() ) as $lesson ) {
		if ( $since && $lesson['start']->getTimestamp() >= $since ) {
			$keys[] = sxp_plan_key( $lesson );
		}
	}
	$joined = array();
	foreach ( $learner_ids as $id ) {
		$joined[ (int) $id ] = $keys ? count( array_intersect( $keys, array_keys( sxp_joined_of( $id ) ) ) ) : 0;
	}
	return array(
		'lessons' => count( $keys ),
		'joined'  => $joined,
	);
}

/**
 * The sentence the Class List adds for a learner. '' while the class has had no live lesson to count.
 *
 * @param int $joined  How many lessons the learner pressed Join for.
 * @param int $lessons How many lessons the class had.
 */
function sxp_joined_line( $joined, $lessons ) {
	$days = 'in the last ' . sxp_joined_days() . ' days';
	if ( $lessons < 1 ) {
		return '';
	}
	if ( 1 === $lessons ) {
		return ( $joined ? 'Pressed Join for the live lesson ' : 'Did not press Join for the live lesson ' ) . $days . '.';
	}
	if ( $joined >= $lessons ) {
		return 'Pressed Join for all ' . $lessons . ' live lessons ' . $days . '.';
	}
	return 'Pressed Join for ' . ( $joined ? $joined : 'none' ) . ' of the ' . $lessons . ' live lessons ' . $days . '.';
}
