<?php
/**
 * The live lesson parts of the dashboard: the next lesson on Home, "Live Lessons This Week", Upcoming Live
 * Lessons, the next lesson on a course's card and on the course page, and Class Details.
 *
 * The lessons are the ones staff set under Registrations, Timetable (the plugin's inc/timetable.php).
 * The wording is the mock's (mock/partials/dash-scripts.html and dash-class.html, mock/templates/dashboard.html,
 * live.html, courses.html and course.html). The mock works everything out in the browser from a sample clock;
 * here the page is drawn on the server at the moment it is asked for, and assets/js/live.js keeps the
 * "in 35 min" words counting down and asks for the page again when a lesson opens, starts or ends.
 *
 * The Teams link is printed only from the time joining opens until the lesson ends, and only to a learner
 * enrolled in the lesson's course: before that the page does not hold it at all. A parent never gets it.
 */

defined( 'ABSPATH' ) || exit;

/**
 * The moment the page is drawn, in South African time.
 */
function sxp_live_now() {
	return function_exists( 'sxp_now' ) ? sxp_now() : new DateTimeImmutable( 'now', new DateTimeZone( 'Africa/Johannesburg' ) );
}

/**
 * The logged-in learner's live lessons from today, for so many days, soonest first. Each as sxp_lesson_on() gives it.
 */
function sxp_live_lessons( $days ) {
	static $kept = array();
	if ( ! isset( $kept[ $days ] ) ) {
		$kept[ $days ] = function_exists( 'sxp_learner_lessons' ) && is_user_logged_in() ? sxp_learner_lessons( sxp_dash_learner_id(), $days ) : array();
		// Their class plans are read with them, in one go (the plugin's inc/class-plans.php).
		if ( $kept[ $days ] && function_exists( 'sxp_plans_load' ) ) {
			sxp_plans_load( $kept[ $days ] );
		}
	}
	return $kept[ $days ];
}

/**
 * The first lesson ahead in one course (by its key), or null.
 */
function sxp_live_next_in( $course_key ) {
	foreach ( sxp_live_lessons( 7 ) as $lesson ) {
		if ( $lesson['course'] === $course_key ) {
			return $lesson;
		}
	}
	return null;
}

/**
 * Whole minutes from now until a moment, rounded as the mock rounds them.
 */
function sxp_live_minutes( $date ) {
	return (int) round( ( $date->getTimestamp() - sxp_live_now()->getTimestamp() ) / 60 );
}

/**
 * The day in a few words: "Today", "Tomorrow", or "Wed 10 Feb".
 */
function sxp_live_day( $date ) {
	$days = (int) sxp_live_now()->setTime( 0, 0 )->diff( $date->setTime( 0, 0 ) )->format( '%r%a' );
	return 0 === $days ? 'Today' : ( 1 === $days ? 'Tomorrow' : $date->format( 'D j M' ) );
}

/**
 * The day inside a sentence: "today", "tomorrow", or "on Wed 10 Feb".
 */
function sxp_live_day_in_words( $date ) {
	$day = sxp_live_day( $date );
	return in_array( $day, array( 'Today', 'Tomorrow' ), true ) ? strtolower( $day ) : 'on ' . $day;
}

/**
 * How long until a moment: "35 min", "1 h 35 min", "2 days". assets/js/live.js counts the same way.
 */
function sxp_live_until( $date ) {
	$mins = max( 0, sxp_live_minutes( $date ) );
	if ( $mins < 60 ) {
		return $mins . ' min';
	}
	if ( $mins < 1440 ) {
		return intdiv( $mins, 60 ) . ' h' . ( $mins % 60 ? ' ' . ( $mins % 60 ) . ' min' : '' );
	}
	$days = (int) round( $mins / 1440 );
	return $days . ( 1 === $days ? ' day' : ' days' );
}

/**
 * How far off a lesson is, in rounder words: "Happening now", "in 35 min", "in 4 hours", "in 2 days".
 */
function sxp_live_relative( $lesson ) {
	$mins = sxp_live_minutes( $lesson['start'] );
	if ( $mins <= 0 ) {
		return 'Happening now';
	}
	if ( $mins < 60 ) {
		return 'in ' . $mins . ' min';
	}
	if ( $mins < 1440 ) {
		$hours = (int) round( $mins / 60 );
		return 'in ' . $hours . ( 1 === $hours ? ' hour' : ' hours' );
	}
	$days = (int) round( $mins / 1440 );
	return 'in ' . $days . ( 1 === $days ? ' day' : ' days' );
}

/**
 * Where a lesson stands right now.
 *
 * @return array started (it has begun), open (it can be joined: from when joining opens until it ends),
 *               link (the Teams link while it is open and one is saved, else '').
 */
function sxp_live_state( $lesson ) {
	$now  = sxp_live_now();
	$open = $now >= $lesson['opens'] && $now < $lesson['end'];
	return array(
		'started' => $now >= $lesson['start'],
		'open'    => $open,
		'link'    => $open && ! sxp_dash_no_join( $lesson ) && function_exists( 'sxp_lesson_join_link' ) ? sxp_lesson_join_link( $lesson ) : '',
	);
}

/**
 * The lessons drawn on this page so far, for the end of the page: the ones with Class Details ('rows', in the
 * order of their rows) and every lesson whose words depend on the time ('watched').
 */
function sxp_live_drawn( $lesson = null, $row = false ) {
	static $drawn = array( 'rows' => array(), 'watched' => array() );
	if ( null !== $lesson ) {
		$drawn['watched'][] = $lesson;
		if ( $row ) {
			$drawn['rows'][] = $lesson;
			return count( $drawn['rows'] ) - 1;
		}
	}
	return $drawn;
}

/**
 * The attributes that keep a line counting down in the browser. `$say` holds {} where the counted words go.
 *
 * @param string $kind 'until' ("35 min") or 'relative' ("in 35 min").
 */
function sxp_live_count( $kind, $date, $say ) {
	return ' data-count="' . esc_attr( $kind ) . '" data-at="' . (int) $date->getTimestamp() . '" data-say="' . esc_attr( $say ) . '"';
}

/**
 * The line that says whether a lesson can be joined yet.
 *
 * @param bool $long True where the line stands alone and names Teams; false on Home's box, whose button names it.
 * @return array The words, and the attributes that keep them counting down ('' when they do not change).
 */
function sxp_live_status( $lesson, $long = true ) {
	$state = sxp_live_state( $lesson );
	if ( $state['open'] ) {
		if ( '' === $state['link'] ) {
			return array( 'The link to join is not ready yet. Please check again in a few minutes.', '' );
		}
		return array( $long ? 'You can join now on Microsoft Teams' : 'You can join now', '' );
	}
	$say = 'Start joining from ' . $lesson['opens']->format( 'H:i' ) . ', in {}';
	return array( str_replace( '{}', sxp_live_until( $lesson['opens'] ), $say ), sxp_live_count( 'until', $lesson['opens'], $say ) );
}

/**
 * A lesson's class plan, or null while its tutor has not posted one (the plugin's sxp_plan_for()).
 */
function sxp_live_plan( $lesson ) {
	return function_exists( 'sxp_plan_for' ) ? sxp_plan_for( $lesson ) : null;
}

/**
 * Prints the class plan's part of Class Details, as the mock's: the topic, who posted it, what the class is
 * about, its points, what to do before it and the materials, each only when the tutor filled it in. With no
 * plan, the mock's line for no topic yet. The team reads the tutor's name where a learner reads "your tutor".
 */
function sxp_live_plan_parts( $lesson ) {
	$plan = sxp_live_plan( $lesson );
	if ( ! $plan ) {
		echo '      <h3 class="topic">Topic To Be Confirmed</h3>' . "\n";
		return;
	}
	$by = ( sxp_dash_is_team() && '' !== $plan['by_name'] ) ? $plan['by_name'] : 'your tutor';
	echo '      <h3 class="topic">' . esc_html( $plan['topic'] ) . '</h3>' . "\n";
	echo '      <p class="posted">' . esc_html( 'Posted by ' . $by ) . '</p>' . "\n";
	if ( '' !== $plan['about'] ) {
		echo '      <p class="about">' . nl2br( esc_html( $plan['about'] ) ) . '</p>' . "\n";
	}
	if ( $plan['outline'] ) {
		echo '      <h4>In This Class</h4><ul class="outline">';
		foreach ( $plan['outline'] as $point ) {
			echo '<li>' . esc_html( $point ) . '</li>';
		}
		echo '</ul>' . "\n";
	}
	if ( '' !== $plan['prep'] ) {
		echo '      <h4>Before Class</h4><p class="about">' . nl2br( esc_html( $plan['prep'] ) ) . '</p>' . "\n";
	}
	if ( $plan['files'] ) {
		echo '      <h4>Materials</h4><ul class="resources">';
		foreach ( $plan['files'] as $file ) {
			echo sxp_dash_file( $file ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- sxp_dash_file() escapes what it gives.
		}
		echo '</ul>' . "\n";
	}
}

/**
 * Prints a lesson's Join button: a link to Teams while the lesson can be joined, switched off before that.
 *
 * @param string $class  The button's classes while it can be joined; `$off_class` before that.
 * @param string $off    The words on the button before joining opens.
 * @param string $inside An icon to go before the words, written in this theme and safe to print as it is.
 * @param string $title  Words shown when the pointer rests on the button, or ''.
 */
function sxp_live_join( $lesson, $class, $off_class, $off, $inside = '', $title = '' ) {
	$state = sxp_live_state( $lesson );
	$title = '' !== $title ? ' title="' . esc_attr( $title ) . '"' : '';
	if ( '' !== $state['link'] ) {
		// A learner's button also carries the lesson's name, so that live.js can tell the site it was pressed
		// (the plugin's inc/joined.php). The button stays the Teams link itself.
		if ( function_exists( 'sxp_joined_for_page' ) && sxp_joined_for_page() ) {
			$title .= ' data-joined="' . esc_attr( $lesson['course'] . '@' . $lesson['start']->getTimestamp() ) . '"';
		}
		echo '<a class="' . esc_attr( $class ) . '" href="' . esc_url( $state['link'] ) . '" target="_blank" rel="noopener noreferrer"' . $title . '>' . $inside . 'Join On Teams</a>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- each part is escaped; the icon is written in this theme.
		return;
	}
	echo '<a class="' . esc_attr( $off_class ) . '" aria-disabled="true"' . $title . '>' . $inside . esc_html( $off ) . '</a>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
}

/**
 * Prints lessons as the rows of a list. A row opens its Class Details.
 *
 * @param array[] $lessons From sxp_live_lessons().
 * @param string  $kind    'home': the day under the time, the subject, and how far off it is.
 *                         'page': the end under the time, the course's whole name, and the topic.
 */
function sxp_live_rows( $lessons, $kind ) {
	foreach ( $lessons as $lesson ) {
		$i     = sxp_live_drawn( $lesson, true );
		$start = $lesson['start']->format( 'H:i' );
		$end   = $lesson['end']->format( 'H:i' );
		echo '      <div class="lesson" role="button" tabindex="0" data-i="' . (int) $i . '" data-key="' . esc_attr( $lesson['course'] . '@' . $lesson['start']->getTimestamp() ) . '">';
		if ( 'home' === $kind ) {
			$say   = $start . ' to ' . $end . ', {}';
			$words = sxp_live_relative( $lesson );
			echo '<div class="when"><b>' . esc_html( $start ) . '</b><span>' . esc_html( sxp_live_day( $lesson['start'] ) ) . '</span></div>' . "\n";
			echo '        <div><h3>' . esc_html( $lesson['subject'] ) . '</h3><p' . ( 'Happening now' === $words ? '' : sxp_live_count( 'relative', $lesson['start'], $say ) ) . '>' . esc_html( str_replace( '{}', $words, $say ) ) . '</p><span class="details">Class Details</span></div>' . "\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- sxp_live_count() escapes what it prints.
		} else {
			echo '<div class="when"><b>' . esc_html( $start ) . '</b><span>to ' . esc_html( $end ) . '</span></div>' . "\n";
			echo '        <div><h3>' . esc_html( $lesson['title'] ) . '</h3><p>' . esc_html( sxp_live_plan( $lesson )['topic'] ?? ( sxp_dash_is_team() ? 'Topic to be posted by the tutor' : 'Topic to be posted by your tutor' ) ) . '</p><span class="details">Class Details</span></div>' . "\n";
		}
		// A parent looks and the learner joins: no Join on a parent's rows (Proposed: the mock's rows show it).
		if ( ! sxp_dash_no_join( $lesson ) ) {
			echo '        ';
			sxp_live_join( $lesson, 'btn soon', 'btn later', 'Join' );
		}
		echo "</div>\n";
	}
}

/**
 * Prints the end of a page that drew live lessons: each row's Class Details, kept aside until the row is
 * opened, the sheet they open in, and the clock assets/js/live.js goes by.
 * Class Details holds the lesson's name and time, its class plan once the tutor has posted one (the topic, what
 * the class is about, its points, what to prepare and the materials; else the mock's line for no topic yet),
 * and Join On Teams.
 */
function sxp_live_foot() {
	$drawn = sxp_live_drawn();
	if ( ! $drawn['watched'] ) {
		return;
	}
	$now = sxp_live_now();
	foreach ( $drawn['rows'] as $i => $lesson ) {
		$look           = sxp_subject_look( $lesson['subject'] );
		$state          = sxp_live_state( $lesson );
		list( $status, $count ) = sxp_live_status( $lesson );
		echo '<template id="class-' . (int) $i . '">' . "\n";
		echo '      <div class="sheet-head"><div class="ic" style="background:' . esc_attr( $look['grad'] ) . '">' . esc_html( $look['letter'] ) . '</div><div><h2 id="class-title">' . esc_html( $lesson['title'] ) . '</h2><p class="when">' . esc_html( $lesson['start']->format( 'l j F, H:i' ) . ' to ' . $lesson['end']->format( 'H:i' ) ) . ( $state['started'] ? '<span class="live-chip">Live now</span>' : '' ) . '</p></div></div>' . "\n";
		sxp_live_plan_parts( $lesson );
		// A parent looks and a learner joins: no joining line and no Join for a parent, as in the mock.
		if ( ! sxp_dash_no_join( $lesson ) ) {
			echo '      <div class="sheet-foot">' . "\n" . '        <span class="status"' . $count . '>' . esc_html( $status ) . '</span>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- sxp_live_count() escapes what it prints.
			sxp_live_join( $lesson, 'btn btn-blue', 'btn btn-blue', 'Join On Teams' );
			echo "\n      </div>\n";
		}
		echo "</template>\n";
	}
	if ( $drawn['rows'] ) {
		?>
<div class="sheet-bg" id="class-bg" hidden></div>
<div class="sheet" id="class-sheet" role="dialog" aria-modal="true" aria-labelledby="class-title" hidden>
  <button class="sheet-close" type="button" id="class-close" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
  <div class="sheet-body" id="class-body"></div>
</div>
<noscript><style>.lesson .details{display:none}.lesson[role="button"]{cursor:auto}</style></noscript>
		<?php
	}
	// The next moment anything drawn here changes: joining opens, a lesson starts or ends, or the day turns
	// ("Tomorrow" becomes "Today", and the days ahead move on by one).
	$change = $now->modify( 'tomorrow' )->getTimestamp();
	$waits  = false;
	foreach ( $drawn['watched'] as $lesson ) {
		foreach ( array( 'opens', 'start', 'end' ) as $moment ) {
			if ( $lesson[ $moment ] > $now ) {
				$change = min( $change, $lesson[ $moment ]->getTimestamp() );
			}
		}
		$state = sxp_live_state( $lesson );
		$waits = $waits || ( $state['open'] && '' === $state['link'] && ! sxp_dash_no_join( $lesson ) );
	}
	// A lesson that can be joined but has no link yet: look again in a minute, so the link shows soon after staff save it.
	if ( $waits ) {
		$change = min( $change, $now->getTimestamp() + 60 );
	}
	$clock = array( 'now' => $now->getTimestamp(), 'change' => $change );
	// For a learner: where live.js says that Join was pressed (the plugin's inc/joined.php).
	if ( function_exists( 'sxp_joined_for_page' ) && sxp_joined_for_page() ) {
		$clock['joined'] = sxp_joined_for_page();
	}
	echo '<script type="application/json" id="live-clock">' . wp_json_encode( $clock ) . "</script>\n";
}
