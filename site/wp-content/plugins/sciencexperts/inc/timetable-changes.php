<?php
/**
 * Changes to the timetable for one day (owner, 22 Dec: close the gaps; the timetable was one standing week, so a
 * lesson that is cancelled, moves or happens once had no place). Proposed.
 *
 * An administrator adds a change under Registrations, Timetable, Changes For One Day. There are three kinds:
 *   - No lesson: a course's lessons on one date do not run.
 *   - Extra lesson: a lesson on one date only, with its own times.
 *   - Moved: a course's lessons of one date run on another date, at the times given.
 * The standing week is not touched. The dashboard reads lessons through sxp_lessons_on(), so the Timetable page,
 * Upcoming Live Lessons, Home, the course's page and Class Plans all follow a change straight away.
 *
 * With its tick on, adding a change also posts an announcement to the course's learners and parents, which goes by
 * email as any announcement does (inc/announce-mail.php).
 *
 * @package ScienceXperts
 */

defined( 'ABSPATH' ) || exit;

/**
 * The kinds of change, with the words the screen uses for each.
 */
function sxp_change_kinds() {
	return array(
		'off'   => 'No lesson on this day',
		'extra' => 'An extra lesson on this day',
		'moved' => 'The lesson of this day moves',
	);
}

/**
 * The changes as saved. Anything not in the right shape is left out.
 *
 * @return array[] Each: id, kind (off, extra or moved), course, date; for extra and moved: start, end, link;
 *                 for moved: to (the date it moves to).
 */
function sxp_timetable_changes() {
	static $read = null;
	if ( null !== $read ) {
		return $read;
	}
	$known = sxp_courses_expected();
	$kinds = sxp_change_kinds();
	$read  = array();
	foreach ( (array) get_option( 'sxp_timetable_changes', array() ) as $row ) {
		if ( ! is_array( $row ) || ! is_string( $row['id'] ?? null ) || ! is_string( $row['course'] ?? null ) || ! isset( $known[ $row['course'] ], $kinds[ (string) ( $row['kind'] ?? '' ) ] ) || ! sxp_is_date( $row['date'] ?? '' ) ) {
			continue;
		}
		$one = array(
			'id'     => $row['id'],
			'kind'   => $row['kind'],
			'course' => $row['course'],
			'date'   => $row['date'],
		);
		if ( 'off' !== $row['kind'] ) {
			if ( ! sxp_is_time( $row['start'] ?? '' ) || ! sxp_is_time( $row['end'] ?? '' ) || $row['end'] <= $row['start'] ) {
				continue;
			}
			$one += array(
				'start' => $row['start'],
				'end'   => $row['end'],
				'link'  => sxp_teams_link( (string) ( $row['link'] ?? '' ) ),
			);
		}
		if ( 'moved' === $row['kind'] ) {
			if ( ! sxp_is_date( $row['to'] ?? '' ) ) {
				continue;
			}
			$one['to'] = $row['to'];
		}
		$read[] = $one;
	}
	return $read;
}

/**
 * The Teams link a course's lessons use: its first lesson of the standing week that has one. '' when none has.
 */
function sxp_course_usual_link( $course ) {
	foreach ( sxp_timetable()['slots'] as $slot ) {
		if ( $slot['course'] === $course && '' !== $slot['link'] ) {
			return $slot['link'];
		}
	}
	return '';
}

/**
 * What the changes do to one date.
 *
 * @param string $date Written like 2027-02-09.
 * @return array off (course => true: its standing lessons do not run) and extra (lessons on this date only, each
 *               as a lesson of the timetable: course, day, join, start, end, link, and from: the date it moved
 *               from, or '').
 */
function sxp_changes_on( $date ) {
	$out = array( 'off' => array(), 'extra' => array() );
	foreach ( sxp_timetable_changes() as $change ) {
		if ( 'extra' !== $change['kind'] && $change['date'] === $date ) {
			$out['off'][ $change['course'] ] = true;
		}
		$on = 'moved' === $change['kind'] ? $change['to'] : $change['date'];
		if ( 'off' !== $change['kind'] && $on === $date ) {
			$out['extra'][] = array(
				'course' => $change['course'],
				'day'    => (int) DateTimeImmutable::createFromFormat( '!Y-m-d', $date )->format( 'N' ),
				'join'   => '',
				'start'  => $change['start'],
				'end'    => $change['end'],
				'link'   => '' !== $change['link'] ? $change['link'] : sxp_course_usual_link( $change['course'] ),
				'from'   => 'moved' === $change['kind'] ? $change['date'] : '',
			);
		}
	}
	return $out;
}

/**
 * The lessons of the standing week that fall on a date, before any change: none outside the dates lessons run.
 *
 * @return array[] Each a lesson of the timetable (sxp_timetable()'s slots).
 */
function sxp_standing_on( $date ) {
	if ( ! sxp_lessons_run_on( $date ) ) {
		return array();
	}
	$day = (int) DateTimeImmutable::createFromFormat( '!Y-m-d', $date )->format( 'N' );
	$out = array();
	foreach ( sxp_timetable()['slots'] as $slot ) {
		if ( $slot['day'] === $day ) {
			$out[] = $slot;
		}
	}
	return $out;
}

/**
 * The lessons of these courses on one date, as they really run: the standing week's, less the ones a change takes
 * away, and the ones a change adds. In time order.
 *
 * @param string[] $courses The courses' keys.
 * @param string   $date    Written like 2027-02-09.
 * @return array[] Each from sxp_lesson_on(). A lesson a change added also has once (true) and from (the date it
 *                 moved from, or '').
 */
function sxp_lessons_on( $courses, $date ) {
	$changes = sxp_changes_on( $date );
	$out     = array();
	foreach ( sxp_standing_on( $date ) as $slot ) {
		if ( in_array( $slot['course'], $courses, true ) && empty( $changes['off'][ $slot['course'] ] ) ) {
			$out[] = sxp_lesson_on( $slot, $date );
		}
	}
	foreach ( $changes['extra'] as $slot ) {
		if ( in_array( $slot['course'], $courses, true ) ) {
			$out[] = sxp_lesson_on( $slot, $date ) + array(
				'once' => true,
				'from' => $slot['from'],
			);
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
 * The lessons of these courses that have ended, in the last so many days, the latest first.
 *
 * @param string[] $courses The courses' keys.
 * @param int      $days    How many days to look back, today included.
 * @return array[] Each from sxp_lesson_on().
 */
function sxp_lessons_before( $courses, $days ) {
	$now = sxp_now();
	$out = array();
	for ( $d = 0; $courses && $d < $days; $d++ ) {
		foreach ( sxp_lessons_on( $courses, $now->modify( '-' . $d . ' days' )->format( 'Y-m-d' ) ) as $lesson ) {
			if ( $lesson['end'] <= $now ) {
				$out[] = $lesson;
			}
		}
	}
	usort(
		$out,
		function ( $a, $b ) {
			return array( $b['start'], $a['subject'] ) <=> array( $a['start'], $b['subject'] );
		}
	);
	return $out;
}

/**
 * One grade's lessons on one date, for the Timetable page: as sxp_timetable_week() gives a day, with the changes.
 *
 * @param string $curric 'CAPS' or 'IEB', in capitals or not.
 * @param int    $grade  10, 11 or 12.
 * @param string $date   Written like 2027-02-09.
 * @return array[] Each: course, subject, start and end (as 15:00), ends (the moment it ends), once (true for a
 *                 lesson on this date only).
 */
function sxp_timetable_day( $curric, $grade, $date ) {
	$keys = array();
	foreach ( sxp_courses_expected() as $key => $course ) {
		if ( $course['curric'] === strtolower( $curric ) && (int) $course['grade'] === (int) $grade ) {
			$keys[] = $key;
		}
	}
	$out = array();
	foreach ( sxp_lessons_on( $keys, $date ) as $lesson ) {
		$out[] = array(
			'course'  => $lesson['course'],
			'subject' => $lesson['subject'],
			'start'   => $lesson['start']->format( 'H:i' ),
			'end'     => $lesson['end']->format( 'H:i' ),
			'ends'    => $lesson['end'],
			'once'    => ! empty( $lesson['once'] ),
		);
	}
	return $out;
}

/**
 * A date in words: Monday 8 February.
 */
function sxp_change_day( $date ) {
	return DateTimeImmutable::createFromFormat( '!Y-m-d', $date )->format( 'l j F' );
}

/**
 * A change in one sentence, for the Timetable page and for the screen's list. $name is the subject or the course's
 * whole name, whichever the place wants.
 */
function sxp_change_says( $change, $name ) {
	if ( 'off' === $change['kind'] ) {
		return 'No ' . $name . ' lesson on ' . sxp_change_day( $change['date'] ) . '.';
	}
	if ( 'extra' === $change['kind'] ) {
		return 'An extra ' . $name . ' lesson on ' . sxp_change_day( $change['date'] ) . ', ' . $change['start'] . ' to ' . $change['end'] . '.';
	}
	return 'The ' . $name . ' lesson of ' . sxp_change_day( $change['date'] ) . ' has moved to ' . sxp_change_day( $change['to'] ) . ', ' . $change['start'] . ' to ' . $change['end'] . '.';
}

/**
 * The changes that touch one grade's week, each in a sentence, in date order: for the top of the Timetable page.
 *
 * @param string            $curric 'CAPS' or 'IEB', in capitals or not.
 * @param int               $grade  10, 11 or 12.
 * @param DateTimeImmutable $monday The week's Monday.
 * @return string[]
 */
function sxp_timetable_week_changes( $curric, $grade, $monday ) {
	$known = sxp_courses_expected();
	$from  = $monday->format( 'Y-m-d' );
	$to    = $monday->modify( '+6 days' )->format( 'Y-m-d' );
	$said  = array();
	foreach ( sxp_timetable_changes() as $change ) {
		$course = $known[ $change['course'] ];
		if ( $course['curric'] !== strtolower( $curric ) || (int) $course['grade'] !== (int) $grade ) {
			continue;
		}
		$in = $change['date'] >= $from && $change['date'] <= $to;
		if ( 'moved' === $change['kind'] ) {
			$in = $in || ( $change['to'] >= $from && $change['to'] <= $to );
		}
		if ( $in ) {
			$said[ $change['date'] . $change['id'] ] = sxp_change_says( $change, $course['subject'] );
		}
	}
	ksort( $said );
	return array_values( $said );
}

// ---------- The screen: Registrations, Timetable, Changes For One Day ----------

/**
 * The tab of the Timetable screen: the changes still ahead, each with Remove, and the form that adds one.
 *
 * @param array $try What was typed and could not be saved (rows: the form's values), or an empty list.
 */
function sxp_timetable_changes_form( $try ) {
	$known = sxp_courses_expected();
	$today = sxp_now()->format( 'Y-m-d' );
	$typed = (array) ( $try['rows'] ?? array() ) + array(
		'kind'   => 'off',
		'course' => '',
		'date'   => '',
		'to'     => '',
		'start'  => '',
		'end'    => '',
		'link'   => '',
		'tell'   => '1',
	);
	$ahead = array();
	foreach ( sxp_timetable_changes() as $change ) {
		if ( max( $change['date'], $change['to'] ?? '' ) >= $today ) {
			$ahead[ $change['date'] . $change['id'] ] = $change;
		}
	}
	ksort( $ahead );
	?>
	<p style="max-width:760px">A change here is for one date only: the week on the other tabs stays as it is. Learners, parents and the team see it on their dashboard straight away.</p>
	<h2>Changes Ahead</h2>
	<?php if ( ! $ahead ) : ?>
		<p>None. Every lesson runs as the week says.</p>
	<?php else : ?>
		<table class="widefat striped" style="max-width:860px">
			<thead><tr><th scope="col">The Change</th><th scope="col"><span class="screen-reader-text">Remove</span></th></tr></thead>
			<tbody>
			<?php foreach ( $ahead as $change ) : ?>
				<tr>
					<td><?php echo esc_html( sxp_change_says( $change, $known[ $change['course'] ]['title'] ) ); ?></td>
					<td style="width:110px">
						<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
							<input type="hidden" name="action" value="sxp_remove_change">
							<input type="hidden" name="id" value="<?php echo esc_attr( $change['id'] ); ?>">
							<?php wp_nonce_field( 'sxp_remove_change' ); ?>
							<button type="submit" class="button">Remove</button>
						</form>
					</td>
				</tr>
			<?php endforeach; ?>
			</tbody>
		</table>
	<?php endif; ?>
	<h2 style="margin-top:28px">Add A Change</h2>
	<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
		<input type="hidden" name="action" value="sxp_add_change">
		<?php wp_nonce_field( 'sxp_add_change' ); ?>
		<table class="form-table" role="presentation" style="max-width:860px">
			<tr><th scope="row"><label for="sxp-ch-kind">What Changes</label></th><td><select id="sxp-ch-kind" name="kind">
				<?php foreach ( sxp_change_kinds() as $kind => $words ) : ?>
					<option value="<?php echo esc_attr( $kind ); ?>"<?php selected( $typed['kind'], $kind ); ?>><?php echo esc_html( $words ); ?></option>
				<?php endforeach; ?>
			</select></td></tr>
			<tr><th scope="row"><label for="sxp-ch-course">Course</label></th><td><select id="sxp-ch-course" name="course"><option value="">Choose</option>
				<?php foreach ( $known as $key => $course ) : ?>
					<option value="<?php echo esc_attr( $key ); ?>"<?php selected( $typed['course'], $key ); ?>><?php echo esc_html( $course['title'] ); ?></option>
				<?php endforeach; ?>
			</select></td></tr>
			<tr><th scope="row"><label for="sxp-ch-date">Date</label></th><td><input type="date" id="sxp-ch-date" name="date" value="<?php echo esc_attr( $typed['date'] ); ?>"><p class="description">For a lesson that moves: the date it would have been on.</p></td></tr>
			<tr><th scope="row"><label for="sxp-ch-to">Moves To</label></th><td><input type="date" id="sxp-ch-to" name="to" value="<?php echo esc_attr( $typed['to'] ); ?>"><p class="description">Only for a lesson that moves.</p></td></tr>
			<tr><th scope="row">Times</th><td><label><span class="screen-reader-text">Starts</span><input type="time" name="start" value="<?php echo esc_attr( $typed['start'] ); ?>"></label> to <label><span class="screen-reader-text">Ends</span><input type="time" name="end" value="<?php echo esc_attr( $typed['end'] ); ?>"></label><p class="description">For an extra lesson, or a lesson that moves: when it starts and ends. Joining opens <?php echo (int) sxp_join_minutes(); ?> minutes before.</p></td></tr>
			<tr><th scope="row"><label for="sxp-ch-link">Microsoft Teams Link</label></th><td><input type="url" id="sxp-ch-link" name="link" class="regular-text" placeholder="https://" value="<?php echo esc_attr( $typed['link'] ); ?>"><p class="description">Leave empty to use the course's usual link.</p></td></tr>
			<tr><th scope="row">Tell The Class</th><td><label><input type="checkbox" name="tell" value="1"<?php checked( '1', $typed['tell'] ); ?>> Post an announcement about it to the course's learners and parents</label><p class="description">It shows on their dashboard and goes by email, as any announcement does.</p></td></tr>
		</table>
		<?php submit_button( 'Add Change' ); ?>
	</form>
	<?php
}

/**
 * Reads the Add A Change form and checks it.
 *
 * @return array rows (the form's values, as typed), errors (what is wrong) and change (the change to save, when
 *               nothing is wrong).
 */
function sxp_timetable_read_change() {
	$known = sxp_courses_expected();
	$today = sxp_now()->format( 'Y-m-d' );
	$typed = array();
	foreach ( array( 'kind', 'course', 'date', 'to', 'start', 'end', 'link', 'tell' ) as $name ) {
		$typed[ $name ] = sxp_timetable_sent( $name );
	}
	// The link is read as it was typed: cleaning it as plain text would take the %3a and %40 out of a Teams link.
	// sxp_teams_link() below keeps it only when it is a whole https address.
	// phpcs:ignore WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput -- the caller checks the form's code; cleaned by sxp_teams_link().
	$typed['link'] = isset( $_POST['link'] ) && is_string( $_POST['link'] ) ? trim( wp_unslash( $_POST['link'] ) ) : '';
	$errors = array();
	$kind   = isset( sxp_change_kinds()[ $typed['kind'] ] ) ? $typed['kind'] : '';
	$course = isset( $known[ $typed['course'] ] ) ? $typed['course'] : '';
	if ( '' === $kind ) {
		$errors[] = 'Choose what changes.';
	}
	if ( '' === $course ) {
		$errors[] = 'Choose the course.';
	}
	$dated = sxp_is_date( $typed['date'] );
	if ( ! $dated ) {
		$errors[] = 'Choose the date.';
	} elseif ( $typed['date'] < $today ) {
		$errors[] = 'The date has passed. Choose today or a later day.';
	}
	// A lesson can only be taken away, or moved, from a day the course has one on.
	if ( $dated && '' !== $course && in_array( $kind, array( 'off', 'moved' ), true ) && $typed['date'] >= $today ) {
		$has = false;
		foreach ( sxp_standing_on( $typed['date'] ) as $slot ) {
			$has = $has || $slot['course'] === $course;
		}
		if ( ! $has ) {
			$errors[] = $known[ $course ]['title'] . ' has no lesson on ' . sxp_change_day( $typed['date'] ) . '.';
		} elseif ( ! empty( sxp_changes_on( $typed['date'] )['off'][ $course ] ) ) {
			$errors[] = 'The ' . $known[ $course ]['title'] . ' lesson of ' . sxp_change_day( $typed['date'] ) . ' already has a change. Remove that one first.';
		}
	}
	if ( 'moved' === $kind ) {
		if ( ! sxp_is_date( $typed['to'] ) ) {
			$errors[] = 'Choose the date the lesson moves to.';
		} elseif ( $typed['to'] < $today ) {
			$errors[] = 'The date the lesson moves to has passed.';
		}
	}
	$link = '';
	if ( in_array( $kind, array( 'extra', 'moved' ), true ) ) {
		if ( ! sxp_is_time( $typed['start'] ) || ! sxp_is_time( $typed['end'] ) ) {
			$errors[] = 'Give the time the lesson starts and the time it ends.';
		} elseif ( $typed['end'] <= $typed['start'] ) {
			$errors[] = 'The lesson ends before it starts. Check the two times.';
		}
		$link = sxp_teams_link( $typed['link'] );
		if ( '' !== $typed['link'] && '' === $link ) {
			$errors[] = 'The Microsoft Teams link must be a whole address that starts with https://';
		}
	}
	$change = array();
	if ( ! $errors ) {
		$change = array(
			'id'     => substr( md5( wp_json_encode( $typed ) . microtime() ), 0, 10 ),
			'kind'   => $kind,
			'course' => $course,
			'date'   => $typed['date'],
		);
		if ( 'off' !== $kind ) {
			$change += array(
				'start' => $typed['start'],
				'end'   => $typed['end'],
				'link'  => $link,
			);
		}
		if ( 'moved' === $kind ) {
			$change['to'] = $typed['to'];
		}
		// The same change twice is one change.
		foreach ( sxp_timetable_changes() as $saved ) {
			if ( array_diff_key( $saved, array( 'id' => 1 ) ) == array_diff_key( $change, array( 'id' => 1 ) ) ) { // phpcs:ignore Universal.Operators.StrictComparisons.LooseEqual -- two lists with the same values in any order.
				$errors[] = 'That change is saved already.';
			}
		}
	}
	return array(
		'rows'   => $typed,
		'errors' => $errors,
		'change' => $errors ? array() : $change,
	);
}

/**
 * The announcement that tells a course's class about a change: its heading and its words.
 *
 * @return array title and text.
 */
function sxp_change_announcement( $change ) {
	$title = sxp_courses_expected()[ $change['course'] ];
	$name  = $title['title'];
	$day   = sxp_change_day( $change['date'] );
	if ( 'off' === $change['kind'] ) {
		$times = array();
		foreach ( sxp_standing_on( $change['date'] ) as $slot ) {
			if ( $slot['course'] === $change['course'] ) {
				$times[] = $slot['start'] . ' to ' . $slot['end'];
			}
		}
		return array(
			'title' => 'No ' . $title['subject'] . ' Lesson On ' . $day,
			'text'  => 'The ' . $name . ' live lesson on ' . $day . ( $times ? ', ' . implode( ' and ', $times ) . ',' : '' ) . ' will not take place.' . "\n" . 'The lessons after it go on as the timetable says.',
		);
	}
	if ( 'extra' === $change['kind'] ) {
		return array(
			'title' => 'Extra ' . $title['subject'] . ' Lesson On ' . $day,
			'text'  => 'There is an extra ' . $name . ' live lesson on ' . $day . ', from ' . $change['start'] . ' to ' . $change['end'] . '.' . "\n" . 'Join it from your dashboard, as you join every lesson.',
		);
	}
	return array(
		'title' => $title['subject'] . ' Lesson Moved To ' . sxp_change_day( $change['to'] ),
		'text'  => 'The ' . $name . ' live lesson of ' . $day . ' has moved to ' . sxp_change_day( $change['to'] ) . ', from ' . $change['start'] . ' to ' . $change['end'] . '.' . "\n" . 'Join it from your dashboard, as you join every lesson.',
	);
}

/**
 * Posts that announcement, for the course's learners and their parents, with its Email tick on.
 *
 * @return int The announcement's number, or 0 when it could not be posted.
 */
function sxp_change_tell( $change ) {
	$says = sxp_change_announcement( $change );
	$id   = wp_insert_post(
		array(
			'post_type'   => 'sxp_announcement',
			'post_status' => 'publish',
			'post_title'  => $says['title'],
			'post_author' => get_current_user_id(),
			'meta_input'  => array(
				'_sxp_text'  => $says['text'],
				'_sxp_for'   => 'course:' . $change['course'],
				'_sxp_to'    => 'both',
				'_sxp_email' => '1',
			),
		)
	);
	if ( ! $id || is_wp_error( $id ) ) {
		return 0;
	}
	// The email is booked when an announcement is published; asked for again here in case its details were saved after.
	if ( function_exists( 'sxp_announce_mail_start' ) ) {
		sxp_announce_mail_start( (int) $id );
	}
	return (int) $id;
}

add_action(
	'admin_post_sxp_add_change',
	function () {
		if ( ! current_user_can( 'sxp_office' ) ) {
			wp_die( 'You are not allowed to change the timetable.' );
		}
		check_admin_referer( 'sxp_add_change' );
		$read = sxp_timetable_read_change();
		if ( $read['errors'] ) {
			sxp_timetable_try( array( 'tab' => 'changes' ) + $read );
			wp_safe_redirect( sxp_timetable_admin_url( 'changes', array( 'sxp_err' => '1' ) ) );
			exit;
		}
		// Changes that ended more than 60 days ago are let go; the rest are kept, for the lessons already given.
		$old  = sxp_now()->modify( '-60 days' )->format( 'Y-m-d' );
		$kept = array();
		foreach ( sxp_timetable_changes() as $saved ) {
			if ( max( $saved['date'], $saved['to'] ?? '' ) >= $old ) {
				$kept[] = $saved;
			}
		}
		$kept[] = $read['change'];
		update_option( 'sxp_timetable_changes', $kept, false );
		$told = ( '1' === $read['rows']['tell'] ) ? sxp_change_tell( $read['change'] ) : 0;
		if ( function_exists( 'sxp_did' ) ) {
			$known = sxp_courses_expected();
			sxp_did( 'Timetable', 'Changed one day: ' . sxp_change_says( $read['change'], (string) ( $known[ $read['change']['course'] ]['title'] ?? '' ) ) . ( $told ? ' The class was told.' : '' ) );
		}
		wp_safe_redirect( sxp_timetable_admin_url( 'changes', array( 'sxp_saved' => $told ? 'told' : 'change' ) ) );
		exit;
	}
);

add_action(
	'admin_post_sxp_remove_change',
	function () {
		if ( ! current_user_can( 'sxp_office' ) ) {
			wp_die( 'You are not allowed to change the timetable.' );
		}
		check_admin_referer( 'sxp_remove_change' );
		$id   = sxp_timetable_sent( 'id' );
		$kept = array();
		$gone = null;
		foreach ( sxp_timetable_changes() as $saved ) {
			if ( $saved['id'] !== $id ) {
				$kept[] = $saved;
			} else {
				$gone = $saved;
			}
		}
		update_option( 'sxp_timetable_changes', $kept, false );
		if ( $gone && function_exists( 'sxp_did' ) ) {
			$known = sxp_courses_expected();
			sxp_did( 'Timetable', 'Removed a change for one day: ' . sxp_change_says( $gone, (string) ( $known[ $gone['course'] ]['title'] ?? '' ) ) );
		}
		wp_safe_redirect( sxp_timetable_admin_url( 'changes', array( 'sxp_saved' => 'removed' ) ) );
		exit;
	}
);
