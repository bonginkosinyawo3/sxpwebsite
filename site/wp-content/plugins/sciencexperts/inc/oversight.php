<?php
/**
 * The directors' Overview, on the dashboard (owner, 23 Dec: "make our directors dashboard comprehensive to include
 * all functionalities and full oversight"). Proposed.
 *
 * For the two directors only: a VA and a Payments VA have no Overview ("excluding total revenue and analytics").
 * Three parts, which the theme's page-overview.php draws:
 *   The Year  the totals: registrations, packages, who is behind, what came in each month, tutor pay, and the
 *             learners in each class. The counting is inc/overview.php's (the screen in WP Admin), with the
 *             registration fees and the refunds added.
 *   Team      everyone on the team, what each is and may reach, and when each last logged in.
 *   Activity  what the office did with money and with people's records, who did it and when (inc/activity.php).
 * Every number is counted from the records when the page is opened: nothing is kept but the moment each person on
 * the team last logged in.
 *
 * This file also notes what the office does outside the Payments page, so Activity is whole: a registration or an
 * application changed in WP Admin, the timetable, an announcement posted, a task log decided, and who is a VA.
 * A line never holds banking details, a file or a meeting link.
 *
 * @package ScienceXperts
 */

defined( 'ABSPATH' ) || exit;

/**
 * The address of Overview, with whatever is added to it.
 */
function sxp_oversight_page_url( $args = array() ) {
	return sxp_page_url( 'overview', $args );
}

/**
 * The parts of Overview, as its address names them.
 */
function sxp_oversight_tabs() {
	return array(
		'year'     => 'The Year',
		'team'     => 'Team',
		'activity' => 'Activity',
	);
}

/**
 * The year the totals are for: the one we are taking registrations for.
 */
function sxp_oversight_year() {
	return function_exists( 'sxp_fact' ) ? (string) sxp_fact( 'year' ) : '';
}

/**
 * The year a refund belongs to: its package's, or its registration's.
 */
function sxp_oversight_refund_year( $refund ) {
	if ( (int) $refund['sub'] ) {
		$sub = sxp_sub_get( (int) $refund['sub'] );
		return $sub ? (string) $sub['year'] : '';
	}
	if ( preg_match( '/^r(\d+)$/', (string) $refund['source'], $m ) ) {
		$record = sxp_registration_get( (int) $m[1] );
		return $record ? (string) $record['year'] : '';
	}
	if ( preg_match( '/^p(\d+)$/', (string) $refund['source'], $m ) ) {
		$payment = sxp_payment_get( (int) $m[1] );
		$sub     = ( $payment && '' !== $payment['sub'] ) ? sxp_sub_get( (int) $payment['sub'] ) : null;
		return $sub ? (string) $sub['year'] : '';
	}
	return '';
}

/**
 * The year in numbers.
 *
 * @return array year, registered, fee_paid (registrations whose fee is paid or confirmed), running (packages whose
 *               classes are open), behind (as Payments lists them), months (Y-m => n, cents, back: what came in
 *               from package payments and registration fees, and what was paid back), classes (each: title,
 *               learners), clipped (true when there are more records of a kind than are counted).
 */
function sxp_oversight_counts() {
	$year  = sxp_oversight_year();
	$view  = sxp_overview_view( $year );
	$words = sxp_registration_statuses();
	$zone  = new DateTimeZone( 'Africa/Johannesburg' );
	$in    = function ( $seconds ) use ( $zone ) {
		return ( new DateTimeImmutable( '@' . (int) $seconds ) )->setTimezone( $zone )->format( 'Y-m' );
	};
	$months = array();
	$add    = function ( $month, $n, $cents, $back ) use ( &$months ) {
		$had              = $months[ $month ] ?? array( 'n' => 0, 'cents' => 0, 'back' => 0 );
		$months[ $month ] = array(
			'n'     => $had['n'] + $n,
			'cents' => $had['cents'] + $cents,
			'back'  => $had['back'] + $back,
		);
	};
	foreach ( $view['months'] as $month => $pair ) {
		$add( (string) $month, (int) $pair[0], (int) $pair[1], 0 );
	}
	// The registration fees that came in: paid by card, or an EFT that was confirmed.
	$ids = get_posts(
		array(
			'post_type'        => 'sxp_registration',
			'post_status'      => 'private',
			'meta_key'         => '_sxp_year', // phpcs:ignore WordPress.DB.SlowDBQuery -- a page a director opens.
			'meta_value'       => $year, // phpcs:ignore WordPress.DB.SlowDBQuery
			'posts_per_page'   => sxp_overview_most(),
			'fields'           => 'ids',
			'no_found_rows'    => true,
			'suppress_filters' => true,
		)
	);
	foreach ( is_array( $ids ) ? $ids : array() as $id ) {
		$row = sxp_pay_fee_row( sxp_registration_get( (int) $id ) );
		if ( $row && 'paid' === $row['state'] && $row['at'] > 0 ) {
			$add( $in( $row['at'] ), 1, (int) $row['cents'], 0 );
		}
	}
	// What was paid back, in the month it was marked as paid back.
	foreach ( sxp_refund_all() as $refund ) {
		if ( 'paid' === $refund['state'] && (int) $refund['back_at'] && sxp_oversight_refund_year( $refund ) === $year ) {
			$add( $in( $refund['back_at'] ), 0, 0, (int) $refund['cents'] );
		}
	}
	ksort( $months );
	$classes = array();
	foreach ( $view['classes'] as $class ) {
		$classes[] = array(
			'title'    => (string) $class['title'],
			'learners' => (int) $class['learners'],
		);
	}
	return array(
		'year'       => $year,
		'registered' => (int) $view['registered'],
		'fee_paid'   => (int) ( $view['registrations'][ $words['paid'] ] ?? 0 ) + (int) ( $view['registrations'][ $words['confirmed'] ] ?? 0 ),
		'running'    => (int) $view['running'],
		'behind'     => count( sxp_pay_behind() ),
		'months'     => $months,
		'classes'    => $classes,
		'clipped'    => (bool) $view['clipped'],
	);
}

/**
 * A month in words: "February 2027".
 */
function sxp_oversight_month_name( $month ) {
	$at = DateTimeImmutable::createFromFormat( '!Y-m', (string) $month );
	return $at ? $at->format( 'F Y' ) : (string) $month;
}

/**
 * Tutor pay for last month, from the task logs: what is approved, and how much of it is marked as paid.
 *
 * @return array month (Y-m), name, approved (cents), paid (cents).
 */
function sxp_oversight_tutor_pay() {
	$month = sxp_log_month_step( sxp_now()->format( 'Y-m' ), -1 );
	$pay   = array(
		'month'    => $month,
		'name'     => sxp_log_month_name( $month ),
		'approved' => 0,
		'paid'     => 0,
	);
	foreach ( sxp_log_list( $month ) as $row ) {
		if ( 'approved' === $row['state'] ) {
			$pay['approved'] += (int) $row['total'];
			$pay['paid']     += $row['paid'] ? (int) $row['total'] : 0;
		}
	}
	return $pay;
}

/**
 * This month in a few numbers, for a director's Home: its heading, the link to Overview, and each number with
 * its words.
 */
function sxp_oversight_month() {
	$all = sxp_oversight_counts();
	$now = sxp_now()->format( 'Y-m' );
	return array(
		'title' => sxp_oversight_month_name( $now ),
		'link'  => sxp_oversight_page_url(),
		'nums'  => array(
			array( sxp_pay_money( (int) ( $all['months'][ $now ]['cents'] ?? 0 ) ), 'Received' ),
			array( (string) $all['running'], 'Packages Running' ),
			array( (string) $all['behind'], 'Behind On Payment' ),
			array( (string) $all['registered'], 'Registered For ' . $all['year'] ),
		),
	);
}

// ---------- Team ----------

// The moment someone on the team logs in is kept, for the list of the team. Nobody else's is.
add_action(
	'wp_login',
	function ( $login, $user = null ) {
		$user = is_object( $user ) ? $user : get_user_by( 'login', (string) $login );
		if ( $user && ! empty( $user->ID ) && function_exists( 'sxp_is_team' ) && sxp_is_team( $user ) ) {
			update_user_meta( (int) $user->ID, 'sxp_last_login', (string) time() );
		}
	},
	10,
	2
);

/**
 * Everyone on the team: the directors, the VAs, the Subject Advisors and the tutors, each once, by name.
 *
 * @return array[] Each: id, name, is (what they are), can (what they may reach, or their subjects or courses),
 *                 own (true when `can` names subjects or courses), last (seconds; 0 when no log in is noted).
 */
function sxp_oversight_team() {
	$rows  = array();
	$seen  = array();
	$known = sxp_courses_expected();
	$group = function ( $ids, $say ) use ( &$rows, &$seen ) {
		$some = array();
		foreach ( array_map( 'intval', (array) $ids ) as $id ) {
			$user = isset( $seen[ $id ] ) ? null : get_userdata( $id );
			if ( ! $user ) {
				continue;
			}
			$seen[ $id ] = true;
			$some[]      = array(
				'id'   => $id,
				'name' => (string) $user->display_name,
				'last' => (int) get_user_meta( $id, 'sxp_last_login', true ),
			) + $say( $user );
		}
		usort(
			$some,
			function ( $a, $b ) {
				return strcasecmp( $a['name'], $b['name'] ) ?: ( $a['id'] <=> $b['id'] );
			}
		);
		$rows = array_merge( $rows, $some );
	};
	$group(
		get_users( array( 'role' => 'administrator', 'fields' => 'ID' ) ),
		function () {
			return array( 'is' => 'Director', 'can' => 'Everything', 'own' => false );
		}
	);
	$group(
		get_users( array( 'role' => sxp_va_role(), 'fields' => 'ID' ) ),
		function ( $user ) {
			$money = sxp_is_payments_va( $user );
			return array(
				'is'  => $money ? 'Payments Virtual Assistant' : 'Virtual Assistant',
				'can' => $money ? 'The office and payments' : 'The office',
				'own' => false,
			);
		}
	);
	$group(
		sxp_advisor_ids(),
		function ( $user ) use ( $known ) {
			$subjects = sxp_advisor_subjects( (int) $user->ID );
			$can      = $subjects ? implode( ', ', $subjects ) : 'No subject ticked yet';
			if ( ! sxp_is_both( $user ) ) {
				return array( 'is' => 'Subject Advisor', 'can' => $can, 'own' => true );
			}
			// Someone who is both (owner, 25 Dec): their subjects, then the courses they tutor.
			$titles = array();
			foreach ( sxp_tutor_course_keys( (int) $user->ID ) as $key ) {
				if ( isset( $known[ $key ] ) ) {
					$titles[] = (string) $known[ $key ]['title'];
				}
			}
			return array( 'is' => 'Subject Advisor And Tutor', 'can' => $can . '. Tutors ' . ( $titles ? implode( ', ', $titles ) : 'no course yet' ), 'own' => true );
		}
	);
	$group(
		get_users( array( 'capability' => 'edit_tutor_course', 'fields' => 'ID' ) ),
		function ( $user ) use ( $known ) {
			$titles = array();
			foreach ( sxp_tutor_course_keys( (int) $user->ID ) as $key ) {
				if ( isset( $known[ $key ] ) ) {
					$titles[] = (string) $known[ $key ]['title'];
				}
			}
			return array( 'is' => 'Tutor', 'can' => $titles ? implode( ', ', $titles ) : 'No course yet', 'own' => true );
		}
	);
	return $rows;
}

/**
 * A person of the team in one sentence: "Director. May reach: everything. Last logged in today at 13:55."
 */
function sxp_oversight_person_says( $row ) {
	return $row['is'] . '. ' . ( $row['own'] ? $row['can'] : 'May reach: ' . strtolower( $row['can'] ) ) . '. '
		. ( $row['last'] ? 'Last logged in ' . sxp_demo_stamp( $row['last'] ) . '.' : 'No log in noted yet.' );
}

// ---------- Activity: what the office does outside the Payments page ----------

/**
 * A registration, as a line names it: its reference, or the learner when it has none.
 */
function sxp_oversight_registration_name( $record ) {
	return '' !== (string) $record['code'] ? (string) $record['code'] : trim( $record['learner_first'] . ' ' . $record['learner_last'] );
}

// A registration's status changed on its screen in WP Admin. Runs before the screen saves, to know what it was.
add_action(
	'save_post_sxp_registration',
	function ( $id ) {
		if ( ! isset( $_POST['sxp_registration_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['sxp_registration_nonce'] ) ), 'sxp_registration_' . $id ) ) {
			return;
		}
		if ( ! current_user_can( 'sxp_payments' ) || ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) ) {
			return;
		}
		$words  = sxp_registration_statuses();
		$status = sxp_posted( 'sxp_status' );
		$before = sxp_registration_get( (int) $id );
		if ( ! $before || ! isset( $words[ $status ] ) || $status === $before['status'] ) {
			return;
		}
		$name = sxp_oversight_registration_name( $before );
		if ( 'confirmed' === $status && 'proof_uploaded' === $before['status'] ) {
			sxp_did( 'Payments', 'Confirmed the Proof of Payment for ' . $name . '.' );
		} else {
			sxp_did( 'Registrations', 'Changed the registration of ' . $name . ' from ' . $words[ $before['status'] ] . ' to ' . $words[ $status ] . '.' );
		}
	},
	5
);

// An application's status changed on its screen in WP Admin. The applicant is named by the application's number.
add_action(
	'save_post_sxp_application',
	function ( $id ) {
		if ( ! isset( $_POST['sxp_application_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['sxp_application_nonce'] ) ), 'sxp_application_' . $id ) ) {
			return;
		}
		if ( ! current_user_can( 'sxp_office' ) || ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) ) {
			return;
		}
		$words  = sxp_application_statuses();
		$status = sxp_posted( 'sxp_application_status' );
		$before = sxp_application_get( (int) $id );
		if ( ! $before || ! isset( $words[ $status ] ) || $status === $before['status'] ) {
			return;
		}
		$which = 'application ' . (int) $id . ( '' !== trim( (string) $before['job_title'] ) ? ', ' . trim( (string) $before['job_title'] ) : '' );
		sxp_did( 'Applications', 'shortlisted' === $status ? 'Shortlisted ' . $which . '.' : 'Changed ' . $which . ' to ' . $words[ $status ] . '.' );
	},
	5
);

// An announcement was posted by the office (a tutor's own announcements are not the office's work). Noted the
// first time it is published, not each time it is changed afterwards.
add_action(
	'publish_sxp_announcement',
	function ( $id ) {
		$id = (int) $id;
		if ( ! $id || '' !== (string) get_post_meta( $id, '_sxp_did_posted', true ) ) {
			return;
		}
		if ( sxp_did( 'Announcements', 'Posted the announcement "' . wp_strip_all_tags( (string) get_the_title( $id ) ) . '".' ) ) {
			update_post_meta( $id, '_sxp_did_posted', '1' );
		}
	}
);

// Someone was made a VA, or stopped being one.
add_action(
	'set_user_role',
	function ( $user_id, $role, $old = array() ) {
		$user = get_userdata( (int) $user_id );
		if ( ! $user ) {
			return;
		}
		$was = in_array( sxp_va_role(), (array) $old, true );
		if ( sxp_va_role() === $role && ! $was ) {
			sxp_did( 'Team', 'Made ' . $user->display_name . ' a Virtual Assistant.' );
		} elseif ( sxp_va_role() !== $role && $was ) {
			sxp_did( 'Team', 'Took the role Virtual Assistant off ' . $user->display_name . '.' );
		}
	},
	5,
	3
);
