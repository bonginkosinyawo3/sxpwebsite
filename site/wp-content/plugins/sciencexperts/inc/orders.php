<?php
/**
 * Package orders: one record each time someone chooses a package, a grade and its subjects.
 *
 * A record holds the package, the grade and subjects, who filled in the form, and where the payment stands.
 * Like registrations, records are a private kind of post: staff see them under Registrations, Package Orders
 * in WP Admin, and nothing about them can be reached from the public site.
 *
 * An order stays at "Awaiting Payment" until its first payment is made at Checkout (inc/billing-do.php). With
 * that payment the family's accounts, the subscription and the learner's classes are made (inc/billing.php,
 * inc/family.php), and the order becomes "Paid".
 */

defined( 'ABSPATH' ) || exit;

/**
 * Where an order's payment stands, and the words staff see for it.
 */
function sxp_order_statuses() {
	return array(
		'awaiting_payment' => 'Awaiting Payment',
		'paid'             => 'Paid',
		'cancelled'        => 'Cancelled',
	);
}

/**
 * The details a record holds. Each is saved as a hidden field of the post, named _sxp_<name>.
 * 'subjects' is the chosen subjects with an upright bar between them; 'registration' is the number of the
 * learner's registration. Every order has one: nobody chooses a package before registering (inc/choose.php).
 * 'charge' is the answer to "When would you like to be charged?": 16, 26, 1 or own (sxp_charge_options()).
 * 'start_told' is the moment Pay was first pressed at Checkout, under the line that says access starts as soon as
 * they pay and that they have 7 days to change their mind (the Cancellation Policy's section 3.1), in seconds.
 */
function sxp_order_fields() {
	return array( 'plan', 'curric', 'size', 'price', 'grade', 'subjects', 'who', 'parent_name', 'parent_email', 'learner_first', 'learner_last', 'learner_email', 'year', 'status', 'registration', 'token', 'charge', 'made_at', 'nudged', 'start_told' );
}

/**
 * "1 subject", "2 subjects".
 */
function sxp_subject_words( $count ) {
	return (int) $count . ( 1 === (int) $count ? ' subject' : ' subjects' );
}

/**
 * A monthly price as the pages write it: "R500 per month".
 */
function sxp_price_words( $price ) {
	return 'R' . (int) $price . ' per month';
}

/**
 * The lines of an order's summary: "CAPS Grade 11 Mathematics", one for each subject.
 */
function sxp_order_lines( $curric, $grade, $subjects ) {
	$label = function_exists( 'sxp_curric_label' ) ? sxp_curric_label( $curric ) : strtoupper( $curric );
	$lines = array();
	foreach ( $subjects as $subject ) {
		$lines[] = $label . ' Grade ' . $grade . ' ' . $subject;
	}
	return $lines;
}

add_action(
	'init',
	function () {
		$only_admins = array_fill_keys( array( 'edit_post', 'read_post', 'delete_post', 'edit_posts', 'edit_others_posts', 'publish_posts', 'read_private_posts', 'delete_posts', 'delete_private_posts', 'delete_published_posts', 'delete_others_posts', 'edit_private_posts', 'edit_published_posts' ), 'manage_options' );
		register_post_type(
			'sxp_order',
			array(
				'labels'              => array(
					'name'               => 'Package Orders',
					'singular_name'      => 'Package Order',
					'edit_item'          => 'Package Order',
					'search_items'       => 'Search Package Orders',
					'not_found'          => 'No package orders yet.',
					'not_found_in_trash' => 'No package orders in the bin.',
					'all_items'          => 'Package Orders',
				),
				'public'              => false,
				'show_ui'             => true,
				// Listed under Registrations, so staff have one place for both.
				'show_in_menu'        => 'edit.php?post_type=sxp_registration',
				'show_in_rest'        => false,
				'exclude_from_search' => true,
				'publicly_queryable'  => false,
				'has_archive'         => false,
				'rewrite'             => false,
				'query_var'           => false,
				'supports'            => array( 'title' ),
				// Only administrators see orders, and nobody adds one by hand: they come from the form.
				'capabilities'        => array_merge( $only_admins, array( 'create_posts' => 'do_not_allow' ) ),
				'map_meta_cap'        => false,
			)
		);
	}
);

/**
 * The name an order is listed under: the learner's name, or the learner's email.
 */
function sxp_order_title( $data ) {
	$name = trim( ( $data['learner_first'] ?? '' ) . ' ' . ( $data['learner_last'] ?? '' ) );
	return '' !== $name ? $name : ( $data['learner_email'] ?? 'Package Order' );
}

/**
 * Saves a new order and returns its number, or 0 when it could not be saved.
 *
 * @param array $data Any of the fields in sxp_order_fields().
 */
function sxp_order_create( $data ) {
	$id = wp_insert_post(
		array(
			'post_type'      => 'sxp_order',
			'post_status'    => 'private',
			'post_title'     => sxp_order_title( $data ),
			'post_content'   => '',
			'comment_status' => 'closed',
			'ping_status'    => 'closed',
		)
	);
	if ( ! $id || is_wp_error( $id ) ) {
		return 0;
	}
	$data['token']   = sxp_random_code();
	// When it was saved: a package left at Checkout is reminded of once, a day later (inc/nudges.php).
	$data['made_at'] = (string) ( function_exists( 'sxp_now' ) ? sxp_now()->getTimestamp() : time() );
	sxp_order_set( $id, $data );
	return (int) $id;
}

/**
 * Changes some of an order's details.
 */
function sxp_order_set( $id, $data ) {
	foreach ( sxp_order_fields() as $field ) {
		if ( array_key_exists( $field, $data ) ) {
			update_post_meta( $id, '_sxp_' . $field, wp_slash( (string) $data[ $field ] ) );
		}
	}
}

/**
 * An order's details, or null when there is no such order. 'subject_list' is the subjects as a list.
 */
function sxp_order_get( $id ) {
	$id = (int) $id;
	if ( ! $id || 'sxp_order' !== get_post_type( $id ) ) {
		return null;
	}
	$record = array( 'id' => $id );
	foreach ( sxp_order_fields() as $field ) {
		$record[ $field ] = (string) get_post_meta( $id, '_sxp_' . $field, true );
	}
	$record['subject_list'] = '' === $record['subjects'] ? array() : explode( '|', $record['subjects'] );
	return $record;
}

/**
 * The order that goes with the long random code in a person's own address, or null.
 */
function sxp_order_by_token( $token ) {
	if ( ! preg_match( '/^[a-f0-9]{32}$/', (string) $token ) ) {
		return null;
	}
	$ids = get_posts(
		array(
			'post_type'        => 'sxp_order',
			'post_status'      => 'private',
			'meta_key'         => '_sxp_token', // phpcs:ignore WordPress.DB.SlowDBQuery -- a small list, looked up by one exact value.
			'meta_value'       => $token, // phpcs:ignore WordPress.DB.SlowDBQuery
			'posts_per_page'   => 1,
			'orderby'          => 'ID',
			'order'            => 'DESC',
			'fields'           => 'ids',
			'no_found_rows'    => true,
			'suppress_filters' => true,
		)
	);
	return $ids ? sxp_order_get( (int) $ids[0] ) : null;
}

// ---------- What staff see in WP Admin ----------

add_filter(
	'manage_sxp_order_posts_columns',
	function ( $columns ) {
		return array(
			'cb'          => $columns['cb'] ?? '',
			'title'       => 'Learner',
			'sxp_package' => 'Package',
			'sxp_classes' => 'Grade and Subjects',
			'sxp_holder'  => 'Account Holder',
			'sxp_state'   => 'Payment',
			'date'        => 'Chosen',
		);
	}
);

/**
 * The name and email of whoever pays: the parent when the parent filled in the form, otherwise the learner.
 */
function sxp_order_holder( $record ) {
	if ( 'parent' === $record['who'] ) {
		return array( $record['parent_name'], $record['parent_email'] );
	}
	return array( trim( $record['learner_first'] . ' ' . $record['learner_last'] ), $record['learner_email'] );
}

add_action(
	'manage_sxp_order_posts_custom_column',
	function ( $column, $id ) {
		$record = sxp_order_get( $id );
		if ( ! $record ) {
			return;
		}
		if ( 'sxp_package' === $column ) {
			echo esc_html( strtoupper( $record['curric'] ) . ', ' . sxp_subject_words( $record['size'] ) ) . '<br>' . esc_html( sxp_price_words( $record['price'] ) );
		} elseif ( 'sxp_classes' === $column ) {
			echo esc_html( 'Grade ' . $record['grade'] ) . '<br>' . esc_html( implode( ', ', $record['subject_list'] ) );
		} elseif ( 'sxp_holder' === $column ) {
			list( $name, $email ) = sxp_order_holder( $record );
			echo esc_html( $name ) . '<br>' . esc_html( $email ) . '<br>' . esc_html( 'parent' === $record['who'] ? 'Parent' : 'Learner' );
		} elseif ( 'sxp_state' === $column ) {
			$statuses = sxp_order_statuses();
			echo '<strong>' . esc_html( $statuses[ $record['status'] ] ?? 'Not set' ) . '</strong>';
		}
	},
	10,
	2
);

add_action(
	'add_meta_boxes_sxp_order',
	function () {
		add_meta_box( 'sxp-order', 'Package Order', 'sxp_order_box', 'sxp_order', 'normal', 'high' );
	}
);

/**
 * The box on an order's own screen: every detail, and the one thing staff change, where the payment stands.
 */
function sxp_order_box( $post ) {
	$record = sxp_order_get( $post->ID );
	if ( ! $record ) {
		return;
	}
	list( $name, $email ) = sxp_order_holder( $record );
	$rows                 = array(
		'Package'              => strtoupper( $record['curric'] ) . ', ' . sxp_subject_words( $record['size'] ) . ', ' . sxp_price_words( $record['price'] ),
		'For'                  => $record['year'],
		'Grade'                => 'Grade ' . $record['grade'],
		'Subjects'             => implode( ', ', $record['subject_list'] ),
		'Charge Date'          => ( function_exists( 'sxp_charge_day' ) && sxp_charge_day( $record['charge'] ) ) ? sxp_charge_options()[ $record['charge'] ]['label'] : 'On the day the package is bought',
		'Form Filled In By'    => 'parent' === $record['who'] ? 'The parent' : 'The learner',
		'Account Holder'       => $name,
		'Account Holder Email' => $email,
		'Learner'              => trim( $record['learner_first'] . ' ' . $record['learner_last'] ),
		'Learner Email'        => $record['learner_email'],
		// Pay was pressed under Checkout's line about access starting at once and the 7 days to change their mind.
		'Asked To Start Now'   => (int) $record['start_told'] ? wp_date( 'l j F Y', (int) $record['start_told'] ) . ' at ' . wp_date( 'H:i', (int) $record['start_told'] ) . ', by pressing Pay under the line about the 7 days to change their mind' : '',
	);
	wp_nonce_field( 'sxp_order_' . $post->ID, 'sxp_order_nonce' );
	echo '<table class="form-table" role="presentation">';
	foreach ( $rows as $label => $value ) {
		if ( '' !== $value ) {
			echo '<tr><th scope="row">' . esc_html( $label ) . '</th><td>' . esc_html( $value ) . '</td></tr>';
		}
	}
	echo '<tr><th scope="row">Registration</th><td>';
	$registration = $record['registration'] ? get_edit_post_link( (int) $record['registration'] ) : '';
	if ( $registration ) {
		echo '<a href="' . esc_url( $registration ) . '">Open the registration</a>';
	} else {
		echo 'The registration this order was linked to is no longer on the site.';
	}
	echo '</td></tr>';
	echo '<tr><th scope="row"><label for="sxp-order-status">Payment</label></th><td><select id="sxp-order-status" name="sxp_order_status">';
	foreach ( sxp_order_statuses() as $key => $label ) {
		echo '<option value="' . esc_attr( $key ) . '"' . selected( $record['status'], $key, false ) . '>' . esc_html( $label ) . '</option>';
	}
	echo '</select><p class="description">This follows the payment by itself. Choosing "Paid" here by hand does not make an account, a subscription or any enrolment: it only changes what the person sees on their Checkout page.</p></td></tr>';
	echo '</table>';
}

add_action(
	'save_post_sxp_order',
	function ( $id ) {
		if ( ! isset( $_POST['sxp_order_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['sxp_order_nonce'] ) ), 'sxp_order_' . $id ) ) {
			return;
		}
		if ( ! current_user_can( 'manage_options' ) || ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) ) {
			return;
		}
		$status = sxp_posted( 'sxp_order_status' );
		if ( isset( sxp_order_statuses()[ $status ] ) ) {
			update_post_meta( $id, '_sxp_status', $status );
		}
	}
);

// An order stays private whatever the Publish box is set to.
add_filter(
	'wp_insert_post_data',
	function ( $data ) {
		if ( 'sxp_order' === $data['post_type'] && in_array( $data['post_status'], array( 'publish', 'future', 'pending', 'draft' ), true ) ) {
			$data['post_status'] = 'private';
		}
		return $data;
	}
);
