<?php
/**
 * The Assessments page's rows (page-assessments.php): one quiz or assignment each, with the line under its name,
 * its mark and its button. Also the words for one quiz or assignment where it is previewed on the course page
 * (dash-course.php) and done on its own page (page-assessment.php). The wording is the mock's
 * (mock/templates/assessments.html, course.html and assessment.html, and the stamp in
 * mock/partials/dash-scripts.html). What each one is and where the learner is with it come from the plugin
 * (its inc/assessments.php and inc/assess-do.php).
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
	// A parent's View is switched off for a quiz that stays on Tutor LMS's own page (Proposed): that page would
	// ask the parent to enrol.
	$open = ( sxp_dash_is_parent() && empty( $item['ours'] ) ) ? ' aria-disabled="true"' : ' href="' . esc_url( $item['link'] ) . '"';
	echo '        <li class="as-row"' . ( $first ? ' id="earlier"' : '' ) . ( $hidden ? ' hidden' : '' ) . '><span class="ic" style="background:' . esc_attr( $look['grad'] ) . '" aria-hidden="true">' . esc_html( $look['letter'] ) . '</span>'
		. '<div class="t"><h3>' . esc_html( $item['title'] ) . '</h3><p>' . esc_html( sxp_assess_line( $item ) ) . '</p></div>'
		. '<div class="act">' . ( '' !== $item['mark'] ? '<b class="got">' . esc_html( $item['mark'] ) . '</b>' : '' )
		. '<a class="btn' . ( $item['sent'] || sxp_dash_is_parent() ? ' btn-ghost' : '' ) . '"' . $open . '>' . esc_html( $button ) . '</a></div></li>' . "\n";
}

/**
 * How many questions a quiz has, in words: "5 multiple choice questions".
 */
function sxp_assess_questions( $n ) {
	return (int) $n . ( 1 === (int) $n ? ' multiple choice question' : ' multiple choice questions' );
}

/**
 * A mark in a sentence: "You got 4 out of 5", or "Thabo got 4 out of 5" for a parent. As a heading each word takes
 * a capital: "You Got 4 Out Of 5".
 *
 * @param string $mark    From the plugin's sxp_mark_words(): "4 out of 5".
 * @param bool   $heading True for the heading on the quiz's or the assignment's own page.
 */
function sxp_assess_got( $mark, $heading = false ) {
	$words = sxp_dash_whose( 'You', '{first}' ) . ' got ' . $mark;
	return $heading ? ucwords( $words ) : $words;
}

/**
 * What a learner is told about a quiz's tries, from the plugin's sxp_quiz_tries(): "You have used 1 of 3 tries.
 * Your best mark counts." Nothing for a quiz that is taken once.
 */
function sxp_assess_tries_line( $tries ) {
	$done    = (int) ( $tries['done'] ?? 0 );
	$allowed = (int) ( $tries['allowed'] ?? 1 );
	if ( ! $done || 1 === $allowed ) {
		return '';
	}
	$counts = array(
		'best'    => 'Your best mark counts.',
		'latest'  => 'Your latest mark counts.',
		'first'   => 'Your first mark counts.',
		'average' => 'Your mark is the average of your tries.',
	);
	if ( 0 === $allowed ) {
		$used = 'You can take this quiz again.';
	} elseif ( $done >= $allowed ) {
		$used = 'You have used all ' . $allowed . ' tries.';
	} else {
		$used = 'You have used ' . $done . ' of ' . $allowed . ' tries.';
	}
	return $used . ' ' . ( $counts[ $tries['counts'] ?? 'best' ] ?? $counts['best'] );
}

/**
 * "Your" for a learner, "Thabo's" for a parent.
 */
function sxp_assess_whose() {
	return sxp_dash_whose( 'Your', "{first}'s" );
}

/**
 * How many marks an assignment is out of, as a sentence: "40 marks." ('' when the tutor set none).
 */
function sxp_assess_marks( $marks ) {
	return '' === (string) $marks ? '' : $marks . ( '1' === (string) $marks ? ' mark.' : ' marks.' );
}

/**
 * A quiz or an assignment as the course page previews it (the mock's preview() in templates/course.html): the
 * bold line, the line under it, and the button that leads to its own page.
 *
 * @param array $view From the plugin's sxp_assess_view().
 * @return array b, s, button, ghost (true for the quieter button: handed in already, or a parent looking).
 */
function sxp_assess_preview( $view ) {
	// The team does no learner's work: the step is described, with no button, as in the mock's tutor view.
	if ( sxp_dash_is_team() ) {
		if ( 'quiz' === $view['kind'] ) {
			$b = sxp_assess_questions( count( $view['questions'] ) );
			$s = 'Learners take it on the quiz page and see their mark at once.';
		} else {
			$b = $view['due'] ? 'Due ' . preg_replace( '/^on /', '', sxp_assess_stamp( $view['due'] ) ) : 'No due date';
			$s = trim( sxp_assess_marks( $view['marks'] ) . ' Learners hand in photos or a PDF on the assignment page.' );
		}
		return array(
			'b'      => $b,
			's'      => $s,
			'button' => '',
			'ghost'  => false,
		);
	}
	$parent = sxp_dash_is_parent();
	$first  = sxp_dash_child_first();
	if ( 'quiz' === $view['kind'] ) {
		if ( $view['sent'] ) {
			$b = '' !== $view['mark'] ? sxp_assess_got( $view['mark'] ) : 'Submitted';
			$s = 'Submitted ' . sxp_assess_stamp( $view['sent'] ) . '.';
		} else {
			$b = sxp_assess_questions( count( $view['questions'] ) );
			$s = $parent ? $first . ' has not started this quiz yet.' : 'Your mark shows as soon as you submit.';
		}
		$button = $view['sent'] ? 'View Your Answers' : 'Start Quiz';
	} else {
		$marks  = sxp_assess_marks( $view['marks'] );
		$marked = $view['sent'] && '' !== $view['mark'];
		if ( $marked ) {
			$b = sxp_assess_got( $view['mark'] );
			$s = $view['marked'] ? 'Marked ' . sxp_assess_stamp( $view['marked'] ) . '.' : '';
		} elseif ( $view['sent'] ) {
			$b = 'Submitted ' . sxp_assess_stamp( $view['sent'] );
			$s = sxp_assess_whose() . ' tutor will mark it and return it here.';
		} else {
			$b = $view['due'] ? 'Due ' . preg_replace( '/^on /', '', sxp_assess_stamp( $view['due'] ) ) : 'No due date';
			$s = trim( $marks . ' ' . ( $parent ? $first . ' has not handed it in yet.' : 'Hand in clear photos or one PDF of your written work.' ) );
		}
		$button = $marked ? 'View Feedback' : ( $view['sent'] ? 'View Your Work' : 'Open Assignment' );
	}
	return array(
		'b'      => $b,
		's'      => $s,
		'button' => $parent ? 'View' : $button, // the parent reads; only the learner does the work
		'ghost'  => $parent || (bool) $view['sent'],
	);
}

/**
 * A few words a tutor wrote with a question, kept to one paragraph: line breaks stay, and so do bold, italics and
 * raised or lowered figures (x², H₂O). Anything else a tutor's editor put in is taken out.
 */
function sxp_assess_inline( $html ) {
	$html = preg_replace( '#</p>\s*<p[^>]*>#i', '<br>', (string) $html );
	$keep = array_fill_keys( array( 'b', 'strong', 'i', 'em', 'sup', 'sub', 'br' ), array() );
	return trim( wp_kses( $html, $keep ) );
}

/**
 * Prints the files handed in for an assignment, as the mock lists them. Each name opens the file.
 *
 * @param array[] $files From the plugin's sxp_assignment_work(): name, word, url.
 */
function sxp_assess_files( $files ) {
	if ( ! $files ) {
		return;
	}
	echo '<ul class="as-files">';
	foreach ( $files as $file ) {
		echo '<li><span>' . esc_html( $file['word'] ) . '</span><b><a href="' . esc_url( $file['url'] ) . '" target="_blank" rel="noopener">' . esc_html( $file['name'] ) . '</a></b></li>';
	}
	echo '</ul>';
}
