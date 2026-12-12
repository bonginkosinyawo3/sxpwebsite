<?php
/**
 * The Assessments page's rows (page-assessments.php): one quiz or assignment each, with the line under its name,
 * its mark and its button. The wording is the mock's (mock/templates/assessments.html and the stamp in
 * mock/partials/dash-scripts.html). What each one is and where the learner is with it come from the plugin
 * (its inc/assessments.php).
 */

defined( 'ABSPATH' ) || exit;

/**
 * A moment in seconds, in South African time.
 */
function sxp_assess_moment( $seconds ) {
	return ( new DateTimeImmutable( '@' . (int) $seconds ) )->setTimezone( sxp_live_now()->getTimezone() );
}

/**
 * When something happened or is due, inside a sentence: "today at 14:10" or "on Friday 12 February at 18:00".
 */
function sxp_assess_stamp( $seconds ) {
	$at  = sxp_assess_moment( $seconds );
	$day = $at->format( 'Y-m-d' ) === sxp_live_now()->format( 'Y-m-d' ) ? 'today' : 'on ' . $at->format( 'l j F' );
	return $day . ' at ' . $at->format( 'H:i' );
}

/**
 * The line under a quiz's or an assignment's name.
 *
 * @param array $item One from the plugin's sxp_assessments().
 */
function sxp_assess_line( $item ) {
	$what = $item['subject'] . ( 'quiz' === $item['kind'] ? ' quiz.' : ' assignment.' );
	$wait = sxp_dash_is_parent() ? " Waiting for the tutor's mark." : " Waiting for your tutor's mark.";
	if ( ! $item['sent'] ) {
		if ( 'quiz' === $item['kind'] ) {
			$n = (int) $item['questions'];
			return $n ? $what . ' ' . $n . ( 1 === $n ? ' question.' : ' questions.' ) : $what;
		}
		if ( ! $item['due'] ) {
			return $what;
		}
		$due = preg_replace( '/^on /', '', sxp_assess_stamp( $item['due'] ) );
		return $item['due'] < sxp_live_now()->getTimestamp()
			? $what . ' It was due ' . $due . '.'
			: $what . ' Due ' . $due . ', in ' . sxp_live_until( sxp_assess_moment( $item['due'] ) ) . '.';
	}
	if ( '' !== $item['mark'] && $item['marked'] ) {
		return $what . ' Marked ' . sxp_assess_stamp( $item['marked'] ) . '.';
	}
	return $what . ' Submitted ' . sxp_assess_stamp( $item['sent'] ) . '.' . ( $item['waiting'] ? $wait : '' );
}

/**
 * Prints one row.
 *
 * @param array $item   One from the plugin's sxp_assessments().
 * @param bool  $hidden True for an earlier one that waits behind Show Earlier Assessments.
 * @param bool  $first  True for the first of those, which the button's address points to.
 */
function sxp_assess_row( $item, $hidden = false, $first = false ) {
	$look = sxp_subject_look( $item['subject'] );
	if ( $item['sent'] || sxp_dash_is_parent() ) {
		$button = 'View';
	} else {
		$button = 'quiz' === $item['kind'] ? 'Start Quiz' : 'Open Assignment';
	}
	// A parent's View is switched off until the page for looking at one is built (Proposed): Tutor LMS's own page
	// would ask the parent to enrol.
	$open = sxp_dash_is_parent() ? ' aria-disabled="true"' : ' href="' . esc_url( $item['link'] ) . '"';
	echo '        <li class="as-row"' . ( $first ? ' id="earlier"' : '' ) . ( $hidden ? ' hidden' : '' ) . '><span class="ic" style="background:' . esc_attr( $look['grad'] ) . '" aria-hidden="true">' . esc_html( $look['letter'] ) . '</span>'
		. '<div class="t"><h3>' . esc_html( $item['title'] ) . '</h3><p>' . esc_html( sxp_assess_line( $item ) ) . '</p></div>'
		. '<div class="act">' . ( '' !== $item['mark'] ? '<b class="got">' . esc_html( $item['mark'] ) . '</b>' : '' )
		. '<a class="btn' . ( $item['sent'] || sxp_dash_is_parent() ? ' btn-ghost' : '' ) . '"' . $open . '>' . esc_html( $button ) . '</a></div></li>' . "\n";
}
