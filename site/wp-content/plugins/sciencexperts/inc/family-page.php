<?php
/**
 * One screen for a family (owner, 22 Dec: close the gaps; the registration, the accounts, the package, the
 * payments, the courses and the marks were on separate screens). Proposed.
 *
 * Every family has a registration, so the registration's own screen in WP Admin is that one screen. Under the
 * registration's details the box "This Family" gathers the rest, each with a link to where it is changed:
 * the learner's and the parents' accounts, the package and where it stands, its payments, the learner's courses
 * with how far they are, and their marks. It only reads; nothing is changed from the box.
 *
 * Only the office opens a registration, so only the office reads the box. A VA reads which package the family has
 * and whether it runs; the price, where the payments stand and the payments themselves are a Payments VA's and a
 * director's (owner, 23 Dec; inc/va.php).
 *
 * @package ScienceXperts
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'add_meta_boxes_sxp_registration',
	function () {
		add_meta_box( 'sxp-family', 'This Family', 'sxp_family_box', 'sxp_registration', 'normal', 'default' );
	}
);

/**
 * Everything the box says about a registration's family.
 *
 * @param int $registration_id The registration's number.
 * @return array|null learner (account number, 0 when there is none yet), parents (account numbers), sub (the
 *                    subscription or null), payments (each from sxp_payment_get(), the latest first), courses
 *                    (each: id, title, line) and marks (each: title, subject, says). Null when there is no
 *                    such registration.
 */
function sxp_family_view( $registration_id ) {
	$record = sxp_registration_get( (int) $registration_id );
	if ( ! $record ) {
		return null;
	}
	$user    = '' !== (string) $record['learner_email'] ? get_user_by( 'email', (string) $record['learner_email'] ) : null;
	$learner = ( $user && ! sxp_is_parent( $user ) && ! sxp_is_team( $user ) ) ? (int) $user->ID : 0;
	$view    = array(
		'learner'  => $learner,
		'parents'  => array(),
		'sub'      => null,
		'payments' => array(),
		'courses'  => array(),
		'marks'    => array(),
		'undone'   => 0,
	);
	if ( ! $learner ) {
		return $view;
	}
	foreach ( sxp_parents_of( $learner ) as $parent ) {
		$view['parents'][] = (int) $parent->ID;
	}
	$sub = sxp_sub_of_learner( $learner );
	if ( $sub ) {
		$view['sub']      = $sub;
		$view['payments'] = array_reverse( sxp_sub_payments( (int) $sub['id'] ) );
	}
	foreach ( sxp_learner_course_ids( $learner ) as $course_id ) {
		$steps = sxp_course_steps( $course_id );
		$done  = 0;
		foreach ( $steps as $step ) {
			if ( sxp_step_done( $step, $learner ) ) {
				++$done;
			}
		}
		$live              = sxp_joined_counts( (string) get_post_meta( $course_id, '_sxp_course_key', true ), array( $learner ) );
		$view['courses'][] = array(
			'id'    => (int) $course_id,
			'title' => (string) get_the_title( $course_id ),
			'line'  => trim(
				sxp_class_line(
					array(
						'done'  => $done,
						'total' => count( $steps ),
					)
				) . ' ' . sxp_joined_line( (int) $live['joined'][ $learner ], (int) $live['lessons'] )
			),
		);
	}
	foreach ( sxp_assessments( $learner ) as $item ) {
		if ( ! $item['sent'] ) {
			++$view['undone'];
			continue;
		}
		$view['marks'][] = array(
			'title'   => (string) $item['title'],
			'subject' => (string) $item['subject'],
			'says'    => $item['waiting'] || '' === (string) $item['mark'] ? 'Handed in, waiting for a mark' : (string) $item['mark'],
		);
	}
	return $view;
}

/**
 * The box on a registration's screen.
 */
function sxp_family_box( $post ) {
	$view = sxp_family_view( (int) $post->ID );
	if ( ! $view ) {
		return;
	}
	$list = function ( $lines ) {
		return '<ul style="margin:0">' . implode( '', array_map( function ( $line ) { return '<li>' . $line . '</li>'; }, $lines ) ) . '</ul>'; // phpcs:ignore Generic.Formatting.MultipleStatementAlignment, Squiz.Functions.MultiLineFunctionDeclaration -- one short line.
	};
	$rows = array();
	if ( ! $view['learner'] ) {
		$rows["Learner's Account"] = 'None yet. The learner gets an account with the first package payment.';
		$rows['Package']           = 'None yet.';
		sxp_bill_admin_rows( $rows );
		return;
	}
	$rows["Learner's Account"] = sxp_bill_admin_person_cell( $view['learner'] );
	$rows["Parent's Account"]  = $view['parents']
		? implode( '<br>', array_map( 'sxp_bill_admin_person_cell', $view['parents'] ) )
		: 'None. Add one under Users, Add New User, with the role Parent and this learner chosen.';
	if ( $view['sub'] && ! current_user_can( 'sxp_payments' ) ) {
		$state           = sxp_sub_admin_state( $view['sub'] );
		$rows['Package'] = esc_html( sxp_sub_plan_name( $view['sub']['curric'], count( array_filter( explode( '|', (string) $view['sub']['subjects'] ) ) ) ) . '. ' . $state[0] . '.' );
	} elseif ( $view['sub'] ) {
		$sub             = $view['sub'];
		$state           = sxp_sub_admin_state( $sub );
		$name            = sxp_sub_plan_name( $sub['curric'], count( array_filter( explode( '|', (string) $sub['subjects'] ) ) ) ) . ', ' . sxp_bill_money( 100 * (int) $sub['price'] ) . ' a month';
		$link            = sxp_bill_admin_link( (int) $sub['id'], $name );
		$rows['Package'] = ( '' !== $link ? $link : esc_html( $name ) ) . '<br>' . esc_html( $state[0] . '. ' . $state[1] . '.' );
		$paid            = array();
		foreach ( array_slice( $view['payments'], 0, 12 ) as $payment ) {
			$words  = (string) $payment['what'] . ': ' . sxp_bill_money( (int) $payment['cents'] ) . ', ' . sxp_payment_admin_state( $payment );
			$link   = sxp_bill_admin_link( (int) $payment['id'], $words );
			$paid[] = '' !== $link ? $link : esc_html( $words );
		}
		$rows['Payments'] = $paid ? $list( $paid ) . ( count( $view['payments'] ) > 12 ? '<p class="description">The latest 12 of ' . count( $view['payments'] ) . '.</p>' : '' ) : 'None yet.';
	} else {
		$rows['Package'] = 'None yet.';
	}
	$courses = array();
	foreach ( $view['courses'] as $course ) {
		$courses[] = '<a href="' . esc_url( sxp_class_list_url( (string) get_post_meta( $course['id'], '_sxp_course_key', true ) ) ) . '">' . esc_html( $course['title'] ) . '</a>: ' . esc_html( $course['line'] );
	}
	$rows['Courses'] = $courses ? $list( $courses ) : 'None open. A learner is in a course while their package is paid.';
	$marks           = array();
	foreach ( $view['marks'] as $mark ) {
		$marks[] = esc_html( $mark['title'] . ( '' !== $mark['subject'] ? ' (' . $mark['subject'] . ')' : '' ) . ': ' . $mark['says'] );
	}
	if ( $marks || $view['undone'] ) {
		$rows['Marks'] = ( $marks ? $list( $marks ) : '' ) . ( $view['undone'] ? '<p class="description">' . (int) $view['undone'] . ( 1 === (int) $view['undone'] ? ' quiz or assignment is' : ' quizzes and assignments are' ) . ' not handed in yet.</p>' : '' );
	}
	sxp_bill_admin_rows( $rows );
}
