<?php
/**
 * The Task Log (owner, 19 Dec): a tutor and a Subject Advisor log each session or task as a line, month by month.
 * The invoice works itself out from the lines. At the end of the month they submit it, and the administrators see
 * it. A line can be changed at any time, in any month, and says when it was. Everyone who may see a month can
 * download it as a PDF: the task log and the invoice. The mock: mock/templates/task-log.html.
 *
 * The categories, units, rates, declaration and notes follow the owner's two spreadsheets
 * (assets/reference-docs/tutor-session-log-and-invoice-example.xlsx and subject-advisor-task-log-and-invoice.xlsx).
 * The rates in sxp_log_kinds() are those spreadsheets' examples: an administrator sets a person's own on that
 * account's screen in WP Admin (Proposed), and a month keeps the rates it was submitted with.
 *
 * What is kept: one record for a person and a month, holding the lines (Proposed: calendar months). A person's
 * invoice details (ID number, address, phone, banking details) are kept once, on their account, locked with the
 * site's file key (sxp_secret_lock() in inc/subs.php): only the person and the administrators read them, the page
 * shows the numbers' endings only, and the whole numbers are sent only when the PDF is asked for.
 *
 * Who sees what: a person their own months; an administrator (a director too) everyone's, without changing them.
 *
 * Added on 19 Dec (owner's second message):
 * - An administrator approves or rejects a submitted month, with a comment (needed to reject) and supporting files.
 *   Every decision is kept. A rejected month is changed and submitted again; a month changed after it was approved
 *   waits to be approved again.
 * - Proof on a line as files, as well as a link. Proof and supporting files are kept locked (inc/files.php) in their
 *   own folder and open only for the person and the administrators.
 * - Emails: to us when a month is submitted; to the person when it is approved or rejected; reminders to everyone
 *   who has not submitted, 5 days before, 2 days before and on the day the month is due (the 3rd), each once.
 * - A demo review a Subject Advisor finishes adds its own line to their month (inc/demo-reviews.php calls
 *   sxp_log_add_review()).
 * The page is the theme's (page-task-log.php, assets/js/task-log.js, assets/js/task-log-pdf.js).
 *
 * @package ScienceXperts
 */

defined( 'ABSPATH' ) || exit;

/**
 * The name task logs are kept under.
 */
function sxp_log_type() {
	return 'sxp_task_log';
}

add_action(
	'init',
	function () {
		register_post_type(
			sxp_log_type(),
			array(
				'labels'       => array(
					'name'          => 'Task Logs',
					'singular_name' => 'Task Log',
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
 * How much a month and a line may hold.
 */
function sxp_log_limits() {
	return array(
		'lines' => 200,
		'desc'  => 200,
		'notes' => 500,
		'link'  => 300,
		'qty'   => 999,
		'rate'  => 100000,
		'files' => 3,
		'say'   => 1000,
	);
}

/**
 * The folder the proof on lines and the administrators' supporting files are kept in, locked.
 */
function sxp_log_folder() {
	return 'sxp-task-log';
}

/**
 * The kinds of file a line's proof may be, and (wider: a spreadsheet too) a decision's supporting files.
 */
function sxp_log_file_kinds( $decision = false ) {
	$kinds = sxp_file_kinds() + array( 'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' );
	return $decision ? $kinds + array( 'xlsx' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ) : $kinds;
}

/**
 * The files a line or a decision holds, from what was kept.
 */
function sxp_log_files( $kept ) {
	$files = array();
	foreach ( is_array( $kept ) ? $kept : array() as $one ) {
		$one = sxp_file_named( $one );
		if ( $one && count( $files ) < sxp_log_limits()['files'] ) {
			$files[] = $one;
		}
	}
	return $files;
}

/**
 * The address a line's proof or a decision's supporting file opens from: only for the person and the administrators.
 *
 * @param array  $sheet From sxp_log_read().
 * @param string $part  l<line number> or d<decision's place, from 1>.
 * @param int    $n     The file's place, from 1.
 */
function sxp_log_file_url( $sheet, $part, $n ) {
	$me = get_current_user_id();
	return sxp_page_url( 'tasklog', array_filter( array( 'who' => $me !== (int) $sheet['user'] ? (string) (int) $sheet['user'] : '' ) ) + array( 'month' => $sheet['month'], 'file' => $part . '-' . (int) $n ) );
}

/**
 * The marking fee, for each exam: R125 for 1 to 30 scripts, then R35 for every further 10 (the spreadsheets'
 * =125+35*MAX(0,INT((Qty-30)/10))).
 */
function sxp_log_marking() {
	return array(
		'base'  => 125,
		'first' => 30,
		'step'  => 35,
		'block' => 10,
	);
}

/**
 * The words of the marking row on the invoice.
 */
function sxp_log_marking_word() {
	$m = sxp_log_marking();
	return 'Marking (for each exam: R' . $m['base'] . ' for 1 to ' . $m['first'] . ' scripts, then R' . $m['step'] . ' for every further ' . $m['block'] . ')';
}

/**
 * The kinds of task log: the two the owner's spreadsheets set out, and a third for someone who is a Subject Advisor
 * and a tutor (owner, 25 Dec), which holds both: the tutor's sessions and the Subject Advisor's tasks in one log, and
 * one invoice with the monthly base fee (Claude's choice, Proposed; the other way is two logs a month).
 *
 * Each: word (what the person is), lines (the heading over the lines), log and invoice (the PDF's two titles), prefix
 * (of the invoice number), own (how a pre-approved task reads on the invoice), base (the words of the monthly base
 * fee, a Subject Advisor's), cats (the categories: c the name, unit, rate the key of its rate, tier for marking, own
 * for a task with a rate of its own, hint), rates (key => its name and the spreadsheet's example), services (the
 * invoice's rows: the words, the categories counted, the rate), declaration, notes and guide.
 */
function sxp_log_kinds() {
	$marking = array(
		'c'    => 'Marking',
		'unit' => 'scripts',
		'tier' => true,
		'hint' => 'How many scripts. One line for each exam.',
	);
	$paper   = array(
		'c'    => 'Test paper set',
		'unit' => 'sets',
		'rate' => 'paper',
		'hint' => 'How many sets: main, supplementary or sick, and both memos.',
	);
	$own     = 'How many, at the rate that was approved. Add the approval as a link or a file.';
	$kinds = array(
		'tutor' => array(
			'word'        => 'Tutor',
			'lines'       => 'Sessions And Tasks',
			'log'         => 'Tutor Session And Task Log',
			'invoice'     => 'Tutor Invoice',
			'prefix'      => 'TUT',
			'own'         => 'Other pre-approved task',
			'base'        => '',
			'cats'        => array(
				array( 'c' => 'Live lesson', 'unit' => 'hours', 'rate' => 'live', 'hint' => 'Hours tutored, for example 1.5.' ),
				array( 'c' => 'Facilitated lesson (live)', 'unit' => 'sessions', 'rate' => 'facilitated', 'hint' => 'How many sessions.' ),
				array( 'c' => 'Facilitated lesson (general)', 'unit' => 'sessions', 'rate' => 'facilitated', 'hint' => 'How many sessions.' ),
				array( 'c' => 'Invigilation', 'unit' => 'sessions', 'rate' => 'invigilation', 'hint' => 'How many exam sittings.' ),
				$paper,
				$marking,
				array( 'c' => 'Other approved task', 'unit' => '', 'own' => true, 'hint' => $own ),
			),
			'rates'       => array(
				'live'         => array( 'Live lesson (per hour)', 70 ),
				'facilitated'  => array( 'Facilitated lesson (per session)', 55 ),
				'invigilation' => array( 'Invigilation (per sitting)', 55 ),
				'paper'        => array( 'Test paper set (per set)', 180 ),
			),
			'services'    => array(
				array( 'Live lessons (hours tutored)', array( 'Live lesson' ), 'live' ),
				array( 'Facilitated lessons', array( 'Facilitated lesson (live)', 'Facilitated lesson (general)' ), 'facilitated' ),
				array( 'Invigilation (exam sittings)', array( 'Invigilation' ), 'invigilation' ),
				array( 'Test paper sets (main, supplementary or sick, and both memos)', array( 'Test paper set' ), 'paper' ),
			),
			'declaration' => 'I confirm that the sessions and tasks invoiced above were rendered as an independent contractor under the Tutor Contract; that the Session Log is accurate and evidence-linked; that the monthly Progress Report has been submitted; and that I am responsible for my own income tax (including provisional tax where applicable) on amounts received.',
			'notes'       => array(
				'Submit with your Session Log and Progress Report by the 3rd of the month.',
				'Payment by EFT on or about the 7th, and no later than the 15th (contract clause 6.3); disputed amounts may be deferred per clause 6.4 while undisputed amounts are paid on time.',
				'This is not a tax invoice; the Tutor is not registered for VAT.',
				'Rates are governed by Annexure A of your contract; where this invoice and Annexure A differ, Annexure A prevails.',
				'The Company will provide a payment breakdown on request (clause 6.6).',
			),
			'guide'       => 'Category guide. Live lesson: your standard tutoring session, logged in hours. Facilitated lesson (live or general): the 1-hour facilitated slot, logged in sessions. Invigilation: exam sittings invigilated, logged in sessions. Test paper set: a full set delivered (main, supplementary or sick, and both memos), logged in sets. Marking: scripts marked, one line for each examination, since the fee applies per exam. Other approved task: pre-approved work, with the approval linked.',
		),
		'sa'    => array(
			'word'        => 'Subject Advisor',
			'lines'       => 'Tasks',
			'log'         => 'Subject Advisor Task Log',
			'invoice'     => 'Subject Advisor Invoice',
			'prefix'      => 'SA',
			'own'         => 'Pre-approved additional work',
			'base'        => 'Monthly base fee: Subject Advisor services for the period (meetings, observations, reviews, ATP and curriculum work, reports)',
			'cats'        => array(
				array( 'c' => 'Tutor meeting' ),
				array( 'c' => 'Management meeting' ),
				array( 'c' => 'Session observation' ),
				array( 'c' => 'Material QA' ),
				array( 'c' => 'Lesson plan review' ),
				array( 'c' => 'ATP / curriculum work' ),
				array( 'c' => 'Assessment' ),
				$marking,
				$paper,
				array( 'c' => 'Recruitment (demo review)', 'unit' => 'videos', 'rate' => 'review', 'hint' => 'How many videos reviewed, each with a written report.' ),
				array( 'c' => 'Parent communication' ),
				array( 'c' => 'Escalation' ),
				array( 'c' => 'Admin / other' ),
				array( 'c' => 'Pre-approved additional work', 'unit' => '', 'own' => true, 'hint' => $own ),
			),
			'rates'       => array(
				'base'   => array( 'Monthly base fee', 2184 ),
				'paper'  => array( 'Test paper set (per set)', 180 ),
				'review' => array( 'Demo video review with written report (per video)', 35 ),
			),
			'services'    => array(
				array( 'Term test paper sets (main, supplementary or sick, and memoranda)', array( 'Test paper set' ), 'paper' ),
				array( 'Demo video reviews with written report', array( 'Recruitment (demo review)' ), 'review' ),
			),
			'declaration' => 'I confirm that the services invoiced above were rendered as an independent contractor under the Subject Advisor Contract; that the Task Log is accurate and evidence-linked; that the monthly Progress Reports have been submitted; and that I am responsible for my own income tax (including provisional tax where applicable) on amounts received.',
			'notes'       => array(
				'Submit with your Task Log and Progress Reports by the 3rd of the month.',
				'Payment by EFT on or about the 7th, and no later than the 15th; disputed amounts may be deferred while undisputed amounts are paid on time.',
				'This is not a tax invoice; the Subject Advisor is not registered for VAT.',
				'Rates are governed by Annexure A; where this invoice and Annexure A differ, Annexure A prevails.',
				'Meetings, observations, reviews, ATP work and reports are covered by the monthly base fee and are not billed per item.',
			),
			'guide'       => 'Category guide. Covered by your monthly base fee, logged for the record: Tutor meeting, Management meeting, Session observation, Material QA, Lesson plan review, ATP / curriculum work, Assessment, Parent communication, Escalation, Admin / other. With a fee: Test paper set (sets delivered: main, supplementary or sick, and both memos), Recruitment (demo review) (videos reviewed with a written report), Marking (scripts marked, one line for each examination, since the fee applies per exam). Pre-approved additional work: with the approval linked.',
		),
	);
	// Both: each category once, the tutor's sessions first; every rate; the invoice's rows of both.
	$tutor = $kinds['tutor'];
	$sa    = $kinds['sa'];
	$named = array_column( $sa['cats'], 'c' );
	$cats  = array();
	foreach ( $tutor['cats'] as $cat ) {
		if ( empty( $cat['own'] ) && ! in_array( $cat['c'], $named, true ) ) {
			$cats[] = $cat;
		}
	}
	$billed   = array_column( $tutor['services'], 2 );
	$services = $tutor['services'];
	foreach ( $sa['services'] as $service ) {
		if ( ! in_array( $service[2], $billed, true ) ) {
			$services[] = $service;
		}
	}
	$kinds['both'] = array(
		'word'        => 'Subject Advisor And Tutor',
		'lines'       => 'Sessions And Tasks',
		'log'         => 'Subject Advisor And Tutor Task Log',
		'invoice'     => 'Subject Advisor And Tutor Invoice',
		'prefix'      => 'SAT',
		'own'         => $sa['own'],
		'base'        => $sa['base'],
		'cats'        => array_merge( $cats, $sa['cats'] ),
		'rates'       => $tutor['rates'] + $sa['rates'],
		'services'    => $services,
		'declaration' => 'I confirm that the sessions, tasks and services invoiced above were rendered as an independent contractor under the Tutor Contract and the Subject Advisor Contract; that the Task Log is accurate and evidence-linked; that the monthly Progress Reports have been submitted; and that I am responsible for my own income tax (including provisional tax where applicable) on amounts received.',
		'notes'       => array(
			'Submit with your Task Log and Progress Reports by the 3rd of the month.',
			'Payment by EFT on or about the 7th, and no later than the 15th; disputed amounts may be deferred while undisputed amounts are paid on time.',
			'This is not a tax invoice; the Subject Advisor and Tutor is not registered for VAT.',
			'Rates are governed by Annexure A of each contract; where this invoice and Annexure A differ, Annexure A prevails.',
			'Meetings, observations, reviews, ATP work and reports are covered by the monthly base fee and are not billed per item.',
		),
		'guide'       => preg_replace( '/ Test paper set:.*$/', '', $tutor['guide'] ) . ' ' . preg_replace( '/^Category guide\. /', '', $sa['guide'] ),
	);
	return $kinds;
}

/**
 * Which task log an account keeps: 'sa' for a Subject Advisor, 'tutor' for a tutor, 'both' for someone who is both,
 * '' for anyone else (an administrator sees the logs and keeps none).
 *
 * @param int|WP_User $user An account, or its number.
 */
function sxp_log_kind( $user ) {
	$user = is_object( $user ) ? $user : get_userdata( (int) $user );
	if ( ! $user || empty( $user->ID ) ) {
		return '';
	}
	if ( sxp_is_advisor( $user ) ) {
		return sxp_is_tutor( $user ) ? 'both' : 'sa';
	}
	return sxp_is_tutor( $user ) ? 'tutor' : '';
}

/**
 * One category of a kind of task log, or null when the kind has none by that name.
 */
function sxp_log_cat( $kind, $name ) {
	foreach ( sxp_log_kinds()[ $kind ]['cats'] ?? array() as $cat ) {
		if ( $cat['c'] === $name ) {
			return $cat + array(
				'unit' => '',
				'rate' => '',
				'tier' => false,
				'own'  => false,
				'hint' => '',
			);
		}
	}
	return null;
}

/**
 * A person's rates: the spreadsheets' examples, with the ones an administrator set on the account over them.
 *
 * @return float[] The rate's key => rands.
 */
function sxp_log_rates( $user_id, $kind ) {
	$rates = array();
	$own   = get_user_meta( (int) $user_id, 'sxp_log_rates', true );
	$own   = is_array( $own ) ? $own : array();
	foreach ( sxp_log_kinds()[ $kind ]['rates'] ?? array() as $key => $rate ) {
		$rates[ $key ] = isset( $own[ $key ] ) && is_numeric( $own[ $key ] ) && (float) $own[ $key ] > 0 ? round( (float) $own[ $key ], 2 ) : (float) $rate[1];
	}
	return $rates;
}

// ---------- Months, moments and amounts ----------

/**
 * Is this a month as the records name one: 2027-01?
 */
function sxp_log_is_month( $month ) {
	return is_string( $month ) && 1 === preg_match( '/^20\d\d-(0[1-9]|1[0-2])$/', $month );
}

/**
 * The first day of a month, in South African time.
 */
function sxp_log_month_start( $month ) {
	return new DateTimeImmutable( $month . '-01 00:00:00', new DateTimeZone( 'Africa/Johannesburg' ) );
}

/**
 * A month as people read it: January 2027.
 */
function sxp_log_month_name( $month ) {
	return sxp_log_month_start( $month )->format( 'F Y' );
}

/**
 * The month before or after one.
 */
function sxp_log_month_step( $month, $by ) {
	return sxp_log_month_start( $month )->modify( ( $by < 0 ? '-' : '+' ) . abs( (int) $by ) . ' month' )->format( 'Y-m' );
}

/**
 * The months a person's task log reaches: from the month before their account was made (a year back when that is
 * not known) to this month. With no person: from the first month anyone logged a line for, for the administrators' list.
 *
 * @return string[] The first month and the last.
 */
function sxp_log_span( $user_id = 0 ) {
	$last  = sxp_now()->format( 'Y-m' );
	$first = $last;
	if ( $user_id ) {
		$user  = get_userdata( (int) $user_id );
		$made  = $user && ! empty( $user->user_registered ) ? strtotime( $user->user_registered . ' UTC' ) : 0;
		$first = $made ? sxp_log_month_step( sxp_demo_moment( $made )->format( 'Y-m' ), -1 ) : sxp_log_month_step( $last, -12 );
	} else {
		$kept  = (string) get_option( 'sxp_log_first', '' );
		$first = sxp_log_is_month( $kept ) ? $kept : $last;
	}
	return array( min( $first, $last ), $last );
}

/**
 * A moment as the page says it: Today at 14:10, Friday 5 February at 10:02 (with the year when it is another year's).
 */
function sxp_log_at( $seconds ) {
	$at  = sxp_demo_moment( $seconds );
	$now = sxp_now();
	if ( $at->format( 'Y-m-d' ) === $now->format( 'Y-m-d' ) ) {
		return 'Today at ' . $at->format( 'H:i' );
	}
	return $at->format( $at->format( 'Y' ) === $now->format( 'Y' ) ? 'l j F \a\t H:i' : 'l j F Y \a\t H:i' );
}

/**
 * An amount in cents as the pages write it: R1 234.00.
 */
function sxp_log_money( $cents ) {
	return 'R' . number_format( round( (float) $cents ) / 100, 2, '.', ' ' );
}

/**
 * A quantity as the pages write it: 1.5, 42.
 */
function sxp_log_num( $qty ) {
	$text = number_format( (float) $qty, 2, '.', '' );
	return false === strpos( $text, '.' ) ? $text : rtrim( rtrim( $text, '0' ), '.' );
}

// ---------- A month's record ----------

/**
 * The name a person's month goes by in the records: 31-2027-01.
 */
function sxp_log_key( $user_id, $month ) {
	return (int) $user_id . '-' . $month;
}

/**
 * One line as the pages use it, from what was kept. Null when it is not a line.
 */
function sxp_log_line( $kept ) {
	if ( ! is_array( $kept ) || empty( $kept['id'] ) || ! is_string( $kept['date'] ?? null ) || ! is_string( $kept['cat'] ?? null ) ) {
		return null;
	}
	return array(
		'id'      => (int) $kept['id'],
		'date'    => $kept['date'],
		'cat'     => $kept['cat'],
		'desc'    => is_string( $kept['desc'] ?? null ) ? $kept['desc'] : '',
		'qty'     => isset( $kept['qty'] ) && is_numeric( $kept['qty'] ) ? (float) $kept['qty'] : null,
		'rate'    => isset( $kept['rate'] ) && is_numeric( $kept['rate'] ) ? (float) $kept['rate'] : null,
		'link'    => is_string( $kept['link'] ?? null ) ? $kept['link'] : '',
		'notes'   => is_string( $kept['notes'] ?? null ) ? $kept['notes'] : '',
		'at'      => (int) ( $kept['at'] ?? 0 ),
		'edited'  => (int) ( $kept['edited'] ?? 0 ),
		'late'    => ! empty( $kept['late'] ),
		'removed' => (int) ( $kept['removed'] ?? 0 ),
		'files'   => sxp_log_files( $kept['files'] ?? array() ),
		'auto'    => is_string( $kept['auto'] ?? null ) ? $kept['auto'] : '',
	);
}

/**
 * One decision as the pages use it, from what was kept. Null when it is not one.
 */
function sxp_log_decision( $kept ) {
	if ( ! is_array( $kept ) || ! in_array( $kept['what'] ?? '', array( 'approved', 'rejected' ), true ) || empty( $kept['at'] ) ) {
		return null;
	}
	return array(
		'what'    => $kept['what'],
		'at'      => (int) $kept['at'],
		'by'      => (int) ( $kept['by'] ?? 0 ),
		'name'    => is_string( $kept['name'] ?? null ) ? $kept['name'] : '',
		'comment' => is_string( $kept['comment'] ?? null ) ? $kept['comment'] : '',
		'files'   => sxp_log_files( $kept['files'] ?? array() ),
	);
}

/**
 * A person's month: the record when there is one, else an empty month of the kind the person keeps now.
 *
 * @return array id (0 when nothing is kept yet), user, month, kind, lines (by date), next (the next line's number),
 *               submitted and changed (moments, 0 for never), rates (the ones the month counts with), signed
 *               (the name it was submitted under), again (it was submitted again after a rejection), decisions
 *               (each time an administrator approved or rejected it, the oldest first) and refs (what the site
 *               has added a line for by itself, so that it never adds one twice).
 */
function sxp_log_read( $user_id, $month ) {
	$user_id = (int) $user_id;
	$found   = get_posts(
		array(
			'post_type'        => sxp_log_type(),
			'post_status'      => 'publish',
			'posts_per_page'   => 1,
			'orderby'          => 'ID',
			'order'            => 'ASC',
			'no_found_rows'    => true,
			'suppress_filters' => true,
			'meta_query'       => array( // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_query -- one record, asked once a page.
				array(
					'key'     => '_sxp_log_key',
					'value'   => array( sxp_log_key( $user_id, $month ) ),
					'compare' => 'IN',
				),
			),
		)
	);
	return sxp_log_sheet( $found ? $found[0] : null, $user_id, $month );
}

/**
 * A month as the pages use it, from its record (or from nothing).
 */
function sxp_log_sheet( $post, $user_id, $month ) {
	$kept  = $post ? get_post_meta( $post->ID, '_sxp_log', true ) : array();
	$kept  = is_array( $kept ) ? $kept : array();
	$kinds = sxp_log_kinds();
	$kind  = isset( $kinds[ $kept['kind'] ?? '' ] ) ? $kept['kind'] : sxp_log_kind( $user_id );
	$lines = array();
	foreach ( (array) ( $kept['lines'] ?? array() ) as $line ) {
		$line = sxp_log_line( $line );
		if ( $line ) {
			$lines[] = $line;
		}
	}
	usort(
		$lines,
		function ( $a, $b ) {
			return ( $a['date'] <=> $b['date'] ) ?: ( $a['id'] <=> $b['id'] );
		}
	);
	// A month that is not submitted yet follows the person: someone who became a Subject Advisor And Tutor this
	// month logs both kinds of line in it from then on. Only when every line already there has a place in the new
	// kind of log; a submitted month keeps the kind it was submitted as. So does a month from before the change (the
	// month the role was given is noted on the account, inc/staff.php; without a note, the month it is now), so that
	// an earlier month of a tutor does not gain the Subject Advisor's base fee.
	$now_kind = sxp_log_kind( $user_id );
	if ( '' !== $now_kind && $now_kind !== $kind && empty( $kept['submitted'] ) ) {
		$since = 'both' === $now_kind ? (string) get_user_meta( (int) $user_id, 'sxp_both_since', true ) : '';
		$since = sxp_log_is_month( $since ) ? $since : sxp_now()->format( 'Y-m' );
		$fits  = (string) $month >= $since;
		foreach ( $lines as $line ) {
			$fits = $fits && null !== sxp_log_cat( $now_kind, $line['cat'] );
		}
		$kind = $fits ? $now_kind : $kind;
	}
	$decisions = array();
	foreach ( (array) ( $kept['decisions'] ?? array() ) as $one ) {
		$one = sxp_log_decision( $one );
		if ( $one ) {
			$decisions[] = $one;
		}
	}
	// The mark an administrator puts on an approved month once the payment is made (22 Dec).
	$paid      = is_array( $kept['paid'] ?? null ) && ! empty( $kept['paid']['at'] ) ? array(
		'at'   => (int) $kept['paid']['at'],
		'by'   => (int) ( $kept['paid']['by'] ?? 0 ),
		'name' => is_string( $kept['paid']['name'] ?? null ) ? $kept['paid']['name'] : '',
	) : null;
	$submitted = (int) ( $kept['submitted'] ?? 0 );
	$rates     = '' !== $kind ? sxp_log_rates( $user_id, $kind ) : array();
	// A submitted month counts with the rates it was submitted with.
	if ( $submitted && is_array( $kept['rates'] ?? null ) ) {
		foreach ( $rates as $key => $rate ) {
			if ( isset( $kept['rates'][ $key ] ) && is_numeric( $kept['rates'][ $key ] ) ) {
				$rates[ $key ] = (float) $kept['rates'][ $key ];
			}
		}
	}
	return array(
		'id'        => $post ? (int) $post->ID : 0,
		'user'      => (int) $user_id,
		'month'     => (string) $month,
		'kind'      => (string) $kind,
		'lines'     => $lines,
		'next'      => max( (int) ( $kept['next'] ?? 1 ), $lines ? max( array_column( $lines, 'id' ) ) + 1 : 1 ),
		'submitted' => $submitted,
		'changed'   => (int) ( $kept['changed'] ?? 0 ),
		'rates'     => $rates,
		'signed'    => is_string( $kept['signed'] ?? null ) ? $kept['signed'] : '',
		'again'     => ! empty( $kept['again'] ),
		'decisions' => $decisions,
		'paid'      => $paid,
		'refs'      => array_values( array_filter( (array) ( $kept['refs'] ?? array() ), 'is_string' ) ),
	);
}

/**
 * Keeps a month. The record is made with the month's first line.
 *
 * @param array $sheet From sxp_log_read(), changed.
 * @return bool Was it kept?
 */
function sxp_log_keep( $sheet ) {
	$id = (int) $sheet['id'];
	if ( ! $id ) {
		$user = get_userdata( (int) $sheet['user'] );
		$id   = wp_insert_post(
			wp_slash(
				array(
					'post_type'   => sxp_log_type(),
					'post_status' => 'publish',
					'post_title'  => ( $user ? $user->display_name : 'Account ' . (int) $sheet['user'] ) . ', ' . sxp_log_month_name( $sheet['month'] ),
					'post_author' => (int) $sheet['user'],
				)
			),
			true
		);
		if ( is_wp_error( $id ) || ! $id ) {
			return false;
		}
		$id = (int) $id;
		update_post_meta( $id, '_sxp_log_key', wp_slash( sxp_log_key( $sheet['user'], $sheet['month'] ) ) );
		update_post_meta( $id, '_sxp_log_month', wp_slash( $sheet['month'] ) );
		// The administrators' list reaches back to the first month anyone logged for.
		$first = (string) get_option( 'sxp_log_first', '' );
		if ( ! sxp_log_is_month( $first ) || $sheet['month'] < $first ) {
			update_option( 'sxp_log_first', $sheet['month'], false );
		}
	}
	update_post_meta(
		$id,
		'_sxp_log',
		wp_slash(
			array(
				'kind'      => $sheet['kind'],
				'lines'     => array_values( $sheet['lines'] ),
				'next'      => (int) $sheet['next'],
				'submitted' => (int) $sheet['submitted'],
				'changed'   => (int) $sheet['changed'],
				'rates'     => $sheet['submitted'] ? $sheet['rates'] : null,
				'signed'    => (string) $sheet['signed'],
				'again'     => ! empty( $sheet['again'] ),
				'decisions' => array_values( $sheet['decisions'] ?? array() ),
				'paid'      => is_array( $sheet['paid'] ?? null ) ? $sheet['paid'] : null,
				'refs'      => array_values( $sheet['refs'] ?? array() ),
			)
		)
	);
	return true;
}

/**
 * What a month comes to.
 *
 * @param array $sheet From sxp_log_read().
 * @return array fees (line's number => cents, or null for a line the base fee covers), rows (the invoice's: d, qty,
 *               rate, amount in cents), total (cents) and count (the lines that count).
 */
function sxp_log_work( $sheet ) {
	$kinds = sxp_log_kinds();
	$kind  = $kinds[ $sheet['kind'] ] ?? null;
	$out   = array(
		'fees'  => array(),
		'rows'  => array(),
		'total' => 0,
		'count' => 0,
	);
	if ( ! $kind ) {
		return $out;
	}
	$rates = $sheet['rates'];
	$m     = sxp_log_marking();
	$cents = function ( $rands ) {
		return (int) round( (float) $rands * 100 );
	};
	$sums  = array(); // category => the quantity logged
	$marks = array(
		'qty' => 0,
		'fee' => 0,
	);
	$own   = array();
	foreach ( $sheet['lines'] as $line ) {
		$cat = sxp_log_cat( $sheet['kind'], $line['cat'] );
		$qty = (float) ( $line['qty'] ?? 0 );
		$fee = null;
		if ( $cat && $cat['tier'] ) {
			$fee = $qty > 0 ? $cents( $m['base'] + $m['step'] * max( 0, (int) floor( ( $qty - $m['first'] ) / $m['block'] ) ) ) : 0;
		} elseif ( $cat && $cat['own'] ) {
			$fee = (int) round( $qty * $cents( $line['rate'] ?? 0 ) );
		} elseif ( $cat && '' !== $cat['rate'] ) {
			$fee = (int) round( $qty * $cents( $rates[ $cat['rate'] ] ?? 0 ) );
		}
		$out['fees'][ $line['id'] ] = $fee;
		if ( $line['removed'] ) {
			continue;
		}
		++$out['count'];
		$sums[ $line['cat'] ] = ( $sums[ $line['cat'] ] ?? 0 ) + $qty;
		if ( $cat && $cat['tier'] ) {
			$marks['qty'] += $qty;
			$marks['fee'] += $fee;
		} elseif ( $cat && $cat['own'] ) {
			$own[] = array(
				'd'      => $kind['own'] . ': ' . $line['desc'],
				'qty'    => sxp_log_num( $qty ),
				'rate'   => sxp_log_money( $cents( $line['rate'] ?? 0 ) ),
				'amount' => $fee,
			);
		}
	}
	if ( '' !== $kind['base'] ) {
		$out['rows'][] = array(
			'd'      => $kind['base'],
			'qty'    => '1',
			'rate'   => sxp_log_money( $cents( $rates['base'] ?? 0 ) ),
			'amount' => $cents( $rates['base'] ?? 0 ),
		);
	}
	foreach ( $kind['services'] as $service ) {
		$qty = 0;
		foreach ( $service[1] as $cat ) {
			$qty += $sums[ $cat ] ?? 0;
		}
		$out['rows'][] = array(
			'd'      => $service[0],
			'qty'    => sxp_log_num( $qty ),
			'rate'   => sxp_log_money( $cents( $rates[ $service[2] ] ?? 0 ) ),
			'amount' => (int) round( $qty * $cents( $rates[ $service[2] ] ?? 0 ) ),
		);
	}
	$out['rows'][] = array(
		'd'      => sxp_log_marking_word(),
		'qty'    => sxp_log_num( $marks['qty'] ) . ' scripts',
		'rate'   => 'Tiered',
		'amount' => (int) $marks['fee'],
	);
	$out['rows']   = array_merge( $out['rows'], $own );
	$out['total']  = (int) array_sum( array_column( $out['rows'], 'amount' ) );
	return $out;
}

/**
 * What a line says under its description: "1.5 hours, R105.00", or that the base fee covers it.
 *
 * @param string   $kind The kind of task log.
 * @param array    $line From sxp_log_read().
 * @param int|null $fee  From sxp_log_work().
 */
function sxp_log_line_sum( $kind, $line, $fee ) {
	$cat = sxp_log_cat( $kind, $line['cat'] );
	$qty = (float) ( $line['qty'] ?? 0 );
	if ( null === $fee || ! $cat ) {
		return 'Covered by the monthly base fee';
	}
	if ( $cat['own'] ) {
		return sxp_log_num( $qty ) . ' at ' . sxp_log_money( round( (float) $line['rate'] * 100 ) ) . ', ' . sxp_log_money( $fee );
	}
	return sxp_log_num( $qty ) . ' ' . ( 1.0 === $qty ? preg_replace( '/s$/', '', $cat['unit'] ) : $cat['unit'] ) . ', ' . sxp_log_money( $fee );
}

/**
 * A moment as a sentence carries it: "today at 14:10", "on Friday 5 February at 10:02".
 *
 * @param int  $seconds The moment.
 * @param bool $long    For the PDF: always the day in full, with its year.
 */
function sxp_log_on( $seconds, $long = false ) {
	if ( $long ) {
		return 'on ' . sxp_demo_when( $seconds );
	}
	$at = sxp_log_at( $seconds );
	return 0 === strpos( $at, 'Today ' ) ? 'today ' . substr( $at, 6 ) : 'on ' . $at;
}

/**
 * What a line says about itself: removed, edited, added after the month was submitted, or added by the site.
 *
 * @param array $line From sxp_log_read().
 * @param bool  $long For the PDF: the day in full, with its year.
 */
function sxp_log_line_mark( $line, $long = false ) {
	if ( $line['removed'] ) {
		return 'Removed ' . sxp_log_on( $line['removed'], $long );
	}
	if ( $line['edited'] ) {
		return 'Edited ' . sxp_log_on( $line['edited'], $long );
	}
	if ( $line['late'] ) {
		return 'Added after submitting, ' . sxp_log_on( $line['at'], $long );
	}
	if ( '' === $line['auto'] ) {
		return '';
	}
	// A finished demo review and a submitted observation each add their own line (inc/observe.php).
	return ( 0 === strpos( $line['auto'], 'observe-' ) ? 'Added from Observations ' : 'Added from Demo Reviews ' ) . sxp_log_on( $line['at'], $long );
}

/**
 * When a submitted month was last changed: a line, or the person's invoice details. 0 when it was not.
 */
function sxp_log_changed( $sheet, $details ) {
	if ( ! $sheet['submitted'] ) {
		return 0;
	}
	// A line's change is only stamped once the month is submitted; the details count when they were saved after that.
	$at   = (int) $sheet['changed'];
	$then = (int) ( $details['at'] ?? 0 );
	return $then > $sheet['submitted'] ? max( $at, $then ) : $at;
}

/**
 * The newest decision on a month, or null.
 */
function sxp_log_last( $sheet ) {
	return $sheet['decisions'] ? $sheet['decisions'][ count( $sheet['decisions'] ) - 1 ] : null;
}

/**
 * Where a month stands: open (not submitted), wait (to be approved), approved or rejected. A decision counts for
 * the submission it was made on, and a change after a month was approved puts it back to waiting.
 */
function sxp_log_state( $sheet, $details ) {
	if ( ! $sheet['submitted'] ) {
		return 'open';
	}
	$last = sxp_log_last( $sheet );
	if ( ! $last || $last['at'] < $sheet['submitted'] ) {
		return 'wait';
	}
	if ( 'rejected' === $last['what'] ) {
		return 'rejected';
	}
	return sxp_log_changed( $sheet, $details ) > $last['at'] ? 'wait' : 'approved';
}

/**
 * Is a month marked as paid? 'paid' when it is approved and the mark was made on that approval; 'before' when a
 * mark is there from earlier (the month was changed, rejected or approved again since: the mark stays as a fact,
 * and the month can be marked again); '' when there is none.
 */
function sxp_log_paid( $sheet, $details ) {
	if ( empty( $sheet['paid'] ) ) {
		return '';
	}
	$last = sxp_log_last( $sheet );
	return 'approved' === sxp_log_state( $sheet, $details ) && $last && $sheet['paid']['at'] >= $last['at'] ? 'paid' : 'before';
}

/**
 * The day a month is due: the 3rd of the next month.
 */
function sxp_log_due( $month ) {
	return sxp_log_month_start( sxp_log_month_step( $month, 1 ) )->modify( '+2 days' );
}

/**
 * Where a month stands, in a sentence.
 *
 * @param array $sheet   From sxp_log_read().
 * @param array $details From sxp_log_details().
 * @param bool  $long    For the PDF.
 * @param bool  $own     The person reads it themselves (an administrator is not told how long is left).
 */
function sxp_log_status( $sheet, $details, $long = false, $own = true ) {
	if ( $sheet['submitted'] ) {
		$state   = sxp_log_state( $sheet, $details );
		$last    = sxp_log_last( $sheet );
		$changed = sxp_log_changed( $sheet, $details );
		$say     = ( $sheet['again'] ? 'Submitted again ' : 'Submitted ' ) . sxp_log_on( $sheet['submitted'], $long ) . '.';
		if ( 'approved' === $state || 'rejected' === $state ) {
			$say .= ( 'approved' === $state ? ' Approved ' : ' Rejected ' ) . sxp_log_on( $last['at'], $long ) . ' by ' . $last['name'] . '.';
		}
		$paid = sxp_log_paid( $sheet, $details );
		if ( 'paid' === $paid ) {
			$say .= ' Marked as paid ' . sxp_log_on( $sheet['paid']['at'], $long ) . ' by ' . $sheet['paid']['name'] . '.';
		} elseif ( 'before' === $paid ) {
			$say .= ' A payment was marked ' . sxp_log_on( $sheet['paid']['at'], $long ) . ', before the last decision.';
		}
		if ( $changed ) {
			$say .= ' Changed since, last ' . sxp_log_on( $changed, $long ) . '.';
		}
		if ( 'wait' === $state && $last && 'approved' === $last['what'] && $last['at'] >= $sheet['submitted'] ) {
			$say .= ' It waits to be approved again.';
		}
		return $say;
	}
	if ( $long ) {
		return 'Pro forma: not submitted yet.';
	}
	$due   = sxp_log_due( $sheet['month'] );
	$today = sxp_now()->format( 'Y-m-d' );
	if ( $due->format( 'Y-m-d' ) < $today ) {
		return 'Not submitted yet. It was due on ' . $due->format( 'l j F' ) . '.';
	}
	if ( $due->format( 'Y-m-d' ) === $today ) {
		return 'Not submitted yet. ' . ( $own ? 'You have less than 24 hours left to submit.' : 'It is due today.' );
	}
	return 'Not submitted yet. Submit it by ' . $due->format( 'l j F' ) . '.';
}

// ---------- A person's invoice details ----------

/**
 * The invoice details a person fills in once: the box's name => its label.
 */
function sxp_log_details_fields() {
	return array(
		'name'    => 'Full Name',
		'idno'    => 'ID Number',
		'address' => 'Address',
		'phone'   => 'Phone',
		'holder'  => 'Account Holder',
		'bank'    => 'Bank',
		'account' => 'Account Number',
		'branch'  => 'Branch Code',
		'type'    => 'Account Type',
	);
}

/**
 * The kinds of bank account the form offers.
 */
function sxp_log_account_types() {
	return array( 'Savings', 'Cheque', 'Transmission' );
}

/**
 * A person's invoice details, opened: each box of sxp_log_details_fields(), and at (when they were last saved; 0
 * for never). Until they are saved, only the name is there, from the account.
 */
function sxp_log_details( $user_id ) {
	$user = get_userdata( (int) $user_id );
	$out  = array_fill_keys( array_keys( sxp_log_details_fields() ), '' ) + array( 'at' => 0 );
	$kept = json_decode( sxp_secret_open( get_user_meta( (int) $user_id, 'sxp_log_details', true ) ), true );
	if ( is_array( $kept ) ) {
		foreach ( $out as $key => $none ) {
			if ( isset( $kept[ $key ] ) && is_scalar( $kept[ $key ] ) ) {
				$out[ $key ] = 'at' === $key ? (int) $kept[ $key ] : (string) $kept[ $key ];
			}
		}
	}
	if ( '' === $out['name'] && $user ) {
		$out['name'] = (string) $user->display_name;
	}
	return $out;
}

/**
 * Are a person's invoice details all there?
 */
function sxp_log_details_done( $details ) {
	foreach ( array_keys( sxp_log_details_fields() ) as $key ) {
		if ( '' === trim( (string) ( $details[ $key ] ?? '' ) ) ) {
			return false;
		}
	}
	return ! empty( $details['at'] );
}

/**
 * The end of a number, for the page: the whole number is only in the PDF.
 */
function sxp_log_tail( $number, $digits ) {
	return substr( preg_replace( '/\D/', '', (string) $number ), -1 * (int) $digits );
}

// ---------- Who sees what ----------

/**
 * May this person see that person's task log? Their own, and a director and a Payments VA everyone's (inc/va.php).
 */
function sxp_log_may_see( $viewer_id, $owner_id ) {
	$viewer_id = (int) $viewer_id;
	if ( ! $viewer_id || ! $owner_id ) {
		return false;
	}
	return user_can( $viewer_id, 'sxp_payments' ) || ( $viewer_id === (int) $owner_id && '' !== sxp_log_kind( $viewer_id ) );
}

/**
 * What a person is, for the administrators' list and the PDF: "CAPS Grade 11 Life Sciences Tutor", "Tutor",
 * "Life Sciences Subject Advisor".
 */
function sxp_log_title( $user_id, $kind ) {
	$title = sxp_team_title( (int) $user_id );
	$now   = sxp_log_kind( $user_id );
	if ( 'tutor' === $kind ) {
		// An older month of someone who is a Subject Advisor as well by now: their title is no course's name.
		return '' === $title || 'Tutor' === $title || 'tutor' !== $now ? 'Tutor' : $title . ' Tutor';
	}
	if ( 'both' === $kind ) {
		return '' === $title || 'both' !== $now ? 'Subject Advisor And Tutor' : $title;
	}
	return '' === $title || 'sa' !== $now ? 'Subject Advisor' : $title;
}

/**
 * The subject and grades a person works with, for the head of the PDF: a tutor's courses, or a Subject Advisor's
 * subjects with "Grades 10 to 12". Someone who is both: their subjects, then any course they tutor in another subject.
 */
function sxp_log_what( $user_id, $kind ) {
	$out     = array();
	$courses = array();
	if ( 'tutor' !== $kind ) {
		foreach ( sxp_advisor_subjects( (int) $user_id ) as $subject ) {
			$out[] = sxp_team_subject( $subject );
		}
	}
	if ( 'sa' !== $kind ) {
		$known = sxp_courses_expected();
		foreach ( sxp_tutor_course_keys( (int) $user_id ) as $key ) {
			if ( isset( $known[ $key ] ) && ! in_array( $known[ $key ]['subject'], $out, true ) ) {
				$courses[] = $known[ $key ]['title'];
			}
		}
	}
	if ( 'tutor' === $kind ) {
		return implode( ', ', $courses );
	}
	// A Subject Advisor works with every grade of their subjects.
	$subjects = implode( ', ', $out ) . ( $out ? ', Grades 10 to 12' : '' );
	return implode( '; ', array_filter( array( $subjects, implode( ', ', $courses ) ) ) );
}

/**
 * A person's first subject, for the colour of their square in the administrators' list. '' when there is none.
 */
function sxp_log_subject( $user_id, $kind ) {
	if ( 'tutor' !== $kind ) {
		$subjects = sxp_advisor_subjects( (int) $user_id );
		if ( $subjects || 'sa' === $kind ) {
			return $subjects ? sxp_team_subject( $subjects[0] ) : '';
		}
	}
	$known = sxp_courses_expected();
	$keys  = sxp_tutor_course_keys( (int) $user_id );
	return $keys && isset( $known[ $keys[0] ] ) ? (string) $known[ $keys[0] ]['subject'] : '';
}

/**
 * Everyone's month, for the administrators: the tutors and Subject Advisors there are now, and anyone else who
 * logged a line for the month, by name.
 *
 * @return array[] Each: user, name, kind, title, subject, count, total (cents), state (see sxp_log_state()) and
 *                 words (where the month stands, in a sentence).
 */
function sxp_log_list( $month ) {
	$ids = array_merge(
		sxp_advisor_ids(),
		array_map( 'intval', (array) get_users( array( 'capability' => 'edit_tutor_course', 'fields' => 'ID' ) ) )
	);
	$kept = get_posts(
		array(
			'post_type'        => sxp_log_type(),
			'post_status'      => 'publish',
			'posts_per_page'   => 500,
			'orderby'          => 'ID',
			'order'            => 'ASC',
			'no_found_rows'    => true,
			'suppress_filters' => true,
			'meta_query'       => array( // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_query -- one month's records, for the administrators' list.
				array(
					'key'     => '_sxp_log_month',
					'value'   => array( (string) $month ),
					'compare' => 'IN',
				),
			),
		)
	);
	$have = array();
	foreach ( $kept as $post ) {
		$have[ (int) $post->post_author ] = $post;
	}
	$rows = array();
	foreach ( array_unique( array_merge( $ids, array_keys( $have ) ) ) as $id ) {
		$user = get_userdata( $id );
		if ( ! $user ) {
			continue;
		}
		$sheet = sxp_log_sheet( $have[ $id ] ?? null, $id, $month );
		// Someone on the team who keeps no task log (an administrator who also tutors) is not in the list.
		if ( '' === $sheet['kind'] || ( ! isset( $have[ $id ] ) && '' === sxp_log_kind( $user ) ) ) {
			continue;
		}
		$work    = sxp_log_work( $sheet );
		$details = $sheet['submitted'] ? sxp_log_details( $id ) : array();
		$state   = sxp_log_state( $sheet, $details );
		$rows[]  = array(
			'user'      => $id,
			'name'      => (string) $user->display_name,
			'kind'      => $sheet['kind'],
			'title'     => sxp_log_title( $id, $sheet['kind'] ),
			'subject'   => sxp_log_subject( $id, $sheet['kind'] ),
			'count'     => $work['count'],
			'total'     => $work['total'],
			'state'     => $state,
			'paid'      => 'paid' === sxp_log_paid( $sheet, $details ),
			'words'     => 'open' === $state ? ( $work['count'] ? 'Not submitted yet.' : 'Nothing logged yet.' ) : sxp_log_status( $sheet, $details ),
		);
	}
	usort(
		$rows,
		function ( $a, $b ) {
			return strcasecmp( $a['name'], $b['name'] ) ?: ( $a['user'] <=> $b['user'] );
		}
	);
	return $rows;
}

// ---------- The PDF ----------

/**
 * Everything the PDF prints for a person's month, ready to print: the theme's assets/js/task-log-pdf.js lays it out.
 * It holds the person's ID number and banking details in full, so it is only ever sent to someone who may see them.
 */
function sxp_log_pdf( $user_id, $month ) {
	$user_id = (int) $user_id;
	$user    = get_userdata( $user_id );
	$sheet   = sxp_log_read( $user_id, $month );
	$kind    = sxp_log_kinds()[ $sheet['kind'] ];
	$work    = sxp_log_work( $sheet );
	$details = sxp_log_details( $user_id );
	$name    = '' !== $details['name'] ? $details['name'] : ( $user ? (string) $user->display_name : '' );
	$start   = sxp_log_month_start( $month );
	$now     = sxp_now();
	$rows    = array();
	foreach ( $sheet['lines'] as $line ) {
		$cat    = sxp_log_cat( $sheet['kind'], $line['cat'] );
		$fee    = $work['fees'][ $line['id'] ] ?? null;
		$rows[] = array(
			'date'        => DateTimeImmutable::createFromFormat( '!Y-m-d', $line['date'] )->format( 'j M' ),
			'category'    => $line['cat'],
			'description' => $line['desc'],
			'qty'         => null === $line['qty'] ? '' : sxp_log_num( $line['qty'] ),
			'unit'        => $cat && ! $cat['own'] ? $cat['unit'] : '',
			'fee'         => $line['removed'] || null === $fee ? '' : sxp_log_money( $fee ),
			'evidence'    => implode(
				"\n",
				array_filter(
					array_merge(
						array( $line['link'] ),
						array_map(
							function ( $file ) {
								return 'File: ' . $file['name'] . ' (' . strtoupper( $file['ext'] ) . ')';
							},
							$line['files']
						)
					)
				)
			),
			'notes'       => $line['notes'],
			'mark'        => sxp_log_line_mark( $line, true ),
			'removed'     => (bool) $line['removed'],
		);
	}
	$fact = function ( $key ) {
		return function_exists( 'sxp_fact' ) ? (string) sxp_fact( $key ) : '';
	};
	$services = array();
	foreach ( $work['rows'] as $row ) {
		$services[] = array(
			'd'      => $row['d'],
			'qty'    => $row['qty'],
			'rate'   => $row['rate'],
			'amount' => sxp_log_money( $row['amount'] ),
		);
	}
	return array(
		'file'    => 'ScienceXperts-Task-Log-' . trim( preg_replace( '/[^A-Za-z]+/', '-', $name ), '-' ) . '-' . $month . '.pdf',
		'footer'  => 'Downloaded on ' . $now->format( 'j F Y' ) . ' from the ScienceXperts dashboard.',
		'log'     => array(
			'title' => $kind['log'],
			'who'   => array( $kind['word'], $name ),
			'what'  => array( 'Subject And Grades', sxp_log_what( $user_id, $sheet['kind'] ) ),
			'month' => array( 'Month', $start->format( 'F Y' ) ),
			'heads' => array( 'Date', 'Category', 'Description', 'Qty', 'Unit', 'Fee', 'Evidence', 'Notes' ),
			'rows'  => $rows,
			'none'  => 'No lines were logged for ' . $start->format( 'F Y' ) . '.',
			'guide' => $kind['guide'],
		),
		'invoice' => array(
			'title'             => ( $sheet['submitted'] ? '' : 'Pro Forma ' ) . $kind['invoice'],
			'draft'             => ! $sheet['submitted'],
			'status'            => sxp_log_status( $sheet, $details, true ),
			'facts'             => array(
				array( 'Invoice no.', $kind['prefix'] . '-' . $month . '-' . str_pad( (string) $user_id, 3, '0', STR_PAD_LEFT ) ),
				array( 'Invoice date', ( $sheet['submitted'] ? sxp_demo_moment( $sheet['submitted'] ) : $now )->format( 'j F Y' ) ),
				array( 'Service period', $start->format( 'j F Y' ) . ' to ' . $start->modify( 'last day of this month' )->format( 'j F Y' ) ),
			),
			'from_title'        => 'From (' . $kind['word'] . ')',
			'to_title'          => 'To',
			'from'              => array(
				array( 'Full name', $name ),
				array( 'ID number', $details['idno'] ),
				array( 'Address', $details['address'] ),
				array( 'Email', $user ? (string) $user->user_email : '' ),
				array( 'Phone', $details['phone'] ),
			),
			'to'                => array_values( array_filter( array( $fact( 'company' ), '' !== $fact( 'company_no' ) ? 'Registration number ' . $fact( 'company_no' ) : '', $fact( 'email' ), $fact( 'address' ) ) ) ),
			'services_title'    => 'Services Rendered This Period',
			'services_heads'    => array( 'Description', 'Qty', 'Rate', 'Amount' ),
			'services'          => $services,
			'total'             => array( 'Total Due', sxp_log_money( $work['total'] ) ),
			'bank_title'        => 'Banking Details For EFT',
			'bank'              => array(
				array( 'Account holder', $details['holder'] ),
				array( 'Bank', $details['bank'] ),
				array( 'Account number', $details['account'] ),
				array( 'Branch code', $details['branch'] ),
				array( 'Account type', $details['type'] ),
			),
			'declaration_title' => 'Declaration',
			'declaration'       => $kind['declaration'],
			'signed'            => $sheet['submitted']
				? 'Confirmed on the ScienceXperts dashboard by ' . ( '' !== $sheet['signed'] ? $sheet['signed'] : $name ) . ' on ' . sxp_demo_when( $sheet['submitted'] ) . '.'
				: 'Not confirmed yet: the declaration is confirmed when the task log is submitted.',
			'notes'             => $kind['notes'],
		),
	);
}

/**
 * The one-time code the Download PDF button carries, for one viewer, one person and one month.
 */
function sxp_log_pdf_code( $viewer_id, $owner_id, $month ) {
	return wp_create_nonce( 'sxp_log_pdf_' . (int) $viewer_id . '_' . (int) $owner_id . '_' . $month );
}

// ---------- What the forms send ----------

/**
 * What came of a form, for the page to show: which form (line, details or submit), errors (box => line; 'form' for
 * the whole form) and values (what was typed, so it is not lost).
 */
function sxp_log_try( $set = null ) {
	static $try = array(
		'form'   => '',
		'errors' => array(),
		'values' => null,
	);
	if ( is_array( $set ) ) {
		$try = $set + array(
			'form'   => '',
			'errors' => array(),
			'values' => null,
		);
	}
	return $try;
}

/**
 * The one-time code a month's forms carry.
 */
function sxp_log_code( $user_id, $month ) {
	return wp_create_nonce( 'sxp_log_' . (int) $user_id . '_' . $month );
}

/**
 * The lines the forms show when something is not right.
 */
function sxp_log_words( $which ) {
	$limits = sxp_log_limits();
	$lines  = array(
		'desc'     => 'Say what was done.',
		'desc_len' => 'Keep the description under ' . $limits['desc'] . ' characters.',
		'notes'    => 'Keep the notes under ' . $limits['notes'] . ' characters.',
		'hours'    => 'Enter the hours, for example 1.5.',
		'whole'    => 'Enter a whole number.',
		'number'   => 'Enter how many.',
		'rate'     => 'Enter the rate that was approved.',
		'link'     => 'Enter a link that starts with https://',
		'approval' => 'Add the approval: a link or a file.',
		'files'    => 'Add up to ' . $limits['files'] . ' files.',
		'say'      => 'Say what needs to change.',
		'say_len'  => 'Keep the comment under ' . $limits['say'] . ' characters.',
		'decided'  => 'That has been done already.',
		'unsent'   => 'This task log has not been submitted.',
		'unapproved' => 'This task log is not approved, so it cannot be marked as paid.',
		'paid'     => 'This task log is already marked as paid.',
		'cat'      => 'Choose a category.',
		'many'     => 'A task log takes up to ' . $limits['lines'] . ' lines a month.',
		'gone'     => 'That line is no longer there.',
		'again'    => 'Something went wrong while sending the form. Please try again.',
		'often'    => 'Too many changes were saved from this connection. Please try again in an hour.',
		'keep'     => 'We could not save this just now. Please try again in a few minutes.',
		'fill'     => 'Fill this in.',
		'idno'     => 'Enter your ID or passport number.',
		'phone'    => 'Enter a phone number with at least 10 digits.',
		'account'  => 'Check the account number.',
		'branch'   => 'A branch code has 6 digits.',
		'none'     => 'Add a line first.',
		'details'  => 'Add your invoice details first.',
		'agree'    => 'Tick the box to confirm.',
		'done'     => 'This task log has been submitted already.',
	);
	return $lines[ $which ] ?? '';
}

/**
 * The month a visit to the page is about: the one in the address when the person's task log reaches it, else this month.
 */
function sxp_log_asked_month( $user_id = 0 ) {
	$span  = sxp_log_span( $user_id );
	$month = sxp_asked( 'month' );
	return sxp_log_is_month( $month ) && $month >= $span[0] && $month <= $span[1] ? $month : $span[1];
}

/**
 * A number a form sent, with a comma or a point: null when it is not a number.
 */
function sxp_log_posted_number( $name ) {
	$typed = str_replace( array( ',', ' ' ), array( '.', '' ), sxp_posted( $name ) );
	return 1 === preg_match( '/^\d{1,7}(\.\d{1,2})?$/', $typed ) ? (float) $typed : null;
}

/**
 * Answers the Task Log page's forms and its Download PDF button, before the page is drawn.
 */
function sxp_log_handle() {
	if ( ! is_page( 'task-log' ) || ! is_user_logged_in() ) {
		return;
	}
	$me = get_current_user_id();

	// The PDF's words and amounts, asked for by the button's script.
	if ( '' !== sxp_asked( 'pdf' ) ) {
		$owner = user_can( $me, 'sxp_payments' ) ? (int) sxp_asked( 'who' ) : $me;
		$month = sxp_asked( 'month' );
		$span  = sxp_log_span( $owner );
		nocache_headers();
		if ( ! sxp_log_may_see( $me, $owner ) || ! sxp_log_is_month( $month ) || $month > $span[1] || ! wp_verify_nonce( sxp_asked( 'pdf' ), 'sxp_log_pdf_' . $me . '_' . $owner . '_' . $month ) ) {
			wp_send_json( array( 'ok' => false ) );
		}
		$sheet = sxp_log_read( $owner, $month );
		if ( '' === $sheet['kind'] ) {
			wp_send_json( array( 'ok' => false ) );
		}
		wp_send_json(
			array(
				'ok'   => true,
				'data' => sxp_log_pdf( $owner, $month ),
			)
		);
	}

	// A line's proof or a decision's supporting file: only for the person and the administrators.
	if ( '' !== sxp_asked( 'file' ) ) {
		$owner = user_can( $me, 'sxp_payments' ) ? ( (int) sxp_asked( 'who' ) ?: $me ) : $me;
		$month = sxp_asked( 'month' );
		$found = null;
		if ( sxp_log_may_see( $me, $owner ) && sxp_log_is_month( $month ) && 1 === preg_match( '/^([ld])(\d{1,4})-(\d)$/', sxp_asked( 'file' ), $part ) ) {
			$sheet = sxp_log_read( $owner, $month );
			$files = array();
			if ( 'd' === $part[1] ) {
				$files = $sheet['decisions'][ (int) $part[2] - 1 ]['files'] ?? array();
			} else {
				foreach ( $sheet['lines'] as $line ) {
					if ( $line['id'] === (int) $part[2] ) {
						$files = $line['files'];
					}
				}
			}
			$found = $files[ (int) $part[3] - 1 ] ?? null;
		}
		if ( ! $found ) {
			wp_die( 'This file is no longer on the site.', '', array( 'response' => 404 ) );
		}
		sxp_file_send( $found, sxp_log_folder(), sanitize_title( $found['name'] ) ?: 'file', sxp_log_file_kinds( true ) );
	}

	$form = sxp_posted( 'sxp_log' );
	if ( ! sxp_is_post() || ! in_array( $form, array( 'line', 'remove', 'details', 'submit', 'decide', 'paid' ), true ) ) {
		return;
	}

	// An administrator marks an approved month as paid, once the payment is made. The person is told by email.
	if ( 'paid' === $form ) {
		$owner = (int) sxp_asked( 'who' );
		$month = sxp_asked( 'month' );
		if ( ! user_can( $me, 'sxp_payments' ) || ! $owner || ! sxp_log_is_month( $month ) ) {
			return;
		}
		$fail = function ( $line ) {
			sxp_log_try(
				array(
					'form'   => 'paid',
					'errors' => array( 'form' => $line ),
					'values' => array(),
				)
			);
		};
		if ( ! wp_verify_nonce( sxp_posted( 'code' ), 'sxp_log_paid_' . $me . '_' . $owner . '_' . $month ) ) {
			$fail( sxp_log_words( 'again' ) );
			return;
		}
		$sheet   = sxp_log_read( $owner, $month );
		$details = sxp_log_details( $owner );
		if ( '' === $sheet['kind'] || 'approved' !== sxp_log_state( $sheet, $details ) ) {
			$fail( sxp_log_words( 'unapproved' ) );
			return;
		}
		if ( 'paid' === sxp_log_paid( $sheet, $details ) ) {
			$fail( sxp_log_words( 'paid' ) );
			return;
		}
		if ( ! sxp_within_limit( 'task-log-' . $me, 240 ) ) {
			$fail( sxp_log_words( 'often' ) );
			return;
		}
		$user          = get_userdata( $me );
		$sheet['paid'] = array(
			'at'   => sxp_now()->getTimestamp(),
			'by'   => $me,
			'name' => $user ? (string) $user->display_name : '',
		);
		if ( ! sxp_log_keep( $sheet ) ) {
			$fail( sxp_log_words( 'keep' ) );
			return;
		}
		sxp_log_mail_paid( $sheet );
		if ( function_exists( 'sxp_did' ) ) {
			$whose = get_userdata( (int) $owner );
			sxp_did( 'Task Logs', 'Marked the ' . sxp_log_month_name( $month ) . ' task log of ' . ( $whose ? $whose->display_name : 'someone no longer on the site' ) . ' as paid.' );
		}
		nocache_headers();
		wp_safe_redirect( sxp_page_url( 'tasklog', array( 'who' => (string) $owner, 'month' => $month, 'did' => 'paid' ) ) );
		exit;
	}

	// An administrator approves or rejects a submitted month: a comment (needed to reject) and supporting files.
	if ( 'decide' === $form ) {
		$owner = (int) sxp_asked( 'who' );
		$month = sxp_asked( 'month' );
		$what  = sxp_posted( 'what' );
		if ( ! user_can( $me, 'sxp_payments' ) || ! $owner || ! sxp_log_is_month( $month ) || ! in_array( $what, array( 'approved', 'rejected' ), true ) ) {
			return;
		}
		$values = array(
			'what'    => $what,
			'comment' => sxp_posted( 'comment', 'message' ),
		);
		$fail   = function ( $errors ) use ( $values ) {
			sxp_log_try(
				array(
					'form'   => 'decide',
					'errors' => $errors,
					'values' => $values,
				)
			);
		};
		if ( ! wp_verify_nonce( sxp_posted( 'code' ), 'sxp_log_decide_' . $me . '_' . $owner . '_' . $month ) ) {
			$fail( array( 'form' => sxp_log_words( 'again' ) ) );
			return;
		}
		$sheet  = sxp_log_read( $owner, $month );
		$state  = '' === $sheet['kind'] ? 'open' : sxp_log_state( $sheet, sxp_log_details( $owner ) );
		$limits = sxp_log_limits();
		$errors = array();
		if ( 'open' === $state ) {
			$errors['form'] = sxp_log_words( 'unsent' );
		} elseif ( $state === $what ) {
			$errors['form'] = sxp_log_words( 'decided' );
		} elseif ( 'rejected' === $what && '' === $values['comment'] ) {
			$errors['comment'] = sxp_log_words( 'say' );
		} elseif ( sxp_plan_len( $values['comment'] ) > $limits['say'] ) {
			$errors['comment'] = sxp_log_words( 'say_len' );
		} elseif ( count( sxp_upload_list( 'proof' ) ) > $limits['files'] ) {
			$errors['files'] = sxp_log_words( 'files' );
		} elseif ( ! sxp_within_limit( 'task-log-' . $me, 240 ) ) {
			$errors['form'] = sxp_log_words( 'often' );
		}
		if ( $errors ) {
			$fail( $errors );
			return;
		}
		$files = sxp_files_take( 'proof', sxp_log_file_kinds( true ), sxp_log_folder(), $limits['files'], 8, 'a PDF, a JPG, a PNG, or a Word or Excel document' );
		if ( is_wp_error( $files ) ) {
			$fail( array( 'files' => $files->get_error_message() ) );
			return;
		}
		$user     = get_userdata( $me );
		$decision = array(
			'what'    => $what,
			'at'      => sxp_now()->getTimestamp(),
			'by'      => $me,
			'name'    => $user ? (string) $user->display_name : '',
			'comment' => $values['comment'],
			'files'   => $files,
		);
		$sheet['decisions'][] = $decision;
		if ( ! sxp_log_keep( $sheet ) ) {
			sxp_file_remove( $files, sxp_log_folder() );
			$fail( array( 'form' => sxp_log_words( 'keep' ) ) );
			return;
		}
		sxp_log_mail_decided( $sheet, $decision );
		if ( function_exists( 'sxp_did' ) ) {
			$whose = get_userdata( (int) $owner );
			sxp_did( 'Task Logs', ( 'approved' === $what ? 'Approved' : 'Rejected' ) . ' the ' . sxp_log_month_name( $month ) . ' task log of ' . ( $whose ? $whose->display_name : 'someone no longer on the site' ) . '.' );
		}
		nocache_headers();
		wp_safe_redirect( sxp_page_url( 'tasklog', array( 'who' => (string) $owner, 'month' => $month, 'did' => $what ) ) );
		exit;
	}

	$kind = sxp_log_kind( $me );
	if ( '' === $kind ) {
		return; // an administrator reads the task logs, and changes no line
	}
	$month = sxp_log_asked_month( $me );
	$fail  = function ( $errors, $values = null ) use ( $form ) {
		sxp_log_try(
			array(
				'form'   => 'remove' === $form ? 'line' : $form,
				'errors' => $errors,
				'values' => $values,
			)
		);
	};
	if ( sxp_asked( 'month' ) !== $month || ! wp_verify_nonce( sxp_posted( 'code' ), 'sxp_log_' . $me . '_' . $month ) ) {
		$fail( array( 'form' => sxp_log_words( 'again' ) ) );
		return;
	}
	$stamp = sxp_now()->getTimestamp();
	$back  = function ( $did ) use ( $month ) {
		nocache_headers();
		wp_safe_redirect( sxp_page_url( 'tasklog', array( 'month' => $month, 'did' => $did ) ) );
		exit;
	};

	// The invoice details: kept once, on the account, locked.
	if ( 'details' === $form ) {
		$values = array();
		$errors = array();
		foreach ( array_keys( sxp_log_details_fields() ) as $key ) {
			$values[ $key ] = trim( preg_replace( '/\s+/', ' ', sxp_posted( 'd_' . $key ) ) );
			if ( '' === $values[ $key ] ) {
				$errors[ $key ] = sxp_log_words( 'fill' );
			} elseif ( sxp_plan_len( $values[ $key ] ) > 150 ) {
				$errors[ $key ] = 'Keep this under 150 characters.';
			}
		}
		$digits = function ( $text ) {
			return strlen( preg_replace( '/\D/', '', (string) $text ) );
		};
		// A South African ID number has 13 digits; a passport number is shorter and may hold letters.
		if ( empty( $errors['idno'] ) && 1 !== preg_match( '/^[A-Za-z0-9 ]{6,20}$/', $values['idno'] ) ) {
			$errors['idno'] = sxp_log_words( 'idno' );
		}
		if ( empty( $errors['phone'] ) && ( $digits( $values['phone'] ) < 10 || $digits( $values['phone'] ) > 15 || 1 !== preg_match( '/^[0-9 +()-]+$/', $values['phone'] ) ) ) {
			$errors['phone'] = sxp_log_words( 'phone' );
		}
		if ( empty( $errors['account'] ) && ( $digits( $values['account'] ) < 6 || $digits( $values['account'] ) > 16 || 1 !== preg_match( '/^[0-9 ]+$/', $values['account'] ) ) ) {
			$errors['account'] = sxp_log_words( 'account' );
		}
		if ( empty( $errors['branch'] ) && ( 6 !== $digits( $values['branch'] ) || 1 !== preg_match( '/^[0-9 ]+$/', $values['branch'] ) ) ) {
			$errors['branch'] = sxp_log_words( 'branch' );
		}
		if ( empty( $errors['type'] ) && ! in_array( $values['type'], sxp_log_account_types(), true ) ) {
			$errors['type'] = sxp_log_words( 'fill' );
		}
		if ( ! $errors && ! sxp_within_limit( 'task-log-' . $me, 240 ) ) {
			$errors['form'] = sxp_log_words( 'often' );
		}
		if ( $errors ) {
			$fail( $errors, $values );
			return;
		}
		$had  = sxp_log_details( $me );
		$same = ! empty( $had['at'] );
		foreach ( $values as $key => $value ) {
			$same = $same && $had[ $key ] === $value;
		}
		if ( ! $same ) {
			$locked = sxp_secret_lock( wp_json_encode( $values + array( 'at' => $stamp ) ) );
			if ( '' === $locked ) {
				$fail( array( 'form' => sxp_log_words( 'keep' ) ), $values );
				return;
			}
			update_user_meta( $me, 'sxp_log_details', wp_slash( $locked ) );
		}
		$back( 'details' );
	}

	$sheet = sxp_log_read( $me, $month );
	// A month keeps the kind it was started as: someone who was a tutor then logs that month as a tutor.
	$kind  = $sheet['kind'];

	// Submitting the month: at least one line, the invoice details, and the declaration confirmed.
	if ( 'submit' === $form ) {
		$work    = sxp_log_work( $sheet );
		$details = sxp_log_details( $me );
		$errors  = array();
		// A month is submitted once, and once more each time it is rejected.
		$again   = 'rejected' === sxp_log_state( $sheet, $details );
		if ( $sheet['submitted'] && ! $again ) {
			$errors['form'] = sxp_log_words( 'done' );
		} elseif ( ! $work['count'] ) {
			$errors['form'] = sxp_log_words( 'none' );
		} elseif ( ! sxp_log_details_done( $details ) ) {
			$errors['form'] = sxp_log_words( 'details' );
		} elseif ( '1' !== sxp_posted( 'agree' ) ) {
			$errors['agree'] = sxp_log_words( 'agree' );
		} elseif ( ! sxp_within_limit( 'task-log-' . $me, 240 ) ) {
			$errors['form'] = sxp_log_words( 'often' );
		}
		if ( $errors ) {
			$fail( $errors );
			return;
		}
		$sheet['submitted'] = $stamp;
		$sheet['changed']   = 0;
		$sheet['signed']    = $details['name'];
		$sheet['again']     = $again;
		// From here the month counts with the rates of this moment.
		$sheet['rates']     = sxp_log_rates( $me, $sheet['kind'] );
		if ( ! sxp_log_keep( $sheet ) ) {
			$fail( array( 'form' => sxp_log_words( 'keep' ) ) );
			return;
		}
		sxp_log_mail_submitted( $sheet, $again );
		$back( $again ? 'again' : 'submitted' );
	}

	// A line: added, changed or removed.
	$id    = sxp_posted( 'line' );
	$index = null;
	foreach ( $sheet['lines'] as $i => $line ) {
		if ( (string) $line['id'] === $id && ! $line['removed'] ) {
			$index = $i;
		}
	}
	if ( 'new' !== $id && null === $index ) {
		$fail( array( 'form' => sxp_log_words( 'gone' ) ) );
		return;
	}
	if ( 'remove' === $form ) {
		if ( null === $index ) {
			$fail( array( 'form' => sxp_log_words( 'gone' ) ) );
			return;
		}
		if ( ! sxp_within_limit( 'task-log-' . $me, 240 ) ) {
			$fail( array( 'form' => sxp_log_words( 'often' ) ) );
			return;
		}
		if ( $sheet['submitted'] ) {
			// A submitted month keeps the line, crossed out, and says when it went.
			$sheet['lines'][ $index ]['removed'] = $stamp;
			$sheet['changed']                    = $stamp;
		} else {
			$gone = $sheet['lines'][ $index ]['files'];
			unset( $sheet['lines'][ $index ] );
		}
		if ( ! sxp_log_keep( $sheet ) ) {
			$fail( array( 'form' => sxp_log_words( 'keep' ) ) );
			return;
		}
		sxp_file_remove( $gone ?? array(), sxp_log_folder() );
		$back( 'removed' );
	}

	$limits = sxp_log_limits();
	$values = array(
		'date'  => sxp_posted( 'date' ),
		'cat'   => sxp_posted( 'cat' ),
		'desc'  => trim( preg_replace( '/\s+/', ' ', sxp_posted( 'desc' ) ) ),
		'qty'   => trim( sxp_posted( 'qty' ) ),
		'rate'  => trim( sxp_posted( 'rate' ) ),
		'link'  => trim( sxp_posted( 'link' ) ),
		'notes' => sxp_posted( 'notes', 'message' ),
		'keep'  => array_map( 'strval', sxp_posted_list( 'keep' ) ),
	);
	$errors = array();
	// The proof the line holds already stays when the form still names it; the files sent now are added.
	$stay   = array();
	$drop   = array();
	foreach ( null === $index ? array() : $sheet['lines'][ $index ]['files'] as $file ) {
		if ( in_array( $file['file'], $values['keep'], true ) ) {
			$stay[] = $file;
		} else {
			$drop[] = $file;
		}
	}
	$sent   = count( sxp_upload_list( 'proof' ) );
	$cat    = sxp_log_cat( $kind, $values['cat'] );
	$start  = sxp_log_month_start( $month );
	$today  = sxp_now()->format( 'Y-m-d' );
	$last   = min( $start->modify( 'last day of this month' )->format( 'Y-m-d' ), $today );
	$date   = DateTimeImmutable::createFromFormat( '!Y-m-d', $values['date'] );
	if ( ! $date || $date->format( 'Y-m-d' ) !== $values['date'] || $values['date'] < $start->format( 'Y-m-d' ) || $values['date'] > $last ) {
		$errors['date'] = 'Choose a date in ' . $start->format( 'F Y' ) . ( $last === $today ? ', up to today.' : '.' );
	}
	if ( ! $cat ) {
		$errors['cat'] = sxp_log_words( 'cat' );
	}
	if ( '' === $values['desc'] ) {
		$errors['desc'] = sxp_log_words( 'desc' );
	} elseif ( sxp_plan_len( $values['desc'] ) > $limits['desc'] ) {
		$errors['desc'] = sxp_log_words( 'desc_len' );
	}
	$qty  = null;
	$rate = null;
	if ( $cat && ( '' !== $cat['unit'] || $cat['own'] ) ) {
		$qty   = sxp_log_posted_number( 'qty' );
		$parts = 'hours' === $cat['unit'] || $cat['own'];
		if ( null === $qty || $qty <= 0 || $qty > $limits['qty'] || ( ! $parts && floor( $qty ) !== $qty ) ) {
			$errors['qty'] = sxp_log_words( 'hours' === $cat['unit'] ? 'hours' : ( $cat['own'] ? 'number' : 'whole' ) );
		}
	}
	if ( $cat && $cat['own'] ) {
		$rate = sxp_log_posted_number( 'rate' );
		if ( null === $rate || $rate <= 0 || $rate > $limits['rate'] ) {
			$errors['rate'] = sxp_log_words( 'rate' );
		}
	}
	$link = '' !== $values['link'] && strlen( $values['link'] ) <= $limits['link'] && 1 === preg_match( '#^https://[^\s/?\#]+\.[^\s]+$#', $values['link'] ) ? esc_url_raw( $values['link'], array( 'https' ) ) : '';
	if ( '' !== $values['link'] && '' === $link ) {
		$errors['link'] = sxp_log_words( 'link' );
	} elseif ( '' === $values['link'] && $cat && $cat['own'] && ! $stay && ! $sent ) {
		$errors['link'] = sxp_log_words( 'approval' );
	}
	if ( count( $stay ) + $sent > $limits['files'] ) {
		$errors['files'] = sxp_log_words( 'files' );
	}
	if ( sxp_plan_len( $values['notes'] ) > $limits['notes'] ) {
		$errors['notes'] = sxp_log_words( 'notes' );
	}
	if ( ! $errors && null === $index && count( $sheet['lines'] ) >= $limits['lines'] ) {
		$errors['form'] = sxp_log_words( 'many' );
	}
	if ( ! $errors && ! sxp_within_limit( 'task-log-' . $me, 240 ) ) {
		$errors['form'] = sxp_log_words( 'often' );
	}
	if ( $errors ) {
		$fail( $errors, $values );
		return;
	}
	$new = sxp_files_take( 'proof', sxp_log_file_kinds(), sxp_log_folder(), $limits['files'] - count( $stay ), 8, 'a PDF, a JPG, a PNG or a Word document' );
	if ( is_wp_error( $new ) ) {
		$fail( array( 'files' => $new->get_error_message() ), $values );
		return;
	}
	$line = array(
		'date'  => $values['date'],
		'cat'   => $cat['c'],
		'desc'  => $values['desc'],
		'qty'   => $qty,
		'rate'  => $rate,
		'link'  => $link,
		'notes' => $values['notes'],
		'files' => array_merge( $stay, $new ),
	);
	if ( null === $index ) {
		$sheet['lines'][] = $line + array(
			'id'      => (int) $sheet['next'],
			'at'      => $stamp,
			'edited'  => 0,
			'late'    => (bool) $sheet['submitted'],
			'removed' => 0,
			'auto'    => '',
		);
		$sheet['next']    = (int) $sheet['next'] + 1;
		$changed          = true;
	} else {
		$had     = $sheet['lines'][ $index ];
		$changed = false;
		foreach ( $line as $key => $value ) {
			// A number is the same number however it was kept: 1.5 and "1.5".
			$changed = $changed || ( in_array( $key, array( 'qty', 'rate' ), true ) ? ( null === $value ) !== ( null === $had[ $key ] ) || ( null !== $value && abs( (float) $value - (float) $had[ $key ] ) > 0.0001 ) : $had[ $key ] !== $value );
		}
		// A line that was saved as it stood says nothing new about itself.
		if ( $changed ) {
			$sheet['lines'][ $index ] = $line + array( 'edited' => $stamp ) + $had;
		}
	}
	if ( $changed ) {
		if ( $sheet['submitted'] ) {
			$sheet['changed'] = $stamp;
		}
		if ( ! sxp_log_keep( $sheet ) ) {
			sxp_file_remove( $new, sxp_log_folder() );
			$fail( array( 'form' => sxp_log_words( 'keep' ) ), $values );
			return;
		}
		sxp_file_remove( $drop, sxp_log_folder() );
	}
	$back( 'line' );
}
add_action( 'template_redirect', 'sxp_log_handle', 5 );

// ---------- Emails ----------

/**
 * A month was submitted: we are told, with the link to read it and approve or reject it.
 *
 * @param array $sheet From sxp_log_read(), as it was just kept.
 * @param bool  $again It was submitted again after a rejection.
 */
function sxp_log_mail_submitted( $sheet, $again = false ) {
	$user = get_userdata( (int) $sheet['user'] );
	$work = sxp_log_work( $sheet );
	$name = $user ? (string) $user->display_name : 'Account ' . (int) $sheet['user'];
	$when = sxp_log_month_name( $sheet['month'] );
	$text = array(
		$name . ' (' . sxp_log_title( $sheet['user'], $sheet['kind'] ) . ') submitted the task log for ' . $when . ( $again ? ' again, after it was rejected.' : '.' ),
		'',
		'Lines: ' . $work['count'],
		'Total due: ' . sxp_log_money( $work['total'] ),
		'',
		'Read it, then approve or reject it here:',
		sxp_page_url( 'tasklog', array( 'who' => (string) (int) $sheet['user'], 'month' => $sheet['month'] ) ),
	);
	wp_mail( sxp_setting( 'notify_email' ), 'Task log submitted' . ( $again ? ' again' : '' ) . ': ' . $name . ', ' . $when, implode( "\n", $text ) );
}

/**
 * A month was approved or rejected: the person is told, with the comment. The supporting files stay on the site.
 *
 * @param array $sheet    From sxp_log_read().
 * @param array $decision The decision that was just kept.
 */
function sxp_log_mail_decided( $sheet, $decision ) {
	$user = get_userdata( (int) $sheet['user'] );
	if ( ! $user || ! is_email( $user->user_email ) ) {
		return;
	}
	$when  = sxp_log_month_name( $sheet['month'] );
	$first = '' !== (string) $user->first_name ? (string) $user->first_name : (string) strtok( trim( (string) $user->display_name ), ' ' );
	$good  = 'approved' === $decision['what'];
	$files = count( $decision['files'] );
	$text  = array(
		'Hello ' . $first . ',',
		'',
		'Your task log for ' . $when . ' was ' . ( $good ? 'approved' : 'rejected' ) . ' by ' . $decision['name'] . '.',
	);
	if ( '' !== $decision['comment'] ) {
		$text[] = '';
		$text[] = $decision['comment'];
	}
	if ( $files ) {
		$text[] = '';
		$text[] = 1 === $files ? 'There is 1 supporting file with the comment, on the Task Log page.' : 'There are ' . $files . ' supporting files with the comment, on the Task Log page.';
	}
	$text[] = '';
	$text[] = $good ? 'See it here:' : 'Make the changes, then submit it again here:';
	$text[] = sxp_page_url( 'tasklog', array( 'month' => $sheet['month'] ) );
	$text[] = '';
	$text[] = 'ScienceXperts eTutoring';
	wp_mail( $user->user_email, 'Your task log for ' . $when . ' was ' . ( $good ? 'approved' : 'rejected' ), implode( "\n", $text ) );
}

/**
 * To the person: their month is marked as paid. The amount is the invoice's total; no banking details.
 */
function sxp_log_mail_paid( $sheet ) {
	$user = get_userdata( (int) $sheet['user'] );
	if ( ! $user || ! is_email( $user->user_email ) ) {
		return;
	}
	$when  = sxp_log_month_name( $sheet['month'] );
	$first = '' !== (string) $user->first_name ? (string) $user->first_name : (string) strtok( trim( (string) $user->display_name ), ' ' );
	$work  = sxp_log_work( $sheet );
	$text  = array(
		'Hello ' . $first . ',',
		'',
		'Your task log and invoice for ' . $when . ' are marked as paid: ' . sxp_log_money( $work['total'] ) . '.',
		'',
		'A payment can take a day or two to show in your account. If it has not arrived by then, reply to this email.',
		'',
		'See it here:',
		sxp_page_url( 'tasklog', array( 'month' => $sheet['month'] ) ),
		'',
		'ScienceXperts eTutoring',
	);
	wp_mail( $user->user_email, 'Your task log for ' . $when . ' is marked as paid', implode( "\n", $text ) );
}

// ---------- Reminders to submit: 5 days before, 2 days before, and on the day the month is due ----------

/**
 * The reminder that goes out today, or null: the month it is about and how many days are left (5, 2 or 0).
 */
function sxp_log_reminder_today() {
	$now = sxp_now();
	// Sent in the daytime only.
	if ( (int) $now->format( 'G' ) < 8 || (int) $now->format( 'G' ) >= 18 ) {
		return null;
	}
	$today = $now->setTime( 0, 0 );
	$here  = $now->format( 'Y-m' );
	foreach ( array( $here, sxp_log_month_step( $here, -1 ) ) as $month ) {
		$left = (int) round( ( sxp_log_due( $month )->getTimestamp() - $today->getTimestamp() ) / DAY_IN_SECONDS );
		if ( in_array( $left, array( 5, 2, 0 ), true ) ) {
			return array(
				'month' => $month,
				'left'  => $left,
			);
		}
	}
	return null;
}

/**
 * Sends today's reminder to every tutor and Subject Advisor who has not submitted the month, each once.
 *
 * @return int How many were sent.
 */
function sxp_log_remind() {
	$today = sxp_log_reminder_today();
	if ( ! $today || get_transient( 'sxp_log_reminding' ) ) {
		return 0;
	}
	set_transient( 'sxp_log_reminding', '1', 10 * MINUTE_IN_SECONDS );
	$month = $today['month'];
	$mark  = $month . ':' . $today['left'];
	$due   = sxp_log_due( $month );
	$when  = sxp_log_month_name( $month );
	$sent  = 0;
	$ids   = array_unique(
		array_merge(
			sxp_advisor_ids(),
			array_map( 'intval', (array) get_users( array( 'capability' => 'edit_tutor_course', 'fields' => 'ID' ) ) )
		)
	);
	foreach ( $ids as $id ) {
		$user = get_userdata( $id );
		// Someone whose account was made after the month ended is not reminded of it.
		if ( ! $user || '' === sxp_log_kind( $user ) || ! is_email( $user->user_email ) || substr( (string) $user->user_registered, 0, 7 ) > $month || get_user_meta( $id, 'sxp_log_reminded', true ) === $mark ) {
			continue;
		}
		$sheet = sxp_log_read( $id, $month );
		if ( $sheet['submitted'] ) {
			continue;
		}
		$work  = sxp_log_work( $sheet );
		$first = '' !== (string) $user->first_name ? (string) $user->first_name : (string) strtok( trim( (string) $user->display_name ), ' ' );
		$day   = $due->format( 'l j F' );
		$text  = array(
			'Hello ' . $first . ',',
			'',
			0 === $today['left']
				? 'You have less than 24 hours left to submit your task log for ' . $when . '. It is due today, ' . $day . '.'
				: 'Your task log for ' . $when . ' is due in ' . $today['left'] . ' days, on ' . $day . '.',
			'',
			$work['count']
				? 'It has ' . $work['count'] . ( 1 === $work['count'] ? ' line' : ' lines' ) . ' so far, and a total due of ' . sxp_log_money( $work['total'] ) . '.'
				: 'Nothing has been logged for the month yet.',
			'',
			'Add your lines and submit it here:',
			sxp_page_url( 'tasklog', array( 'month' => $month ) ),
			'',
			'ScienceXperts eTutoring',
		);
		update_user_meta( $id, 'sxp_log_reminded', wp_slash( $mark ) );
		wp_mail(
			$user->user_email,
			0 === $today['left'] ? 'Less than 24 hours left to submit your task log for ' . $when : 'Your task log for ' . $when . ' is due on ' . $day,
			implode( "\n", $text )
		);
		++$sent;
	}
	delete_transient( 'sxp_log_reminding' );
	return $sent;
}
add_action( 'sxp_log_remind_run', 'sxp_log_remind' );
add_action(
	'init',
	function () {
		if ( ! wp_next_scheduled( 'sxp_log_remind_run' ) ) {
			wp_schedule_event( time() + 10 * MINUTE_IN_SECONDS, 'hourly', 'sxp_log_remind_run' );
		}
	}
);

// ---------- A finished demo review adds itself to the Subject Advisor's month ----------

/**
 * Adds a line for a demo video review to the reviewer's task log, on the day it was finished. Only a Subject
 * Advisor keeps such a line; each review adds one, once.
 *
 * @param int   $user_id Who reviewed.
 * @param array $record  The application, with its review.
 */
function sxp_log_add_review( $user_id, $record ) {
	$user_id = (int) $user_id;
	if ( ! in_array( sxp_log_kind( $user_id ), array( 'sa', 'both' ), true ) ) {
		return;
	}
	$review = sxp_application_part( $record, 'review' );
	$at     = (int) ( $review['at'] ?? 0 ) ?: sxp_now()->getTimestamp();
	$ref    = 'review-' . (int) $record['id'] . '-' . $at;
	$day    = sxp_demo_moment( $at );
	$sheet  = sxp_log_read( $user_id, $day->format( 'Y-m' ) );
	$cat    = sxp_log_cat( $sheet['kind'], 'Recruitment (demo review)' );
	$limits = sxp_log_limits();
	if ( ! in_array( $sheet['kind'], array( 'sa', 'both' ), true ) || ! $cat || in_array( $ref, $sheet['refs'], true ) || count( $sheet['lines'] ) >= $limits['lines'] ) {
		return;
	}
	$desc             = 'Demo video review with written report, application ' . (int) $record['id'] . ': ' . (string) $record['job_title'];
	$sheet['lines'][] = array(
		'id'      => (int) $sheet['next'],
		'date'    => $day->format( 'Y-m-d' ),
		'cat'     => $cat['c'],
		'desc'    => function_exists( 'mb_substr' ) ? mb_substr( $desc, 0, $limits['desc'] ) : substr( $desc, 0, $limits['desc'] ),
		'qty'     => 1.0,
		'rate'    => null,
		'link'    => sxp_demo_page_url( $record['id'] ),
		'notes'   => '',
		'at'      => $at,
		'edited'  => 0,
		'late'    => (bool) $sheet['submitted'],
		'removed' => 0,
		'files'   => array(),
		'auto'    => $ref,
	);
	$sheet['next']    = (int) $sheet['next'] + 1;
	$sheet['refs'][]  = $ref;
	if ( $sheet['submitted'] ) {
		$sheet['changed'] = $at;
	}
	sxp_log_keep( $sheet );
}

// ---------- A person's rates, on their account's screen in WP Admin ----------

/**
 * The rates of a tutor or a Subject Advisor, for an administrator to set (Proposed). An empty box keeps the
 * spreadsheet's example, which the box shows in grey.
 */
function sxp_log_profile_box( $user ) {
	if ( ! is_object( $user ) || ! current_user_can( 'manage_options' ) ) {
		return;
	}
	$kind = sxp_log_kind( $user );
	if ( '' === $kind ) {
		return;
	}
	$own = get_user_meta( $user->ID, 'sxp_log_rates', true );
	$own = is_array( $own ) ? $own : array();
	wp_nonce_field( 'sxp_log_rates_' . (int) $user->ID, 'sxp_log_rates_nonce' );
	echo '<h2>Task Log Rates</h2><p class="description">The rates this person\'s invoice counts with, in rands, from Annexure A of their contract. Leave a box empty to keep the standard rate. A month that was submitted keeps the rates it was submitted with.</p><table class="form-table" role="presentation">';
	foreach ( sxp_log_kinds()[ $kind ]['rates'] as $key => $rate ) {
		$has = isset( $own[ $key ] ) && is_numeric( $own[ $key ] ) ? sxp_log_num( $own[ $key ] ) : '';
		echo '<tr><th scope="row"><label for="sxp-rate-' . esc_attr( $key ) . '">' . esc_html( $rate[0] ) . '</label></th><td><input type="text" inputmode="decimal" class="small-text" style="width:8em" id="sxp-rate-' . esc_attr( $key ) . '" name="sxp_log_rate_' . esc_attr( $key ) . '" value="' . esc_attr( $has ) . '" placeholder="' . esc_attr( sxp_log_num( $rate[1] ) ) . '"></td></tr>';
	}
	echo '</table>';
}
add_action( 'show_user_profile', 'sxp_log_profile_box' );
add_action( 'edit_user_profile', 'sxp_log_profile_box' );

/**
 * Saves the rates set on an account's screen.
 */
function sxp_log_profile_save( $user_id ) {
	$user_id = (int) $user_id;
	if ( ! current_user_can( 'manage_options' ) || ! isset( $_POST['sxp_log_rates_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['sxp_log_rates_nonce'] ) ), 'sxp_log_rates_' . $user_id ) ) {
		return;
	}
	$kind = sxp_log_kind( $user_id );
	if ( '' === $kind ) {
		return;
	}
	$limits = sxp_log_limits();
	$own    = array();
	foreach ( array_keys( sxp_log_kinds()[ $kind ]['rates'] ) as $key ) {
		$rate = sxp_log_posted_number( 'sxp_log_rate_' . $key );
		if ( null !== $rate && $rate > 0 && $rate <= $limits['rate'] ) {
			$own[ $key ] = $rate;
		}
	}
	if ( $own ) {
		update_user_meta( $user_id, 'sxp_log_rates', $own );
	} else {
		delete_user_meta( $user_id, 'sxp_log_rates' );
	}
}
add_action( 'personal_options_update', 'sxp_log_profile_save' );
add_action( 'edit_user_profile_update', 'sxp_log_profile_save' );
