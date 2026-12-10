<?php
/**
 * The working parts of the tutor application form (the theme's page-tutor-application.php), reached from
 * "Apply Now" on a position's page under Join Our Team.
 *
 * The form has five parts: personal, university, high school, tutoring and final details. With JavaScript the
 * page shows one part at a time and checks each before the next; the form is sent once, from the last part,
 * with its three files. Without JavaScript the five parts show one under the other and are sent together.
 * Either way everything is checked again here. A form that is right is saved as a tutor application
 * (inc/applications.php), its files are locked away, staff are told by email and the applicant gets a
 * short confirmation.
 */

defined( 'ABSPATH' ) || exit;

/**
 * The parts of the form, in order: name => title.
 */
function sxp_apply_steps() {
	return array(
		'personal'   => 'Personal Details',
		'university' => 'University Details',
		'school'     => 'High School Details',
		'tutoring'   => 'Tutoring Details',
		'final'      => 'Final Details',
	);
}

/**
 * Which part of the form each question is in. The names are the ones problems are filed under: 'birth' stands
 * for the three boxes of the birthday.
 */
function sxp_apply_parts() {
	return array(
		'personal'   => array( 'full_name', 'birth', 'gender', 'pronouns', 'whatsapp_phone', 'cell_phone', 'personal_email', 'citizen', 'id_copy', 'photo' ),
		'university' => array( 'university', 'degree', 'study_year', 'residence', 'school_email' ),
		'school'     => array( 'curriculum', 'subject_mark', 'average', 'certificate' ),
		'tutoring'   => array( 'can_tutor', 'job' ),
		'final'      => array( 'experience', 'experience_text', 'start_date', 'terms' ),
	);
}

/**
 * The part of the form to open: the first one with something to fix. With nothing to fix in any part, the
 * first part, or the last when the problem is with the form as a whole (it was sent from there).
 */
function sxp_apply_open_part( $errors ) {
	foreach ( sxp_apply_parts() as $part => $fields ) {
		if ( array_intersect( $fields, array_keys( $errors ) ) ) {
			return $part;
		}
	}
	return ( isset( $errors['form'] ) && sxp_is_post() && 'apply' === sxp_posted( 'sxp_form' ) ) ? 'final' : 'personal';
}

/**
 * The boxes that are typed in and must not be left empty, each with the message shown when it is.
 * A name ending in _email must hold an email address, and one ending in _phone a full number.
 */
function sxp_apply_boxes() {
	return array(
		'full_name'      => 'Enter your name and surname.',
		'gender'         => 'Enter your gender.',
		'pronouns'       => 'Enter your pronouns.',
		'whatsapp_phone' => 'Enter your WhatsApp number.',
		'personal_email' => 'Enter your email address.',
		'university'     => 'Enter your university.',
		'degree'         => 'Enter your course or degree.',
		'residence'      => 'Enter your place of residence.',
		'school_email'   => 'Enter the email you use at university.',
	);
}

/**
 * The questions answered by choosing, each with its choices (what is saved => what is shown) and the
 * message shown when nothing is chosen. The positions come from the theme's list.
 */
function sxp_apply_choices() {
	$years = array( '1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year', '6th Year', 'Postgraduate' );
	$jobs  = array();
	foreach ( function_exists( 'sxp_jobs' ) ? sxp_jobs() : array() as $job ) {
		$jobs[ $job['key'] ] = $job['title'];
	}
	return array(
		'citizen'    => array(
			'choices' => array(
				'yes' => 'Yes',
				'no'  => 'No',
			),
			'empty'   => 'Choose Yes or No.',
		),
		'study_year' => array(
			'choices' => array_combine( $years, $years ),
			'empty'   => 'Choose your year of study.',
		),
		'curriculum' => array(
			'choices' => array(
				'caps'  => 'CAPS',
				'ieb'   => 'IEB',
				'other' => 'Other',
			),
			'empty'   => 'Choose your curriculum.',
		),
		'job'        => array(
			'choices' => $jobs,
			'empty'   => 'Choose a position.',
		),
		'experience' => array(
			'choices' => array(
				'yes'   => 'Yes',
				'first' => 'This is my first time',
			),
			'empty'   => 'Choose one of the two.',
		),
	);
}

/**
 * The subjects of "Choose All the Subjects You Are Able to Tutor".
 */
function sxp_apply_subjects() {
	return array( 'Mathematics', 'Physical Sciences', 'Life Sciences', 'Accounting', 'Geography', 'Economics', 'Business Studies', 'Agricultural Sciences', 'Mathematical Literacy', 'Other' );
}

/**
 * The messages for the three files when none is attached.
 */
function sxp_apply_file_messages() {
	return array(
		'id_copy'     => 'Attach a copy of your ID or passport. A PDF, JPG or PNG file.',
		'photo'       => 'Attach a photo of yourself. A JPG or PNG file.',
		'certificate' => 'Attach your Grade 12 certificate or statement. A PDF, JPG or PNG file.',
	);
}

/**
 * What the page shows for this visit. Call with an array to change some of it.
 */
function sxp_apply_state( $set = null ) {
	static $state = null;
	if ( null === $state ) {
		$values = array_fill_keys( array_merge( array_keys( sxp_apply_boxes() ), array_keys( sxp_apply_choices() ), array( 'cell_phone', 'birth_day', 'birth_month', 'birth_year', 'subject_mark', 'average', 'experience_text', 'start_date', 'terms' ) ), '' );
		$state  = array(
			'done'   => false,      // true once an application went in: the page says thank you.
			'values' => $values + array( 'can_tutor' => array() ),
			'errors' => array(),    // a message for each box that needs fixing.
		);
	}
	if ( is_array( $set ) ) {
		$state = array_merge( $state, $set );
	}
	return $state;
}

/**
 * A mark out of 100 as it was typed ("85", "85%", "85,5"), tidied to a plain number. '' when it is not one.
 */
function sxp_apply_mark( $typed ) {
	$number = str_replace( array( '%', ' ', ',' ), array( '', '', '.' ), $typed );
	if ( ! preg_match( '/^\d{1,3}(\.\d{1,2})?$/', $number ) || (float) $number > 100 ) {
		return '';
	}
	return (string) ( (float) $number );
}

add_action( 'template_redirect', 'sxp_apply_handle' );

/**
 * Runs before the application form is drawn.
 */
function sxp_apply_handle() {
	if ( ! is_page( 'tutor-application' ) || ! function_exists( 'sxp_jobs' ) ) {
		return;
	}
	// What this page shows depends on the visit, so no copy of it is saved, and search engines leave it out.
	nocache_headers();
	if ( ! defined( 'DONOTCACHEPAGE' ) ) {
		define( 'DONOTCACHEPAGE', true );
	}
	add_filter( 'wp_robots', 'wp_robots_sensitive_page' );

	$values = sxp_apply_state()['values'];
	if ( ! sxp_is_post() ) {
		// "Apply Now" on a position's page carries the position (?job=caps-12-maths).
		$job           = sxp_job( sxp_asked( 'job' ) );
		$values['job'] = $job ? $job['key'] : '';
		sxp_apply_state(
			array(
				'done'   => '1' === sxp_asked( 'sent' ),
				'values' => $values,
			)
		);
		return;
	}
	if ( 'apply' !== sxp_posted( 'sxp_form' ) ) {
		// A form whose files are bigger than the server takes in one go arrives with nothing in it.
		sxp_apply_state( array( 'errors' => array( 'form' => 'The files were too big to send together. Each file can be up to 8 MB. Please try again with smaller files.' ) ) );
		return;
	}

	$errors = array();
	foreach ( sxp_apply_boxes() as $field => $if_empty ) {
		$values[ $field ] = sxp_posted_box( $field, $if_empty, $errors );
	}
	// The cellphone number is asked for only when it differs from the WhatsApp number.
	$values['cell_phone'] = sxp_posted( 'cell_phone' );
	if ( '' !== $values['cell_phone'] && strlen( preg_replace( '/\D/', '', $values['cell_phone'] ) ) < 10 ) {
		$errors['cell_phone'] = 'Enter the full number, with at least 10 digits.';
	}
	foreach ( sxp_apply_choices() as $field => $question ) {
		$values[ $field ] = sxp_posted( $field );
		if ( ! isset( $question['choices'][ $values[ $field ] ] ) ) {
			$values[ $field ] = '';
			$errors[ $field ] = $question['empty'];
		}
	}

	// The birthday: three boxes that must make a real date, of someone old enough to be at university.
	$birth = '';
	foreach ( array( 'birth_day', 'birth_month', 'birth_year' ) as $part ) {
		$values[ $part ] = preg_replace( '/\D/', '', sxp_posted( $part ) );
	}
	$this_year = (int) substr( sxp_today(), 0, 4 );
	if ( '' === $values['birth_day'] || '' === $values['birth_month'] || '' === $values['birth_year'] ) {
		$errors['birth'] = 'Enter your birthday.';
	} elseif ( ! checkdate( (int) $values['birth_month'], (int) $values['birth_day'], (int) $values['birth_year'] ) || (int) $values['birth_year'] > $this_year - 15 || (int) $values['birth_year'] < $this_year - 90 ) {
		$errors['birth'] = 'This date does not look right.';
	} else {
		$birth = sprintf( '%04d-%02d-%02d', $values['birth_year'], $values['birth_month'], $values['birth_day'] );
	}

	// The two Grade 12 marks, each out of 100.
	$marks = array(
		'subject_mark' => 'Enter your final mark for the subject, as a percentage.',
		'average'      => 'Enter your final average, as a percentage.',
	);
	foreach ( $marks as $field => $if_empty ) {
		$typed            = sxp_posted( $field );
		$values[ $field ] = $typed;
		if ( '' === $typed ) {
			$errors[ $field ] = $if_empty;
		} elseif ( '' === sxp_apply_mark( $typed ) ) {
			$errors[ $field ] = 'Enter a number from 0 to 100.';
		} else {
			$values[ $field ] = sxp_apply_mark( $typed );
		}
	}

	$values['can_tutor'] = array_values( array_intersect( sxp_apply_subjects(), sxp_posted_list( 'can_tutor' ) ) );
	if ( ! $values['can_tutor'] ) {
		$errors['can_tutor'] = 'Choose at least one subject.';
	}

	// Past experience is described only by someone who has some.
	$values['experience_text'] = sxp_posted( 'experience_text', 'message' );
	if ( 'yes' !== $values['experience'] ) {
		$values['experience_text'] = 'first' === $values['experience'] ? '' : $values['experience_text'];
	} elseif ( '' === $values['experience_text'] ) {
		$errors['experience_text'] = 'Describe your past experience.';
	}
	if ( strlen( $values['experience_text'] ) > 3000 ) {
		$errors['experience_text'] = 'This is too long. Please keep it under 3,000 characters.';
	}

	$values['start_date'] = sxp_posted( 'start_date' );
	$date                 = array_map( 'intval', explode( '-', $values['start_date'] ) + array( 0, 0, 0 ) );
	if ( '' === $values['start_date'] ) {
		$errors['start_date'] = 'Choose a start date.';
	} elseif ( ! preg_match( '/^\d{4}-\d{2}-\d{2}$/', $values['start_date'] ) || ! checkdate( $date[1], $date[2], $date[0] ) || $date[0] > $this_year + 2 ) {
		$errors['start_date'] = 'This date does not look right.';
	} elseif ( $values['start_date'] < sxp_today() ) {
		$errors['start_date'] = 'Choose a date from today onwards.';
	}

	$values['terms'] = '' !== sxp_posted( 'terms' ) ? '1' : '';
	if ( '' === $values['terms'] ) {
		$errors['terms'] = 'Tick the box to accept the Terms & Conditions and Privacy Policy.';
	}

	// The three files: each must be there and be of a kind the form takes.
	$files    = array();
	$if_empty = sxp_apply_file_messages();
	foreach ( array_keys( sxp_application_files() ) as $box ) {
		$checked = sxp_upload_check( $box, sxp_file_kinds( 'photo' === $box ) );
		if ( null === $checked ) {
			$errors[ $box ] = $if_empty[ $box ];
		} elseif ( is_wp_error( $checked ) ) {
			$errors[ $box ] = $checked->get_error_message();
		} else {
			$files[ $box ] = $checked;
		}
	}

	// Is it a person, and within the hourly limit? Asked only of a form that is otherwise right.
	if ( ! $errors ) {
		if ( ! sxp_form_ok() ) {
			$errors['form'] = 'Something went wrong while sending the form. Please try again.';
		} elseif ( ! sxp_within_limit( 'apply', 10 ) ) {
			$errors['form'] = 'Too many forms were sent from this connection. Please try again in an hour.';
		}
	}
	if ( ! $errors ) {
		$id = sxp_apply_save( $values, $birth, $files );
		if ( $id ) {
			sxp_mail_application( sxp_application_get( $id ) );
			wp_safe_redirect( sxp_page_url( 'apply', array( 'sent' => '1' ) ) );
			exit;
		}
		$errors['form'] = 'We could not save your application just now. Please try again in a few minutes.';
	}

	// A browser does not send a file twice: when the page comes back with something to fix, a file that
	// was fine has to be attached again.
	foreach ( array_keys( $files ) as $box ) {
		$errors[ $box ] = 'Attach this file again.';
	}
	sxp_apply_state(
		array(
			'values' => $values,
			'errors' => $errors,
		)
	);
}

/**
 * Locks the files away and saves the application.
 *
 * @return int The application's number, or 0 when it could not be saved.
 */
function sxp_apply_save( $values, $birth, $files ) {
	$kept = array();
	foreach ( $files as $box => $checked ) {
		$kept[ $box ] = sxp_file_lock( $checked, 'sxp-applications' );
		if ( ! $kept[ $box ] ) {
			sxp_file_remove( array_filter( $kept ), 'sxp-applications' );
			return 0;
		}
	}
	$job  = sxp_job( $values['job'] );
	$data = array_intersect_key( $values, array_flip( sxp_application_fields() ) );
	$data = array_merge(
		$data,
		array(
			'job_title'  => $job['title'],
			'birth_date' => $birth,
			'can_tutor'  => implode( '|', $values['can_tutor'] ),
			'year'       => sxp_fact( 'year' ),
			'status'     => 'received',
			'terms_at'   => gmdate( 'Y-m-d H:i' ) . ' UTC',
		)
	);
	foreach ( $kept as $box => $where ) {
		$data[ 'file_' . $box ] = wp_json_encode( $where );
	}
	$id = sxp_application_create( $data );
	if ( ! $id ) {
		sxp_file_remove( $kept, 'sxp-applications' );
	}
	return $id;
}
