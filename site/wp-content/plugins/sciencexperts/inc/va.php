<?php
/**
 * Who is who in the office (the owner, 23 Dec): "the main administrators are just us two directors, admin as in
 * virtual assistants, finance admin are that subset and they should have their own dashboard".
 *
 * A director is an account with WordPress's own role Administrator: everything on the site is theirs.
 * A VA (virtual assistant) is an account with the role Virtual Assistant, which a director gives under WP Admin,
 * Users. A Payments VA is a VA with Payments ticked on their account, which only a director ticks.
 *
 * Two rights say what a VA may reach, and every screen, page and form asks for one of them:
 *   sxp_office    the office's work: the timetable, announcements, registrations without their money, tutor
 *                 applications, every course and live lesson. A VA, a Payments VA and a director have it.
 *   sxp_payments  the money's work, family by family: proofs of payment, package payments and subscriptions,
 *                 refunds, task logs. A Payments VA and a director have it.
 * Whatever asks for manage_options is a director's alone: settings, payment keys, the totals (Overview), adding
 * and removing courses, Tutor LMS, rates, and who is on the team. Who may do what is one table in
 * plan/requirements.md, section 6. Nothing here is kept in the database but the role and the tick: the two rights
 * are worked out each time they are asked for, so taking the role or the tick away takes the right away at once.
 *
 * A VA has no Task Log: VAs clock in on Connecteam.
 *
 * @package ScienceXperts
 */

defined( 'ABSPATH' ) || exit;

/**
 * The role a VA's account has. On its own it lets the person log in and put files in the Media Library (an
 * announcement and a resource carry files); the two rights below add the rest.
 */
function sxp_va_role() {
	return 'sxp_va';
}

// WordPress keeps roles in the database: the role is added once, the first time the site runs this plugin.
add_action(
	'init',
	function () {
		if ( ! get_role( sxp_va_role() ) ) {
			add_role(
				sxp_va_role(),
				'Virtual Assistant',
				array(
					'read'         => true,
					'upload_files' => true,
				)
			);
		}
	}
);

/**
 * Is this account a VA's? An administrator is a director whatever other role the account carries.
 *
 * @param int|WP_User $user An account, or its number.
 */
function sxp_is_va( $user ) {
	$user = is_object( $user ) ? $user : get_userdata( (int) $user );
	return $user && ! empty( $user->ID ) && in_array( sxp_va_role(), (array) ( $user->roles ?? array() ), true ) && ! user_can( $user, 'manage_options' );
}

/**
 * Is this account a Payments VA's: a VA with Payments ticked?
 *
 * @param int|WP_User $user An account, or its number.
 */
function sxp_is_payments_va( $user ) {
	$user = is_object( $user ) ? $user : get_userdata( (int) $user );
	return $user && sxp_is_va( $user ) && '1' === (string) get_user_meta( (int) $user->ID, 'sxp_va_payments', true );
}

/**
 * Gives the two rights to those who have them. WordPress asks this each time a right is checked.
 *
 * @param bool[]   $has  The rights the person has.
 * @param string[] $asks The rights this question needs.
 * @param array    $args What was asked.
 * @param WP_User  $user The person.
 * @return bool[]
 */
function sxp_va_grant( $has, $asks, $args = array(), $user = null ) {
	if ( ! array_intersect( (array) $asks, array( 'sxp_office', 'sxp_payments' ) ) ) {
		return $has;
	}
	if ( ! empty( $has['manage_options'] ) ) {
		$has['sxp_office']   = true;
		$has['sxp_payments'] = true;
	} elseif ( is_object( $user ) && ! empty( $user->ID ) && in_array( sxp_va_role(), (array) ( $user->roles ?? array() ), true ) ) {
		$has['sxp_office'] = true;
		if ( '1' === (string) get_user_meta( (int) $user->ID, 'sxp_va_payments', true ) ) {
			$has['sxp_payments'] = true;
		}
	}
	return $has;
}
add_filter( 'user_has_cap', 'sxp_va_grant', 10, 4 );

/**
 * May this person do the office's work? A VA, a Payments VA and a director.
 *
 * @param int|WP_User|null $user An account or its number; the person logged in when left out.
 */
function sxp_may_office( $user = null ) {
	$user = null === $user ? wp_get_current_user() : ( is_object( $user ) ? $user : get_userdata( (int) $user ) );
	return $user && ! empty( $user->ID ) && user_can( $user, 'sxp_office' );
}

/**
 * May this person do the money's work, family by family? A Payments VA and a director.
 *
 * @param int|WP_User|null $user An account or its number; the person logged in when left out.
 */
function sxp_may_payments( $user = null ) {
	$user = null === $user ? wp_get_current_user() : ( is_object( $user ) ? $user : get_userdata( (int) $user ) );
	return $user && ! empty( $user->ID ) && user_can( $user, 'sxp_payments' );
}

/**
 * The rights over one kind of our records in WP Admin: opening and changing them takes $open (sxp_office or
 * sxp_payments), and deleting them stays a director's, so nothing a family or an applicant sent is lost by a slip.
 *
 * @param string $open The right that opens and changes the records.
 * @return string[]
 */
function sxp_va_record_caps( $open ) {
	$caps = array_fill_keys( array( 'edit_post', 'read_post', 'edit_posts', 'edit_others_posts', 'publish_posts', 'read_private_posts', 'edit_private_posts', 'edit_published_posts' ), $open );
	return $caps + array_fill_keys( array( 'delete_post', 'delete_posts', 'delete_private_posts', 'delete_published_posts', 'delete_others_posts' ), 'manage_options' );
}

/**
 * Every VA's account number, or the Payments VAs' alone.
 *
 * @param bool $payments Only those ticked for payments.
 * @return int[]
 */
function sxp_va_ids( $payments = false ) {
	$ids = array();
	foreach ( (array) get_users(
		array(
			'role'   => sxp_va_role(),
			'fields' => 'ID',
		)
	) as $id ) {
		if ( sxp_is_va( (int) $id ) && ( ! $payments || sxp_is_payments_va( (int) $id ) ) ) {
			$ids[] = (int) $id;
		}
	}
	return $ids;
}

// ---------- The Payments tick, on a VA's screen under Users ----------

/**
 * On a VA's account screen: the Payments tick. Only a director sees and changes it.
 */
function sxp_va_profile_box( $user ) {
	if ( ! is_object( $user ) || ! current_user_can( 'manage_options' ) || ! sxp_is_va( $user ) ) {
		return;
	}
	wp_nonce_field( 'sxp_va_profile_' . (int) $user->ID, 'sxp_va_profile_nonce' );
	echo '<h2>VA Dashboard</h2><table class="form-table" role="presentation">';
	echo '<tr><th scope="row">Payments</th><td><label><input type="checkbox" name="sxp_va_payments" value="1"' . checked( true, sxp_is_payments_va( $user ), false ) . '> This VA works with payments</label>';
	echo '<p class="description">A Payments VA checks proofs of payment, sees each family\'s payments and subscription, records refunds and approves task logs. They do not see the totals, the Overview or the settings. Every VA has the office\'s work: the timetable, announcements, registrations without their money, and tutor applications.</p></td></tr>';
	echo '</table>';
}
add_action( 'show_user_profile', 'sxp_va_profile_box' );
add_action( 'edit_user_profile', 'sxp_va_profile_box' );

function sxp_va_profile_save( $user_id ) {
	$user_id = (int) $user_id;
	if ( ! current_user_can( 'manage_options' ) || ! isset( $_POST['sxp_va_profile_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['sxp_va_profile_nonce'] ) ), 'sxp_va_profile_' . $user_id ) ) {
		return;
	}
	if ( ! sxp_is_va( $user_id ) ) {
		return;
	}
	$had  = sxp_is_payments_va( $user_id );
	$user = get_userdata( $user_id );
	if ( '' !== sxp_posted( 'sxp_va_payments' ) ) {
		update_user_meta( $user_id, 'sxp_va_payments', '1' );
		if ( ! $had && $user && function_exists( 'sxp_did' ) ) {
			sxp_did( 'Team', 'Ticked Payments for ' . $user->display_name . '.' );
		}
	} else {
		delete_user_meta( $user_id, 'sxp_va_payments' );
		if ( $had && $user && function_exists( 'sxp_did' ) ) {
			sxp_did( 'Team', 'Took the Payments tick off ' . $user->display_name . '.' );
		}
	}
}
add_action( 'personal_options_update', 'sxp_va_profile_save' );
add_action( 'edit_user_profile_update', 'sxp_va_profile_save' );

// A VA who stops being one keeps no tick behind: the tick is read only for an account with the role, and it is
// taken off when the role goes, so giving the role back later starts without it.
add_action(
	'set_user_role',
	function ( $user_id, $role ) {
		if ( sxp_va_role() !== $role ) {
			delete_user_meta( (int) $user_id, 'sxp_va_payments' );
		}
	},
	10,
	2
);
