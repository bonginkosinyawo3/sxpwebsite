<?php
/**
 * What the office did (owner, 23 Dec: the directors have "full oversight"). Proposed.
 *
 * A line is kept each time a director or a VA does a piece of the office's work on the site: a Proof of Payment
 * confirmed, a refund recorded, approved, declined or paid back, a subscription ended, an application shortlisted,
 * the timetable changed, an announcement posted, a task log approved, Payments ticked for a VA. The directors read
 * the lines on Overview (the theme's page-overview.php), newest first.
 *
 * A line says who, when and what, as one sentence. It never carries banking details, a file or a meeting link.
 * Nothing is changed from a line and a line is never edited. Lines older than 400 days are removed once a day.
 *
 * @package ScienceXperts
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'init',
	function () {
		register_post_type(
			'sxp_did',
			array(
				'label'               => 'Office Activity',
				'public'              => false,
				'show_ui'             => false,
				'exclude_from_search' => true,
				'can_export'          => false,
				'rewrite'             => false,
				'query_var'           => false,
				'supports'            => array( 'title' ),
			)
		);
		if ( ! wp_next_scheduled( 'sxp_did_tidy_run' ) ) {
			wp_schedule_event( time() + 40 * MINUTE_IN_SECONDS, 'daily', 'sxp_did_tidy_run' );
		}
	}
);

/**
 * The kinds of work a line can be about, as Overview names them.
 */
function sxp_did_kinds() {
	return array( 'Payments', 'Registrations', 'Applications', 'Timetable', 'Announcements', 'Task Logs', 'Team' );
}

/**
 * How long a line is kept, in days.
 */
function sxp_did_days() {
	return 400;
}

/**
 * Keeps a line about something the office did.
 *
 * @param string $kind One of sxp_did_kinds().
 * @param string $what A sentence, with its full stop: "Confirmed the Proof of Payment for REG-1039."
 * @param int    $by   Who did it. The person logged in when left out.
 * @return int The line's number, or 0 when nothing was kept: nobody is logged in, or the person is not the office.
 */
function sxp_did( $kind, $what, $by = 0 ) {
	$by   = (int) $by ? (int) $by : (int) get_current_user_id();
	$what = trim( preg_replace( '/\s+/', ' ', (string) $what ) );
	if ( ! $by || '' === $what || ! in_array( $kind, sxp_did_kinds(), true ) || ! user_can( $by, 'sxp_office' ) ) {
		return 0;
	}
	$what = function_exists( 'mb_substr' ) ? mb_substr( $what, 0, 300 ) : substr( $what, 0, 300 );
	return sxp_bill_record_create(
		'sxp_did',
		$kind,
		array( 'kind', 'what', 'by', 'at' ),
		array(
			'kind' => $kind,
			'what' => $what,
			'by'   => (string) $by,
			'at'   => (string) sxp_now()->getTimestamp(),
		)
	);
}

/**
 * The latest lines, newest first.
 *
 * @param int    $most How many at most.
 * @param string $kind Only this kind, when given.
 * @param int    $by   Only this person's, when given.
 * @return array[] Each: id, kind, what, by (the account's number), at (seconds).
 */
function sxp_did_list( $most = 60, $kind = '', $by = 0 ) {
	$args = array(
		'post_type'      => 'sxp_did',
		'post_status'    => 'private',
		'posts_per_page' => 600,
		'fields'         => 'ids',
		'orderby'        => 'ID',
		'order'          => 'DESC',
	);
	if ( '' !== $kind ) {
		$args['meta_key']   = '_sxp_kind'; // phpcs:ignore WordPress.DB.SlowDBQuery -- a few hundred short records, read by a director.
		$args['meta_value'] = $kind; // phpcs:ignore WordPress.DB.SlowDBQuery
	}
	$lines = array();
	foreach ( get_posts( $args ) as $id ) {
		$line = sxp_bill_record_get( 'sxp_did', (int) $id, array( 'kind', 'what', 'by', 'at' ) );
		if ( ! $line || ( $by && (int) $line['by'] !== (int) $by ) ) {
			continue;
		}
		$line['by'] = (int) $line['by'];
		$line['at'] = (int) $line['at'];
		$lines[]    = $line;
	}
	usort(
		$lines,
		function ( $a, $b ) {
			return ( $b['at'] <=> $a['at'] ) ?: ( $b['id'] <=> $a['id'] );
		}
	);
	return array_slice( $lines, 0, max( 1, (int) $most ) );
}

/**
 * The last thing each person did, for Overview's list of the team: the account's number => seconds.
 */
function sxp_did_last() {
	$last = array();
	foreach ( sxp_did_list( 600 ) as $line ) {
		if ( ! isset( $last[ $line['by'] ] ) ) {
			$last[ $line['by'] ] = $line['at'];
		}
	}
	return $last;
}

/**
 * Removes the lines that are older than sxp_did_days(), a few hundred at a time.
 */
function sxp_did_tidy() {
	$oldest = sxp_now()->getTimestamp() - sxp_did_days() * DAY_IN_SECONDS;
	$ids    = get_posts(
		array(
			'post_type'      => 'sxp_did',
			'post_status'    => 'private',
			'posts_per_page' => 300,
			'fields'         => 'ids',
			'orderby'        => 'ID',
			'order'          => 'ASC',
		)
	);
	foreach ( $ids as $id ) {
		$at = (int) get_post_meta( (int) $id, '_sxp_at', true );
		if ( $at && $at < $oldest ) {
			wp_delete_post( (int) $id, true );
		}
	}
}
add_action( 'sxp_did_tidy_run', 'sxp_did_tidy' );
