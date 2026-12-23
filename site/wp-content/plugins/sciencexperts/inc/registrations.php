<?php
/**
 * Registrations: one record for each learner who registers for the year.
 *
 * A record holds the learner's and the parent's details, how the fee was paid and where that stands.
 * Records are kept as a private kind of post: staff see them under Registrations in WP Admin,
 * and nothing about them can be reached from the public site.
 *
 * A Proof of Payment that came with a registration is locked away (see files.php): it has no address of
 * its own and opens only for staff, from the registration's screen. Deleting a registration for good
 * deletes its files.
 *
 * Each registration made with the form has a payment reference of its own, such as REG-1042 (owner, 17 Dec;
 * the owner chose REG- over SXP- on 18 Dec): the family types it as the reference of their EFT, so staff can
 * match the payment on the bank statement.
 *
 * Since 22 Dec a registration also notes the moment it was made (made_at), whether the family was told that
 * staff confirmed their payment (confirm_told), and the reminders it has had to choose a package (nudged,
 * nudge_last: inc/nudges.php). The list has a link, No Package Yet, and a Package column.
 */

defined( 'ABSPATH' ) || exit;

/**
 * Where a registration's fee stands, and the words staff see for it.
 */
function sxp_registration_statuses() {
	return array(
		'awaiting_payment' => 'Awaiting Payment',
		'proof_uploaded'   => 'Proof Uploaded, To Check',
		'paid'             => 'Paid Online',
		'confirmed'        => 'Confirmed by Staff',
	);
}

/**
 * The details a record holds. Each is saved as a hidden field of the post, named _sxp_<name>.
 */
function sxp_registration_fields() {
	return array( 'learner_first', 'learner_last', 'learner_email', 'learner_phone', 'parent_name', 'parent_phone', 'parent_email', 'year', 'status', 'method', 'proof_url', 'proof_file', 'reference', 'tried', 'paid_at', 'amount', 'token', 'terms_at', 'code', 'proof_check', 'proof_flag', 'made_at', 'confirm_told', 'nudged', 'nudge_last', 'proof_at', 'fee' );
}

add_action(
	'init',
	function () {
		// The office reads a family's registration; its money is a Payments VA's and a director's, and deleting one a
		// director's (inc/va.php).
		$only_admins = sxp_va_record_caps( 'sxp_office' );
		register_post_type(
			'sxp_registration',
			array(
				'labels'              => array(
					'name'               => 'Registrations',
					'singular_name'      => 'Registration',
					'edit_item'          => 'Registration',
					'search_items'       => 'Search Registrations',
					'not_found'          => 'No registrations yet.',
					'not_found_in_trash' => 'No registrations in the bin.',
					'all_items'          => 'All Registrations',
				),
				'public'              => false,
				'show_ui'             => true,
				'show_in_menu'        => true,
				'show_in_rest'        => false,
				'exclude_from_search' => true,
				'publicly_queryable'  => false,
				'has_archive'         => false,
				'rewrite'             => false,
				'query_var'           => false,
				'menu_icon'           => 'dashicons-clipboard',
				'menu_position'       => 26,
				'supports'            => array( 'title' ),
				// Only the office sees registrations, and nobody adds one by hand: they come from the form.
				'capabilities'        => array_merge( $only_admins, array( 'create_posts' => 'do_not_allow' ) ),
				'map_meta_cap'        => false,
			)
		);
	}
);

/**
 * Saves a new registration and returns its number, or 0 when it could not be saved.
 *
 * @param array $data Any of the fields in sxp_registration_fields().
 */
function sxp_registration_create( $data ) {
	$name = trim( ( $data['learner_first'] ?? '' ) . ' ' . ( $data['learner_last'] ?? '' ) );
	$id   = wp_insert_post(
		array(
			'post_type'      => 'sxp_registration',
			'post_status'    => 'private',
			'post_title'     => '' !== $name ? $name : ( $data['learner_email'] ?? 'Registration' ),
			// Nobody is shown this. It is here so that the Search box above the list finds a payment reference.
			'post_content'   => sxp_code_looks_right( $data['code'] ?? '' ) ? $data['code'] : '',
			'comment_status' => 'closed',
			'ping_status'    => 'closed',
		)
	);
	if ( ! $id || is_wp_error( $id ) ) {
		return 0;
	}
	$data['token']   = sxp_random_code();
	$data['made_at'] = (string) ( function_exists( 'sxp_now' ) ? sxp_now()->getTimestamp() : time() );
	// The fee as it is today stays with the registration: a later change of the fee leaves it alone.
	$data['fee'] = (string) sxp_fee_rand();
	sxp_registration_set( $id, $data );
	return (int) $id;
}

/**
 * The registration fee before a director could change it (23 Dec 2026): what every registration made until then
 * owed, in rand. Such a registration holds no fee of its own.
 */
function sxp_fee_before() {
	return 125;
}

/**
 * The fee a registration owes or has paid, in rand: the fee on the day it was made, whatever the fee is now.
 * So a past payment never changes when the fee does, and a family is asked for the fee they were shown.
 *
 * @param array $record A registration, or at least its 'id'.
 */
function sxp_registration_fee_rand( $record ) {
	$own = 0;
	if ( is_array( $record ) && isset( $record['fee'] ) ) {
		$own = (int) $record['fee'];
	} elseif ( is_array( $record ) && ! empty( $record['id'] ) ) {
		$own = (int) get_post_meta( (int) $record['id'], '_sxp_fee', true );
	}
	return $own > 0 ? $own : sxp_fee_before();
}

/**
 * Changes some of a registration's details.
 */
function sxp_registration_set( $id, $data ) {
	foreach ( sxp_registration_fields() as $field ) {
		if ( array_key_exists( $field, $data ) ) {
			update_post_meta( $id, '_sxp_' . $field, wp_slash( (string) $data[ $field ] ) );
		}
	}
}

/**
 * A registration's details, or null when there is no such registration.
 */
function sxp_registration_get( $id ) {
	$id = (int) $id;
	if ( ! $id || 'sxp_registration' !== get_post_type( $id ) ) {
		return null;
	}
	$record = array( 'id' => $id );
	foreach ( sxp_registration_fields() as $field ) {
		$record[ $field ] = (string) get_post_meta( $id, '_sxp_' . $field, true );
	}
	return $record;
}

/**
 * Finds registrations by one saved detail, newest first.
 *
 * @return int[] Their numbers.
 */
function sxp_registration_find( $field, $value, $limit = 1 ) {
	if ( '' === (string) $value ) {
		return array();
	}
	return array_map(
		'intval',
		get_posts(
			array(
				'post_type'        => 'sxp_registration',
				'post_status'      => 'private',
				'meta_key'         => '_sxp_' . $field, // phpcs:ignore WordPress.DB.SlowDBQuery -- a small list, looked up by one exact value.
				'meta_value'       => $value, // phpcs:ignore WordPress.DB.SlowDBQuery
				'posts_per_page'   => $limit,
				'orderby'          => 'ID',
				'order'            => 'DESC',
				'fields'           => 'ids',
				'no_found_rows'    => true,
				'suppress_filters' => true,
			)
		)
	);
}

/**
 * The registration that goes with the long random code in a person's own address, or null.
 */
function sxp_registration_by_token( $token ) {
	if ( ! preg_match( '/^[a-f0-9]{32}$/', (string) $token ) ) {
		return null;
	}
	$ids = sxp_registration_find( 'token', $token );
	return $ids ? sxp_registration_get( $ids[0] ) : null;
}

/**
 * Has the fee been dealt with: paid online, confirmed by staff, or proof sent in?
 */
function sxp_registration_settled( $record ) {
	return in_array( $record['status'], array( 'paid', 'confirmed', 'proof_uploaded' ), true );
}

// ---------- The payment reference ----------

/**
 * Is this a payment reference as we write them: REG- and four or five digits?
 * (One that begins SXP- was given out on 17 Dec, before the owner chose REG-. It stays good.)
 */
function sxp_code_looks_right( $code ) {
	return is_string( $code ) && 1 === preg_match( '/^(?:REG|SXP)-[1-9][0-9]{3,4}$/', $code );
}

/**
 * A payment reference that no registration has yet.
 * Four digits, drawn by chance so that a reference says nothing about how many families have registered.
 * Should most of the four-digit ones be taken one day, the next ones have five digits.
 */
function sxp_code_new() {
	$code = '';
	for ( $try = 0; $try < 40; $try++ ) {
		$code = 'REG-' . ( $try < 20 ? random_int( 1000, 9999 ) : random_int( 10000, 99999 ) );
		if ( ! sxp_registration_find( 'code', $code ) ) {
			break;
		}
	}
	return $code;
}

/**
 * The reference a new registration is saved with: the one its fee step showed, when that is still free.
 * (Two people are never given the same one on purpose. Should it happen by chance, the second gets a new one.)
 */
function sxp_code_for_new( $shown ) {
	return ( sxp_code_looks_right( $shown ) && ! sxp_registration_find( 'code', $shown ) ) ? $shown : sxp_code_new();
}

/**
 * A saved registration's payment reference. One from before references were given gets its own now,
 * as its fee step is about to show it.
 */
function sxp_registration_code( $record ) {
	if ( sxp_code_looks_right( $record['code'] ) ) {
		return $record['code'];
	}
	$code = sxp_code_new();
	sxp_registration_set( $record['id'], array( 'code' => $code ) );
	wp_update_post(
		array(
			'ID'           => (int) $record['id'],
			'post_content' => $code, // for the Search box above the list, as in sxp_registration_create().
		)
	);
	return $code;
}

// ---------- Proof of Payment files ----------

/**
 * Looks at the Proof of Payment sent with a form, without keeping it: a PDF, JPG or PNG of at most 8 MB.
 *
 * @return array|WP_Error|null See sxp_upload_check().
 */
function sxp_proof_check( $box ) {
	return sxp_upload_check( $box, sxp_file_kinds() );
}

/**
 * The Proof of Payment files a registration holds, oldest first: each as sxp_file_lock() gave it back.
 * (A registration from before the files were locked has an address in 'proof_url' instead.)
 */
function sxp_registration_proofs( $record ) {
	$list = json_decode( (string) $record['proof_file'], true );
	return is_array( $list ) ? array_values( array_filter( $list, 'sxp_file_is_kept' ) ) : array();
}

/**
 * A registration holds five Proof of Payment files at most.
 */
function sxp_registration_proofs_full( $record ) {
	return count( sxp_registration_proofs( $record ) ) >= 5;
}

/**
 * Locks a checked Proof of Payment away and adds it to a registration.
 *
 * @param int   $id      The registration.
 * @param array $checked From sxp_proof_check().
 * @return bool False when the file was not kept. Nothing is left behind then.
 */
function sxp_registration_keep_proof( $id, $checked ) {
	$record = sxp_registration_get( $id );
	if ( ! $record || sxp_registration_proofs_full( $record ) ) {
		return false;
	}
	// A first look for staff, taken while the file can still be read (see proof-check.php). It never refuses a file.
	$look = sxp_proof_look( $checked, $record );
	$kept = sxp_file_lock( $checked, 'sxp-proofs' );
	if ( ! $kept ) {
		return false;
	}
	$proofs    = array_merge( sxp_registration_proofs( $record ), array( $kept ) );
	$look['n'] = count( $proofs ); // which of the registration's files the look is about: always the newest.
	sxp_registration_set(
		$id,
		array(
			'proof_file'  => wp_json_encode( $proofs ),
			'proof_check' => wp_json_encode( $look ),
			'proof_flag'  => $look['flag'],
			// when the newest proof came, for the Payments page (inc/payments.php)
			'proof_at'    => (string) sxp_now()->getTimestamp(),
		)
	);
	return true;
}

/**
 * The addresses staff open a registration's Proof of Payment files with, oldest first.
 * Each works only for a signed-in administrator.
 */
function sxp_registration_proof_links( $record ) {
	// From before the files were locked: that file still has an address of its own.
	$links = '' !== $record['proof_url'] ? array( $record['proof_url'] ) : array();
	foreach ( array_keys( sxp_registration_proofs( $record ) ) as $at ) {
		$n       = $at + 1;
		$links[] = wp_nonce_url( admin_url( 'admin-post.php?action=sxp_proof_file&id=' . (int) $record['id'] . '&n=' . $n ), 'sxp_proof_file_' . (int) $record['id'] . '_' . $n );
	}
	return $links;
}

// Staff open a Proof of Payment: WordPress runs this for signed-in people only.
add_action(
	'admin_post_sxp_proof_file',
	function () {
		// phpcs:disable WordPress.Security.NonceVerification.Recommended -- checked by check_admin_referer() below.
		$id = isset( $_GET['id'] ) ? (int) $_GET['id'] : 0;
		$n  = isset( $_GET['n'] ) ? (int) $_GET['n'] : 0;
		// phpcs:enable
		if ( ! current_user_can( 'sxp_payments' ) ) {
			wp_die( 'You are not allowed to open this file.', '', array( 'response' => 403 ) );
		}
		check_admin_referer( 'sxp_proof_file_' . $id . '_' . $n );
		$record = sxp_registration_get( $id );
		$proofs = $record ? sxp_registration_proofs( $record ) : array();
		sxp_file_send( $proofs[ $n - 1 ] ?? null, 'sxp-proofs', 'proof-of-payment-' . $id . ( $n > 1 ? '-' . $n : '' ) );
	}
);

// Deleting a registration for good deletes its Proof of Payment files. (Moving it to the bin keeps them.)
add_action(
	'before_delete_post',
	function ( $id ) {
		$record = sxp_registration_get( $id );
		if ( ! $record ) {
			return;
		}
		sxp_file_remove( sxp_registration_proofs( $record ), 'sxp-proofs' );
		// A file from before they were locked sits in the uploads folder under its own address.
		$uploads = wp_upload_dir( null, false );
		$start   = rtrim( $uploads['baseurl'], '/' ) . '/sxp-proofs/';
		if ( 0 === strpos( $record['proof_url'], $start ) && preg_match( '#^\d{4}/\d{2}/proof-[a-f0-9]{32}\.(?:pdf|jpe?g|png)$#', substr( $record['proof_url'], strlen( $start ) ), $found ) ) {
			wp_delete_file( rtrim( $uploads['basedir'], '/' ) . '/sxp-proofs/' . $found[0] );
		}
	}
);

// ---------- What staff see in WP Admin ----------

add_filter(
	'manage_sxp_registration_posts_columns',
	function ( $columns ) {
		return array(
			'cb'          => $columns['cb'] ?? '',
			'title'       => 'Learner',
			'sxp_learner' => 'Learner Contact',
			'sxp_parent'  => 'Parent or Guardian',
			'sxp_payment' => 'Registration Fee',
			'sxp_package' => 'Package',
			'date'        => 'Registered',
		);
	}
);

add_action(
	'manage_sxp_registration_posts_custom_column',
	function ( $column, $id ) {
		$record = sxp_registration_get( $id );
		if ( ! $record ) {
			return;
		}
		if ( 'sxp_learner' === $column ) {
			echo esc_html( $record['learner_email'] ) . '<br>' . esc_html( $record['learner_phone'] );
		} elseif ( 'sxp_parent' === $column ) {
			echo esc_html( $record['parent_name'] ) . '<br>' . esc_html( $record['parent_email'] ) . '<br>' . esc_html( $record['parent_phone'] );
		} elseif ( 'sxp_payment' === $column ) {
			$statuses = sxp_registration_statuses();
			echo '<strong>' . esc_html( $statuses[ $record['status'] ] ?? 'Not set' ) . '</strong>';
			// The proof, the first look at it and the references are the money's: a Payments VA's and a director's.
			if ( ! current_user_can( 'sxp_payments' ) ) {
				return;
			}
			foreach ( sxp_registration_proof_links( $record ) as $at => $link ) {
				echo '<br><a href="' . esc_url( $link ) . '" target="_blank" rel="noopener">View Proof of Payment' . ( $at ? ' ' . ( (int) $at + 1 ) : '' ) . '</a>';
			}
			echo sxp_proof_mark_html( $record ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- made of escaped parts.
			if ( sxp_code_looks_right( $record['code'] ) ) {
				echo '<br>' . esc_html( $record['code'] );
			}
			if ( $record['reference'] ) {
				echo '<br>' . esc_html( $record['reference'] );
			}
		} elseif ( 'sxp_package' === $column && function_exists( 'sxp_registration_package' ) ) {
			// Paid on the website, waiting at Checkout, set up by hand (the learner has an account), or none yet.
			list( $where, $open ) = sxp_registration_package( $record );
			$words                = array(
				'paid'    => 'Paid',
				'account' => 'Has an account',
			);
			echo esc_html( $words[ $where ] ?? ( $open ? 'Waiting at Checkout' : ( in_array( $record['status'], array( 'proof_uploaded', 'paid', 'confirmed' ), true ) ? 'None yet' : '' ) ) );
		}
	},
	10,
	2
);

add_action(
	'add_meta_boxes_sxp_registration',
	function () {
		add_meta_box( 'sxp-registration', 'Registration', 'sxp_registration_box', 'sxp_registration', 'normal', 'high' );
	}
);

/**
 * The box on a registration's own screen: every detail, and the one thing staff change, where the fee stands.
 */
function sxp_registration_box( $post ) {
	$record = sxp_registration_get( $post->ID );
	if ( ! $record ) {
		return;
	}
	$methods = array(
		'online'    => 'Online, through Paystack',
		'eft'       => 'EFT, with Proof of Payment',
		'returning' => 'Said they had registered already, and sent proof',
	);
	$rows    = array(
		'Learner'                 => trim( $record['learner_first'] . ' ' . $record['learner_last'] ),
		'Learner Email'           => $record['learner_email'],
		'Learner WhatsApp Number' => $record['learner_phone'],
		'Parent Full Name'        => $record['parent_name'],
		'Parent Email'            => $record['parent_email'],
		'Parent WhatsApp Number'  => $record['parent_phone'],
		'Registering For'         => $record['year'],
		'Paid By'                 => $methods[ $record['method'] ] ?? '',
		'Payment Reference'       => sxp_code_looks_right( $record['code'] ) ? $record['code'] : '',
		'Paystack Reference'      => $record['reference'],
		'Amount Paid Online'      => $record['amount'] ? 'R' . ( (int) $record['amount'] / 100 ) : '',
		'Paid At'                 => $record['paid_at'],
		'Accepted the Terms At'   => $record['terms_at'],
	);
	// A VA reads who the family is and where the registration stands. How it was paid, the proof and the status's
	// select are a Payments VA's and a director's (owner, 23 Dec).
	$money = current_user_can( 'sxp_payments' );
	if ( ! $money ) {
		$rows = array_diff_key( $rows, array_flip( array( 'Paid By', 'Payment Reference', 'Paystack Reference', 'Amount Paid Online', 'Paid At' ) ) );
	}
	wp_nonce_field( 'sxp_registration_' . $post->ID, 'sxp_registration_nonce' );
	echo '<table class="form-table" role="presentation">';
	foreach ( $rows as $label => $value ) {
		if ( '' !== $value ) {
			echo '<tr><th scope="row">' . esc_html( $label ) . '</th><td>' . esc_html( $value ) . '</td></tr>';
		}
	}
	foreach ( $money ? sxp_registration_proof_links( $record ) : array() as $at => $link ) {
		echo '<tr><th scope="row">Proof of Payment' . ( $at ? ' ' . ( (int) $at + 1 ) : '' ) . '</th><td><a href="' . esc_url( $link ) . '" target="_blank" rel="noopener">Open the file</a></td></tr>';
	}
	$looked = $money ? sxp_proof_look_words( $record ) : '';
	if ( '' !== $looked ) {
		$look  = sxp_proof_looked( $record );
		$about = ( (int) ( $look['n'] ?? 1 ) > 1 ) ? ' This is about Proof of Payment ' . (int) $look['n'] . ', the newest file.' : '';
		echo '<tr><th scope="row">First Look at the Proof</th><td>' . esc_html( $looked . $about ) . '<p class="description">The site looks inside a PDF for the fee, our account number and the payment reference. It only helps you choose which proof to check first: anyone can type those into a file.</p></td></tr>';
	}
	if ( ! $money ) {
		echo '<tr><th scope="row">Registration Fee</th><td>' . esc_html( sxp_registration_statuses()[ $record['status'] ] ?? 'Not set' ) . '<p class="description">A Payments VA or a director checks a Proof of Payment and confirms the fee.</p></td></tr>';
		echo '</table>';
		return;
	}
	echo '<tr><th scope="row"><label for="sxp-status">Registration Fee</label></th><td><select id="sxp-status" name="sxp_status">';
	foreach ( sxp_registration_statuses() as $key => $label ) {
		echo '<option value="' . esc_attr( $key ) . '"' . selected( $record['status'], $key, false ) . '>' . esc_html( $label ) . '</option>';
	}
	echo '</select><p class="description">After checking a Proof of Payment against the bank account, choose "Confirmed by Staff" and press Update.' . ( sxp_code_looks_right( $record['code'] ) ? ' On the bank statement, the payment carries the Payment Reference above.' : '' ) . ' Confirmed by Staff emails the family, once, that their registration fee is confirmed.</p></td></tr>';
	if ( '' !== $record['confirm_told'] && function_exists( 'sxp_demo_when' ) ) {
		echo '<tr><th scope="row">Family Told</th><td>' . esc_html( 'The family was emailed that the fee is confirmed on ' . sxp_demo_when( (int) $record['confirm_told'] ) . '.' ) . '</td></tr>';
	}
	$had = explode( ':', $record['nudged'], 2 );
	if ( (int) $had[0] && (int) ( $had[1] ?? 0 ) && function_exists( 'sxp_demo_when' ) && '1' !== (string) get_post_meta( $post->ID, '_sxp_package', true ) ) {
		echo '<tr><th scope="row">Reminders</th><td>' . esc_html( ( 1 === (int) $had[0] ? 'Reminded once to choose a package, on ' : 'Reminded twice to choose a package, the last time on ' ) . sxp_demo_when( (int) $had[1] ) . '.' ) . '</td></tr>';
	}
	echo '</table>';
}

add_action(
	'save_post_sxp_registration',
	function ( $id ) {
		if ( ! isset( $_POST['sxp_registration_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['sxp_registration_nonce'] ) ), 'sxp_registration_' . $id ) ) {
			return;
		}
		if ( ! current_user_can( 'sxp_payments' ) || ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) ) {
			return;
		}
		$status = sxp_posted( 'sxp_status' );
		$before = sxp_registration_get( $id );
		if ( isset( sxp_registration_statuses()[ $status ] ) ) {
			update_post_meta( $id, '_sxp_status', $status );
		}
		// A Proof of Payment was confirmed: the family is told, once (inc/nudges.php). Not for a fee paid online,
		// which Paystack confirmed and the family already heard about.
		if ( 'confirmed' === $status && $before && in_array( $before['status'], array( 'proof_uploaded', 'awaiting_payment' ), true ) && '' === $before['confirm_told'] && function_exists( 'sxp_mail_fee_confirmed' ) ) {
			sxp_registration_set( $id, array( 'confirm_told' => (string) sxp_now()->getTimestamp() ) );
			sxp_mail_fee_confirmed( sxp_registration_get( $id ), 'proof_uploaded' === $before['status'] );
		}
	}
);

// A registration stays private whatever the Publish box is set to.
add_filter(
	'wp_insert_post_data',
	function ( $data ) {
		if ( 'sxp_registration' === $data['post_type'] && in_array( $data['post_status'], array( 'publish', 'future', 'pending', 'draft' ), true ) ) {
			$data['post_status'] = 'private';
		}
		return $data;
	}
);
