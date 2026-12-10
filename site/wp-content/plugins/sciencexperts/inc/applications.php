<?php
/**
 * Tutor applications: one record for each person who applies for a position on the Join Our Team page.
 *
 * A record holds what the application form asked, and three files: a copy of the applicant's ID or passport,
 * a photo, and their Grade 12 certificate. Records are a private kind of post: staff see them under
 * Registrations, Tutor Applications in WP Admin, and nothing about them can be reached from the public site.
 *
 * The three files are personal documents, so they are not kept the way a Proof of Payment is. Each is locked
 * (encrypted) before it is written to the site's files, under a name nobody can guess, and it has no address
 * of its own: a file opens only for staff, from the application's screen. Deleting an application for good
 * deletes its files.
 */

defined( 'ABSPATH' ) || exit;

/**
 * Where an application stands, and the words staff see for it.
 */
function sxp_application_statuses() {
	return array(
		'received'        => 'Received',
		'shortlisted'     => 'Shortlisted',
		'not_shortlisted' => 'Not Shortlisted',
	);
}

/**
 * The files an application carries: the box's name => what staff call it.
 */
function sxp_application_files() {
	return array(
		'id_copy'     => 'ID or Passport Copy',
		'photo'       => 'Photo',
		'certificate' => 'Grade 12 Certificate',
	);
}

/**
 * The details a record holds. Each is saved as a hidden field of the post, named _sxp_<name>.
 * 'can_tutor' is the ticked subjects with an upright bar between them. A 'file_...' detail says where a
 * locked file is kept and what kind it is.
 */
function sxp_application_fields() {
	return array( 'job', 'job_title', 'full_name', 'birth_date', 'gender', 'pronouns', 'whatsapp_phone', 'cell_phone', 'personal_email', 'citizen', 'university', 'degree', 'study_year', 'residence', 'school_email', 'curriculum', 'subject_mark', 'average', 'can_tutor', 'experience', 'experience_text', 'start_date', 'year', 'status', 'terms_at', 'file_id_copy', 'file_photo', 'file_certificate' );
}

add_action(
	'init',
	function () {
		$only_admins = array_fill_keys( array( 'edit_post', 'read_post', 'delete_post', 'edit_posts', 'edit_others_posts', 'publish_posts', 'read_private_posts', 'delete_posts', 'delete_private_posts', 'delete_published_posts', 'delete_others_posts', 'edit_private_posts', 'edit_published_posts' ), 'manage_options' );
		register_post_type(
			'sxp_application',
			array(
				'labels'              => array(
					'name'               => 'Tutor Applications',
					'singular_name'      => 'Tutor Application',
					'edit_item'          => 'Tutor Application',
					'search_items'       => 'Search Tutor Applications',
					'not_found'          => 'No tutor applications yet.',
					'not_found_in_trash' => 'No tutor applications in the bin.',
					'all_items'          => 'Tutor Applications',
				),
				'public'              => false,
				'show_ui'             => true,
				'show_in_menu'        => 'edit.php?post_type=sxp_registration',
				'show_in_rest'        => false,
				'exclude_from_search' => true,
				'publicly_queryable'  => false,
				'has_archive'         => false,
				'rewrite'             => false,
				'query_var'           => false,
				'supports'            => array( 'title' ),
				// Only administrators see applications, and nobody adds one by hand: they come from the form.
				'capabilities'        => array_merge( $only_admins, array( 'create_posts' => 'do_not_allow' ) ),
				'map_meta_cap'        => false,
			)
		);
	}
);

/**
 * Saves a new application and returns its number, or 0 when it could not be saved.
 *
 * @param array $data Any of the fields in sxp_application_fields().
 */
function sxp_application_create( $data ) {
	$id = wp_insert_post(
		array(
			'post_type'      => 'sxp_application',
			'post_status'    => 'private',
			'post_title'     => '' !== ( $data['full_name'] ?? '' ) ? $data['full_name'] : 'Tutor Application',
			'post_content'   => '',
			'comment_status' => 'closed',
			'ping_status'    => 'closed',
		)
	);
	if ( ! $id || is_wp_error( $id ) ) {
		return 0;
	}
	foreach ( sxp_application_fields() as $field ) {
		if ( array_key_exists( $field, $data ) ) {
			update_post_meta( $id, '_sxp_' . $field, wp_slash( (string) $data[ $field ] ) );
		}
	}
	return (int) $id;
}

/**
 * An application's details, or null when there is no such application.
 * 'files' is added: the box's name => where that file is kept, for each file the application has.
 */
function sxp_application_get( $id ) {
	$id = (int) $id;
	if ( ! $id || 'sxp_application' !== get_post_type( $id ) ) {
		return null;
	}
	$record = array( 'id' => $id );
	foreach ( sxp_application_fields() as $field ) {
		$record[ $field ] = (string) get_post_meta( $id, '_sxp_' . $field, true );
	}
	$record['files'] = array();
	foreach ( array_keys( sxp_application_files() ) as $box ) {
		$kept = json_decode( $record[ 'file_' . $box ], true );
		if ( is_array( $kept ) && isset( $kept['file'], $kept['type'], $kept['ext'] ) && preg_match( '/^[a-f0-9]{32}\.bin$/', (string) $kept['file'] ) ) {
			$record['files'][ $box ] = $kept;
		}
	}
	return $record;
}

// ---------- The files: checked, then locked away ----------

/**
 * The kinds of file the application form takes: a document may be a PDF or a picture, the photo a picture.
 */
function sxp_application_kinds( $box ) {
	$pictures = array(
		'jpg|jpeg' => 'image/jpeg',
		'png'      => 'image/png',
	);
	return 'photo' === $box ? $pictures : array( 'pdf' => 'application/pdf' ) + $pictures;
}

/**
 * Looks at one file sent with a form, without keeping it.
 *
 * @param string $box   The file box's name.
 * @param array  $kinds The kinds allowed: endings => kind, as WordPress writes them ('jpg|jpeg' => 'image/jpeg').
 * @return array|WP_Error|null The file (tmp, ext, type), a problem to show, or null when no file was sent.
 */
function sxp_upload_check( $box, $kinds ) {
	// phpcs:disable WordPress.Security.NonceVerification, WordPress.Security.ValidatedSanitizedInput -- a public form, see sxp_form_ok(); every part is checked below.
	if ( empty( $_FILES[ $box ] ) || ! is_array( $_FILES[ $box ] ) || ! isset( $_FILES[ $box ]['error'] ) || is_array( $_FILES[ $box ]['error'] ) ) {
		return null;
	}
	$file = $_FILES[ $box ];
	// phpcs:enable
	if ( UPLOAD_ERR_NO_FILE === (int) $file['error'] ) {
		return null;
	}
	if ( in_array( (int) $file['error'], array( UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE ), true ) || (int) $file['size'] > 8 * MB_IN_BYTES ) {
		return new WP_Error( 'sxp_too_big', 'The file is too big. The limit is 8 MB.' );
	}
	$tmp = isset( $file['tmp_name'] ) && is_string( $file['tmp_name'] ) ? $file['tmp_name'] : '';
	// Only a file PHP itself received with this form is read. (The project's tests hand files over differently.)
	$received = '' !== $tmp && ( is_uploaded_file( $tmp ) || ( defined( 'SXP_TESTING' ) && SXP_TESTING && is_file( $tmp ) ) );
	if ( UPLOAD_ERR_OK !== (int) $file['error'] || ! $received || (int) $file['size'] < 1 ) {
		return new WP_Error( 'sxp_upload', 'The file did not upload. Please try again.' );
	}
	// The file's ending and what the file really is must both be one of the kinds allowed.
	$found = wp_check_filetype_and_ext( $tmp, isset( $file['name'] ) && is_string( $file['name'] ) ? $file['name'] : '', $kinds );
	if ( empty( $found['ext'] ) || empty( $found['type'] ) || ! in_array( $found['type'], $kinds, true ) ) {
		return new WP_Error( 'sxp_file_type', isset( $kinds['pdf'] ) ? 'Upload a PDF, JPG or PNG file.' : 'Upload a JPG or PNG file.' );
	}
	return array(
		'tmp'  => $tmp,
		'ext'  => 'jpeg' === $found['ext'] ? 'jpg' : $found['ext'],
		'type' => $found['type'],
	);
}

/**
 * The key the files are locked with. Made once, on the first application, and kept with the site's settings.
 * It is not loaded with every page.
 */
function sxp_file_key() {
	$read = function () {
		$stored = get_option( 'sxp_file_key', '' );
		$key    = is_string( $stored ) ? base64_decode( $stored, true ) : false;
		return ( is_string( $key ) && SODIUM_CRYPTO_SECRETBOX_KEYBYTES === strlen( $key ) ) ? $key : '';
	};
	$key  = $read();
	if ( '' !== $key ) {
		return $key;
	}
	// phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode -- a key is not text; this stores it as text.
	if ( ! add_option( 'sxp_file_key', base64_encode( random_bytes( SODIUM_CRYPTO_SECRETBOX_KEYBYTES ) ), '', false ) ) {
		// Another visit saved a key at the same moment: read that one, past what this visit remembers.
		wp_cache_delete( 'sxp_file_key', 'options' );
		wp_cache_delete( 'notoptions', 'options' );
	}
	return $read();
}

/**
 * The folder the locked files are kept in, inside the uploads folder.
 */
function sxp_application_dir() {
	$uploads = wp_upload_dir( null, false );
	return rtrim( $uploads['basedir'], '/' ) . '/sxp-applications';
}

/**
 * Locks a checked file and writes it to the folder.
 *
 * @param array $checked From sxp_upload_check().
 * @return array|null Where it is kept (file, ext, type), or null when it could not be kept.
 */
function sxp_application_lock_file( $checked ) {
	$key = sxp_file_key();
	// phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- a file PHP just received, read from this server's own disk.
	$plain = file_get_contents( $checked['tmp'] );
	if ( '' === $key || false === $plain || '' === $plain ) {
		return null;
	}
	$nonce  = random_bytes( SODIUM_CRYPTO_SECRETBOX_NONCEBYTES );
	$locked = $nonce . sodium_crypto_secretbox( $plain, $nonce, $key );
	$dir    = sxp_application_dir();
	$name   = sxp_random_code() . '.bin';
	// phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents -- written to the uploads folder, the one place the site may write.
	if ( ! wp_mkdir_p( $dir ) || strlen( $locked ) !== file_put_contents( $dir . '/' . $name, $locked ) ) {
		return null;
	}
	return array(
		'file' => $name,
		'ext'  => $checked['ext'],
		'type' => $checked['type'],
	);
}

/**
 * Unlocks a kept file.
 *
 * @param array $kept From a record's 'files'.
 * @return string|null What the file holds, or null when it is missing or cannot be unlocked.
 */
function sxp_application_open_file( $kept ) {
	$path = sxp_application_dir() . '/' . $kept['file'];
	$key  = sxp_file_key();
	// phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- a file this plugin wrote, read from this server's own disk.
	$locked = is_file( $path ) ? file_get_contents( $path ) : false;
	if ( '' === $key || false === $locked || strlen( $locked ) <= SODIUM_CRYPTO_SECRETBOX_NONCEBYTES ) {
		return null;
	}
	$plain = sodium_crypto_secretbox_open( substr( $locked, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES ), substr( $locked, 0, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES ), $key );
	return false === $plain ? null : $plain;
}

/**
 * Removes kept files from the folder. Used when an application could not be saved, and when one is deleted.
 *
 * @param array[] $files Each as in a record's 'files'.
 */
function sxp_application_remove_files( $files ) {
	foreach ( $files as $kept ) {
		$path = sxp_application_dir() . '/' . $kept['file'];
		if ( preg_match( '/^[a-f0-9]{32}\.bin$/', (string) $kept['file'] ) && is_file( $path ) ) {
			wp_delete_file( $path );
		}
	}
}

// Deleting an application for good deletes its files. (Moving it to the bin keeps them.)
add_action(
	'before_delete_post',
	function ( $id ) {
		$record = sxp_application_get( $id );
		if ( $record ) {
			sxp_application_remove_files( $record['files'] );
		}
	}
);

/**
 * The address staff open one of an application's files with. It works only for a signed-in administrator.
 */
function sxp_application_file_url( $id, $box ) {
	return wp_nonce_url( admin_url( 'admin-post.php?action=sxp_application_file&id=' . (int) $id . '&file=' . $box ), 'sxp_application_file_' . (int) $id . '_' . $box );
}

// Staff open a file: WordPress runs this for signed-in people only.
add_action(
	'admin_post_sxp_application_file',
	function () {
		// phpcs:disable WordPress.Security.NonceVerification.Recommended -- checked by check_admin_referer() below.
		$id  = isset( $_GET['id'] ) ? (int) $_GET['id'] : 0;
		$box = isset( $_GET['file'] ) && is_string( $_GET['file'] ) ? sanitize_key( wp_unslash( $_GET['file'] ) ) : '';
		// phpcs:enable
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( 'You are not allowed to open this file.', '', array( 'response' => 403 ) );
		}
		check_admin_referer( 'sxp_application_file_' . $id . '_' . $box );
		$record = sxp_application_get( $id );
		$kept   = $record && isset( $record['files'][ $box ] ) ? $record['files'][ $box ] : null;
		$plain  = $kept ? sxp_application_open_file( $kept ) : null;
		// Only the kinds the form takes are ever sent back, whatever the record says.
		if ( null === $plain || ! in_array( $kept['type'], array( 'application/pdf', 'image/jpeg', 'image/png' ), true ) ) {
			wp_die( 'This file is no longer on the site.', '', array( 'response' => 404 ) );
		}
		nocache_headers();
		header( 'Content-Type: ' . $kept['type'] );
		header( 'Content-Length: ' . strlen( $plain ) );
		header( 'Content-Disposition: inline; filename="application-' . $id . '-' . str_replace( '_', '-', $box ) . '.' . preg_replace( '/[^a-z]/', '', $kept['ext'] ) . '"' );
		header( 'X-Content-Type-Options: nosniff' );
		header( 'X-Robots-Tag: noindex' );
		echo $plain; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- the file itself, sent as a file.
		exit;
	}
);

// ---------- What staff see in WP Admin ----------

add_filter(
	'manage_sxp_application_posts_columns',
	function ( $columns ) {
		return array(
			'cb'           => $columns['cb'] ?? '',
			'title'        => 'Applicant',
			'sxp_position' => 'Position',
			'sxp_contact'  => 'Contact',
			'sxp_state'    => 'Application',
			'date'         => 'Applied',
		);
	}
);

add_action(
	'manage_sxp_application_posts_custom_column',
	function ( $column, $id ) {
		$record = sxp_application_get( $id );
		if ( ! $record ) {
			return;
		}
		if ( 'sxp_position' === $column ) {
			echo esc_html( $record['job_title'] );
		} elseif ( 'sxp_contact' === $column ) {
			echo esc_html( $record['personal_email'] ) . '<br>' . esc_html( $record['whatsapp_phone'] );
		} elseif ( 'sxp_state' === $column ) {
			$statuses = sxp_application_statuses();
			echo '<strong>' . esc_html( $statuses[ $record['status'] ] ?? 'Not set' ) . '</strong>';
		}
	},
	10,
	2
);

add_action(
	'add_meta_boxes_sxp_application',
	function () {
		add_meta_box( 'sxp-application', 'Tutor Application', 'sxp_application_box', 'sxp_application', 'normal', 'high' );
	}
);

/**
 * The box on an application's own screen: every answer, the three files, and the one thing staff change,
 * where the application stands.
 */
function sxp_application_box( $post ) {
	$record = sxp_application_get( $post->ID );
	if ( ! $record ) {
		return;
	}
	$curricula = array(
		'caps'  => 'CAPS',
		'ieb'   => 'IEB',
		'other' => 'Other',
	);
	$rows      = array(
		'Application Number'                 => (string) $record['id'],
		'Position'                           => $record['job_title'],
		'Applying For'                       => $record['year'],
		'Name & Surname'                     => $record['full_name'],
		'Birthday'                           => $record['birth_date'],
		'Gender'                             => $record['gender'],
		'Pronouns'                           => $record['pronouns'],
		'WhatsApp Number'                    => $record['whatsapp_phone'],
		'Cellphone Number'                   => $record['cell_phone'],
		'Personal Email'                     => $record['personal_email'],
		'South African Citizen'              => 'yes' === $record['citizen'] ? 'Yes' : ( 'no' === $record['citizen'] ? 'No' : '' ),
		'University'                         => $record['university'],
		'Course or Degree'                   => $record['degree'],
		'Year of Study'                      => $record['study_year'],
		'Place of Residence'                 => $record['residence'],
		'University Email'                   => $record['school_email'],
		'High School Curriculum'             => $curricula[ $record['curriculum'] ] ?? '',
		'Grade 12 Final Mark for the Subject' => '' !== $record['subject_mark'] ? $record['subject_mark'] . '%' : '',
		'Grade 12 Final Average'             => '' !== $record['average'] ? $record['average'] . '%' : '',
		'Subjects Able to Tutor'             => str_replace( '|', ', ', $record['can_tutor'] ),
		'Previous Tutoring Experience'       => 'yes' === $record['experience'] ? 'Yes' : ( 'first' === $record['experience'] ? 'This is their first time' : '' ),
		'Past Experience'                    => $record['experience_text'],
		'Available Start Date'               => $record['start_date'],
		'Accepted the Terms At'              => $record['terms_at'],
	);
	wp_nonce_field( 'sxp_application_' . $post->ID, 'sxp_application_nonce' );
	echo '<table class="form-table" role="presentation">';
	foreach ( $rows as $label => $value ) {
		if ( '' !== $value ) {
			echo '<tr><th scope="row">' . esc_html( $label ) . '</th><td>' . nl2br( esc_html( $value ) ) . '</td></tr>';
		}
	}
	foreach ( sxp_application_files() as $box => $label ) {
		echo '<tr><th scope="row">' . esc_html( $label ) . '</th><td>';
		if ( isset( $record['files'][ $box ] ) ) {
			echo '<a href="' . esc_url( sxp_application_file_url( $record['id'], $box ) ) . '" target="_blank" rel="noopener">Open the file</a>';
		} else {
			echo 'No file.';
		}
		echo '</td></tr>';
	}
	echo '<tr><th scope="row"><label for="sxp-application-status">Application</label></th><td><select id="sxp-application-status" name="sxp_application_status">';
	foreach ( sxp_application_statuses() as $key => $label ) {
		echo '<option value="' . esc_attr( $key ) . '"' . selected( $record['status'], $key, false ) . '>' . esc_html( $label ) . '</option>';
	}
	echo '</select><p class="description">The files open for signed-in administrators only. Deleting an application for good deletes its files.</p></td></tr>';
	echo '</table>';
}

add_action(
	'save_post_sxp_application',
	function ( $id ) {
		if ( ! isset( $_POST['sxp_application_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['sxp_application_nonce'] ) ), 'sxp_application_' . $id ) ) {
			return;
		}
		if ( ! current_user_can( 'manage_options' ) || ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) ) {
			return;
		}
		$status = sxp_posted( 'sxp_application_status' );
		if ( isset( sxp_application_statuses()[ $status ] ) ) {
			update_post_meta( $id, '_sxp_status', $status );
		}
	}
);

// An application stays private whatever the Publish box is set to.
add_filter(
	'wp_insert_post_data',
	function ( $data ) {
		if ( 'sxp_application' === $data['post_type'] && in_array( $data['post_status'], array( 'publish', 'future', 'pending', 'draft' ), true ) ) {
			$data['post_status'] = 'private';
		}
		return $data;
	}
);
