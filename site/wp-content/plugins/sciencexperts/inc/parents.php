<?php
/**
 * Parent accounts (Proposed, 12 Dec): a parent logs in to see their learner's dashboard, without joining a lesson,
 * marking a lesson done or handing in work.
 *
 * For now staff make a parent's account by hand, as they make a learner's: WP Admin, Users, Add New, with the role
 * Parent, and the learner's email under "Parent Of". Later the plugin makes both accounts when a family's package
 * is paid (plan/tech-stack.md, step 5). The link is kept on the parent's account (user meta sxp_parent_of: the
 * learner's account number) and only staff who may edit users can set it. It is never worked out from an email
 * matching a registration: an account's email can change, so that would let a person become someone else's parent.
 */

defined( 'ABSPATH' ) || exit;

/**
 * The role a parent's account has. It may only read: it cannot write, publish or upload anything.
 */
function sxp_parent_role() {
	return 'sxp_parent';
}

// WordPress keeps roles in the database: the role is added once, the first time the site runs this plugin.
add_action(
	'init',
	function () {
		if ( ! get_role( sxp_parent_role() ) ) {
			add_role( sxp_parent_role(), 'Parent', array( 'read' => true ) );
		}
	}
);

/**
 * Is this account a parent's? True for an account with the role Parent, whether or not it has a learner yet.
 *
 * @param int|WP_User $user An account, or its number.
 */
function sxp_is_parent( $user ) {
	$user = is_object( $user ) ? $user : get_userdata( (int) $user );
	return $user && in_array( sxp_parent_role(), (array) ( $user->roles ?? array() ), true );
}

/**
 * May this account be a parent's learner? An account of a director, a VA, a tutor, a Subject Advisor or another parent may not.
 *
 * @param WP_User|false $user
 */
function sxp_parent_learner_ok( $user ) {
	return $user && ! user_can( $user, 'manage_options' ) && ! user_can( $user, 'edit_tutor_course' ) && ! sxp_is_advisor( $user ) && ! sxp_is_va( $user ) && ! sxp_is_parent( $user );
}

/**
 * The learner a parent's account sees, or 0: when the account is not a parent's, has no learner, or its learner's
 * account was deleted or became staff's, a tutor's or a parent's.
 *
 * @param int $parent_id The parent's account number.
 * @return int The learner's account number.
 */
function sxp_parent_child( $parent_id ) {
	$parent_id = (int) $parent_id;
	if ( ! $parent_id || ! sxp_is_parent( $parent_id ) ) {
		return 0;
	}
	$child = (int) get_user_meta( $parent_id, 'sxp_parent_of', true );
	if ( ! $child || $child === $parent_id ) {
		return 0;
	}
	return sxp_parent_learner_ok( get_userdata( $child ) ) ? $child : 0;
}

/**
 * The learner a link is to be made to, from the email typed under "Parent Of".
 *
 * @param string $email What was typed.
 * @param int    $parent_id The parent's account number, or 0 for an account being made.
 * @return array( int learner's account number, string what is wrong or '' )
 */
function sxp_parent_find_child( $email, $parent_id = 0 ) {
	$email = trim( (string) $email );
	if ( '' === $email ) {
		return array( 0, '' );
	}
	$user = is_email( $email ) ? get_user_by( 'email', $email ) : false;
	if ( ! $user ) {
		return array( 0, 'Parent Of: no account has the email ' . $email . '. Make the learner\'s account first, then type the email it has.' );
	}
	if ( (int) $user->ID === (int) $parent_id || ! sxp_parent_learner_ok( $user ) ) {
		return array( 0, 'Parent Of: ' . $email . ' is not a learner\'s account.' );
	}
	return array( (int) $user->ID, '' );
}

/**
 * The role the account will have once the screen is saved: the role chosen on the screen when the person saving it
 * may choose roles, otherwise the account's own.
 *
 * @param int $user_id The account's number, or 0 for an account being made.
 */
function sxp_parent_role_after( $user_id ) {
	if ( isset( $_POST['role'] ) && current_user_can( 'promote_users' ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Missing -- WordPress checked its own nonce for this screen.
		return sanitize_key( wp_unslash( $_POST['role'] ) ); // phpcs:ignore WordPress.Security.NonceVerification.Missing
	}
	return ( $user_id && sxp_is_parent( $user_id ) ) ? sxp_parent_role() : '';
}

/**
 * Prints the "Parent Of" row on an account's screen in WP Admin (and on Add New User), for staff who may edit users.
 * On a learner's own screen it lists the parents who see that learner instead.
 *
 * @param WP_User|string $user The account, or the word WordPress passes on Add New User.
 */
function sxp_parent_profile_box( $user ) {
	if ( ! current_user_can( 'edit_users' ) ) {
		return;
	}
	$id      = is_object( $user ) ? (int) $user->ID : 0;
	$parents = $id ? sxp_parents_of( $id ) : array();
	$child   = $id ? (int) get_user_meta( $id, 'sxp_parent_of', true ) : 0;
	$email   = $child && get_userdata( $child ) ? (string) get_userdata( $child )->user_email : '';
	?>
<h2>ScienceXperts</h2>
<table class="form-table" role="presentation">
<?php if ( $parents ) : ?>
  <tr><th scope="row">Parent</th><td><?php echo esc_html( implode( ', ', array_map( function ( $p ) { return $p->display_name . ' (' . $p->user_email . ')'; }, $parents ) ) ); ?><p class="description">This parent's account sees this learner's dashboard.</p></td></tr>
<?php else : ?>
  <tr><th scope="row"><label for="sxp-parent-of">Parent Of</label></th><td><?php wp_nonce_field( 'sxp_parent_of', 'sxp_parent_nonce' ); ?><input type="email" class="regular-text" id="sxp-parent-of" name="sxp_parent_of" value="<?php echo esc_attr( $email ); ?>">
    <p class="description">For an account with the role Parent: the learner's email, as on the learner's account. The parent sees that learner's courses, timetable, announcements and marks, and cannot join a lesson or hand in work. Leave it empty for any other account.</p></td></tr>
<?php endif; ?>
</table>
	<?php
}
add_action( 'show_user_profile', 'sxp_parent_profile_box' );
add_action( 'edit_user_profile', 'sxp_parent_profile_box' );
add_action( 'user_new_form', 'sxp_parent_profile_box' );

/**
 * The parents' accounts that see a learner.
 *
 * @param int $child_id The learner's account number.
 * @return WP_User[]
 */
function sxp_parents_of( $child_id ) {
	$found = get_users(
		array(
			'role'       => sxp_parent_role(),
			'meta_key'   => 'sxp_parent_of', // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key -- a handful of accounts, on a screen staff open.
			'meta_value' => (string) (int) $child_id, // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value
		)
	);
	return is_array( $found ) ? $found : array();
}

/**
 * What staff typed under "Parent Of", once WordPress has checked its own nonce for the screen; null when the row
 * was not on the screen sent (a learner's screen, or someone who may not edit users).
 */
function sxp_parent_posted() {
	if ( ! isset( $_POST['sxp_parent_of'], $_POST['sxp_parent_nonce'] ) || ! current_user_can( 'edit_users' ) ) {
		return null;
	}
	if ( ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['sxp_parent_nonce'] ) ), 'sxp_parent_of' ) ) {
		return null;
	}
	return trim( sanitize_text_field( wp_unslash( $_POST['sxp_parent_of'] ) ) );
}

/**
 * Before WordPress saves the screen: a "Parent Of" that cannot be kept stops the save with a line saying why.
 *
 * @param WP_Error $errors WordPress's list of problems.
 * @param bool     $update True for an account that exists, false for one being made.
 * @param object   $user   The account as it will be saved.
 */
function sxp_parent_check( $errors, $update, $user ) {
	$typed = sxp_parent_posted();
	if ( null === $typed || '' === $typed ) {
		return;
	}
	$id = $update ? (int) ( $user->ID ?? 0 ) : 0;
	if ( sxp_parent_role() !== sxp_parent_role_after( $id ) ) {
		$errors->add( 'sxp_parent_of', 'Parent Of is only for an account with the role Parent. Choose Parent under Role, or leave Parent Of empty.' );
		return;
	}
	list( , $problem ) = sxp_parent_find_child( $typed, $id );
	if ( '' !== $problem ) {
		$errors->add( 'sxp_parent_of', $problem );
	}
}
add_action( 'user_profile_update_errors', 'sxp_parent_check', 10, 3 );

/**
 * Once WordPress has saved the account: keeps the link, or removes it when "Parent Of" was emptied.
 *
 * @param int $user_id The account's number.
 */
function sxp_parent_save( $user_id ) {
	$typed = sxp_parent_posted();
	if ( null === $typed ) {
		return;
	}
	list( $child, $problem ) = sxp_parent_find_child( $typed, (int) $user_id );
	if ( '' === $typed || ! sxp_is_parent( $user_id ) ) {
		delete_user_meta( $user_id, 'sxp_parent_of' );
	} elseif ( $child && '' === $problem ) {
		update_user_meta( $user_id, 'sxp_parent_of', $child );
	}
}
add_action( 'profile_update', 'sxp_parent_save' );
add_action( 'user_register', 'sxp_parent_save' );
