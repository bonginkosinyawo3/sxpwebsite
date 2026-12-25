<?php
/**
 * The Year Planner (owner, 19 Dec): one calendar for the whole team, on every team dashboard. Subject Advisors and
 * administrators add events (an online meeting, an event, a deadline or something else); everyone on the team reads
 * them. An event can carry a description, a meeting link, links, files such as slides, who is responsible, and tasks
 * given to people, each ticked off by the person it was given to. The mock: mock/templates/planner.html.
 *
 * What is kept: one record for an event. A repeated event is saved as its own copies when it is added, so each can be
 * changed by itself; the copies share a series, so the whole repeat can be changed or removed at once too. Files are
 * kept locked (inc/files.php) in their own folder and open only for those who see the event.
 *
 * Who sees what: an event is seen by those it is for (everyone, tutors, Subject Advisors or administrators), by
 * whoever added it or is responsible for it, by anyone with a task in it, and by administrators (a director too).
 * Who changes what: an administrator any event; a Subject Advisor the events they added. A task is ticked by the
 * person it was given to, or by whoever may change the event.
 *
 * Two things show by themselves and are kept nowhere: the day the task logs are due (the 3rd, inc/task-log.php) and
 * the school breaks (the timetable's Dates And Breaks, inc/timetable.php).
 *
 * Emails: to a person when a task is given to them, and when they are made responsible for an event (never to the
 * person who is saving the event); to everyone an event is for when it is added, if the form says so; and the
 * reminder before an event, on the morning of the day chosen. No email carries the meeting link or a file.
 *
 * Added on 20 Dec (owner: "You can add all these"): the reminder, the email when an event is added, an event moved
 * to another day by dragging it, the whole repeat changed or removed at once, and the year's words for its PDF.
 * The page is the theme's (page-planner.php, assets/js/planner.js, assets/js/planner-pdf.js).
 *
 * @package ScienceXperts
 */

defined( 'ABSPATH' ) || exit;

/**
 * The name events are kept under.
 */
function sxp_planner_type() {
	return 'sxp_event';
}

add_action(
	'init',
	function () {
		register_post_type(
			sxp_planner_type(),
			array(
				'labels'       => array(
					'name'          => 'Planner Events',
					'singular_name' => 'Planner Event',
				),
				'public'       => false,
				'show_ui'      => false,
				'show_in_rest' => false,
				'supports'     => array( 'title', 'author' ),
				'rewrite'      => false,
				'query_var'    => false,
			)
		);
	}
);

/**
 * How much an event may hold. mb: the size limit for each file. copies: how many a repeated event makes at most.
 * months: how many months the page shows at once at most.
 */
function sxp_planner_limits() {
	return array(
		'title'  => 120,
		'place'  => 120,
		'desc'   => 2000,
		'link'   => 2000,
		'links'  => 5,
		'name'   => 80,
		'files'  => 5,
		'mb'     => 20,
		'tasks'  => 12,
		'task'   => 160,
		'copies' => 52,
		'months' => 24,
	);
}

/**
 * The folder an event's files are kept in, locked.
 */
function sxp_planner_folder() {
	return 'sxp-planner';
}

/**
 * The kinds of file an event may carry: a PDF, a picture, and Word, PowerPoint and Excel files.
 */
function sxp_planner_file_kinds() {
	return sxp_file_kinds() + array(
		'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
		'pptx' => 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
		'xlsx' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
	);
}

/**
 * The kinds of event, each with its name.
 */
function sxp_planner_kinds() {
	return array(
		'meeting'  => 'Online Meeting',
		'event'    => 'Event',
		'deadline' => 'Deadline',
		'other'    => 'Other',
	);
}

/**
 * A kind's name; a school break is a kind only the site makes.
 */
function sxp_planner_kind_name( $kind ) {
	return 'break' === $kind ? 'School Break' : ( sxp_planner_kinds()[ $kind ] ?? 'Other' );
}

/**
 * Who an event can be for.
 */
function sxp_planner_for() {
	return array(
		'all'    => 'Everyone On The Team',
		'tutors' => 'Tutors',
		'sas'    => 'Subject Advisors',
		'admins' => 'VAs And Directors',
	);
}

/**
 * How an event can repeat when it is added.
 */
function sxp_planner_repeats() {
	return array(
		''      => 'Does Not Repeat',
		'week'  => 'Every Week',
		'two'   => 'Every 2 Weeks',
		'month' => 'Every Month',
	);
}

/**
 * When an event's reminder can go: how many days before => its name. '' is no reminder.
 */
function sxp_planner_reminders() {
	return array(
		''  => 'No Reminder',
		'0' => 'On The Day',
		'1' => 'The Day Before',
		'2' => '2 Days Before',
		'7' => 'A Week Before',
	);
}

/**
 * A reminder in words, for the event's own page.
 */
function sxp_planner_remind_says( $remind ) {
	$says = array(
		'0' => 'By email, on the day',
		'1' => 'By email, the day before',
		'2' => 'By email, 2 days before',
		'7' => 'By email, a week before',
	);
	return $says[ $remind ] ?? '';
}

/**
 * How a repeat is said on an event's own page.
 */
function sxp_planner_repeat_says( $repeat ) {
	$says = array(
		'week'  => 'Every week',
		'two'   => 'Every 2 weeks',
		'month' => 'Every month',
	);
	return $says[ $repeat ] ?? '';
}

/**
 * A day some days on (or back).
 */
function sxp_planner_add_days( $day, $by ) {
	$at = DateTimeImmutable::createFromFormat( '!Y-m-d', (string) $day );
	return $at ? $at->modify( ( $by >= 0 ? '+' : '' ) . (int) $by . ' days' )->format( 'Y-m-d' ) : (string) $day;
}

/**
 * How many days lie from one day to another (less than 0 when the second is the earlier).
 */
function sxp_planner_days_between( $from, $to ) {
	$a = DateTimeImmutable::createFromFormat( '!Y-m-d', (string) $from );
	$b = DateTimeImmutable::createFromFormat( '!Y-m-d', (string) $to );
	return $a && $b ? (int) $a->diff( $b )->format( '%r%a' ) : 0;
}

/**
 * The group a team member is in, for the events that are for one group: admins, sas, tutors, or '' for nobody on the team.
 */
function sxp_planner_group( $user_id ) {
	// The directors and the VAs are one group (owner, 23 Dec).
	if ( user_can( (int) $user_id, 'sxp_office' ) ) {
		return 'admins';
	}
	if ( sxp_is_advisor( (int) $user_id ) ) {
		return 'sas';
	}
	return sxp_is_tutor( (int) $user_id ) ? 'tutors' : '';
}

/**
 * Every group a team member is in. Someone who is a Subject Advisor and a tutor (owner, 25 Dec) is in both: they
 * see the events for the Subject Advisors and the events for the tutors, and are told of each.
 *
 * @return string[]
 */
function sxp_planner_groups( $user_id ) {
	$group = sxp_planner_group( $user_id );
	if ( '' === $group ) {
		return array();
	}
	return 'sas' === $group && sxp_is_tutor( (int) $user_id ) ? array( 'sas', 'tutors' ) : array( $group );
}

/**
 * May this person add events? Subject Advisors and administrators.
 */
function sxp_planner_may_add( $user_id ) {
	return in_array( sxp_planner_group( $user_id ), array( 'admins', 'sas' ), true );
}

/**
 * May this person change or remove this event? An administrator any; a Subject Advisor the ones they added.
 */
function sxp_planner_may_change( $user_id, $event ) {
	if ( ! $event || ! empty( $event['auto'] ) ) {
		return false;
	}
	$group = sxp_planner_group( $user_id );
	return 'admins' === $group || ( 'sas' === $group && (int) $event['by'] === (int) $user_id );
}

/**
 * Does this person see this event?
 */
function sxp_planner_sees( $user_id, $event ) {
	$user_id = (int) $user_id;
	$group   = sxp_planner_group( $user_id );
	if ( '' === $group || ! $event ) {
		return false;
	}
	if ( ! empty( $event['auto'] ) || 'admins' === $group || 'all' === $event['for'] || in_array( $event['for'], sxp_planner_groups( $user_id ), true ) || (int) $event['by'] === $user_id || (int) $event['lead'] === $user_id ) {
		return true;
	}
	foreach ( $event['tasks'] as $task ) {
		if ( (int) $task['who'] === $user_id ) {
			return true;
		}
	}
	return false;
}

/**
 * Everyone on the team, for the lists of who is responsible and who a task is for: account number => name, by name.
 */
function sxp_planner_people() {
	static $people = null;
	if ( null !== $people ) {
		return $people;
	}
	$ids    = array_unique(
		array_merge(
			array_map( 'intval', (array) get_users( array( 'capability' => 'manage_options', 'fields' => 'ID' ) ) ),
			sxp_va_ids(),
			sxp_advisor_ids(),
			array_map( 'intval', (array) get_users( array( 'capability' => 'edit_tutor_course', 'fields' => 'ID' ) ) )
		)
	);
	$people = array();
	foreach ( $ids as $id ) {
		$user = get_userdata( $id );
		if ( $user && sxp_is_team( $user ) ) {
			$people[ $id ] = '' !== trim( (string) $user->display_name ) ? trim( (string) $user->display_name ) : 'Account ' . $id;
		}
	}
	uasort( $people, 'strcasecmp' );
	return $people;
}

/**
 * A person's name on the planner.
 */
function sxp_planner_name( $user_id ) {
	$people = sxp_planner_people();
	if ( isset( $people[ (int) $user_id ] ) ) {
		return $people[ (int) $user_id ];
	}
	$user = get_userdata( (int) $user_id );
	return $user && '' !== trim( (string) $user->display_name ) ? trim( (string) $user->display_name ) : 'Someone who has left';
}

/**
 * Is this a month, written like 2027-02?
 */
function sxp_planner_is_month( $month ) {
	return is_string( $month ) && 1 === preg_match( '/^(20\d\d)-(0[1-9]|1[0-2])$/', $month );
}

/**
 * A month some months on (or back).
 */
function sxp_planner_step( $month, $by ) {
	$at = DateTimeImmutable::createFromFormat( '!Y-m-d', $month . '-01' );
	return $at ? $at->modify( ( $by >= 0 ? '+' : '' ) . (int) $by . ' months' )->format( 'Y-m' ) : $month;
}

/**
 * A month's name with its year: February 2027.
 */
function sxp_planner_month_name( $month ) {
	$at = DateTimeImmutable::createFromFormat( '!Y-m-d', $month . '-01' );
	return $at ? $at->format( 'F Y' ) : '';
}

/**
 * A month's last day.
 */
function sxp_planner_last_day( $month ) {
	$at = DateTimeImmutable::createFromFormat( '!Y-m-d', $month . '-01' );
	return $at ? $at->format( 'Y-m-t' ) : $month . '-28';
}

/**
 * A day in words: Friday 12 February, with its year when that is not this year.
 */
function sxp_planner_long( $date ) {
	$at = DateTimeImmutable::createFromFormat( '!Y-m-d', (string) $date );
	if ( ! $at ) {
		return '';
	}
	return $at->format( 'l j F' ) . ( $at->format( 'Y' ) === sxp_now()->format( 'Y' ) ? '' : ' ' . $at->format( 'Y' ) );
}

/**
 * When an event is, in words: its day (or its first and last), and its times.
 */
function sxp_planner_when( $event ) {
	$days = '' !== $event['end'] && $event['end'] !== $event['date'] ? sxp_planner_long( $event['date'] ) . ' to ' . sxp_planner_long( $event['end'] ) : sxp_planner_long( $event['date'] );
	return $days . ( $event['allday'] || '' === $event['start'] ? '' : ', ' . $event['start'] . ( '' !== $event['finish'] ? ' to ' . $event['finish'] : '' ) );
}

/**
 * An event as the pages use it, from what was kept (anything out of shape is put right or left out).
 *
 * @param array $kept What the record holds.
 * @param int   $id   The record's number, or 0 for one that is not kept yet.
 * @return array id, auto (''), title, kind, date, end ('' for one day), allday, start, finish, place, link, desc, for,
 *               by, lead, links (each name, url), files, tasks (each id, what, who, due, done: the moment or 0),
 *               next (the number the next task gets), remind (days before, or '' for none; an event kept before
 *               reminders came counts as the day before), reminded (the day and reminder a reminder went for),
 *               series (shared by the events of one repeat, or '') and repeat (how that repeat goes).
 */
function sxp_planner_event( $kept, $id = 0 ) {
	$kept   = is_array( $kept ) ? $kept : array();
	$limits = sxp_planner_limits();
	$text   = function ( $key ) use ( $kept ) {
		return isset( $kept[ $key ] ) && is_string( $kept[ $key ] ) ? $kept[ $key ] : '';
	};
	$date   = sxp_is_date( $text( 'date' ) ) ? $text( 'date' ) : sxp_now()->format( 'Y-m-d' );
	$end    = sxp_is_date( $text( 'end' ) ) && $text( 'end' ) > $date ? $text( 'end' ) : '';
	$start  = sxp_is_time( $text( 'start' ) ) ? $text( 'start' ) : '';
	$allday = ! empty( $kept['allday'] ) || '' === $start;
	$links  = array();
	foreach ( (array) ( $kept['links'] ?? array() ) as $link ) {
		if ( is_array( $link ) && isset( $link['url'] ) && is_string( $link['url'] ) && '' !== $link['url'] && count( $links ) < $limits['links'] ) {
			$links[] = array(
				'name' => isset( $link['name'] ) && is_string( $link['name'] ) ? $link['name'] : '',
				'url'  => $link['url'],
			);
		}
	}
	$files = array();
	foreach ( (array) ( $kept['files'] ?? array() ) as $file ) {
		$file = sxp_file_named( $file );
		if ( $file && count( $files ) < $limits['files'] ) {
			$files[] = $file;
		}
	}
	$tasks = array();
	$next  = max( 1, (int) ( $kept['next'] ?? 1 ) );
	foreach ( (array) ( $kept['tasks'] ?? array() ) as $task ) {
		if ( is_array( $task ) && isset( $task['what'] ) && is_string( $task['what'] ) && '' !== $task['what'] && ! empty( $task['id'] ) && count( $tasks ) < $limits['tasks'] ) {
			$tasks[] = array(
				'id'   => (int) $task['id'],
				'what' => $task['what'],
				'who'  => (int) ( $task['who'] ?? 0 ),
				'due'  => isset( $task['due'] ) && sxp_is_date( $task['due'] ) ? $task['due'] : '',
				'done' => (int) ( $task['done'] ?? 0 ),
			);
			$next    = max( $next, (int) $task['id'] + 1 );
		}
	}
	$remind = array_key_exists( 'remind', $kept ) ? ( is_string( $kept['remind'] ) && isset( sxp_planner_reminders()[ $kept['remind'] ] ) ? $kept['remind'] : '' ) : '1';
	$series = 1 === preg_match( '/^[A-Za-z0-9-]{1,40}$/', $text( 'series' ) ) ? $text( 'series' ) : '';
	return array(
		'id'       => (int) $id,
		'auto'     => '',
		'remind'   => $remind,
		'reminded' => $text( 'reminded' ),
		'series'   => $series,
		'repeat'   => '' !== $series && '' !== sxp_planner_repeat_says( $text( 'repeat' ) ) ? $text( 'repeat' ) : '',
		'title'  => $text( 'title' ),
		'kind'   => isset( sxp_planner_kinds()[ $text( 'kind' ) ] ) ? $text( 'kind' ) : 'other',
		'date'   => $date,
		'end'    => $end,
		'allday' => $allday,
		'start'  => $allday ? '' : $start,
		'finish' => ! $allday && sxp_is_time( $text( 'finish' ) ) ? $text( 'finish' ) : '',
		'place'  => $text( 'place' ),
		'link'   => $text( 'link' ),
		'desc'   => $text( 'desc' ),
		'for'    => isset( sxp_planner_for()[ $text( 'for' ) ] ) ? $text( 'for' ) : 'all',
		'by'     => (int) ( $kept['by'] ?? 0 ),
		'lead'   => (int) ( $kept['lead'] ?? 0 ),
		'links'  => $links,
		'files'  => $files,
		'tasks'  => $tasks,
		'next'   => $next,
	);
}

/**
 * One event by its record's number, or null.
 */
function sxp_planner_get( $id ) {
	$id = (int) $id;
	if ( $id < 1 || sxp_planner_type() !== get_post_type( $id ) ) {
		return null;
	}
	$post = get_post( $id );
	if ( ! $post || 'publish' !== $post->post_status ) {
		return null;
	}
	return sxp_planner_event( get_post_meta( $id, '_sxp_event', true ), $id );
}

/**
 * Keeps an event: a new record, or the one it has. Beside the event itself the record notes the month it starts in,
 * whether it runs over more than one day, whether a task in it is still open, the day its reminder is due (while
 * that has not gone) and the repeat it belongs to, so that the pages and the reminders find it quickly.
 *
 * @param array $event From sxp_planner_event(), changed.
 * @return int The record's number, or 0 when it could not be kept.
 */
function sxp_planner_keep( $event ) {
	$id = (int) $event['id'];
	if ( ! $id ) {
		$id = wp_insert_post(
			wp_slash(
				array(
					'post_type'   => sxp_planner_type(),
					'post_status' => 'publish',
					'post_title'  => $event['title'],
					'post_author' => (int) $event['by'],
				)
			),
			true
		);
		if ( is_wp_error( $id ) || ! $id ) {
			return 0;
		}
		$id = (int) $id;
	} else {
		wp_update_post(
			wp_slash(
				array(
					'ID'         => $id,
					'post_title' => $event['title'],
				)
			)
		);
	}
	$open = false;
	foreach ( $event['tasks'] as $task ) {
		$open = $open || ! $task['done'];
	}
	$keep = $event;
	unset( $keep['id'], $keep['auto'] );
	update_post_meta( $id, '_sxp_event', wp_slash( $keep ) );
	update_post_meta( $id, '_sxp_event_month', wp_slash( substr( $event['date'], 0, 7 ) ) );
	if ( '' !== $event['end'] ) {
		update_post_meta( $id, '_sxp_event_long', '1' );
	} else {
		delete_post_meta( $id, '_sxp_event_long' );
	}
	if ( $open ) {
		update_post_meta( $id, '_sxp_event_open', '1' );
	} else {
		delete_post_meta( $id, '_sxp_event_open' );
	}
	$due = sxp_planner_remind_day( $event );
	if ( '' !== $due && $event['reminded'] !== sxp_planner_remind_mark( $event ) ) {
		update_post_meta( $id, '_sxp_event_remind', wp_slash( $due ) );
	} else {
		delete_post_meta( $id, '_sxp_event_remind' );
	}
	if ( '' !== $event['series'] ) {
		update_post_meta( $id, '_sxp_event_series', wp_slash( $event['series'] ) );
	} else {
		delete_post_meta( $id, '_sxp_event_series' );
	}
	return $id;
}

/**
 * The day an event's reminder goes, or '' when it has none.
 */
function sxp_planner_remind_day( $event ) {
	return '' === $event['remind'] ? '' : sxp_planner_add_days( $event['date'], -(int) $event['remind'] );
}

/**
 * What an event notes when its reminder has gone: the day and the reminder it went for. A new day or another
 * reminder makes it due again.
 */
function sxp_planner_remind_mark( $event ) {
	return $event['date'] . ':' . $event['remind'];
}

/**
 * An event that is added, moved or given another reminder on the day that reminder would go, or later, gets none:
 * the reminder goes in the morning of its own day only. Anything else about an event leaves its reminder as it is.
 *
 * @param array      $event The event as it will be kept.
 * @param array|null $old   The event as it was, or null for a new one.
 */
function sxp_planner_remind_settle( $event, $old ) {
	if ( '' === $event['remind'] || ( $old && sxp_planner_remind_mark( $old ) === sxp_planner_remind_mark( $event ) ) ) {
		return $event;
	}
	if ( sxp_planner_remind_day( $event ) <= sxp_now()->format( 'Y-m-d' ) ) {
		$event['reminded'] = sxp_planner_remind_mark( $event );
	}
	return $event;
}

/**
 * The events of one repeat, in order.
 *
 * @return array[] From sxp_planner_event().
 */
function sxp_planner_series( $series ) {
	if ( '' === (string) $series ) {
		return array();
	}
	$list = array_values( sxp_planner_marked( '_sxp_event_series', array( (string) $series ) ) );
	usort( $list, 'sxp_planner_order' );
	return $list;
}

/**
 * An event some days on (or back): its last day and its tasks' days go with it.
 */
function sxp_planner_shift( $event, $by ) {
	$event['date'] = sxp_planner_add_days( $event['date'], $by );
	if ( '' !== $event['end'] ) {
		$event['end'] = sxp_planner_add_days( $event['end'], $by );
	}
	foreach ( $event['tasks'] as $n => $task ) {
		if ( '' !== $task['due'] ) {
			$event['tasks'][ $n ]['due'] = sxp_planner_add_days( $task['due'], $by );
		}
	}
	return $event;
}

/**
 * The people an event is for: everyone on the team, or one group of it. Account numbers, by name.
 */
function sxp_planner_audience( $event ) {
	$ids = array();
	foreach ( array_keys( sxp_planner_people() ) as $id ) {
		if ( 'all' === $event['for'] || in_array( $event['for'], sxp_planner_groups( $id ), true ) ) {
			$ids[] = (int) $id;
		}
	}
	return $ids;
}

/**
 * The kept events that one note marks: those starting in some months, those of more than one day, those with an open task.
 *
 * @param string   $key    The note's name.
 * @param string[] $values What it may hold.
 * @return array[] From sxp_planner_event(), by record number.
 */
function sxp_planner_marked( $key, $values ) {
	$found = get_posts(
		array(
			'post_type'        => sxp_planner_type(),
			'post_status'      => 'publish',
			'posts_per_page'   => 1000,
			'orderby'          => 'ID',
			'order'            => 'ASC',
			'fields'           => 'ids',
			'no_found_rows'    => true,
			'suppress_filters' => true,
			'meta_query'       => array( // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_query -- the events of the months on show, asked once a page.
				array(
					'key'     => $key,
					'value'   => array_values( $values ),
					'compare' => 'IN',
				),
			),
		)
	);
	$events = array();
	foreach ( $found as $id ) {
		$events[ (int) $id ] = sxp_planner_event( get_post_meta( (int) $id, '_sxp_event', true ), (int) $id );
	}
	return $events;
}

/**
 * Does an event fall, in whole or in part, between two days?
 */
function sxp_planner_in_range( $event, $from, $to ) {
	return ( '' !== $event['end'] ? $event['end'] : $event['date'] ) >= $from && $event['date'] <= $to;
}

/**
 * What shows by itself between two days: the day the task logs are due (the 3rd of each month, for the month before)
 * and the school breaks from the timetable's dates.
 *
 * @param string $from  A day.
 * @param string $to    A day.
 * @param bool   $admin For an administrator, who has everyone's task logs.
 * @return array[] Events, each with auto ('due' or 'break') and an id in words (due-2027-02, break-0).
 */
function sxp_planner_auto( $from, $to, $admin ) {
	$blank = sxp_planner_event( array() );
	$out   = array();
	for ( $month = substr( $from, 0, 7 ), $n = 0; $month <= substr( $to, 0, 7 ) && $n < 60; $month = sxp_planner_step( $month, 1 ), $n++ ) {
		$day = $month . '-03';
		if ( $day >= $from && $day <= $to ) {
			$before = sxp_planner_month_name( sxp_planner_step( $month, -1 ) );
			$out[]  = array(
				'id'     => 'due-' . $month,
				'auto'   => 'due',
				'kind'   => 'deadline',
				'title'  => ( $admin ? 'Task Logs Due For ' : 'Task Log Due For ' ) . $before,
				'date'   => $day,
				'allday' => true,
				'desc'   => $admin ? 'The last day for tutors and Subject Advisors to submit the month\'s task log and invoice.' : 'The last day to submit the month\'s task log and invoice.',
			) + $blank;
		}
	}
	foreach ( array_values( (array) sxp_timetable()['breaks'] ) as $place => $break ) {
		if ( $break['to'] >= $from && $break['from'] <= $to ) {
			$out[] = array(
				'id'     => 'break-' . $place,
				'auto'   => 'break',
				'kind'   => 'break',
				'title'  => 'School Break',
				'date'   => $break['from'],
				'end'    => $break['to'] > $break['from'] ? $break['to'] : '',
				'allday' => true,
				'desc'   => 'No live lessons from ' . sxp_planner_long( $break['from'] ) . ' to ' . sxp_planner_long( $break['to'] ) . '.',
			) + $blank;
		}
	}
	return $out;
}

/**
 * The order events are listed in: by day, then by the time they start (all day first), then by number.
 */
function sxp_planner_order( $a, $b ) {
	return strcmp( $a['date'], $b['date'] ) ?: strcmp( $a['start'], $b['start'] ) ?: strcmp( (string) $a['id'], (string) $b['id'] );
}

/**
 * Everything a person sees between two days, in order: the kept events that are theirs to see, and what shows by itself.
 */
function sxp_planner_list( $user_id, $from, $to ) {
	$months = array();
	for ( $month = substr( $from, 0, 7 ), $n = 0; $month <= substr( $to, 0, 7 ) && $n < 60; $month = sxp_planner_step( $month, 1 ), $n++ ) {
		$months[] = $month;
	}
	$found = sxp_planner_marked( '_sxp_event_month', $months ) + sxp_planner_marked( '_sxp_event_long', array( '1' ) );
	$list  = array();
	foreach ( $found as $event ) {
		if ( sxp_planner_in_range( $event, $from, $to ) && sxp_planner_sees( $user_id, $event ) ) {
			$list[] = $event;
		}
	}
	$list = array_merge( $list, sxp_planner_auto( $from, $to, user_can( (int) $user_id, 'sxp_office' ) ) );
	usort( $list, 'sxp_planner_order' );
	return $list;
}

/**
 * One event as a person asks for it by its id (a record's number, due-2027-02 or break-0), or null when it is not
 * theirs to see or not there.
 */
function sxp_planner_find( $user_id, $id ) {
	$id = (string) $id;
	if ( 1 === preg_match( '/^due-(20\d\d-(0[1-9]|1[0-2]))$/', $id, $part ) ) {
		$found = sxp_planner_auto( $part[1] . '-03', $part[1] . '-03', user_can( (int) $user_id, 'sxp_office' ) );
	} elseif ( 1 === preg_match( '/^break-(\d{1,2})$/', $id ) ) {
		$found = sxp_planner_auto( '2000-01-01', '2099-12-31', false );
	} else {
		$event = ctype_digit( $id ) ? sxp_planner_get( (int) $id ) : null;
		return $event && sxp_planner_sees( $user_id, $event ) ? $event : null;
	}
	foreach ( $found as $event ) {
		if ( $event['id'] === $id && '' !== sxp_planner_group( $user_id ) ) {
			return $event;
		}
	}
	return null;
}

/**
 * The tasks given to a person that are not done, the soonest first.
 *
 * @return array[] Each: event (from sxp_planner_event()) and task.
 */
function sxp_planner_my_tasks( $user_id ) {
	$user_id = (int) $user_id;
	$mine    = array();
	foreach ( sxp_planner_marked( '_sxp_event_open', array( '1' ) ) as $event ) {
		if ( ! sxp_planner_sees( $user_id, $event ) ) {
			continue;
		}
		foreach ( $event['tasks'] as $task ) {
			if ( $task['who'] === $user_id && ! $task['done'] ) {
				$mine[] = array(
					'event' => $event,
					'task'  => $task,
				);
			}
		}
	}
	usort(
		$mine,
		function ( $a, $b ) {
			return strcmp( '' !== $a['task']['due'] ? $a['task']['due'] : $a['event']['date'], '' !== $b['task']['due'] ? $b['task']['due'] : $b['event']['date'] ) ?: sxp_planner_order( $a['event'], $b['event'] ) ?: ( $a['task']['id'] <=> $b['task']['id'] );
		}
	);
	return $mine;
}

/**
 * What the page is showing, from its address: view (month, 3, year or custom), at (the first month of a month or of
 * 3 months, or the year's January), from and to (a custom view's months) and off (the kinds that are hidden).
 *
 * @return array kind, at, from, to, off, and what they come to: a and b (the first and the last month on show).
 */
function sxp_planner_view() {
	$here   = sxp_now()->format( 'Y-m' );
	$limits = sxp_planner_limits();
	$kind   = in_array( sxp_asked( 'view' ), array( '3', 'year', 'custom' ), true ) ? sxp_asked( 'view' ) : 'month';
	$at     = sxp_planner_is_month( sxp_asked( 'at' ) ) ? sxp_asked( 'at' ) : $here;
	$from   = sxp_planner_is_month( sxp_asked( 'from' ) ) ? sxp_asked( 'from' ) : $here;
	$to     = sxp_planner_is_month( sxp_asked( 'to' ) ) ? sxp_asked( 'to' ) : sxp_planner_step( $from, 5 );
	if ( $to < $from ) {
		list( $from, $to ) = array( $to, $from );
	}
	if ( sxp_planner_step( $from, $limits['months'] - 1 ) < $to ) {
		$to = sxp_planner_step( $from, $limits['months'] - 1 );
	}
	if ( 'year' === $kind ) {
		$at = substr( $at, 0, 4 ) . '-01';
	}
	$off = array_values( array_intersect( array_merge( array_keys( sxp_planner_kinds() ), array( 'break' ) ), explode( ',', sxp_asked( 'off' ) ) ) );
	$a   = 'custom' === $kind ? $from : $at;
	$b   = 'custom' === $kind ? $to : ( 'month' === $kind ? $at : ( '3' === $kind ? sxp_planner_step( $at, 2 ) : substr( $at, 0, 4 ) . '-12' ) );
	return compact( 'kind', 'at', 'from', 'to', 'off', 'a', 'b' );
}

/**
 * The page's address for a view, with whatever else is asked for (an event, a day, a form).
 *
 * @param array $view From sxp_planner_view(), perhaps changed.
 * @param array $more Further values for the address.
 */
function sxp_planner_url( $view, $more = array() ) {
	$here = sxp_now()->format( 'Y-m' );
	$args = array();
	if ( 'month' !== $view['kind'] ) {
		$args['view'] = $view['kind'];
	}
	if ( 'custom' === $view['kind'] ) {
		$args['from'] = $view['from'];
		$args['to']   = $view['to'];
	} elseif ( 'year' === $view['kind'] ? substr( $view['at'], 0, 4 ) !== substr( $here, 0, 4 ) : $view['at'] !== $here ) {
		$args['at'] = $view['at'];
	}
	if ( $view['off'] ) {
		$args['off'] = implode( ',', $view['off'] );
	}
	return sxp_page_url( 'planner', $args + $more );
}

/**
 * An event as a calendar file, for a phone's or a laptop's own calendar.
 */
function sxp_planner_ics( $event ) {
	$text  = function ( $line ) {
		return str_replace( array( '\\', ',', ';', "\r\n", "\n" ), array( '\\\\', '\\,', '\\;', '\\n', '\\n' ), (string) $line );
	};
	$plain = function ( $day ) {
		return str_replace( '-', '', $day );
	};
	$last  = '' !== $event['end'] ? $event['end'] : $event['date'];
	$timed = ! $event['allday'] && '' !== $event['start'];
	$after = DateTimeImmutable::createFromFormat( '!Y-m-d', $last )->modify( '+1 day' )->format( 'Ymd' );
	$lines = array(
		'BEGIN:VCALENDAR',
		'VERSION:2.0',
		'PRODID:-//ScienceXperts eTutoring//Year Planner//EN',
		'BEGIN:VEVENT',
		'UID:planner-' . $event['id'] . '@sciencexperts.co.za',
		'DTSTAMP:' . gmdate( 'Ymd\THis\Z', sxp_now()->getTimestamp() ),
		$timed ? 'DTSTART;TZID=Africa/Johannesburg:' . $plain( $event['date'] ) . 'T' . str_replace( ':', '', $event['start'] ) . '00' : 'DTSTART;VALUE=DATE:' . $plain( $event['date'] ),
		$timed ? 'DTEND;TZID=Africa/Johannesburg:' . $plain( $last ) . 'T' . str_replace( ':', '', '' !== $event['finish'] ? $event['finish'] : $event['start'] ) . '00' : 'DTEND;VALUE=DATE:' . $after,
		'SUMMARY:' . $text( $event['title'] ),
	);
	if ( '' !== $event['place'] ) {
		$lines[] = 'LOCATION:' . $text( $event['place'] );
	}
	if ( '' !== $event['desc'] || '' !== $event['link'] ) {
		$lines[] = 'DESCRIPTION:' . $text( implode( "\n", array_filter( array( $event['desc'], $event['link'] ) ) ) );
	}
	if ( '' !== $event['link'] ) {
		$lines[] = 'URL:' . $event['link'];
	}
	$lines[] = 'END:VEVENT';
	$lines[] = 'END:VCALENDAR';
	return implode( "\r\n", $lines ) . "\r\n";
}

/**
 * What came of the event's form, for the page to show: errors (box => line; 'form' for the whole form) and values
 * (what was typed, so it is not lost).
 */
function sxp_planner_try( $set = null ) {
	static $try = array(
		'errors' => array(),
		'values' => null,
	);
	if ( is_array( $set ) ) {
		$try = $set + array(
			'errors' => array(),
			'values' => null,
		);
	}
	return $try;
}

/**
 * The lines the form shows when something is not right.
 */
function sxp_planner_words( $which ) {
	$limits = sxp_planner_limits();
	$lines  = array(
		'title'     => 'Give the event a title.',
		'title_len' => 'Keep the title under ' . $limits['title'] . ' characters.',
		'kind'      => 'Choose the kind of event.',
		'for'       => 'Choose who it is for.',
		'date'      => 'Choose the date.',
		'end'       => 'Choose a day on or after the date.',
		'end_far'   => 'An event can run for up to a year.',
		'start'     => 'Enter the time it starts, or tick All day.',
		'finish'    => 'Enter a time after it starts.',
		'place'     => 'Keep the place under ' . $limits['place'] . ' characters.',
		'link'      => 'Enter a link that starts with https://',
		'desc'      => 'Keep the description under ' . $limits['desc'] . ' characters.',
		'lead'      => 'Choose someone on the team.',
		'links'     => 'Each link needs an address that starts with https://',
		'files'     => 'Add up to ' . $limits['files'] . ' files.',
		'tasks'     => 'Choose who does each task.',
		'tasks_due' => 'Check the dates of the tasks.',
		'tasks_len' => 'Keep each task under ' . $limits['task'] . ' characters.',
		'until'     => 'Choose the last day it repeats, after the date.',
		'remind'    => 'Choose when the reminder goes.',
		'tell'      => 'Too many of these emails went out in the last hour. Untick this, or try again in an hour.',
		'again'     => 'Something went wrong while sending the form. Please try again.',
		'often'     => 'Too many changes were saved from this connection. Please try again in an hour.',
		'keep'      => 'We could not save this just now. Please try again in a few minutes.',
		'gone'      => 'That event is no longer there.',
	);
	return $lines[ $which ] ?? '';
}

/**
 * A link as it is kept, or '' when it is not an https address.
 */
function sxp_planner_link( $typed ) {
	$typed = trim( (string) $typed );
	if ( '' === $typed || strlen( $typed ) > sxp_planner_limits()['link'] || 1 !== preg_match( '#^https://[^\s/?\#.]+\.[^\s]+$#', $typed ) ) {
		return '';
	}
	return (string) esc_url_raw( $typed, array( 'https' ) );
}

/**
 * A link as it was typed into the form: a box by its name, or one of a list of boxes that share a name. A link is
 * not read as plain text, which would take the percent signs out of a Teams address.
 *
 * @param string   $name  The box's name.
 * @param int|null $place For a list: which one, from 0.
 */
function sxp_planner_posted_link( $name, $place = null ) {
	// phpcs:disable WordPress.Security.NonceVerification, WordPress.Security.ValidatedSanitizedInput -- the form's code is checked by sxp_planner_handle(); cleaned here, and kept only through sxp_planner_link().
	$value = $_POST[ $name ] ?? '';
	if ( null !== $place ) {
		$value = is_array( $value ) ? ( $value[ $place ] ?? '' ) : '';
	}
	// phpcs:enable
	return is_string( $value ) ? trim( (string) preg_replace( '/[\x00-\x1f\x7f]+/', '', wp_unslash( $value ) ) ) : '';
}

/**
 * The days a repeated event falls on, the first included: every week, every 2 weeks, or every month on the same
 * day of the month (a month without that day is passed over), up to a last day.
 *
 * @return string[] Days, at most sxp_planner_limits()['copies'].
 */
function sxp_planner_repeat_days( $date, $repeat, $until ) {
	$days = array( $date );
	$most = sxp_planner_limits()['copies'];
	$from = DateTimeImmutable::createFromFormat( '!Y-m-d', $date );
	if ( ! $from || ! isset( sxp_planner_repeats()[ $repeat ] ) || '' === $repeat ) {
		return $days;
	}
	for ( $i = 1; $i <= 60 && count( $days ) < $most; $i++ ) {
		if ( 'month' === $repeat ) {
			$month = $from->modify( 'first day of this month' )->modify( '+' . $i . ' months' );
			if ( $month->format( 'Y-m' ) > substr( $until, 0, 7 ) ) {
				break;
			}
			$day = $month->format( 'Y-m' ) . '-' . $from->format( 'd' );
			if ( sxp_is_date( $day ) && $day <= $until ) {
				$days[] = $day;
			}
			continue;
		}
		$day = $from->modify( '+' . ( $i * ( 'two' === $repeat ? 14 : 7 ) ) . ' days' )->format( 'Y-m-d' );
		if ( $day > $until ) {
			break;
		}
		$days[] = $day;
	}
	return $days;
}

/**
 * The one-time code an event's form carries.
 */
function sxp_planner_code( $user_id, $event_id ) {
	return wp_create_nonce( 'sxp_planner_' . (int) $user_id . '_' . $event_id );
}

/**
 * Looks after everything the planner's page is asked: a calendar file, an event's file, and its forms (an event
 * added or changed, an event removed, a task ticked).
 */
function sxp_planner_handle() {
	if ( ! is_page( 'planner' ) || ! is_user_logged_in() ) {
		return;
	}
	$me = get_current_user_id();
	if ( '' === sxp_planner_group( $me ) ) {
		return;
	}
	$view = sxp_planner_view();

	// Add To Calendar: the event as a calendar file.
	if ( '' !== sxp_asked( 'ics' ) ) {
		$event = ctype_digit( sxp_asked( 'ics' ) ) ? sxp_planner_find( $me, sxp_asked( 'ics' ) ) : null;
		if ( ! $event ) {
			wp_die( 'This event is no longer on the planner.', '', array( 'response' => 404 ) );
		}
		$file = sxp_planner_ics( $event );
		nocache_headers();
		header( 'Content-Type: text/calendar; charset=utf-8' );
		header( 'Content-Length: ' . strlen( $file ) );
		header( 'Content-Disposition: attachment; filename="ScienceXperts-' . ( trim( preg_replace( '/[^A-Za-z0-9]+/', '-', $event['title'] ), '-' ) ?: 'event' ) . '.ics"' );
		header( 'X-Content-Type-Options: nosniff' );
		header( 'X-Robots-Tag: noindex' );
		echo $file; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- the calendar file itself, sent as a file.
		exit;
	}

	// One of an event's files: only for those who see the event.
	if ( '' !== sxp_asked( 'file' ) ) {
		$found = null;
		if ( 1 === preg_match( '/^(\d{1,10})-(\d)$/', sxp_asked( 'file' ), $part ) ) {
			$event = sxp_planner_find( $me, $part[1] );
			$found = $event ? ( $event['files'][ (int) $part[2] - 1 ] ?? null ) : null;
		}
		if ( ! $found ) {
			wp_die( 'This file is no longer on the site.', '', array( 'response' => 404 ) );
		}
		sxp_file_send( $found, sxp_planner_folder(), sanitize_title( $found['name'] ) ?: 'file', sxp_planner_file_kinds() );
	}

	// The year's words for its PDF, asked for by the button's script.
	if ( '' !== sxp_asked( 'pdf' ) ) {
		nocache_headers();
		if ( 1 !== preg_match( '/^20[2-9]\d$/', sxp_asked( 'year' ) ) || ! wp_verify_nonce( sxp_asked( 'pdf' ), 'sxp_planner_pdf_' . $me ) ) {
			wp_send_json( array( 'ok' => false ) );
		}
		wp_send_json(
			array(
				'ok'   => true,
				'data' => sxp_planner_pdf( $me, sxp_asked( 'year' ), $view['off'] ),
			)
		);
	}

	$form = sxp_posted( 'sxp_planner' );
	if ( ! sxp_is_post() || ! in_array( $form, array( 'save', 'remove', 'tick', 'move' ), true ) ) {
		return;
	}
	$asked = sxp_posted( 'event' );

	// An event is dragged to another day: it moves by as many days as it was dragged.
	if ( 'move' === $form ) {
		$event = ctype_digit( $asked ) ? sxp_planner_find( $me, $asked ) : null;
		$from  = sxp_posted( 'from' );
		$to    = sxp_posted( 'to' );
		if ( ! $event || ! sxp_planner_may_change( $me, $event ) || ! sxp_is_date( $from ) || ! sxp_is_date( $to ) || ! wp_verify_nonce( sxp_posted( 'code' ), 'sxp_planner_move_' . $me ) ) {
			return;
		}
		// The day it was picked up on is one of the event's own, and the drag stays within what a month's page shows.
		$by = sxp_planner_days_between( $from, $to );
		if ( $from < $event['date'] || $from > ( '' !== $event['end'] ? $event['end'] : $event['date'] ) || 0 === $by || abs( $by ) > 45 ) {
			return;
		}
		$moved = sxp_planner_shift( $event, $by );
		if ( $moved['date'] < '2020-01-01' || $moved['date'] > '2099-12-31' || ! sxp_within_limit( 'planner-' . $me, 240 ) ) {
			return;
		}
		if ( ! sxp_planner_keep( sxp_planner_remind_settle( $moved, $event ) ) ) {
			return;
		}
		nocache_headers();
		wp_safe_redirect( sxp_planner_url( $view, array( 'did' => 'moved', 'moved' => $moved['date'] ) ) );
		exit;
	}

	// A task is ticked, or its tick is taken off: by the person it was given to, or by whoever may change the event.
	if ( 'tick' === $form ) {
		$event = ctype_digit( $asked ) ? sxp_planner_find( $me, $asked ) : null;
		$place = null;
		foreach ( $event ? $event['tasks'] : array() as $n => $task ) {
			if ( $task['id'] === (int) sxp_posted( 'task' ) ) {
				$place = $n;
			}
		}
		if ( null === $place || ! wp_verify_nonce( sxp_posted( 'code' ), 'sxp_planner_tick_' . $me . '_' . $asked ) || ( $event['tasks'][ $place ]['who'] !== $me && ! sxp_planner_may_change( $me, $event ) ) || ! sxp_within_limit( 'planner-' . $me, 240 ) ) {
			return;
		}
		$done                             = ! $event['tasks'][ $place ]['done'];
		$event['tasks'][ $place ]['done'] = $done ? sxp_now()->getTimestamp() : 0;
		if ( ! sxp_planner_keep( $event ) ) {
			return;
		}
		nocache_headers();
		wp_safe_redirect( sxp_planner_url( $view, ( 'sheet' === sxp_posted( 'on' ) ? array( 'event' => $asked ) : array() ) + array( 'did' => $done ? 'ticked' : 'unticked' ) ) );
		exit;
	}

	$new   = 'new' === $asked;
	$event = $new ? null : ( ctype_digit( $asked ) ? sxp_planner_find( $me, $asked ) : null );
	if ( $new ? ! sxp_planner_may_add( $me ) : ( ! $event || ! sxp_planner_may_change( $me, $event ) ) ) {
		return;
	}

	// The whole repeat, when the form says so: the other events of it that this person may change.
	$rest = array();
	if ( ! $new && 'all' === sxp_posted( 'scope' ) ) {
		foreach ( sxp_planner_series( $event['series'] ) as $one ) {
			if ( $one['id'] !== $event['id'] && sxp_planner_may_change( $me, $one ) ) {
				$rest[] = $one;
			}
		}
	}

	// An event is removed, with its files; or every event of its repeat.
	if ( 'remove' === $form ) {
		if ( $new || ! wp_verify_nonce( sxp_posted( 'code' ), 'sxp_planner_' . $me . '_' . $asked ) || ! sxp_within_limit( 'planner-' . $me, 240 ) ) {
			return;
		}
		foreach ( array_merge( array( $event ), $rest ) as $gone ) {
			wp_delete_post( (int) $gone['id'], true );
			sxp_file_remove( $gone['files'], sxp_planner_folder() );
		}
		nocache_headers();
		wp_safe_redirect( sxp_planner_url( $view, array( 'did' => 'removed' ) + ( $rest ? array( 'n' => (string) ( 1 + count( $rest ) ) ) : array() ) ) );
		exit;
	}

	// ----- An event is added or changed -----
	$limits = sxp_planner_limits();
	$people = sxp_planner_people();
	$names  = array_pad( sxp_posted_list( 'link_name' ), $limits['links'], '' );
	$t_ids  = array_pad( sxp_posted_list( 'task_id' ), $limits['tasks'], '' );
	$t_what = array_pad( sxp_posted_list( 'task_what' ), $limits['tasks'], '' );
	$t_who  = array_pad( sxp_posted_list( 'task_who' ), $limits['tasks'], '' );
	$t_due  = array_pad( sxp_posted_list( 'task_due' ), $limits['tasks'], '' );
	$values = array(
		'title'  => sxp_posted( 'title' ),
		'kind'   => sxp_posted( 'kind' ),
		'for'    => sxp_posted( 'for' ),
		'date'   => sxp_posted( 'date' ),
		'end'    => sxp_posted( 'end' ),
		'allday' => '' !== sxp_posted( 'allday' ),
		'start'  => sxp_posted( 'start' ),
		'finish' => sxp_posted( 'finish' ),
		'place'  => sxp_posted( 'place' ),
		'link'   => sxp_planner_posted_link( 'link' ),
		'desc'   => sxp_posted( 'desc', 'message' ),
		'lead'   => sxp_posted( 'lead' ),
		'remind' => sxp_posted( 'remind' ),
		'links'  => array(),
		'tasks'  => array(),
		'keep'   => sxp_posted_list( 'keep' ),
		'repeat' => sxp_posted( 'repeat' ),
		'until'  => sxp_posted( 'until' ),
		'tell'   => '' !== sxp_posted( 'tell' ),
		'scope'  => 'all' === sxp_posted( 'scope' ) ? 'all' : 'one',
	);
	for ( $i = 0; $i < $limits['links']; $i++ ) {
		$url = sxp_planner_posted_link( 'link_url', $i );
		if ( '' !== trim( $names[ $i ] ) || '' !== $url ) {
			$values['links'][] = array(
				'name' => trim( $names[ $i ] ),
				'url'  => $url,
			);
		}
	}
	for ( $i = 0; $i < $limits['tasks']; $i++ ) {
		if ( '' !== trim( $t_what[ $i ] ) ) {
			$values['tasks'][] = array(
				'id'   => (int) $t_ids[ $i ],
				'what' => trim( $t_what[ $i ] ),
				'who'  => (int) $t_who[ $i ],
				'due'  => $t_due[ $i ],
			);
		}
	}
	$fail = function ( $errors ) use ( $values ) {
		sxp_planner_try(
			array(
				'errors' => $errors,
				'values' => $values,
			)
		);
	};
	if ( ! wp_verify_nonce( sxp_posted( 'code' ), 'sxp_planner_' . $me . '_' . $asked ) ) {
		$fail( array( 'form' => sxp_planner_words( 'again' ) ) );
		return;
	}
	$errors = array();
	if ( '' === $values['title'] ) {
		$errors['title'] = sxp_planner_words( 'title' );
	} elseif ( sxp_plan_len( $values['title'] ) > $limits['title'] ) {
		$errors['title'] = sxp_planner_words( 'title_len' );
	}
	if ( ! isset( sxp_planner_kinds()[ $values['kind'] ] ) ) {
		$errors['kind'] = sxp_planner_words( 'kind' );
	}
	if ( ! isset( sxp_planner_for()[ $values['for'] ] ) ) {
		$errors['for'] = sxp_planner_words( 'for' );
	}
	$dated = sxp_is_date( $values['date'] ) && $values['date'] >= '2020-01-01' && $values['date'] <= '2099-12-31';
	if ( ! $dated ) {
		$errors['date'] = sxp_planner_words( 'date' );
	}
	$end = '';
	if ( '' !== $values['end'] && $dated ) {
		if ( ! sxp_is_date( $values['end'] ) || $values['end'] < $values['date'] ) {
			$errors['end'] = sxp_planner_words( 'end' );
		} elseif ( $values['end'] > DateTimeImmutable::createFromFormat( '!Y-m-d', $values['date'] )->modify( '+1 year' )->format( 'Y-m-d' ) ) {
			$errors['end'] = sxp_planner_words( 'end_far' );
		} elseif ( $values['end'] > $values['date'] ) {
			$end = $values['end'];
		}
	}
	if ( ! $values['allday'] ) {
		if ( ! sxp_is_time( $values['start'] ) ) {
			$errors['start'] = sxp_planner_words( 'start' );
		} elseif ( '' !== $values['finish'] && ( ! sxp_is_time( $values['finish'] ) || ( '' === $end && $values['finish'] <= $values['start'] ) ) ) {
			$errors['finish'] = sxp_planner_words( 'finish' );
		}
	}
	if ( sxp_plan_len( $values['place'] ) > $limits['place'] ) {
		$errors['place'] = sxp_planner_words( 'place' );
	}
	$link = sxp_planner_link( $values['link'] );
	if ( '' !== $values['link'] && '' === $link ) {
		$errors['link'] = sxp_planner_words( 'link' );
	}
	if ( sxp_plan_len( $values['desc'] ) > $limits['desc'] ) {
		$errors['desc'] = sxp_planner_words( 'desc' );
	}
	$lead = (int) $values['lead'];
	if ( $lead && ! isset( $people[ $lead ] ) && ( ! $event || $lead !== $event['lead'] ) ) {
		$errors['lead'] = sxp_planner_words( 'lead' );
	}
	if ( ! isset( sxp_planner_reminders()[ $values['remind'] ] ) ) {
		$errors['remind'] = sxp_planner_words( 'remind' );
	}
	$links = array();
	foreach ( $values['links'] as $one ) {
		$url = sxp_planner_link( $one['url'] );
		if ( '' === $url ) {
			$errors['links'] = sxp_planner_words( 'links' );
		}
		$links[] = array(
			'name' => function_exists( 'mb_substr' ) ? mb_substr( $one['name'], 0, $limits['name'] ) : substr( $one['name'], 0, $limits['name'] ),
			'url'  => $url,
		);
	}
	// The files that stay are the ones the form still names; the rest of the event's files go.
	$stay = array();
	$drop = array();
	foreach ( $event ? $event['files'] : array() as $file ) {
		if ( in_array( $file['file'], $values['keep'], true ) ) {
			$stay[] = $file;
		} else {
			$drop[] = $file;
		}
	}
	if ( count( $stay ) + count( sxp_upload_list( 'files' ) ) > $limits['files'] ) {
		$errors['files'] = sxp_planner_words( 'files' );
	}
	// A task keeps its tick while it stays the same person's; given to someone else, it is open again.
	$had   = array();
	$next  = $event ? (int) $event['next'] : 1;
	$tasks = array();
	$told  = array();
	foreach ( $event ? $event['tasks'] : array() as $task ) {
		$had[ $task['id'] ] = $task;
	}
	foreach ( $values['tasks'] as $one ) {
		$old = $one['id'] && isset( $had[ $one['id'] ] ) ? $had[ $one['id'] ] : null;
		if ( sxp_plan_len( $one['what'] ) > $limits['task'] ) {
			$errors['tasks'] = sxp_planner_words( 'tasks_len' );
		} elseif ( ! isset( $people[ $one['who'] ] ) && ( ! $old || $old['who'] !== $one['who'] ) ) {
			$errors['tasks'] = sxp_planner_words( 'tasks' );
		} elseif ( '' !== $one['due'] && ! sxp_is_date( $one['due'] ) ) {
			$errors['tasks'] = sxp_planner_words( 'tasks_due' );
		}
		$task = array(
			'id'   => $old ? $old['id'] : $next++,
			'what' => $one['what'],
			'who'  => $one['who'],
			'due'  => sxp_is_date( $one['due'] ) ? $one['due'] : '',
			'done' => $old && $old['who'] === $one['who'] ? $old['done'] : 0,
		);
		if ( $old ) {
			unset( $had[ $old['id'] ] ); // a task named twice in the form is a new one the second time
		}
		if ( ( ! $old || $old['who'] !== $one['who'] ) && $one['who'] !== $me ) {
			$told[] = $task;
		}
		$tasks[] = $task;
	}
	$repeat = $new && isset( sxp_planner_repeats()[ $values['repeat'] ] ) ? $values['repeat'] : '';
	if ( '' !== $repeat && $dated && ( ! sxp_is_date( $values['until'] ) || $values['until'] <= $values['date'] ) ) {
		$errors['until'] = sxp_planner_words( 'until' );
	}
	if ( ! $errors && ! sxp_within_limit( 'planner-' . $me, 240 ) ) {
		$errors['form'] = sxp_planner_words( 'often' );
	}
	// The email to everyone an event is for goes to many people at once, so it has a limit of its own.
	$tell = $new && $values['tell'];
	if ( ! $errors && $tell && ! sxp_within_limit( 'planner-tell-' . $me, 30 ) ) {
		$errors['tell'] = sxp_planner_words( 'tell' );
	}
	if ( $errors ) {
		$fail( $errors );
		return;
	}
	$files = sxp_files_take( 'files', sxp_planner_file_kinds(), sxp_planner_folder(), $limits['files'] - count( $stay ), $limits['mb'], 'a PDF, a JPG, a PNG, or a Word, PowerPoint or Excel file' );
	if ( is_wp_error( $files ) ) {
		$fail( array( 'files' => $files->get_error_message() ) );
		return;
	}
	$made = array(
		'title'  => $values['title'],
		'kind'   => $values['kind'],
		'date'   => $values['date'],
		'end'    => $end,
		'allday' => $values['allday'],
		'start'  => $values['allday'] ? '' : $values['start'],
		'finish' => $values['allday'] ? '' : $values['finish'],
		'place'  => $values['place'],
		'link'   => $link,
		'desc'   => $values['desc'],
		'for'    => $values['for'],
		'by'     => $event ? (int) $event['by'] : $me,
		'lead'   => $lead,
		'links'  => $links,
		'files'  => array_merge( $stay, $files ),
		'tasks'  => $tasks,
		'next'   => $next,
		'remind' => $values['remind'],
	);

	if ( ! $new ) {
		$made = sxp_planner_remind_settle( sxp_planner_event( $made + array( 'reminded' => $event['reminded'], 'series' => $event['series'], 'repeat' => $event['repeat'] ), (int) $event['id'] ), $event );
		if ( ! sxp_planner_keep( $made ) ) {
			sxp_file_remove( $files, sxp_planner_folder() );
			$fail( array( 'form' => sxp_planner_words( 'keep' ) ) );
			return;
		}
		sxp_file_remove( $drop, sxp_planner_folder() );
		// The whole repeat: every other event of it takes what was typed. Its day moves by as many days as this one's
		// did, its tasks' days go with it, and a tick stays where the task is still the same one with the same person.
		// Files stay with the event they were added to.
		$moved = sxp_planner_days_between( $event['date'], $made['date'] );
		$long  = '' !== $made['end'] ? sxp_planner_days_between( $made['date'], $made['end'] ) : 0;
		$was   = array();
		$saved = 1;
		foreach ( $event['tasks'] as $task ) {
			$was[ $task['id'] ] = $task;
		}
		foreach ( $rest as $one ) {
			$next_one = $one;
			foreach ( array( 'title', 'kind', 'for', 'allday', 'start', 'finish', 'place', 'link', 'desc', 'lead', 'remind', 'links' ) as $key ) {
				$next_one[ $key ] = $made[ $key ];
			}
			$next_one['date'] = sxp_planner_add_days( $one['date'], $moved );
			$next_one['end']  = $long ? sxp_planner_add_days( $next_one['date'], $long ) : '';
			$mine             = array();
			foreach ( $one['tasks'] as $task ) {
				$mine[ $task['id'] ] = $task;
			}
			$next_one['tasks'] = array();
			foreach ( $made['tasks'] as $task ) {
				$same                = isset( $mine[ $task['id'] ], $was[ $task['id'] ] ) && $mine[ $task['id'] ]['who'] === $task['who'] && $mine[ $task['id'] ]['what'] === $was[ $task['id'] ]['what'];
				$next_one['tasks'][] = array(
					'id'   => $task['id'],
					'what' => $task['what'],
					'who'  => $task['who'],
					'due'  => '' !== $task['due'] ? sxp_planner_add_days( $next_one['date'], sxp_planner_days_between( $made['date'], $task['due'] ) ) : '',
					'done' => $same ? $mine[ $task['id'] ]['done'] : 0,
				);
			}
			$next_one['next'] = max( (int) $one['next'], (int) $made['next'] );
			if ( sxp_planner_keep( sxp_planner_remind_settle( sxp_planner_event( $next_one, (int) $one['id'] ), $one ) ) ) {
				++$saved;
			}
		}
		sxp_planner_mail_tasks( $made, $told, $me, $saved );
		if ( $lead && $lead !== $me && $lead !== (int) $event['lead'] ) {
			sxp_planner_mail_lead( $made, $me, $saved );
		}
		nocache_headers();
		wp_safe_redirect( sxp_planner_url( $view, array( 'did' => 'saved' ) + ( $saved > 1 ? array( 'n' => (string) $saved ) : array() ) ) );
		exit;
	}

	// A new event, and its copies when it repeats: each is its own event. The files go with the first.
	$days  = sxp_planner_repeat_days( $values['date'], $repeat, $values['until'] );
	$first = DateTimeImmutable::createFromFormat( '!Y-m-d', $values['date'] );
	$shift = function ( $day, $to ) use ( $first ) {
		if ( '' === $day ) {
			return '';
		}
		$by = (int) $first->diff( DateTimeImmutable::createFromFormat( '!Y-m-d', $to ) )->format( '%r%a' );
		return DateTimeImmutable::createFromFormat( '!Y-m-d', $day )->modify( ( $by >= 0 ? '+' : '' ) . $by . ' days' )->format( 'Y-m-d' );
	};
	$kept   = array();
	$series = count( $days ) > 1 ? bin2hex( random_bytes( 6 ) ) : '';
	foreach ( $days as $n => $day ) {
		$copy           = $made;
		$copy['date']   = $day;
		$copy['end']    = $shift( $end, $day );
		$copy['files']  = 0 === $n ? $made['files'] : array();
		$copy['series'] = $series;
		$copy['repeat'] = '' !== $series ? $repeat : '';
		foreach ( $copy['tasks'] as $t => $task ) {
			$copy['tasks'][ $t ]['due'] = $shift( $task['due'], $day );
		}
		$copy = sxp_planner_remind_settle( sxp_planner_event( $copy ), null );
		$id   = sxp_planner_keep( $copy );
		if ( ! $id ) {
			// What was kept so far goes again, so that half a series is never left behind.
			foreach ( $kept as $gone ) {
				wp_delete_post( (int) $gone['id'], true );
			}
			sxp_file_remove( $files, sxp_planner_folder() );
			$fail( array( 'form' => sxp_planner_words( 'keep' ) ) );
			return;
		}
		$kept[] = array( 'id' => $id ) + $copy;
	}
	sxp_planner_mail_tasks( $kept[0], $told, $me, count( $kept ) );
	if ( $lead && $lead !== $me ) {
		sxp_planner_mail_lead( $kept[0], $me, count( $kept ) );
	}
	// Everyone the event is for hears of it, when the form says so: not the person saving, and not those who have
	// just had an email of their own about a task or about being responsible.
	if ( $tell ) {
		$heard = array( $me => true ) + ( $lead ? array( $lead => true ) : array() );
		foreach ( $told as $task ) {
			$heard[ (int) $task['who'] ] = true;
		}
		sxp_planner_mail_added( $kept[0], $me, count( $kept ), array_keys( $heard ) );
	}
	// The page goes to where the event is, when that is not what is on show.
	$month = substr( $values['date'], 0, 7 );
	if ( $month < $view['a'] || $month > $view['b'] ) {
		if ( 'custom' === $view['kind'] ) {
			$view['kind'] = 'month';
		}
		$view['at'] = 'year' === $view['kind'] ? substr( $month, 0, 4 ) . '-01' : $month;
	}
	nocache_headers();
	wp_safe_redirect( sxp_planner_url( $view, array( 'did' => 'added' ) + ( count( $kept ) > 1 ? array( 'n' => (string) count( $kept ) ) : array() ) ) );
	exit;
}
add_action( 'template_redirect', 'sxp_planner_handle', 5 );

/**
 * The email a person gets when tasks are given to them: one email for each person, naming their tasks.
 *
 * @param array   $event  The event, kept.
 * @param array[] $tasks  The tasks that were just given (never the saver's own).
 * @param int     $by     Who saved the event.
 * @param int     $copies How many events were made (more than 1 for an event that repeats).
 */
function sxp_planner_mail_tasks( $event, $tasks, $by, $copies ) {
	$mine = array();
	foreach ( $tasks as $task ) {
		$mine[ (int) $task['who'] ][] = $task;
	}
	foreach ( $mine as $who => $list ) {
		$user = get_userdata( $who );
		if ( ! $user || ! is_email( $user->user_email ) ) {
			continue;
		}
		$first = '' !== (string) $user->first_name ? (string) $user->first_name : (string) strtok( trim( (string) $user->display_name ), ' ' );
		$one   = 1 === count( $list );
		$text  = array(
			'Hello ' . $first . ',',
			'',
			sxp_planner_name( $by ) . ' gave you ' . ( $one ? 'a task' : count( $list ) . ' tasks' ) . ' for ' . $event['title'] . ', ' . sxp_planner_when( $event ) . '.',
			'',
		);
		foreach ( $list as $task ) {
			$text[] = ( $one ? '' : '- ' ) . $task['what'] . ( '' !== $task['due'] ? ' (by ' . sxp_planner_long( $task['due'] ) . ')' : '' );
		}
		if ( $copies > 1 ) {
			$text[] = '';
			$text[] = 'The event repeats: ' . ( $one ? 'the task is' : 'the tasks are' ) . ' on each of its ' . $copies . ' dates.';
		}
		$text[] = '';
		$text[] = 'Tick ' . ( $one ? 'it' : 'each one' ) . ' off on the Year Planner when it is done:';
		$text[] = sxp_page_url( 'planner', array( 'event' => (string) $event['id'] ) );
		$text[] = '';
		$text[] = 'ScienceXperts eTutoring';
		wp_mail( $user->user_email, ( $one ? 'A task for you: ' : count( $list ) . ' tasks for you: ' ) . $event['title'], implode( "\n", $text ) );
	}
}

/**
 * The email a person gets when they are made responsible for an event.
 */
function sxp_planner_mail_lead( $event, $by, $copies ) {
	$user = get_userdata( (int) $event['lead'] );
	if ( ! $user || ! is_email( $user->user_email ) ) {
		return;
	}
	$first = '' !== (string) $user->first_name ? (string) $user->first_name : (string) strtok( trim( (string) $user->display_name ), ' ' );
	$text  = array(
		'Hello ' . $first . ',',
		'',
		sxp_planner_name( $by ) . ' made you responsible for ' . $event['title'] . ', ' . sxp_planner_when( $event ) . '.',
	);
	if ( $copies > 1 ) {
		$text[] = '';
		$text[] = 'The event repeats: you are responsible for each of its ' . $copies . ' dates.';
	}
	$text[] = '';
	$text[] = 'See it on the Year Planner:';
	$text[] = sxp_page_url( 'planner', array( 'event' => (string) $event['id'] ) );
	$text[] = '';
	$text[] = 'ScienceXperts eTutoring';
	wp_mail( $user->user_email, 'You are responsible for ' . $event['title'], implode( "\n", $text ) );
}

/**
 * The email everyone an event is for gets when it is added.
 *
 * @param array $event  The event, kept (the first, for an event that repeats).
 * @param int   $by     Who added it.
 * @param int   $copies How many events were made.
 * @param int[] $not    Who does not get it: the person saving, and those who had an email of their own.
 * @return int How many were sent.
 */
function sxp_planner_mail_added( $event, $by, $copies, $not ) {
	$sent = 0;
	foreach ( array_diff( sxp_planner_audience( $event ), array_map( 'intval', $not ) ) as $who ) {
		$user = get_userdata( $who );
		if ( ! $user || ! is_email( $user->user_email ) ) {
			continue;
		}
		$first = '' !== (string) $user->first_name ? (string) $user->first_name : (string) strtok( trim( (string) $user->display_name ), ' ' );
		$text  = array(
			'Hello ' . $first . ',',
			'',
			sxp_planner_name( $by ) . ' added ' . $event['title'] . ' to the Year Planner: ' . sxp_planner_when( $event ) . ( '' !== $event['place'] ? ', ' . $event['place'] : '' ) . '.',
		);
		if ( $copies > 1 ) {
			$text[] = '';
			$text[] = 'The event repeats: this is the first of its ' . $copies . ' dates.';
		}
		$text[] = '';
		$text[] = 'See it on the Year Planner:';
		$text[] = sxp_page_url( 'planner', array( 'event' => (string) $event['id'] ) );
		$text[] = '';
		$text[] = 'ScienceXperts eTutoring';
		wp_mail( $user->user_email, 'New on the Year Planner: ' . $event['title'], implode( "\n", $text ) );
		++$sent;
	}
	return $sent;
}

// ---------- The reminder before an event ----------

/**
 * The reminder for one event: to everyone it is for, to whoever is responsible for it and to anyone with a task in
 * it that is not done, each once, with their own open tasks named.
 *
 * @return int How many were sent.
 */
function sxp_planner_mail_remind( $event ) {
	$left = sxp_planner_days_between( sxp_now()->format( 'Y-m-d' ), $event['date'] );
	$soon = 0 === $left ? 'today' : ( 1 === $left ? 'tomorrow' : 'in ' . $left . ' days' );
	$who  = sxp_planner_audience( $event );
	if ( $event['lead'] ) {
		$who[] = (int) $event['lead'];
	}
	$open = array();
	foreach ( $event['tasks'] as $task ) {
		if ( ! $task['done'] ) {
			$open[ (int) $task['who'] ][] = $task;
			$who[]                        = (int) $task['who'];
		}
	}
	$sent = 0;
	foreach ( array_unique( $who ) as $id ) {
		$user = get_userdata( $id );
		if ( ! $user || '' === sxp_planner_group( $id ) || ! is_email( $user->user_email ) ) {
			continue;
		}
		$first = '' !== (string) $user->first_name ? (string) $user->first_name : (string) strtok( trim( (string) $user->display_name ), ' ' );
		$mine  = $open[ $id ] ?? array();
		$text  = array(
			'Hello ' . $first . ',',
			'',
			$event['title'] . ( '' !== $event['end'] ? ' starts ' : ' is ' ) . $soon . ': ' . sxp_planner_when( $event ) . ( '' !== $event['place'] ? ', ' . $event['place'] : '' ) . '.',
		);
		if ( (int) $event['lead'] === $id ) {
			$text[] = '';
			$text[] = 'You are responsible for it.';
		}
		if ( $mine ) {
			$text[] = '';
			$text[] = 1 === count( $mine ) ? 'Your task for it:' : 'Your tasks for it:';
			foreach ( $mine as $task ) {
				$text[] = '- ' . $task['what'] . ( '' !== $task['due'] ? ' (by ' . sxp_planner_long( $task['due'] ) . ')' : '' );
			}
		}
		$text[] = '';
		$text[] = 'See it on the Year Planner:';
		$text[] = sxp_page_url( 'planner', array( 'event' => (string) $event['id'] ) );
		$text[] = '';
		$text[] = 'ScienceXperts eTutoring';
		wp_mail( $user->user_email, ucfirst( $soon ) . ': ' . $event['title'], implode( "\n", $text ) );
		++$sent;
	}
	return $sent;
}

/**
 * Sends the reminders that are due: once an hour in the daytime, for the events whose reminder day is today (or was
 * in the last week, when a run was missed). Each event is marked before its emails go, so nobody is reminded twice;
 * an event that has already passed is marked and nothing is sent.
 *
 * @return int How many emails were sent.
 */
function sxp_planner_remind() {
	$now = sxp_now();
	if ( (int) $now->format( 'G' ) < 8 || (int) $now->format( 'G' ) >= 18 || get_transient( 'sxp_planner_reminding' ) ) {
		return 0;
	}
	set_transient( 'sxp_planner_reminding', '1', 10 * MINUTE_IN_SECONDS );
	// Once: the events kept before reminders came are kept again, so that each notes the day its reminder is due.
	if ( '1' !== get_option( 'sxp_planner_reminders_noted' ) ) {
		$all = get_posts(
			array(
				'post_type'        => sxp_planner_type(),
				'post_status'      => 'publish',
				'posts_per_page'   => 1000,
				'fields'           => 'ids',
				'no_found_rows'    => true,
				'suppress_filters' => true,
			)
		);
		foreach ( $all as $id ) {
			$event = sxp_planner_get( (int) $id );
			if ( $event ) {
				sxp_planner_keep( $event );
			}
		}
		update_option( 'sxp_planner_reminders_noted', '1', false );
	}
	$today = $now->format( 'Y-m-d' );
	$days  = array();
	for ( $back = 0; $back <= 7; $back++ ) {
		$days[] = sxp_planner_add_days( $today, -$back );
	}
	$sent = 0;
	foreach ( sxp_planner_marked( '_sxp_event_remind', $days ) as $event ) {
		$event['reminded'] = sxp_planner_remind_mark( $event );
		if ( ! sxp_planner_keep( $event ) || '' === $event['remind'] || $event['date'] < $today ) {
			continue;
		}
		$sent += sxp_planner_mail_remind( $event );
	}
	delete_transient( 'sxp_planner_reminding' );
	return $sent;
}
add_action( 'sxp_planner_remind_run', 'sxp_planner_remind' );
add_action(
	'init',
	function () {
		if ( ! wp_next_scheduled( 'sxp_planner_remind_run' ) ) {
			wp_schedule_event( time() + 15 * MINUTE_IN_SECONDS, 'hourly', 'sxp_planner_remind_run' );
		}
	}
);

// ---------- The year as a PDF ----------

/**
 * The one-time code the Download PDF button carries.
 */
function sxp_planner_pdf_code( $user_id ) {
	return wp_create_nonce( 'sxp_planner_pdf_' . (int) $user_id );
}

/**
 * Every word of a year's PDF, as one person sees the year: twelve months with what each day holds, and the year's
 * events month by month. The layout is the theme's (assets/js/planner-pdf.js, from the mock).
 *
 * @param int      $user_id Whose planner.
 * @param string   $year    Like 2027.
 * @param string[] $off     The kinds that are switched off on the page.
 */
function sxp_planner_pdf( $user_id, $year, $off ) {
	$year  = (string) $year;
	$from  = $year . '-01-01';
	$to    = $year . '-12-31';
	$kinds = array_keys( sxp_planner_kinds() );
	$full  = function ( $day ) use ( $year ) {
		$at = DateTimeImmutable::createFromFormat( '!Y-m-d', $day );
		return $at ? $at->format( 'l j F' ) . ( substr( $day, 0, 4 ) === $year ? '' : ' ' . substr( $day, 0, 4 ) ) : '';
	};
	$list  = array();
	$on    = array();
	foreach ( sxp_planner_list( $user_id, $from, $to ) as $event ) {
		if ( in_array( $event['kind'], $off, true ) ) {
			continue;
		}
		$list[] = $event;
		$last   = min( '' !== $event['end'] ? $event['end'] : $event['date'], $to );
		for ( $day = max( $event['date'], $from ), $n = 0; $day <= $last && $n < 400; $day = sxp_planner_add_days( $day, 1 ), $n++ ) {
			$on[ $day ][ $event['kind'] ] = true;
		}
	}
	$months = array();
	for ( $m = 1; $m <= 12; $m++ ) {
		$month = sprintf( '%s-%02d', $year, $m );
		$first = DateTimeImmutable::createFromFormat( '!Y-m-d', $month . '-01' );
		$days  = array();
		for ( $d = 1; $d <= (int) $first->format( 't' ); $d++ ) {
			$here   = $on[ sprintf( '%s-%02d', $month, $d ) ] ?? array();
			$days[] = array(
				'k' => array_values(
					array_filter(
						$kinds,
						function ( $kind ) use ( $here ) {
							return isset( $here[ $kind ] );
						}
					)
				),
				'b' => isset( $here['break'] ) ? 1 : 0,
			);
		}
		$rows = array();
		foreach ( $list as $event ) {
			// An event is listed once, where it starts; one that started before the year, in January.
			if ( substr( $event['date'], 0, 7 ) === $month || ( 1 === $m && $event['date'] < $from ) ) {
				$rows[] = array(
					'date'  => $full( $event['date'] ) . ( '' !== $event['end'] ? ' to ' . $full( $event['end'] ) : '' ),
					'title' => $event['title'],
					'k'     => $event['kind'],
					'kind'  => sxp_planner_kind_name( $event['kind'] ),
					'time'  => $event['allday'] || '' === $event['start'] ? 'All day' : $event['start'] . ( '' !== $event['finish'] ? ' to ' . $event['finish'] : '' ),
					'place' => $event['place'],
					'who'   => $event['lead'] ? sxp_planner_name( $event['lead'] ) : '',
				);
			}
		}
		$months[] = array(
			'name' => $first->format( 'F' ),
			'skip' => (int) $first->format( 'N' ) - 1,
			'days' => $days,
			'rows' => $rows,
		);
	}
	$keys = array();
	foreach ( array_merge( $kinds, array( 'break' ) ) as $kind ) {
		if ( ! in_array( $kind, $off, true ) ) {
			$keys[] = array(
				'k'    => $kind,
				'name' => sxp_planner_kind_name( $kind ),
			);
		}
	}
	return array(
		'file'   => 'ScienceXperts-Year-Planner-' . $year . '.pdf',
		'title'  => 'Year Planner ' . $year,
		'list'   => 'Events In ' . $year,
		'none'   => $off ? 'Nothing to show for the kinds chosen.' : 'Nothing is planned for ' . $year . ' yet.',
		'footer' => 'Downloaded by ' . sxp_planner_name( $user_id ) . ' on ' . sxp_now()->format( 'j F Y' ) . ' from the ScienceXperts dashboard.',
		'heads'  => array( 'Date', 'Event', 'Kind', 'Time', 'Place', 'Responsible' ),
		'week'   => array( 'M', 'T', 'W', 'T', 'F', 'S', 'S' ),
		'keys'   => $keys,
		'months' => $months,
	);
}
