<?php
/**
 * The weekly timetable of live lessons, as staff set it under Registrations, Timetable.
 *
 * A lesson in the timetable belongs to one of the year's courses (inc/courses.php) and repeats every week:
 * a day, when it starts and ends, from when learners may join (15 minutes before the start when left empty)
 * and the Microsoft Teams link for it. The dates lessons run between, and the breaks, are set once for every grade.
 * The dashboard reads all of it from here: the Timetable page, Upcoming Live Lessons and the strip on Home.
 * A change for one day (a lesson cancelled, moved or added once) is kept apart, in inc/timetable-changes.php.
 *
 * Every time is South African time, whatever the site's own timezone setting says.
 */

defined( 'ABSPATH' ) || exit;

/**
 * Joining opens this many minutes before a lesson starts, when the timetable gives no joining time (owner).
 */
function sxp_join_minutes() {
	return 15;
}

/**
 * This moment in South Africa.
 */
function sxp_now() {
	$zone = new DateTimeZone( 'Africa/Johannesburg' );
	// The tests set the clock, written like 2027-02-09 14:10.
	$set = apply_filters( 'sxp_now', '' );
	if ( is_string( $set ) && '' !== $set ) {
		$at = DateTimeImmutable::createFromFormat( '!Y-m-d H:i', $set, $zone );
		if ( $at ) {
			return $at;
		}
	}
	return new DateTimeImmutable( 'now', $zone );
}

/**
 * The days of the week as the timetable numbers them.
 */
function sxp_timetable_days() {
	return array( 1 => 'Monday', 2 => 'Tuesday', 3 => 'Wednesday', 4 => 'Thursday', 5 => 'Friday', 6 => 'Saturday', 7 => 'Sunday' );
}

/**
 * Is this a time of day, written like 18:00?
 */
function sxp_is_time( $text ) {
	return is_string( $text ) && 1 === preg_match( '/^([01]\d|2[0-3]):[0-5]\d$/', $text );
}

/**
 * Is this a real date, written like 2027-01-18?
 */
function sxp_is_date( $text ) {
	if ( ! is_string( $text ) || 1 !== preg_match( '/^\d{4}-\d{2}-\d{2}$/', $text ) ) {
		return false;
	}
	$date = DateTimeImmutable::createFromFormat( '!Y-m-d', $text );
	return $date && $date->format( 'Y-m-d' ) === $text;
}

/**
 * The timetable as saved: every lesson of the week, the first and the last day of lessons, and the breaks.
 * Anything saved that is not in the right shape is left out, so the pages never meet half a lesson.
 *
 * @return array slots (each: course, day, join, start, end, link), first, last, breaks (each: from, to).
 */
function sxp_timetable() {
	// Read once while a page is drawn; saving it (below) is the last thing a visit does.
	static $read = null;
	if ( null !== $read ) {
		return $read;
	}
	$saved = get_option( 'sxp_timetable', array() );
	$saved = is_array( $saved ) ? $saved : array();
	$out   = array( 'slots' => array(), 'first' => '', 'last' => '', 'breaks' => array() );
	$known = sxp_courses_expected();
	foreach ( (array) ( $saved['slots'] ?? array() ) as $slot ) {
		if ( ! is_array( $slot ) || ! isset( $slot['course'], $slot['day'], $slot['start'], $slot['end'] ) || ! is_string( $slot['course'] ) ) {
			continue;
		}
		$day  = (int) $slot['day'];
		$join = (string) ( $slot['join'] ?? '' );
		if ( ! isset( $known[ $slot['course'] ] ) || $day < 1 || $day > 7 || ! sxp_is_time( $slot['start'] ) || ! sxp_is_time( $slot['end'] ) || $slot['end'] <= $slot['start'] ) {
			continue;
		}
		$out['slots'][] = array(
			'course' => $slot['course'],
			'day'    => $day,
			'join'   => ( sxp_is_time( $join ) && $join < $slot['start'] ) ? $join : '',
			'start'  => $slot['start'],
			'end'    => $slot['end'],
			'link'   => sxp_teams_link( (string) ( $slot['link'] ?? '' ) ),
		);
	}
	foreach ( array( 'first', 'last' ) as $key ) {
		if ( sxp_is_date( $saved[ $key ] ?? '' ) ) {
			$out[ $key ] = $saved[ $key ];
		}
	}
	foreach ( (array) ( $saved['breaks'] ?? array() ) as $break ) {
		if ( is_array( $break ) && sxp_is_date( $break['from'] ?? '' ) && sxp_is_date( $break['to'] ?? '' ) && $break['to'] >= $break['from'] ) {
			$out['breaks'][] = array( 'from' => $break['from'], 'to' => $break['to'] );
		}
	}
	$read = $out;
	return $out;
}

/**
 * A link to join a lesson, kept only when it is a whole https address. '' otherwise.
 */
function sxp_teams_link( $link ) {
	$link = trim( $link );
	if ( '' === $link || 0 !== stripos( $link, 'https://' ) ) {
		return '';
	}
	$clean = esc_url_raw( $link, array( 'https' ) );
	return ( is_string( $clean ) && '' !== (string) wp_parse_url( $clean, PHP_URL_HOST ) ) ? $clean : '';
}

/**
 * The week of one curriculum and grade: every subject's lessons, Monday to Sunday, each day in time order.
 *
 * @param string $curric 'CAPS' or 'IEB', in capitals or not.
 * @param int    $grade  10, 11 or 12.
 * @return array[] Each lesson: course, subject, day, join, start, end, link.
 */
function sxp_timetable_week( $curric, $grade ) {
	$known = sxp_courses_expected();
	$week  = array();
	foreach ( sxp_timetable()['slots'] as $slot ) {
		$course = $known[ $slot['course'] ];
		if ( $course['curric'] === strtolower( $curric ) && (int) $course['grade'] === (int) $grade ) {
			$week[] = $slot + array( 'subject' => $course['subject'] );
		}
	}
	usort(
		$week,
		function ( $a, $b ) {
			return array( $a['day'], $a['start'], $a['subject'] ) <=> array( $b['day'], $b['start'], $b['subject'] );
		}
	);
	return $week;
}

/**
 * Do lessons run on this date (written like 2027-02-09)? Not before the first day, after the last, or in a break.
 * With no dates saved, lessons run every week.
 */
function sxp_lessons_run_on( $date ) {
	$timetable = sxp_timetable();
	if ( ( '' !== $timetable['first'] && $date < $timetable['first'] ) || ( '' !== $timetable['last'] && $date > $timetable['last'] ) ) {
		return false;
	}
	foreach ( $timetable['breaks'] as $break ) {
		if ( $date >= $break['from'] && $date <= $break['to'] ) {
			return false;
		}
	}
	return true;
}

/**
 * One lesson on one date, from its place in the timetable.
 *
 * @param array  $slot From sxp_timetable(), with or without the subject.
 * @param string $date Written like 2027-02-09.
 * @return array course, title, curric (CAPS), grade, subject, start, end, opens (each a moment in South Africa), link.
 */
function sxp_lesson_on( $slot, $date ) {
	$zone   = new DateTimeZone( 'Africa/Johannesburg' );
	$at     = function ( $time ) use ( $date, $zone ) {
		return DateTimeImmutable::createFromFormat( '!Y-m-d H:i', $date . ' ' . $time, $zone );
	};
	$course = sxp_courses_expected()[ $slot['course'] ];
	$start  = $at( $slot['start'] );
	return array(
		'course'  => $slot['course'],
		'title'   => $course['title'],
		'curric'  => $course['label'],
		'grade'   => (int) $course['grade'],
		'subject' => $course['subject'],
		'start'   => $start,
		'end'     => $at( $slot['end'] ),
		'opens'   => '' !== $slot['join'] ? $at( $slot['join'] ) : $start->modify( '-' . sxp_join_minutes() . ' minutes' ),
		'link'    => $slot['link'],
	);
}

/**
 * The live lessons of these courses from now on, soonest first: today's that have not ended, and the days after.
 *
 * @param string[] $courses The courses' keys, for example caps-11-mathematics.
 * @param int      $days    How many days to look at, today included.
 * @return array[] Each from sxp_lesson_on().
 */
function sxp_lessons_ahead( $courses, $days ) {
	$now = sxp_now();
	$out = array();
	// Each day as it really runs: the standing week with the changes for that one day (inc/timetable-changes.php).
	for ( $d = 0; $courses && $d < $days; $d++ ) {
		foreach ( sxp_lessons_on( $courses, $now->modify( '+' . $d . ' days' )->format( 'Y-m-d' ) ) as $lesson ) {
			if ( $lesson['end'] > $now ) {
				$out[] = $lesson;
			}
		}
	}
	usort(
		$out,
		function ( $a, $b ) {
			return array( $a['start'], $a['subject'] ) <=> array( $b['start'], $b['subject'] );
		}
	);
	return $out;
}

/**
 * The live lessons ahead for a learner: those of the year's courses they are enrolled in.
 */
function sxp_learner_lessons( $user_id, $days ) {
	$keys = array();
	foreach ( sxp_learner_course_ids( $user_id ) as $id ) {
		$keys[] = (string) get_post_meta( $id, '_sxp_course_key', true );
	}
	return sxp_lessons_ahead( $keys, $days );
}

/**
 * The grades a learner's courses are in, in the catalogue's order. Most learners have one.
 *
 * @return array[] Each: curric ('CAPS'), grade (11), subjects (the learner's own in that grade).
 */
function sxp_learner_sets( $user_id ) {
	$sets  = array();
	$known = sxp_courses_expected();
	foreach ( sxp_learner_course_ids( $user_id ) as $id ) {
		$course = $known[ (string) get_post_meta( $id, '_sxp_course_key', true ) ];
		$key    = $course['label'] . ' ' . $course['grade'];
		if ( ! isset( $sets[ $key ] ) ) {
			$sets[ $key ] = array( 'curric' => $course['label'], 'grade' => (int) $course['grade'], 'subjects' => array() );
		}
		$sets[ $key ]['subjects'][] = $course['subject'];
	}
	return array_values( $sets );
}

/**
 * The Monday of the week the Timetable page shows: this week when lessons run on any day of it, and otherwise
 * the first week ahead in which they do (before the year's first lesson, or during a break).
 *
 * @return array monday (midnight in South Africa) and current (true when it is this week).
 */
function sxp_timetable_monday() {
	$today  = sxp_now()->setTime( 0, 0 );
	$monday = $today->modify( '-' . ( (int) $today->format( 'N' ) - 1 ) . ' days' );
	for ( $week = 0; $week < 27; $week++ ) {
		for ( $day = 0; $day < 7; $day++ ) {
			if ( sxp_lessons_run_on( $monday->modify( '+' . ( 7 * $week + $day ) . ' days' )->format( 'Y-m-d' ) ) ) {
				return array( 'monday' => $monday->modify( '+' . ( 7 * $week ) . ' days' ), 'current' => 0 === $week );
			}
		}
	}
	return array( 'monday' => $monday, 'current' => true );
}

/**
 * May the lesson be joined at this moment? From when joining opens until the lesson ends.
 */
function sxp_lesson_is_open_now( $lesson ) {
	$now = sxp_now();
	return $now >= $lesson['opens'] && $now < $lesson['end'];
}

/**
 * The link to join a lesson, given out only while it may be joined. '' before then, after, or when none is saved.
 */
function sxp_lesson_join_link( $lesson ) {
	return sxp_lesson_is_open_now( $lesson ) ? (string) $lesson['link'] : '';
}

// ---------- The screen: Registrations, Timetable ----------

add_action(
	'admin_menu',
	function () {
		add_submenu_page( 'edit.php?post_type=sxp_registration', 'Timetable', 'Timetable', 'sxp_office', 'sxp-timetable', 'sxp_timetable_page' );
	}
);

/**
 * The grades a timetable is kept for, from the year's courses: 'caps-11' => array( 'caps', 11, 'CAPS Grade 11', subjects ).
 */
function sxp_timetable_sets() {
	$sets = array();
	foreach ( sxp_courses_expected() as $course ) {
		$key = $course['curric'] . '-' . (int) $course['grade'];
		if ( ! isset( $sets[ $key ] ) ) {
			$sets[ $key ] = array( $course['curric'], (int) $course['grade'], $course['label'] . ' Grade ' . (int) $course['grade'], array() );
		}
		$sets[ $key ][3][] = $course['subject'];
	}
	return $sets;
}

/**
 * The address of the Timetable screen, on one of its tabs.
 */
function sxp_timetable_admin_url( $tab, $more = array() ) {
	return add_query_arg( array_merge( array( 'post_type' => 'sxp_registration', 'page' => 'sxp-timetable', 'set' => $tab ), $more ), admin_url( 'edit.php' ) );
}

/**
 * What staff typed that could not be saved, kept for a few minutes so the screen can show it again with what is wrong.
 */
function sxp_timetable_try( $set = null ) {
	$key = 'sxp_tt_try_' . get_current_user_id();
	if ( null !== $set ) {
		set_transient( $key, $set, 10 * MINUTE_IN_SECONDS );
		return $set;
	}
	$try = get_transient( $key );
	return is_array( $try ) ? $try : array();
}

/**
 * The screen.
 */
function sxp_timetable_page() {
	if ( ! current_user_can( 'sxp_office' ) ) {
		return;
	}
	$sets = sxp_timetable_sets();
	$tab  = sxp_asked( 'set' );
	$tab  = ( 'dates' === $tab || 'changes' === $tab || isset( $sets[ $tab ] ) ) ? $tab : (string) array_key_first( $sets );
	$try  = ( '1' === sxp_asked( 'sxp_err' ) ) ? sxp_timetable_try() : array();
	$try  = ( ( $try['tab'] ?? '' ) === $tab ) ? $try : array();
	$all  = sxp_timetable();
	?>
	<div class="wrap">
		<h1>Timetable</h1>
		<?php
		$said = array(
			'1'       => 'Saved. Learners see the change straight away.',
			'change'  => 'Change added. It is on the dashboard now.',
			'told'    => 'Change added. It is on the dashboard now, and an announcement was posted to the class: it leaves by email in five minutes.',
			'removed' => 'Change removed: the lesson runs as the week says. If the class was told, post an announcement to say so.',
		);
		if ( isset( $said[ sxp_asked( 'sxp_saved' ) ] ) ) :
			?>
			<div class="notice notice-success"><p><?php echo esc_html( $said[ sxp_asked( 'sxp_saved' ) ] ); ?></p></div>
		<?php endif; ?>
		<?php if ( ! empty( $try['errors'] ) ) : ?>
			<div class="notice notice-error"><p><strong>Nothing was saved.</strong> Please fix these and save again:</p><ul style="list-style:disc;margin-left:22px"><?php foreach ( $try['errors'] as $error ) : ?><li><?php echo esc_html( $error ); ?></li><?php endforeach; ?></ul></div>
		<?php endif; ?>
		<p style="max-width:760px">The live lessons of each grade, week by week. Learners see their grade's timetable, their own subjects in bold, and can join a lesson from their dashboard once joining opens. Every time is South African time.</p>
		<h2 class="nav-tab-wrapper">
			<?php foreach ( $sets as $key => $set ) : ?>
				<a class="nav-tab<?php echo $tab === $key ? ' nav-tab-active' : ''; ?>" href="<?php echo esc_url( sxp_timetable_admin_url( $key ) ); ?>"><?php echo esc_html( $set[2] ); ?></a>
			<?php endforeach; ?>
			<a class="nav-tab<?php echo 'dates' === $tab ? ' nav-tab-active' : ''; ?>" href="<?php echo esc_url( sxp_timetable_admin_url( 'dates' ) ); ?>">Dates And Breaks</a>
			<a class="nav-tab<?php echo 'changes' === $tab ? ' nav-tab-active' : ''; ?>" href="<?php echo esc_url( sxp_timetable_admin_url( 'changes' ) ); ?>">Changes For One Day</a>
		</h2>
		<?php
		if ( 'changes' === $tab ) {
			sxp_timetable_changes_form( $try );
			echo '</div>';
			return;
		}
		?>
		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
			<input type="hidden" name="action" value="sxp_save_timetable">
			<input type="hidden" name="set" value="<?php echo esc_attr( $tab ); ?>">
			<?php wp_nonce_field( 'sxp_save_timetable' ); ?>
			<?php
			if ( 'dates' === $tab ) {
				sxp_timetable_dates_form( $try ? $try['rows'] : $all );
			} else {
				$rows = $try ? $try['rows'] : sxp_timetable_week( $sets[ $tab ][0], $sets[ $tab ][1] );
				sxp_timetable_week_form( $sets[ $tab ], $rows );
			}
			?>
		</form>
	</div>
	<?php
}

/**
 * The form for one grade's week: a row for each lesson, and empty rows to add more.
 */
function sxp_timetable_week_form( $set, $rows ) {
	$days = sxp_timetable_days();
	for ( $i = 0; $i < 5; $i++ ) {
		$rows[] = array( 'subject' => '', 'day' => 0, 'join' => '', 'start' => '', 'end' => '', 'link' => '' );
	}
	?>
	<h2><?php echo esc_html( $set[2] ); ?></h2>
	<p style="max-width:760px">One row for each lesson of the week. To add a lesson, fill in one of the empty rows at the bottom. To take one away, tick Remove. Then save.</p>
	<table class="widefat striped" style="max-width:1100px">
		<thead><tr><th>Day</th><th>Subject</th><th>Joining Opens</th><th>Starts</th><th>Ends</th><th>Microsoft Teams Link</th><th>Remove</th></tr></thead>
		<tbody>
		<?php foreach ( $rows as $n => $row ) : ?>
			<tr>
				<td><select name="day[]" aria-label="Day"><option value="">Choose</option><?php foreach ( $days as $number => $name ) : ?><option value="<?php echo esc_attr( $number ); ?>"<?php selected( (int) $row['day'], $number ); ?>><?php echo esc_html( $name ); ?></option><?php endforeach; ?></select></td>
				<td><select name="subject[]" aria-label="Subject"><option value="">Choose</option><?php foreach ( $set[3] as $subject ) : ?><option value="<?php echo esc_attr( $subject ); ?>"<?php selected( $row['subject'], $subject ); ?>><?php echo esc_html( $subject ); ?></option><?php endforeach; ?></select></td>
				<td><input type="time" name="join[]" aria-label="Joining opens" value="<?php echo esc_attr( $row['join'] ); ?>"></td>
				<td><input type="time" name="start[]" aria-label="Starts" value="<?php echo esc_attr( $row['start'] ); ?>"></td>
				<td><input type="time" name="end[]" aria-label="Ends" value="<?php echo esc_attr( $row['end'] ); ?>"></td>
				<td><input type="url" name="link[]" aria-label="Microsoft Teams link" class="regular-text" style="width:100%" placeholder="https://" value="<?php echo esc_attr( $row['link'] ); ?>"><?php if ( '' !== $row['subject'] && '' === $row['link'] ) : ?><span class="description">No link yet: learners cannot join this lesson.</span><?php endif; ?></td>
				<td><?php if ( '' !== $row['subject'] ) : ?><label><input type="checkbox" name="remove[]" value="<?php echo esc_attr( $n ); ?>"> <span class="screen-reader-text">Remove this lesson</span></label><?php endif; ?></td>
			</tr>
		<?php endforeach; ?>
		</tbody>
	</table>
	<p class="description" style="max-width:760px">Joining Opens can stay empty: learners can then join <?php echo esc_html( sxp_join_minutes() ); ?> minutes before the lesson starts. The Teams link is the meeting's own joining link. It is shown only to learners enrolled in the subject, and only from the time joining opens until the lesson ends.</p>
	<?php
	submit_button( 'Save Timetable' );
}

/**
 * The form for the dates lessons run between, and the breaks.
 */
function sxp_timetable_dates_form( $dates ) {
	$breaks = $dates['breaks'];
	for ( $i = 0; $i < 3; $i++ ) {
		$breaks[] = array( 'from' => '', 'to' => '' );
	}
	?>
	<h2>Dates And Breaks</h2>
	<p style="max-width:760px">For every grade. Outside these dates, and during a break, the dashboard shows no live lessons. With the dates left empty, lessons show every week.</p>
	<table class="form-table" role="presentation">
		<tr><th scope="row"><label for="sxp-first">First Day Of Lessons</label></th><td><input id="sxp-first" type="date" name="first" value="<?php echo esc_attr( $dates['first'] ); ?>"></td></tr>
		<tr><th scope="row"><label for="sxp-last">Last Day Of Lessons</label></th><td><input id="sxp-last" type="date" name="last" value="<?php echo esc_attr( $dates['last'] ); ?>"></td></tr>
	</table>
	<h3>Breaks</h3>
	<p style="max-width:760px">School holidays and any other days with no lessons. The first and the last day of a break are both days off. To take a break away, empty both of its dates.</p>
	<table class="widefat striped" style="max-width:420px">
		<thead><tr><th>From</th><th>To</th></tr></thead>
		<tbody>
		<?php foreach ( $breaks as $break ) : ?>
			<tr><td><input type="date" name="break_from[]" aria-label="Break from" value="<?php echo esc_attr( $break['from'] ); ?>"></td><td><input type="date" name="break_to[]" aria-label="Break to" value="<?php echo esc_attr( $break['to'] ); ?>"></td></tr>
		<?php endforeach; ?>
		</tbody>
	</table>
	<?php
	submit_button( 'Save Dates' );
}

/**
 * One value from the form, as text. A list when the form sends several under one name.
 */
function sxp_timetable_sent( $name, $list = false ) {
	// phpcs:ignore WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput -- the caller checks the form's code; cleaned here.
	$value = isset( $_POST[ $name ] ) ? wp_unslash( $_POST[ $name ] ) : ( $list ? array() : '' );
	if ( $list ) {
		return is_array( $value ) ? array_map(
			function ( $one ) {
				return is_string( $one ) ? trim( sanitize_text_field( $one ) ) : '';
			},
			array_values( $value )
		) : array();
	}
	return is_string( $value ) ? trim( sanitize_text_field( $value ) ) : '';
}

/**
 * Reads one grade's week from the form.
 *
 * @return array rows (every row that was filled in and not removed, as typed) and errors (what is wrong, row by row).
 */
function sxp_timetable_read_week( $set ) {
	$days   = sxp_timetable_days();
	$sent   = array();
	$remove = sxp_timetable_sent( 'remove', true );
	foreach ( array( 'day', 'subject', 'join', 'start', 'end', 'link' ) as $name ) {
		$sent[ $name ] = sxp_timetable_sent( $name, true );
	}
	$rows   = array();
	$errors = array();
	$count  = min( 200, count( $sent['subject'] ) );
	for ( $i = 0; $i < $count; $i++ ) {
		$row = array();
		foreach ( $sent as $name => $list ) {
			$row[ $name ] = (string) ( $list[ $i ] ?? '' );
		}
		// The link is read whole, not as cleaned text.
		// phpcs:ignore WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput -- checked by the caller; kept only as a clean https address.
		$typed       = isset( $_POST['link'][ $i ] ) && is_string( $_POST['link'][ $i ] ) ? trim( wp_unslash( $_POST['link'][ $i ] ) ) : '';
		$row['link'] = $typed;
		if ( in_array( (string) $i, $remove, true ) || '' === implode( '', $row ) ) {
			continue;
		}
		$row['day'] = (int) $row['day'];
		$n          = count( $rows ) + 1;
		$name       = 'Row ' . $n . ( '' !== $row['subject'] ? ' (' . $row['subject'] . ')' : '' );
		if ( ! in_array( $row['subject'], $set[3], true ) ) {
			$errors[]       = 'Row ' . $n . ': choose a subject.';
			$row['subject'] = '';
		}
		if ( ! isset( $days[ $row['day'] ] ) ) {
			$errors[] = $name . ': choose a day.';
		}
		if ( ! sxp_is_time( $row['start'] ) || ! sxp_is_time( $row['end'] ) ) {
			$errors[] = $name . ': give the time the lesson starts and the time it ends.';
		} elseif ( $row['end'] <= $row['start'] ) {
			$errors[] = $name . ': the lesson must end after it starts.';
		} elseif ( '' !== $row['join'] && ( ! sxp_is_time( $row['join'] ) || $row['join'] >= $row['start'] ) ) {
			$errors[] = $name . ': joining must open before the lesson starts. Leave it empty for ' . sxp_join_minutes() . ' minutes before.';
		}
		if ( '' !== $row['link'] ) {
			$link = sxp_teams_link( $row['link'] );
			if ( '' === $link ) {
				$errors[] = $name . ': the Teams link must be a whole address that starts with https://';
			} else {
				$row['link'] = $link;
			}
		}
		$rows[] = $row;
	}
	return array( 'rows' => $rows, 'errors' => $errors );
}

/**
 * Reads the dates and breaks from the form.
 *
 * @return array rows (first, last, breaks as typed) and errors.
 */
function sxp_timetable_read_dates() {
	$rows   = array( 'first' => sxp_timetable_sent( 'first' ), 'last' => sxp_timetable_sent( 'last' ), 'breaks' => array() );
	$errors = array();
	foreach ( array( 'first' => 'First Day Of Lessons', 'last' => 'Last Day Of Lessons' ) as $key => $label ) {
		if ( '' !== $rows[ $key ] && ! sxp_is_date( $rows[ $key ] ) ) {
			$errors[]     = $label . ': that is not a date.';
			$rows[ $key ] = '';
		}
	}
	if ( '' !== $rows['first'] && '' !== $rows['last'] && $rows['last'] < $rows['first'] ) {
		$errors[] = 'The last day of lessons is before the first.';
	}
	$from = sxp_timetable_sent( 'break_from', true );
	$to   = sxp_timetable_sent( 'break_to', true );
	for ( $i = 0; $i < min( 60, max( count( $from ), count( $to ) ) ); $i++ ) {
		$break = array( 'from' => (string) ( $from[ $i ] ?? '' ), 'to' => (string) ( $to[ $i ] ?? '' ) );
		if ( '' === $break['from'] && '' === $break['to'] ) {
			continue;
		}
		$n = count( $rows['breaks'] ) + 1;
		if ( ! sxp_is_date( $break['from'] ) || ! sxp_is_date( $break['to'] ) ) {
			$errors[] = 'Break ' . $n . ': give both dates.';
			$break    = array( 'from' => sxp_is_date( $break['from'] ) ? $break['from'] : '', 'to' => sxp_is_date( $break['to'] ) ? $break['to'] : '' );
		} elseif ( $break['to'] < $break['from'] ) {
			$errors[] = 'Break ' . $n . ': it ends before it starts.';
		}
		$rows['breaks'][] = $break;
	}
	return array( 'rows' => $rows, 'errors' => $errors );
}

add_action(
	'admin_post_sxp_save_timetable',
	function () {
		if ( ! current_user_can( 'sxp_office' ) ) {
			wp_die( 'You are not allowed to change the timetable.' );
		}
		check_admin_referer( 'sxp_save_timetable' );
		$sets = sxp_timetable_sets();
		$tab  = sxp_timetable_sent( 'set' );
		if ( 'dates' !== $tab && ! isset( $sets[ $tab ] ) ) {
			wp_die( 'That grade has no timetable.' );
		}
		$read = ( 'dates' === $tab ) ? sxp_timetable_read_dates() : sxp_timetable_read_week( $sets[ $tab ] );
		if ( $read['errors'] ) {
			sxp_timetable_try( array( 'tab' => $tab ) + $read );
			wp_safe_redirect( sxp_timetable_admin_url( $tab, array( 'sxp_err' => '1' ) ) );
			exit;
		}
		$all = sxp_timetable();
		if ( 'dates' === $tab ) {
			$all = array_merge( $all, $read['rows'] );
		} else {
			// This grade's lessons are replaced by what the form holds; every other grade's stay as they are.
			$known = sxp_courses_expected();
			$kept  = array();
			foreach ( $all['slots'] as $slot ) {
				$course = $known[ $slot['course'] ];
				if ( $course['curric'] !== $sets[ $tab ][0] || (int) $course['grade'] !== $sets[ $tab ][1] ) {
					$kept[] = $slot;
				}
			}
			foreach ( $read['rows'] as $row ) {
				$kept[] = array(
					'course' => sxp_course_key( $sets[ $tab ][0], $sets[ $tab ][1], $row['subject'] ),
					'day'    => $row['day'],
					'join'   => $row['join'],
					'start'  => $row['start'],
					'end'    => $row['end'],
					'link'   => $row['link'],
				);
			}
			$all['slots'] = $kept;
		}
		update_option( 'sxp_timetable', $all, false );
		if ( function_exists( 'sxp_did' ) ) {
			sxp_did( 'Timetable', 'dates' === $tab ? 'Saved the first and last day of lessons and the breaks.' : 'Saved the timetable of ' . $sets[ $tab ][2] . '.' );
		}
		wp_safe_redirect( sxp_timetable_admin_url( $tab, array( 'sxp_saved' => '1' ) ) );
		exit;
	}
);
