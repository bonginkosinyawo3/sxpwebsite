<?php
/**
 * Tutor applications: one record for each person who applies for a position on the Join Our Team page.
 *
 * A record holds what the application form asked, and three files: a copy of the applicant's ID or passport,
 * a photo, and their Grade 12 certificate. Records are a private kind of post: staff see them under
 * Registrations, Tutor Applications in WP Admin, and nothing about them can be reached from the public site.
 *
 * The three files are personal documents. Each is locked (encrypted) before it is written to the site's
 * files, under a name nobody can guess, and it has no address of its own: a file opens only for staff, from
 * the application's screen (see files.php). Deleting an application for good deletes its files.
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
 * locked file is kept and what kind it is. The details after those belong to what follows once an application is
 * shortlisted (inc/applicants.php): the applicant's account, the demo video, its review, the outcome, the agreement.
 */
function sxp_application_fields() {
	return array( 'job', 'job_title', 'full_name', 'birth_date', 'gender', 'pronouns', 'whatsapp_phone', 'cell_phone', 'personal_email', 'citizen', 'university', 'degree', 'study_year', 'residence', 'school_email', 'curriculum', 'subject_mark', 'average', 'can_tutor', 'experience', 'experience_text', 'start_date', 'year', 'status', 'terms_at', 'file_id_copy', 'file_photo', 'file_certificate', 'user', 'shortlisted_at', 'video', 'video_at', 'video_try', 'review', 'review_draft', 'earlier', 'outcome', 'outcome_at', 'outcome_by', 'signed_at', 'signed_name', 'signed_file', 'agreement', 'company_signed_at', 'tutor_at', 'not_told', 'review_nudged' );
}

add_action(
	'init',
	function () {
		// The office reads applications and shortlists them; deleting one is a director's (inc/va.php).
		$only_admins = sxp_va_record_caps( 'sxp_office' );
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
		if ( sxp_file_is_kept( $kept ) ) {
			$record['files'][ $box ] = $kept;
		}
	}
	return $record;
}

// Deleting an application for good deletes its files. (Moving it to the bin keeps them.)
add_action(
	'before_delete_post',
	function ( $id ) {
		$record = sxp_application_get( $id );
		if ( $record ) {
			sxp_file_remove( $record['files'], 'sxp-applications' );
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
		// The photo and the certificate open for the office; the ID or passport copy for a director only (owner, 23 Dec).
		if ( ! current_user_can( 'sxp_office' ) || ( 'id_copy' === $box && ! current_user_can( 'manage_options' ) ) ) {
			wp_die( 'You are not allowed to open this file.', '', array( 'response' => 403 ) );
		}
		check_admin_referer( 'sxp_application_file_' . $id . '_' . $box );
		$record = sxp_application_get( $id );
		sxp_file_send( $record && isset( $record['files'][ $box ] ) ? $record['files'][ $box ] : null, 'sxp-applications', 'application-' . $id . '-' . str_replace( '_', '-', $box ) );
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
		if ( isset( $record['files'][ $box ] ) && 'id_copy' === $box && ! current_user_can( 'manage_options' ) ) {
			echo 'Sent. Only a director opens it.';
		} elseif ( isset( $record['files'][ $box ] ) ) {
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
	echo '</select><p class="description">The files open for the directors and the VAs only, once logged in, and the ID or passport copy for a director only. Deleting an application for good deletes its files. Shortlisted makes the applicant a log in and emails them to upload a demo video.</p>';
	// Not Shortlisted (22 Dec): the applicant is told, once, unless staff untick the box.
	if ( '' !== $record['not_told'] ) {
		echo '<p class="description">' . esc_html( 'The applicant was emailed that they were not shortlisted' . ( function_exists( 'sxp_demo_when' ) ? ' on ' . sxp_demo_when( (int) $record['not_told'] ) : '' ) . '.' ) . '</p>';
	} elseif ( 'shortlisted' !== $record['status'] ) {
		echo '<p><label><input type="checkbox" name="sxp_application_tell" value="1" checked> Email the applicant when I choose Not Shortlisted</label></p>';
	}
	echo '</td></tr>';
	sxp_applicant_box_rows( $record );
	echo '</table>';
}

add_action(
	'save_post_sxp_application',
	function ( $id ) {
		if ( ! isset( $_POST['sxp_application_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['sxp_application_nonce'] ) ), 'sxp_application_' . $id ) ) {
			return;
		}
		if ( ! current_user_can( 'sxp_office' ) || ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) ) {
			return;
		}
		$status = sxp_posted( 'sxp_application_status' );
		if ( isset( sxp_application_statuses()[ $status ] ) ) {
			update_post_meta( $id, '_sxp_status', $status );
		}
		// Shortlisted: the applicant gets a log in and an email about the demo video (inc/applicants.php).
		sxp_applicant_shortlist( $id );
		// Not Shortlisted, with the box ticked: the applicant is told, once.
		$record = sxp_application_get( $id );
		if ( $record && 'not_shortlisted' === $record['status'] && '' === $record['not_told'] && '1' === sxp_posted( 'sxp_application_tell' ) && is_email( $record['personal_email'] ) ) {
			sxp_application_set( $id, array( 'not_told' => (string) sxp_now()->getTimestamp() ) );
			sxp_mail_not_shortlisted( $record );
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
