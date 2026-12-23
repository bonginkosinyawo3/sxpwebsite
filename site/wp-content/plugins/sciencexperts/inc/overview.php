<?php
/**
 * The year at a glance, for administrators (owner, 22 Dec: close the gaps; there was no overview). Proposed.
 *
 * WP Admin, Registrations, Overview: for the year we are taking registrations for, how many registrations stand
 * where, how many packages stand where, who is behind with a payment, what the package payments brought in each
 * month, and how many learners are in each class. Every number is counted from the records when the screen is
 * opened; nothing is kept, and nothing is changed from here.
 *
 * The director's finance overview, analytics and document bank of plan/requirements.md are not this: this is the
 * plain count that was missing.
 *
 * @package ScienceXperts
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'admin_menu',
	function () {
		add_submenu_page( 'edit.php?post_type=sxp_registration', 'Overview', 'Overview', 'manage_options', 'sxp-overview', 'sxp_overview_page' );
	},
	9
);

/**
 * The most records of one kind the screen counts. Past this it says so, and the lists still hold every record.
 */
function sxp_overview_most() {
	return 3000;
}

/**
 * Everything the screen shows for a year.
 *
 * @param string $year The year of the classes, as on a registration: "2027".
 * @return array registrations (status words => count), registered (the total), packages (state words => count),
 *               package_total, running (packages whose classes are open today), behind (each: sub, learner, says, cents), months (Y-m => array( count, cents )),
 *               income (cents), classes (each: key, title, learners), learners (accounts in at least one class),
 *               clipped (true when a kind has more records than sxp_overview_most()).
 */
function sxp_overview_view( $year ) {
	$most = sxp_overview_most();
	$view = array(
		'registrations' => array_fill_keys( array_values( sxp_registration_statuses() ), 0 ),
		'registered'    => 0,
		'packages'      => array(),
		'package_total' => 0,
		'running'       => 0,
		'behind'        => array(),
		'months'        => array(),
		'income'        => 0,
		'classes'       => array(),
		'learners'      => 0,
		'clipped'       => false,
	);

	// Registrations, by where the fee stands.
	$words = sxp_registration_statuses();
	$ids   = get_posts(
		array(
			'post_type'        => 'sxp_registration',
			'post_status'      => 'private',
			'meta_key'         => '_sxp_year', // phpcs:ignore WordPress.DB.SlowDBQuery -- a screen an administrator opens.
			'meta_value'       => (string) $year, // phpcs:ignore WordPress.DB.SlowDBQuery
			'posts_per_page'   => $most + 1,
			'fields'           => 'ids',
			'no_found_rows'    => true,
			'suppress_filters' => true,
		)
	);
	$ids   = array_map( 'intval', is_array( $ids ) ? $ids : array() );
	if ( count( $ids ) > $most ) {
		$view['clipped'] = true;
		$ids             = array_slice( $ids, 0, $most );
	}
	foreach ( $ids as $id ) {
		$status = (string) get_post_meta( $id, '_sxp_status', true );
		if ( isset( $words[ $status ] ) ) {
			++$view['registrations'][ $words[ $status ] ];
			++$view['registered'];
		}
	}

	// Packages, by where each stands; who is behind; what the payments brought in.
	$subs = sxp_bill_record_find( 'sxp_sub', 'year', (string) $year );
	if ( count( $subs ) > $most ) {
		$view['clipped'] = true;
		$subs            = array_slice( $subs, 0, $most );
	}
	$view['packages'] = array_fill_keys( array( 'Active', 'Payment Failed', 'Classes Closed', 'Cancelled', 'Ended' ), 0 );
	foreach ( $subs as $sub_id ) {
		$sub = sxp_sub_get( $sub_id );
		if ( ! $sub ) {
			continue;
		}
		$state = sxp_sub_admin_state( $sub );
		$view['packages'][ $state[0] ] = ( $view['packages'][ $state[0] ] ?? 0 ) + 1;
		++$view['package_total'];
		// A package runs while its classes are open: also in the days of grace, and to the end of a cancelled month.
		if ( sxp_sub_is_open( $sub ) ) {
			++$view['running'];
		}
		$payments = sxp_sub_payments( (int) $sub['id'] );
		if ( in_array( $state[0], array( 'Payment Failed', 'Classes Closed' ), true ) ) {
			$due              = sxp_sub_due_payment( $sub, $payments );
			$person           = sxp_bill_admin_person( (int) $sub['learner'] );
			$view['behind'][] = array(
				'sub'     => (int) $sub['id'],
				'learner' => $person['name'],
				'says'    => $state[1],
				'cents'   => $due ? (int) $due['cents'] : 0,
			);
		}
		foreach ( $payments as $payment ) {
			// Money that came in and stayed: a paid payment, but not the small amount that checks a card and is given back.
			if ( 'paid' !== $payment['status'] || ( 'card' === $payment['kind'] && 'yes' === $payment['refunded'] ) ) {
				continue;
			}
			$month = substr( (string) $payment['paid_at'], 0, 7 );
			if ( ! preg_match( '/^\d{4}-\d{2}$/', $month ) ) {
				$month = substr( (string) $payment['due'], 0, 7 );
			}
			if ( ! preg_match( '/^\d{4}-\d{2}$/', $month ) ) {
				continue;
			}
			$view['months'][ $month ] = array(
				( $view['months'][ $month ][0] ?? 0 ) + 1,
				( $view['months'][ $month ][1] ?? 0 ) + (int) $payment['cents'],
			);
			$view['income']          += (int) $payment['cents'];
		}
	}
	ksort( $view['months'] );

	// Learners in each class.
	$in_class = array();
	foreach ( sxp_courses_expected() as $key => $course ) {
		$course_id = sxp_course_id( $key );
		if ( ! $course_id ) {
			continue;
		}
		$learners = sxp_course_learner_ids( $course_id );
		$in_class = $in_class + array_fill_keys( $learners, true );
		if ( $learners ) {
			$view['classes'][] = array(
				'key'      => (string) $key,
				'title'    => (string) $course['title'],
				'learners' => count( $learners ),
			);
		}
	}
	$view['learners'] = count( $in_class );
	return $view;
}

/**
 * A table of the screen: its heading, its column names, and rows whose cells are already safe to print.
 */
function sxp_overview_table( $heading, $columns, $rows, $none ) {
	echo '<h2>' . esc_html( $heading ) . '</h2>';
	if ( ! $rows ) {
		echo '<p>' . esc_html( $none ) . '</p>';
		return;
	}
	echo '<table class="widefat striped" style="max-width:760px"><thead><tr>';
	foreach ( $columns as $column ) {
		echo '<th scope="col">' . esc_html( $column ) . '</th>';
	}
	echo '</tr></thead><tbody>';
	foreach ( $rows as $row ) {
		echo '<tr><td>' . implode( '</td><td>', $row ) . '</td></tr>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- each cell is escaped where it is built.
	}
	echo '</tbody></table>';
}

/**
 * The screen.
 */
function sxp_overview_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	$year = function_exists( 'sxp_fact' ) ? (string) sxp_fact( 'year' ) : '';
	$view = sxp_overview_view( $year );
	$rows = function ( $counts ) {
		$list = array();
		foreach ( $counts as $label => $count ) {
			$list[] = array( esc_html( $label ), (int) $count );
		}
		return $list;
	};
	echo '<div class="wrap"><h1>' . esc_html( 'Overview Of ' . $year ) . '</h1>';
	echo '<p>Counted from the records as you open this page. Nothing is changed from here.</p>';
	if ( $view['clipped'] ) {
		echo '<div class="notice notice-warning inline"><p>' . esc_html( 'There are more than ' . number_format( sxp_overview_most() ) . ' records of one kind, so these numbers are too low. Tell us and we will make the page count more.' ) . '</p></div>';
	}

	sxp_overview_table( 'Registrations', array( 'Where The Fee Stands', 'Registrations' ), $view['registered'] ? array_merge( $rows( $view['registrations'] ), array( array( '<strong>All</strong>', '<strong>' . (int) $view['registered'] . '</strong>' ) ) ) : array(), 'No registrations for ' . $year . ' yet.' );
	echo '<p><a href="' . esc_url( admin_url( 'edit.php?post_type=sxp_registration' ) ) . '">All Registrations</a></p>';

	sxp_overview_table( 'Packages', array( 'Where The Package Stands', 'Packages' ), $view['package_total'] ? array_merge( $rows( $view['packages'] ), array( array( '<strong>All</strong>', '<strong>' . (int) $view['package_total'] . '</strong>' ) ) ) : array(), 'No packages for ' . $year . ' yet.' );
	echo '<p><a href="' . esc_url( admin_url( 'edit.php?post_type=sxp_sub' ) ) . '">All Subscriptions</a></p>';

	$behind = array();
	foreach ( $view['behind'] as $one ) {
		$link     = sxp_bill_admin_link( $one['sub'], $one['learner'] );
		$behind[] = array( '' !== $link ? $link : esc_html( $one['learner'] ), esc_html( $one['says'] ), esc_html( $one['cents'] ? sxp_bill_money( $one['cents'] ) : '' ) );
	}
	sxp_overview_table( 'Behind With A Payment', array( 'Learner', 'Where It Stands', 'Owed' ), $behind, 'Nobody is behind with a payment.' );

	$months = array();
	foreach ( $view['months'] as $month => $sum ) {
		$months[] = array( esc_html( sxp_bill_month( $month . '-01' ) ), (int) $sum[0], esc_html( sxp_bill_money( $sum[1] ) ) );
	}
	if ( $months ) {
		$months[] = array( '<strong>All</strong>', '', '<strong>' . esc_html( sxp_bill_money( $view['income'] ) ) . '</strong>' );
	}
	sxp_overview_table( 'Package Payments Received', array( 'Month Paid', 'Payments', 'Amount' ), $months, 'No package payment has been received yet.' );
	echo '<p class="description">Package payments by card only. The R' . (int) sxp_fee_rand() . ' registration fee is not in these amounts, and a refund made in Paystack is not taken off.</p>';

	$classes = array();
	foreach ( $view['classes'] as $class ) {
		$classes[] = array( '<a href="' . esc_url( sxp_class_list_url( $class['key'] ) ) . '">' . esc_html( $class['title'] ) . '</a>', (int) $class['learners'] );
	}
	sxp_overview_table( 'Learners In Each Class', array( 'Class', 'Learners' ), $classes, 'No class has a learner yet.' );
	if ( $classes ) {
		echo '<p class="description">' . esc_html( (int) $view['learners'] . ( 1 === (int) $view['learners'] ? ' learner is' : ' learners are' ) . ' in at least one class. A class with no learner is left out.' ) . '</p>';
	}
	echo '</div>';
}
