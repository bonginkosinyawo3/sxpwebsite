<?php
/**
 * Signing the tutor agreement, and the signed copy (owner, 23 Dec). inc/agreement.php reads the agreement from the
 * Word file and keeps it; this file takes what the applicant and the director sign with, and hands the signed copy
 * over.
 *
 * What is kept for a signed agreement is one locked note on the application (its detail "agreement"): which
 * version of the agreement was signed, the tutor's side (name, ID number, where and when, initials, banking
 * details, the witness's name) and, once a director has signed, the company's side. Each signature is a small PNG
 * kept as a locked file beside the agreement. Nothing of it is ever emailed.
 *
 * Who opens a signed agreement: the tutor it belongs to, and a director. Nobody else, a VA included.
 * Proposed (Claude's, for the owner to confirm): a director signs for the company on the demo review's page, with
 * a witness, after the tutor has signed; opening the tutor's dashboard does not wait for it.
 */

defined( 'ABSPATH' ) || exit;

/**
 * What an agreement asks of the people who sign it, from the blanks and lines the site found in it.
 */
function sxp_agreement_asks( $found ) {
	$has = function ( $name ) use ( $found ) {
		return in_array( $name, (array) $found, true );
	};
	return array(
		'idno'            => $has( 'idno' ),
		'place'           => $has( 'tutor_place' ),
		'banking'         => $has( 'banking' ),
		'witness'         => $has( 'sign:tutor_witness' ),
		'company'         => $has( 'sign:company' ),
		'company_place'   => $has( 'company_place' ),
		'company_witness' => $has( 'sign:company_witness' ),
		'annex'           => $has( 'subjects' ) || $has( 'grades' ),
	);
}

/**
 * The lines the sign forms show when a box is not right. The page's script says the same ones first.
 */
function sxp_agreement_words( $key ) {
	$words = array(
		'name'     => 'Type your first name and surname.',
		'idno'     => 'Type your ID or passport number.',
		'place'    => 'Type the town or city you are in.',
		'holder'   => 'Type the name of the account holder.',
		'bank'     => 'Type the name of your bank.',
		'account'  => 'Type your account number.',
		'branch'   => 'Type the branch code. It has six digits.',
		'type'     => 'Choose the account type.',
		'sig'      => 'Draw your signature, or add a picture of it.',
		'initials' => 'Type your initials.',
		'wname'    => 'Type the first name and surname of your witness.',
		'wself'    => 'Your witness is someone other than you.',
		'wsig'     => 'Your witness draws their signature, or adds a picture of it.',
		'agree'    => 'Tick the box to say you have read both and agree to them.',
		'agree1'   => 'Tick the box to say you have read the agreement and agree to it.',
		'subjects' => 'Type the agreed subjects.',
		'grades'   => 'Type the grades.',
		'picture'  => 'The signature could not be read. Draw it again, or add another picture.',
		'often'    => 'Too many forms were sent from this connection. Please try again in an hour.',
		'keep'     => 'We could not save this just now. Please try again in a few minutes.',
	);
	return $words[ $key ] ?? '';
}

/**
 * A signature as the page sends it: a small PNG, written as a data address. The picture is drawn again here, so
 * nothing but the picture is kept.
 *
 * @param string $box The box's name.
 * @return string|WP_Error The PNG; '' when nothing was sent; a problem when it is not a picture we keep.
 */
function sxp_agreement_signature( $box ) {
	// phpcs:disable WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput -- the caller checked the form's code; every part of the value is checked below.
	$sent = isset( $_POST[ $box ] ) && is_string( $_POST[ $box ] ) ? trim( wp_unslash( $_POST[ $box ] ) ) : '';
	// phpcs:enable
	if ( '' === $sent ) {
		return '';
	}
	$bad  = new WP_Error( 'sxp_signature', sxp_agreement_words( 'picture' ) );
	$lead = 'data:image/png;base64,';
	if ( strlen( $sent ) > 700000 || 0 !== strpos( $sent, $lead ) ) {
		return $bad;
	}
	// phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode -- a picture sent as text.
	$bytes = base64_decode( substr( $sent, strlen( $lead ) ), true );
	if ( ! is_string( $bytes ) || strlen( $bytes ) < 100 || "\x89PNG\r\n\x1a\n" !== substr( $bytes, 0, 8 ) ) {
		return $bad;
	}
	$size = @getimagesizefromstring( $bytes ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged -- bytes that are no picture are answered below.
	if ( ! is_array( $size ) || IMAGETYPE_PNG !== (int) $size[2] || $size[0] < 20 || $size[1] < 8 || $size[0] > 1000 || $size[1] > 500 ) {
		return $bad;
	}
	if ( function_exists( 'imagecreatefromstring' ) && function_exists( 'imagepng' ) ) {
		$image = @imagecreatefromstring( $bytes ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged -- as above.
		if ( ! $image ) {
			return $bad;
		}
		if ( function_exists( 'imagepalettetotruecolor' ) ) {
			imagepalettetotruecolor( $image );
		}
		imagealphablending( $image, false );
		imagesavealpha( $image, true );
		ob_start();
		imagepng( $image );
		$clean = ob_get_clean();
		if ( is_string( $clean ) && strlen( $clean ) > 100 ) {
			$bytes = $clean;
		}
	}
	return $bytes;
}

/**
 * A signature that is kept, as the PDF takes it. '' when it is no longer on the site.
 */
function sxp_agreement_signature_shown( $kept ) {
	$bytes = sxp_file_is_kept( $kept ) ? sxp_file_open( $kept, sxp_agreement_folder() ) : null;
	// phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode -- a picture handed to the page as text.
	return is_string( $bytes ) && '' !== $bytes ? 'data:image/png;base64,' . base64_encode( $bytes ) : '';
}

/**
 * What a position starts Annexure A with: "Life Sciences (CAPS)" and "Grade 11" for "Gr. 11 CAPS Life Sciences Tutor".
 */
function sxp_agreement_role( $record ) {
	if ( 1 === preg_match( '/^Gr\. (\S+) (CAPS|IEB) (.+) Tutor$/', (string) ( $record['job_title'] ?? '' ), $found ) ) {
		return array(
			'subjects' => $found[3] . ' (' . $found[2] . ')',
			'grades'   => 'Grade ' . $found[1],
		);
	}
	return array(
		'subjects' => '',
		'grades'   => '',
	);
}

/**
 * A moment as the agreement writes it: day ("9th"), month, year ("27"), date ("9 February 2027") and line
 * ("Signed on 9 February 2027 at 14:10").
 */
function sxp_agreement_when( $at ) {
	$at = (int) $at;
	return array(
		'day'   => wp_date( 'jS', $at ),
		'month' => wp_date( 'F', $at ),
		'year'  => wp_date( 'y', $at ),
		'date'  => wp_date( 'j F Y', $at ),
		'line'  => 'Signed on ' . wp_date( 'j F Y', $at ) . ' at ' . wp_date( 'H:i', $at ),
	);
}

/**
 * Banking details as Annexure A carries them, on one line.
 */
function sxp_agreement_banking_line( $b ) {
	if ( ! is_array( $b ) || empty( $b['bank'] ) || empty( $b['account'] ) ) {
		return '';
	}
	return $b['bank'] . ', ' . ( $b['type'] ?? '' ) . ' account ' . $b['account'] . ', branch code ' . ( $b['branch'] ?? '' ) . ', account holder ' . ( $b['holder'] ?? '' );
}

/**
 * What was signed on an application, opened. Empty when nothing was, or when it was signed the old way (a typed name).
 */
function sxp_agreement_of( $record ) {
	$kept = json_decode( sxp_secret_open( (string) ( $record['agreement'] ?? '' ) ), true );
	return is_array( $kept ) && ! empty( $kept['hash'] ) && ! empty( $kept['tutor'] ) && is_array( $kept['tutor'] ) ? $kept : array();
}

/**
 * The application whose signed agreement this account has, or null.
 */
function sxp_agreement_mine( $user_id ) {
	$record = function_exists( 'sxp_applicant_record' ) ? sxp_applicant_record( (int) $user_id ) : null;
	return $record && (int) $record['signed_at'] && sxp_agreement_of( $record ) ? $record : null;
}

/**
 * May this person open the signed agreement of this application? The tutor it belongs to, and a director.
 */
function sxp_agreement_may_open( $user_id, $record ) {
	$user_id = (int) $user_id;
	return $user_id > 0 && $record && ( (int) $record['user'] === $user_id || user_can( $user_id, 'manage_options' ) );
}

/**
 * May this person read the policies that go with the agreement? The team, and an applicant who was approved.
 */
function sxp_agreement_may_read( $user_id ) {
	$user_id = (int) $user_id;
	if ( $user_id < 1 ) {
		return false;
	}
	if ( sxp_is_team( $user_id ) ) {
		return true;
	}
	$record = function_exists( 'sxp_applicant_record' ) ? sxp_applicant_record( $user_id ) : null;
	return $record && 'approved' === $record['outcome'];
}

/**
 * The address the page's script asks for a signed agreement's words at, for this person.
 */
function sxp_agreement_data_url( $user_id, $id ) {
	return add_query_arg(
		array(
			'sxp_agreement' => 'data',
			'id'            => (int) $id,
			'code'          => wp_create_nonce( 'sxp_agreement_' . (int) $user_id . '_' . (int) $id ),
		),
		sxp_agreement_base()
	);
}

/**
 * The page the agreement's addresses are asked from: the dashboard when the theme names it (a page that is only
 * ever drawn for the person logged in), the front page otherwise.
 */
function sxp_agreement_base() {
	$base = apply_filters( 'sxp_agreement_base', '' );
	return is_string( $base ) && '' !== $base ? $base : home_url( '/' );
}

/**
 * The address of the policies, or '' while none is uploaded.
 */
function sxp_agreement_policies_url() {
	return sxp_agreement_policies() ? add_query_arg( 'sxp_agreement', 'policies', sxp_agreement_base() ) : '';
}

/**
 * What the agreement is filled with before it is signed, for the applicant's page: the position's subject and
 * grade, the account's email, and today's date. The rest is typed.
 */
function sxp_agreement_fill_start( $record ) {
	$user = get_userdata( (int) $record['user'] );
	$when = sxp_agreement_when( sxp_now()->getTimestamp() );
	return sxp_agreement_role( $record ) + array(
		'email'       => $user ? (string) $user->user_email : '',
		'tutor_day'   => $when['day'],
		'tutor_month' => $when['month'],
		'tutor_year'  => $when['year'],
		'tutor_date'  => $when['date'],
	);
}

/**
 * The applicant signs. Checks every box the agreement asks for and both signatures, then keeps them, locked.
 *
 * @param array $record The application.
 * @return array errors (box => line) and values (what was typed, for the form to show again); no errors: it is signed.
 */
function sxp_agreement_sign_tutor( $record ) {
	$now   = sxp_agreement_now();
	$clean = function ( $box ) {
		return trim( preg_replace( '/\s+/', ' ', sxp_posted( $box ) ) );
	};
	$v     = array();
	foreach ( array( 'full_name', 'idno', 'place', 'holder', 'bank', 'account', 'branch', 'type', 'witness_name' ) as $box ) {
		$v[ $box ] = $clean( $box );
	}
	$v['initials'] = substr( strtoupper( preg_replace( '/[^A-Za-z]/', '', sxp_posted( 'initials' ) ) ), 0, 5 );
	if ( ! $now ) {
		return array(
			'errors' => array( 'form' => sxp_agreement_words( 'keep' ) ),
			'values' => $v,
		);
	}
	$asks   = sxp_agreement_asks( $now['found'] );
	$e      = array();
	$two    = function ( $name ) {
		return count( explode( ' ', $name ) ) >= 2 && strlen( $name ) <= 120;
	};
	$digits = function ( $text ) {
		return strlen( preg_replace( '/\D/', '', (string) $text ) );
	};
	if ( ! $two( $v['full_name'] ) ) {
		$e['full_name'] = sxp_agreement_words( 'name' );
	}
	if ( $asks['idno'] && 1 !== preg_match( '/^[A-Za-z0-9 ]{6,20}$/', $v['idno'] ) ) {
		$e['idno'] = sxp_agreement_words( 'idno' );
	}
	if ( $asks['place'] && ( '' === $v['place'] || strlen( $v['place'] ) > 60 ) ) {
		$e['place'] = sxp_agreement_words( 'place' );
	}
	if ( $asks['banking'] ) {
		foreach ( array( 'holder', 'bank' ) as $box ) {
			if ( '' === $v[ $box ] || strlen( $v[ $box ] ) > 100 ) {
				$e[ $box ] = sxp_agreement_words( $box );
			}
		}
		if ( $digits( $v['account'] ) < 6 || $digits( $v['account'] ) > 16 || 1 !== preg_match( '/^[0-9 ]+$/', $v['account'] ) ) {
			$e['account'] = sxp_agreement_words( 'account' );
		}
		if ( 6 !== $digits( $v['branch'] ) || 1 !== preg_match( '/^[0-9 ]+$/', $v['branch'] ) ) {
			$e['branch'] = sxp_agreement_words( 'branch' );
		}
		if ( ! in_array( $v['type'], sxp_log_account_types(), true ) ) {
			$e['type'] = sxp_agreement_words( 'type' );
		}
	}
	$sig = sxp_agreement_signature( 'sig_tutor' );
	if ( '' === $sig || is_wp_error( $sig ) ) {
		$e['sig'] = '' === $sig ? sxp_agreement_words( 'sig' ) : $sig->get_error_message();
	}
	if ( '' === $v['initials'] ) {
		$e['initials'] = sxp_agreement_words( 'initials' );
	}
	$wsig = '';
	if ( $asks['witness'] ) {
		if ( ! $two( $v['witness_name'] ) ) {
			$e['witness_name'] = sxp_agreement_words( 'wname' );
		} elseif ( 0 === strcasecmp( $v['witness_name'], $v['full_name'] ) ) {
			$e['witness_name'] = sxp_agreement_words( 'wself' );
		}
		$wsig = sxp_agreement_signature( 'sig_witness' );
		if ( '' === $wsig || is_wp_error( $wsig ) ) {
			$e['wsig'] = '' === $wsig ? sxp_agreement_words( 'wsig' ) : $wsig->get_error_message();
		}
	}
	if ( '1' !== sxp_posted( 'agree' ) ) {
		$e['agree'] = sxp_agreement_words( sxp_agreement_policies() ? 'agree' : 'agree1' );
	}
	if ( ! $e && ! sxp_within_limit( 'demo-sign-' . (int) $record['user'], 10 ) ) {
		$e['form'] = sxp_agreement_words( 'often' );
	}
	if ( $e ) {
		return array(
			'errors' => $e,
			'values' => $v,
		);
	}

	$folder = sxp_agreement_folder();
	$files  = array( sxp_file_lock_bytes( $sig, 'png', 'image/png', $folder ) );
	if ( $asks['witness'] ) {
		$files[] = sxp_file_lock_bytes( $wsig, 'png', 'image/png', $folder );
	}
	$user  = get_userdata( (int) $record['user'] );
	$stamp = sxp_now()->getTimestamp();
	$bank  = $asks['banking'] ? array(
		'holder'  => $v['holder'],
		'bank'    => $v['bank'],
		'account' => $v['account'],
		'branch'  => $v['branch'],
		'type'    => $v['type'],
	) : array();
	$note  = array(
		'hash'  => $now['hash'],
		'file'  => $now['name'],
		'found' => $now['found'],
		'tutor' => sxp_agreement_role( $record ) + array(
			'at'       => $stamp,
			'name'     => $v['full_name'],
			'idno'     => $asks['idno'] ? $v['idno'] : '',
			'place'    => $asks['place'] ? $v['place'] : '',
			'initials' => $v['initials'],
			'email'    => $user ? (string) $user->user_email : '',
			'banking'  => $bank,
			'sig'      => $files[0],
			'wname'    => $asks['witness'] ? $v['witness_name'] : '',
			'wsig'     => $asks['witness'] ? $files[1] : null,
		),
	);
	$locked = in_array( null, $files, true ) ? '' : sxp_secret_lock( wp_json_encode( $note ) );
	if ( '' === $locked ) {
		sxp_file_remove( array_filter( $files ), $folder );
		return array(
			'errors' => array( 'form' => sxp_agreement_words( 'keep' ) ),
			'values' => $v,
		);
	}
	sxp_application_set(
		$record['id'],
		array(
			'signed_at'   => (string) $stamp,
			'signed_name' => $v['full_name'],
			'signed_file' => $now['name'],
			'agreement'   => $locked,
		)
	);
	// The banking details are typed once: they start the Task Log's invoice details, which the tutor completes there.
	if ( $bank && $user && function_exists( 'sxp_log_details' ) && empty( sxp_log_details( $user->ID )['at'] ) ) {
		$details = array_fill_keys( array_keys( sxp_log_details_fields() ), '' );
		$details = array_merge(
			$details,
			$bank,
			array(
				'name' => $v['full_name'],
				'idno' => $asks['idno'] ? $v['idno'] : '',
			)
		);
		$kept    = sxp_secret_lock( wp_json_encode( $details + array( 'at' => $stamp ) ) );
		if ( '' !== $kept ) {
			update_user_meta( $user->ID, 'sxp_log_details', wp_slash( $kept ) );
		}
	}
	return array(
		'errors' => array(),
		'values' => array(),
	);
}

/**
 * A director signs for the company: Annexure A's subjects and grades, where, a signature, initials and a witness.
 * The caller has checked the form's code and that a director asks.
 *
 * @return string cosigned; nosign (a box was not right, or it is already signed for the company).
 */
function sxp_agreement_sign_company( $id, $me ) {
	$record = sxp_application_get( (int) $id );
	$note   = $record ? sxp_agreement_of( $record ) : array();
	$by     = get_userdata( (int) $me );
	if ( ! $note || ! $by || ! empty( $note['company'] ) ) {
		return 'nosign';
	}
	$asks  = sxp_agreement_asks( $note['found'] ?? array() );
	$clean = function ( $box ) {
		return trim( preg_replace( '/\s+/', ' ', sxp_posted( $box ) ) );
	};
	$v     = array(
		'subjects' => $clean( 'subjects' ),
		'grades'   => $clean( 'grades' ),
		'place'    => $clean( 'place' ),
		'wname'    => $clean( 'witness_name' ),
		'initials' => substr( strtoupper( preg_replace( '/[^A-Za-z]/', '', sxp_posted( 'initials' ) ) ), 0, 5 ),
	);
	$sig   = sxp_agreement_signature( 'sig_company' );
	$wsig  = $asks['company_witness'] ? sxp_agreement_signature( 'sig_company_witness' ) : '';
	$name  = (string) $by->display_name;
	$wrong = '' === $sig || is_wp_error( $sig ) || '' === $v['initials']
		|| ( $asks['annex'] && ( '' === $v['subjects'] || '' === $v['grades'] || strlen( $v['subjects'] ) > 150 || strlen( $v['grades'] ) > 60 ) )
		|| ( $asks['company_place'] && ( '' === $v['place'] || strlen( $v['place'] ) > 60 ) )
		|| ( $asks['company_witness'] && ( '' === $wsig || is_wp_error( $wsig ) || count( explode( ' ', $v['wname'] ) ) < 2 || strlen( $v['wname'] ) > 120 || 0 === strcasecmp( $v['wname'], $name ) ) );
	if ( $wrong ) {
		return 'nosign';
	}
	$folder = sxp_agreement_folder();
	$files  = array( sxp_file_lock_bytes( $sig, 'png', 'image/png', $folder ) );
	if ( $asks['company_witness'] ) {
		$files[] = sxp_file_lock_bytes( $wsig, 'png', 'image/png', $folder );
	}
	$stamp = sxp_now()->getTimestamp();
	if ( $asks['annex'] ) {
		$note['tutor']['subjects'] = $v['subjects'];
		$note['tutor']['grades']   = $v['grades'];
	}
	$note['company'] = array(
		'at'       => $stamp,
		'by'       => (int) $by->ID,
		'name'     => $name,
		'place'    => $asks['company_place'] ? $v['place'] : '',
		'initials' => $v['initials'],
		'sig'      => $files[0],
		'wname'    => $asks['company_witness'] ? $v['wname'] : '',
		'wsig'     => $asks['company_witness'] ? $files[1] : null,
	);
	$locked          = in_array( null, $files, true ) ? '' : sxp_secret_lock( wp_json_encode( $note ) );
	if ( '' === $locked ) {
		sxp_file_remove( array_filter( $files ), $folder );
		return 'nosign';
	}
	sxp_application_set(
		$record['id'],
		array(
			'agreement'         => $locked,
			'company_signed_at' => (string) $stamp,
		)
	);
	// The applicant is named by the application's number, never by name (inc/activity.php).
	sxp_did( 'Applications', 'Signed the tutor agreement for ScienceXperts: application ' . (int) $record['id'] . '.', (int) $by->ID );
	sxp_agreement_mail_cosigned( sxp_application_get( $record['id'] ) );
	return 'cosigned';
}

/**
 * Tells the tutor that the company has signed too. The email carries no file and none of the agreement's details.
 */
function sxp_agreement_mail_cosigned( $record ) {
	$user = $record ? get_userdata( (int) $record['user'] ) : null;
	if ( ! $user ) {
		return;
	}
	$first = strtok( (string) $record['full_name'], ' ' );
	$lines = array(
		'Hi ' . $first . ',',
		'',
		'ScienceXperts eTutoring has signed your tutor agreement.',
		'',
		'Your copy is on your dashboard: log in, open Help and choose Download Signed Agreement under Your Documents.',
		function_exists( 'sxp_applicant_login_url' ) ? sxp_applicant_login_url() : wp_login_url(),
	);
	if ( function_exists( 'sxp_applicant_mail_foot' ) ) {
		$lines = array_merge( $lines, (array) sxp_applicant_mail_foot() );
	}
	wp_mail( $user->user_email, 'Your tutor agreement is signed by ScienceXperts eTutoring', implode( "\n", $lines ) );
}

/**
 * A signed agreement as the page's script draws it: the words of the version that was signed, what goes in each
 * blank, the signatures and the initials (the theme's assets/js/agreement-pdf.js). Null when there is none.
 * The caller has checked who is asking (sxp_agreement_may_open()).
 */
function sxp_agreement_pdf_data( $record ) {
	$note   = sxp_agreement_of( $record );
	$blocks = $note ? sxp_agreement_blocks( $note['hash'] ) : array();
	if ( ! $blocks ) {
		return null;
	}
	$t        = $note['tutor'];
	$when     = sxp_agreement_when( $t['at'] ?? 0 );
	$fill     = array(
		'name'        => (string) ( $t['name'] ?? '' ),
		'idno'        => (string) ( $t['idno'] ?? '' ),
		'subjects'    => (string) ( $t['subjects'] ?? '' ),
		'grades'      => (string) ( $t['grades'] ?? '' ),
		'email'       => (string) ( $t['email'] ?? '' ),
		'banking'     => sxp_agreement_banking_line( $t['banking'] ?? array() ),
		'tutor_place' => (string) ( $t['place'] ?? '' ),
		'tutor_day'   => $when['day'],
		'tutor_month' => $when['month'],
		'tutor_year'  => $when['year'],
		'tutor_date'  => $when['date'],
	);
	$sign     = array(
		'tutor'         => array(
			'img'  => sxp_agreement_signature_shown( $t['sig'] ?? null ),
			'name' => $fill['name'],
			'line' => $when['line'],
		),
	);
	// A witness is on the agreement only when it asked for one.
	if ( ! empty( $t['wsig'] ) ) {
		$sign['tutor_witness'] = array(
			'img'  => sxp_agreement_signature_shown( $t['wsig'] ),
			'name' => (string) ( $t['wname'] ?? '' ),
		);
	}
	$initials = array( (string) ( $t['initials'] ?? '' ) );
	if ( ! empty( $note['company'] ) && is_array( $note['company'] ) ) {
		$c     = $note['company'];
		$when  = sxp_agreement_when( $c['at'] ?? 0 );
		$fill += array(
			'company_place' => (string) ( $c['place'] ?? '' ),
			'company_day'   => $when['day'],
			'company_month' => $when['month'],
			'company_year'  => $when['year'],
			'company_date'  => $when['date'],
		);
		$sign['company']         = array(
			'img'  => sxp_agreement_signature_shown( $c['sig'] ?? null ),
			'name' => (string) ( $c['name'] ?? '' ) . ', Director',
			'line' => $when['line'],
		);
		if ( ! empty( $c['wsig'] ) ) {
			$sign['company_witness'] = array(
				'img'  => sxp_agreement_signature_shown( $c['wsig'] ),
				'name' => (string) ( $c['wname'] ?? '' ),
			);
		}
		$initials[]              = (string) ( $c['initials'] ?? '' );
	}
	return array(
		'file'     => 'Tutor Agreement ' . preg_replace( '/[^A-Za-z0-9 \'-]/', '', $fill['name'] ) . '.pdf',
		'header'   => 'ScienceXperts eTutoring',
		'blocks'   => $blocks,
		'fill'     => $fill,
		'sign'     => $sign,
		'initials' => $initials,
	);
}

/**
 * Runs before a page is drawn: hands a signed agreement's words to the page's script, and sends the policies.
 */
function sxp_agreement_handle() {
	$wish = sxp_asked( 'sxp_agreement' );
	if ( '' === $wish ) {
		return;
	}
	$me = (int) get_current_user_id();
	if ( 'policies' === $wish ) {
		$policies = sxp_agreement_policies();
		if ( ! $policies || ! sxp_agreement_may_read( $me ) ) {
			wp_die( 'This file is not one of yours to open.', '', array( 'response' => 404 ) );
		}
		sxp_file_send( $policies['file'], sxp_agreement_folder(), 'important-policies-for-tutors', array( 'pdf' => 'application/pdf' ) );
	}
	if ( 'data' === $wish ) {
		$id     = (int) sxp_asked( 'id' );
		$record = $id ? sxp_application_get( $id ) : null;
		nocache_headers();
		if ( ! $record || ! sxp_agreement_may_open( $me, $record ) || ! wp_verify_nonce( sxp_asked( 'code' ), 'sxp_agreement_' . $me . '_' . $id ) ) {
			wp_send_json( array( 'ok' => false ) );
		}
		$data = sxp_agreement_pdf_data( $record );
		wp_send_json(
			$data ? array(
				'ok'   => true,
				'data' => $data,
			) : array( 'ok' => false )
		);
	}
}
add_action( 'template_redirect', 'sxp_agreement_handle', 4 );
