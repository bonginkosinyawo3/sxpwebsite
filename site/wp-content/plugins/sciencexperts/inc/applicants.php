<?php
/**
 * A tutor applicant's page: what happens to an application after it is shortlisted (owner, 18 Dec: "Do the
 * applicants page and finish it"; the page itself is the mock's tutor.html, drawn by the theme's dash-applicant.php).
 *
 * The steps, each kept as a detail of the application's record (inc/applications.php):
 *  1. Staff set an application to Shortlisted in WP Admin. The applicant gets an account with the role Tutor
 *     Applicant and an email with a link to choose a password.
 *  2. The applicant logs in and uploads a demo lesson video. A video is far bigger than a form may carry in one
 *     go, so the page sends it in pieces; each piece is locked (encrypted) before it is written, like every file
 *     people send us (inc/files.php), and the video has no address of its own.
 *  3. A Subject Advisor for the subject reviews it within sxp_demo_days() days, and a director records the final
 *     outcome: Approved, Not Approved or Resubmit Video (inc/demo-reviews.php). The applicant sees the outcome
 *     only, never the ratings or the comments.
 *  4. Approved: the applicant signs the tutor agreement by typing their full name. Staff then open the tutor's
 *     dashboard, which makes the account a tutor's (an instructor in Tutor LMS).
 */

defined( 'ABSPATH' ) || exit;

/**
 * The role a shortlisted applicant's account has. It lets the person log in and nothing else.
 */
function sxp_applicant_role() {
	return 'sxp_applicant';
}

add_action(
	'init',
	function () {
		if ( ! get_role( sxp_applicant_role() ) ) {
			add_role( sxp_applicant_role(), 'Tutor Applicant', array( 'read' => true ) );
		}
	}
);

/**
 * Is this account a tutor applicant's? Not once it is a tutor's or a member of staff's.
 *
 * @param int|WP_User $user An account, or its number.
 */
function sxp_is_applicant( $user ) {
	$user = is_object( $user ) ? $user : get_userdata( (int) $user );
	return $user && in_array( sxp_applicant_role(), (array) ( $user->roles ?? array() ), true ) && ! user_can( $user, 'manage_options' ) && ! user_can( $user, 'edit_tutor_course' );
}

/**
 * How many calendar days a Subject Advisor has to review a demo video (owner, 18 Dec).
 */
function sxp_demo_days() {
	return 5;
}

/**
 * The kinds of video an applicant may upload: the file's ending => what kind of file it is.
 */
function sxp_demo_video_kinds() {
	return array(
		'mp4'  => 'video/mp4',
		'm4v'  => 'video/mp4',
		'mov'  => 'video/quicktime',
		'webm' => 'video/webm',
	);
}

/**
 * The biggest video the site takes, in bytes (500 MB, Proposed).
 */
function sxp_demo_video_limit() {
	return (int) apply_filters( 'sxp_demo_video_limit', 500 * MB_IN_BYTES );
}

/**
 * How big each piece of a video is when the page sends it: as big as this server takes in one form, and
 * 4 MB at most.
 */
function sxp_demo_piece_bytes() {
	$least = 4 * MB_IN_BYTES;
	foreach ( array( 'upload_max_filesize', 'post_max_size' ) as $name ) {
		$bytes = wp_convert_hr_to_bytes( (string) ini_get( $name ) );
		if ( $bytes > 0 ) {
			$least = min( $least, $bytes - 64 * KB_IN_BYTES );
		}
	}
	$step = 256 * KB_IN_BYTES;
	return (int) apply_filters( 'sxp_demo_piece_bytes', max( $step, $step * (int) floor( $least / $step ) ) );
}

/**
 * The subject a position is for: "Life Sciences" for "Gr. 11 CAPS Life Sciences Tutor".
 */
function sxp_application_subject( $record ) {
	return preg_match( '/^Gr\. \S+ (?:CAPS|IEB) (.+) Tutor$/', (string) ( $record['job_title'] ?? '' ), $found ) ? $found[1] : '';
}

/**
 * What a position teaches: "Gr. 11 CAPS Life Sciences" for "Gr. 11 CAPS Life Sciences Tutor".
 */
function sxp_application_course( $record ) {
	return preg_replace( '/ Tutor$/', '', (string) ( $record['job_title'] ?? '' ) );
}

/**
 * The application an account belongs to, or null. The newest one when a person has applied more than once.
 */
function sxp_applicant_record( $user_id ) {
	$user_id = (int) $user_id;
	if ( ! $user_id ) {
		return null;
	}
	$found = get_posts(
		array(
			'post_type'      => 'sxp_application',
			'post_status'    => 'private',
			'posts_per_page' => 1,
			'orderby'        => 'ID',
			'order'          => 'DESC',
			'fields'         => 'ids',
			'meta_key'       => '_sxp_user', // phpcs:ignore WordPress.DB.SlowDBQuery -- one small look-up for the person logged in.
			'meta_value'     => (string) $user_id, // phpcs:ignore WordPress.DB.SlowDBQuery
		)
	);
	return $found ? sxp_application_get( (int) $found[0] ) : null;
}

/**
 * One detail of an application that is kept as a list (the video, the review): the list, or an empty one.
 */
function sxp_application_part( $record, $name ) {
	$part = json_decode( (string) ( $record[ $name ] ?? '' ), true );
	return is_array( $part ) ? $part : array();
}

/**
 * Saves details of an application. A list is kept as JSON; '' clears a detail.
 */
function sxp_application_set( $id, $details ) {
	foreach ( $details as $name => $value ) {
		if ( is_array( $value ) ) {
			$value = wp_json_encode( $value );
		}
		update_post_meta( (int) $id, '_sxp_' . $name, wp_slash( (string) $value ) );
	}
}

// ---------- The video, kept in locked pieces ----------

/**
 * Is this how a kept video is written down? dir is the folder its pieces are in, under a name nobody can guess.
 */
function sxp_demo_video_is_kept( $kept ) {
	return is_array( $kept ) && isset( $kept['dir'], $kept['pieces'], $kept['piece'], $kept['size'], $kept['ext'], $kept['type'] )
		&& is_string( $kept['dir'] ) && 1 === preg_match( '/^[a-f0-9]{32}$/', $kept['dir'] )
		&& (int) $kept['pieces'] > 0 && (int) $kept['piece'] > 0 && (int) $kept['size'] > 0
		&& isset( sxp_demo_video_kinds()[ $kept['ext'] ] ) && sxp_demo_video_kinds()[ $kept['ext'] ] === $kept['type'];
}

/**
 * The folder a video's pieces are kept in.
 */
function sxp_demo_video_dir( $kept ) {
	return sxp_file_dir( 'sxp-videos' ) . '/' . $kept['dir'];
}

/**
 * Locks one piece and writes it. False when it could not be kept.
 */
function sxp_demo_piece_lock( $kept, $at, $plain ) {
	$key = sxp_file_key();
	$dir = sxp_demo_video_dir( $kept );
	if ( '' === $key || '' === $plain || ! wp_mkdir_p( $dir ) ) {
		return false;
	}
	$nonce  = random_bytes( SODIUM_CRYPTO_SECRETBOX_NONCEBYTES );
	$locked = $nonce . sodium_crypto_secretbox( $plain, $nonce, $key );
	return strlen( $locked ) === file_put_contents( $dir . '/' . (int) $at . '.bin', $locked );
}

/**
 * One piece of a kept video, unlocked, or null when it is not there or cannot be opened.
 */
function sxp_demo_piece_open( $kept, $at ) {
	$path   = sxp_demo_video_dir( $kept ) . '/' . (int) $at . '.bin';
	$key    = sxp_file_key();
	$locked = is_file( $path ) ? file_get_contents( $path ) : false;
	if ( '' === $key || false === $locked || strlen( $locked ) <= SODIUM_CRYPTO_SECRETBOX_NONCEBYTES ) {
		return null;
	}
	$plain = sodium_crypto_secretbox_open( substr( $locked, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES ), substr( $locked, 0, SODIUM_CRYPTO_SECRETBOX_NONCEBYTES ), $key );
	return false === $plain ? null : $plain;
}

/**
 * Deletes a kept video, or one that was only partly sent.
 */
function sxp_demo_video_remove( $kept ) {
	if ( ! is_array( $kept ) || ! isset( $kept['dir'] ) || ! is_string( $kept['dir'] ) || 1 !== preg_match( '/^[a-f0-9]{32}$/', $kept['dir'] ) ) {
		return;
	}
	$dir = sxp_demo_video_dir( $kept );
	if ( ! is_dir( $dir ) ) {
		return;
	}
	foreach ( (array) glob( $dir . '/*.bin' ) as $path ) {
		wp_delete_file( $path );
	}
	rmdir( $dir ); // phpcs:ignore WordPress.WP.AlternativeFunctions -- an empty folder of ours.
}

/**
 * Does a file's first piece look like the kind of video its ending says?
 */
function sxp_demo_video_looks_right( $ext, $start ) {
	if ( 'webm' === $ext ) {
		return 0 === strpos( $start, "\x1A\x45\xDF\xA3" );
	}
	// MP4 and QuickTime files open with a box: four bytes of length, then its name.
	return in_array( substr( $start, 4, 4 ), array( 'ftyp', 'moov', 'mdat', 'wide', 'free', 'skip' ), true );
}

/**
 * Sends a kept video to the browser, whole or the part a player asks for (it asks for a part to start playing
 * before the whole file is there, and to jump ahead). Each piece is unlocked as it is sent, so a long video
 * never sits in memory.
 *
 * @param array  $kept     The video, as sxp_demo_video_is_kept() knows it.
 * @param string $name     The name a downloaded copy gets, without its ending.
 * @param bool   $download Send it as a file to keep, not one to play.
 */
function sxp_demo_video_send( $kept, $name, $download = false ) {
	if ( ! sxp_demo_video_is_kept( $kept ) || null === sxp_demo_piece_open( $kept, 0 ) ) {
		wp_die( 'This video is no longer on the site.', '', array( 'response' => 404 ) );
	}
	$size  = (int) $kept['size'];
	$piece = (int) $kept['piece'];
	$from  = 0;
	$to    = $size - 1;
	$part  = false;
	$range = isset( $_SERVER['HTTP_RANGE'] ) && is_string( $_SERVER['HTTP_RANGE'] ) ? trim( sanitize_text_field( wp_unslash( $_SERVER['HTTP_RANGE'] ) ) ) : '';
	if ( 1 === preg_match( '/^bytes=(\d*)-(\d*)$/', $range, $found ) && ( '' !== $found[1] || '' !== $found[2] ) ) {
		if ( '' === $found[1] ) {
			$from = max( 0, $size - (int) $found[2] ); // the last so many bytes
		} else {
			$from = (int) $found[1];
			$to   = '' !== $found[2] ? min( $to, (int) $found[2] ) : $to;
		}
		if ( $from > $to || $from >= $size ) {
			status_header( 416 );
			header( 'Content-Range: bytes */' . $size );
			exit;
		}
		// A player that asks for "the rest" gets the next few pieces, and asks again as it plays.
		$to   = min( $to, $from + 4 * $piece - 1 );
		$part = true;
	}
	if ( function_exists( 'set_time_limit' ) ) {
		set_time_limit( 600 );
	}
	nocache_headers();
	if ( $part ) {
		status_header( 206 );
		header( 'Content-Range: bytes ' . $from . '-' . $to . '/' . $size );
	}
	header( 'Accept-Ranges: bytes' );
	header( 'Content-Type: ' . $kept['type'] );
	header( 'Content-Length: ' . ( $to - $from + 1 ) );
	header( 'Content-Disposition: ' . ( $download ? 'attachment' : 'inline' ) . '; filename="' . preg_replace( '/[^a-z0-9-]/', '', $name ) . '.' . preg_replace( '/[^a-z0-9]/', '', (string) $kept['ext'] ) . '"' );
	header( 'X-Content-Type-Options: nosniff' );
	header( 'X-Robots-Tag: noindex' );
	for ( $at = intdiv( $from, $piece ); $at <= intdiv( $to, $piece ); $at++ ) {
		$plain = sxp_demo_piece_open( $kept, $at );
		if ( null === $plain ) {
			break;
		}
		$start = $at * $piece;
		$skip  = max( 0, $from - $start );
		echo substr( $plain, $skip, min( strlen( $plain ), $to - $start + 1 ) - $skip ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- the file itself, sent as a file.
		if ( ! ( defined( 'SXP_TESTING' ) && SXP_TESTING ) ) {
			flush();
		}
	}
	exit;
}

// Deleting an application for good deletes its video too.
add_action(
	'before_delete_post',
	function ( $id ) {
		$record = sxp_application_get( $id );
		if ( $record ) {
			sxp_demo_video_remove( sxp_application_part( $record, 'video' ) );
			sxp_demo_video_remove( sxp_application_part( $record, 'video_try' ) );
		}
	},
	9
);

// ---------- Shortlisted: the applicant's account ----------

/**
 * Runs when staff save an application as Shortlisted: the first time it notes the moment, makes the applicant's
 * account and emails them. While an application has no account it tries again at each save, and emails only once
 * the account is there. An email that already has an account of another kind (a learner's, a parent's, a
 * member of staff's) gets none: the application's screen says so.
 */
function sxp_applicant_shortlist( $id ) {
	$record = sxp_application_get( $id );
	if ( ! $record || 'shortlisted' !== $record['status'] || (int) $record['user'] ) {
		return;
	}
	if ( '' === $record['shortlisted_at'] ) {
		sxp_application_set( $id, array( 'shortlisted_at' => (string) sxp_now()->getTimestamp() ) );
	}
	$email = sanitize_email( $record['personal_email'] );
	if ( '' === $email || ! is_email( $email ) ) {
		return;
	}
	$parts = preg_split( '/\s+/', trim( $record['full_name'] ), 2 );
	$had   = get_user_by( 'email', $email );
	if ( $had && ! sxp_is_applicant( $had ) ) {
		return;
	}
	list( $user_id, $new ) = sxp_family_account( $email, (string) ( $parts[0] ?? '' ), (string) ( $parts[1] ?? '' ), sxp_applicant_role() );
	if ( ! $user_id ) {
		return;
	}
	sxp_application_set( $id, array( 'user' => (string) $user_id ) );
	sxp_applicant_mail_shortlisted( sxp_application_get( $id ), $new );
}

/**
 * Why an application that is shortlisted has no log in, in words for staff, or ''.
 */
function sxp_applicant_no_account_words( $record ) {
	if ( 'shortlisted' !== $record['status'] || '' === $record['shortlisted_at'] || (int) $record['user'] ) {
		return '';
	}
	return get_user_by( 'email', $record['personal_email'] )
		? 'No log in was made: ' . $record['personal_email'] . ' already has another kind of account on the site. The applicant needs to apply again with another email address.'
		: 'No log in could be made for ' . $record['personal_email'] . '. Press Update to try again.';
}

/**
 * On an application's own screen in WP Admin: where things stand since it was shortlisted, for staff to read.
 * The video, its review and the outcome are on the Demo Reviews screen (inc/demo-reviews.php).
 */
function sxp_applicant_box_rows( $record ) {
	if ( 'shortlisted' !== $record['status'] || '' === $record['shortlisted_at'] ) {
		return;
	}
	$user  = get_userdata( (int) $record['user'] );
	$rows  = array(
		'Shortlisted' => esc_html( sxp_demo_when( $record['shortlisted_at'] ) ),
		'Log In'      => esc_html( $user ? 'The applicant logs in with ' . $user->user_email . ' and sees their application page.' : sxp_applicant_no_account_words( $record ) ),
	);
	$state = sxp_demo_state( $record );
	if ( 'resubmit' === $record['outcome'] ) {
		$rows['Demo Video'] = esc_html( 'A new video was asked for on ' . sxp_demo_when( $record['outcome_at'] ) . '.' );
	} elseif ( 'waiting' === $state ) {
		$rows['Demo Video'] = 'Not uploaded yet.';
	} else {
		$words = array(
			'review'   => 'With the Subject Advisor. Review due ' . sxp_demo_when( sxp_demo_due( $record ), false ) . '.',
			'reviewed' => 'Reviewed. Waiting for a director to record the outcome.',
			'decided'  => (string) ( sxp_demo_form()['outcomes'][ $record['outcome'] ] ?? '' ) . ' on ' . sxp_demo_when( (int) $record['outcome_at'] ) . '.',
		);
		$rows['Demo Video'] = esc_html( 'Came in on ' . sxp_demo_when( $record['video_at'] ) . '. ' . $words[ $state ] ) . ' <a href="' . esc_url( sxp_demo_url( $record['id'] ) ) . '">Open in Demo Reviews</a>';
	}
	if ( 'approved' === $record['outcome'] ) {
		$rows['Tutor Agreement'] = esc_html( (int) $record['signed_at'] ? 'Signed as ' . $record['signed_name'] . ' on ' . sxp_demo_when( $record['signed_at'] ) . '.' . ( (int) $record['tutor_at'] ? ' The tutor dashboard was opened on ' . sxp_demo_when( $record['tutor_at'] ) . '.' : ' Open the tutor dashboard from Demo Reviews.' ) : 'Not signed yet.' );
	}
	foreach ( $rows as $label => $value ) {
		echo '<tr><th scope="row">' . esc_html( $label ) . '</th><td>' . $value . '</td></tr>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- each value is escaped above.
	}
}

// ---------- What the applicant's page shows ----------

/**
 * Where an application stands for its applicant: the stages with the moment each was done, and what is awaited.
 *
 * @return array id, position, course, subject, stages (each: name, at, line, kind), act (what the applicant must
 *               do: video, again, sign, wait_sign, no, none) and agreement (the agreement's address, or '').
 */
function sxp_applicant_view( $record ) {
	$video   = sxp_application_part( $record, 'video' );
	$review  = sxp_application_part( $record, 'review' );
	$outcome = $record['outcome'];
	$again   = 'resubmit' === $outcome;
	$no      = 'not_approved' === $outcome;
	$yes     = 'approved' === $outcome;
	$subject = sxp_application_subject( $record );
	$applied = (int) get_post_time( 'U', true, $record['id'] );
	$asked   = $again ? (int) $record['outcome_at'] : 0;
	$is_in   = sxp_demo_video_is_kept( $video ) && ! $again;
	$stages  = array(
		array( 'Application Submitted', $applied, '' ),
		array( 'Shortlisted', (int) $record['shortlisted_at'], '' ),
		array( 'Demo Video Submitted', $is_in ? (int) $record['video_at'] : 0, $again ? 'asked' : 'Waiting for your demo video.' ),
		array( 'Demo Video Reviewed', ! $again && $is_in && $review ? (int) ( $review['at'] ?? 0 ) : 0, 'The ' . $subject . ' Subject Advisor reviews your video within ' . sxp_demo_days() . ' days.' ),
		array( 'Final Outcome', ( $yes || $no ) ? (int) $record['outcome_at'] : 0, 'We will email you as soon as the outcome is decided.' ),
		array( 'Tutor Agreement Signed', (int) $record['signed_at'], 'Waiting for you to sign.' ),
		array( 'Dashboard Unlocked', (int) $record['tutor_at'], 'We are setting up your tutor dashboard and will email you when it is open.' ),
	);
	if ( $no ) {
		$stages = array_slice( $stages, 0, 5 );
	}
	$agreement = sxp_agreement_url();
	$act       = 'none';
	if ( $again ) {
		$act = 'again';
	} elseif ( ! $is_in ) {
		$act = 'video';
	} elseif ( $yes && ! (int) $record['signed_at'] ) {
		$act = '' !== $agreement ? 'sign' : 'wait_sign';
	} elseif ( $no ) {
		$act = 'no';
	}
	return array(
		'id'        => (int) $record['id'],
		'position'  => $record['job_title'],
		'course'    => sxp_application_course( $record ),
		'subject'   => $subject,
		'stages'    => $stages,
		'asked'     => $asked,
		'approved'  => $yes,
		'act'       => $act,
		'agreement' => $agreement,
	);
}

/**
 * The tutor agreement's address (a PDF staff choose under Registrations, Settings), or '' while there is none.
 */
function sxp_agreement_url() {
	$id  = (int) sxp_setting( 'agreement' );
	$url = $id ? wp_get_attachment_url( $id ) : '';
	return is_string( $url ) ? $url : '';
}

// ---------- What the applicant sends ----------

/**
 * What came of the form the applicant sent, for the page to show: errors (box => line). The theme reads it.
 */
function sxp_applicant_try( $set = null ) {
	static $try = array( 'errors' => array() );
	if ( is_array( $set ) ) {
		$try = $set;
	}
	return $try;
}

/**
 * The one-time code the applicant's forms carry.
 */
function sxp_applicant_code( $user_id ) {
	return wp_create_nonce( 'sxp_applicant_' . (int) $user_id );
}

/**
 * Answers the page's script, which sends a video piece by piece, and ends the request.
 */
function sxp_applicant_answer( $ok, $more = array() ) {
	nocache_headers();
	wp_send_json( array( 'ok' => (bool) $ok ) + $more );
}

/**
 * Runs before a page is drawn: answers what the applicant's page sends.
 * start, piece and finish come from the page's script while a video goes up; sign is the agreement's form.
 */
function sxp_applicant_handle() {
	if ( ! sxp_is_post() || ! is_user_logged_in() ) {
		return;
	}
	$what = sxp_posted( 'sxp_applicant' );
	if ( ! in_array( $what, array( 'start', 'piece', 'finish', 'sign' ), true ) ) {
		return;
	}
	$user_id = get_current_user_id();
	$record  = sxp_is_applicant( $user_id ) ? sxp_applicant_record( $user_id ) : null;
	$script  = 'sign' !== $what;
	$again   = 'Something went wrong while sending the form. Please try again.';
	if ( ! $record || ! wp_verify_nonce( sxp_posted( 'code' ), 'sxp_applicant_' . $user_id ) ) {
		if ( $script ) {
			sxp_applicant_answer( false, array( 'line' => 'This page has been open for a long time. Refresh the page and try again.' ) );
		}
		sxp_applicant_try( array( 'errors' => array( 'form' => $again ) ) );
		return;
	}
	$view = sxp_applicant_view( $record );
	if ( 'sign' === $what ) {
		sxp_applicant_sign( $record, $view );
		return;
	}
	if ( ! in_array( $view['act'], array( 'video', 'again' ), true ) ) {
		sxp_applicant_answer( false, array( 'line' => 'We already have your demo video. Refresh the page to see where your application stands.' ) );
	}
	if ( 'start' === $what ) {
		sxp_applicant_video_start( $record );
	} elseif ( 'piece' === $what ) {
		sxp_applicant_video_piece( $record );
	} else {
		sxp_applicant_video_finish( $record );
	}
}
add_action( 'template_redirect', 'sxp_applicant_handle', 5 );

/**
 * The words for a video the site will not take.
 */
function sxp_demo_video_words( $which ) {
	$mb = (int) round( sxp_demo_video_limit() / MB_IN_BYTES );
	return array(
		'kind' => 'Upload an MP4, MOV or WebM video.',
		'big'  => 'The video is too big. The limit is ' . $mb . ' MB.',
		'lost' => 'The video did not upload. Please try again.',
		'keep' => 'We could not save your video just now. Please try again in a few minutes.',
		'many' => 'Too many uploads were started. Please try again in an hour.',
	)[ $which ];
}

/**
 * A video is about to come: its name and size are checked, and a place is made for its pieces. An upload begun
 * before and not finished is cleared away.
 */
function sxp_applicant_video_start( $record ) {
	$name  = sanitize_file_name( sxp_posted( 'name' ) );
	$size  = (int) sxp_posted( 'size' );
	$ext   = strtolower( (string) pathinfo( $name, PATHINFO_EXTENSION ) );
	$kinds = sxp_demo_video_kinds();
	if ( ! isset( $kinds[ $ext ] ) ) {
		sxp_applicant_answer( false, array( 'line' => sxp_demo_video_words( 'kind' ) ) );
	}
	if ( $size < 1 ) {
		sxp_applicant_answer( false, array( 'line' => sxp_demo_video_words( 'lost' ) ) );
	}
	if ( $size > sxp_demo_video_limit() ) {
		sxp_applicant_answer( false, array( 'line' => sxp_demo_video_words( 'big' ) ) );
	}
	if ( ! sxp_within_limit( 'demo-start-' . (int) $record['user'], 12 ) ) {
		sxp_applicant_answer( false, array( 'line' => sxp_demo_video_words( 'many' ) ) );
	}
	sxp_demo_video_remove( sxp_application_part( $record, 'video_try' ) );
	$piece = sxp_demo_piece_bytes();
	$try   = array(
		'dir'    => sxp_random_code(),
		'pieces' => (int) ceil( $size / $piece ),
		'piece'  => $piece,
		'size'   => $size,
		'ext'    => $ext,
		'type'   => $kinds[ $ext ],
		'name'   => $name,
		'got'    => 0,
	);
	sxp_application_set( $record['id'], array( 'video_try' => $try ) );
	sxp_applicant_answer(
		true,
		array(
			'piece'  => $piece,
			'pieces' => $try['pieces'],
		)
	);
}

/**
 * One piece of the video came. Pieces are taken in order; one sent twice (a slow connection tried again) is
 * answered as kept.
 */
function sxp_applicant_video_piece( $record ) {
	$try = sxp_application_part( $record, 'video_try' );
	$at  = (int) sxp_posted( 'at' );
	if ( ! sxp_demo_video_is_kept( $try ) || $at < 0 || $at >= (int) $try['pieces'] || $at > (int) $try['got'] ) {
		sxp_applicant_answer( false, array( 'line' => sxp_demo_video_words( 'lost' ) ) );
	}
	if ( $at < (int) $try['got'] ) {
		sxp_applicant_answer( true, array( 'got' => (int) $try['got'] ) );
	}
	$file  = isset( $_FILES['piece'] ) && is_array( $_FILES['piece'] ) ? $_FILES['piece'] : array(); // phpcs:ignore WordPress.Security.NonceVerification.Missing -- checked in sxp_applicant_handle().
	$tmp   = isset( $file['tmp_name'] ) && is_string( $file['tmp_name'] ) ? $file['tmp_name'] : '';
	$came  = '' !== $tmp && isset( $file['error'] ) && UPLOAD_ERR_OK === (int) $file['error'] && ( is_uploaded_file( $tmp ) || ( defined( 'SXP_TESTING' ) && SXP_TESTING && is_file( $tmp ) ) );
	$last  = $at === (int) $try['pieces'] - 1;
	$wants = $last ? (int) $try['size'] - (int) $try['piece'] * ( (int) $try['pieces'] - 1 ) : (int) $try['piece'];
	if ( ! $came || filesize( $tmp ) !== $wants ) {
		sxp_applicant_answer( false, array( 'line' => sxp_demo_video_words( 'lost' ) ) );
	}
	$plain = (string) file_get_contents( $tmp );
	if ( 0 === $at && ! sxp_demo_video_looks_right( $try['ext'], substr( $plain, 0, 16 ) ) ) {
		sxp_demo_video_remove( $try );
		sxp_application_set( $record['id'], array( 'video_try' => '' ) );
		sxp_applicant_answer( false, array( 'line' => sxp_demo_video_words( 'kind' ) ) );
	}
	if ( ! sxp_demo_piece_lock( $try, $at, $plain ) ) {
		sxp_applicant_answer( false, array( 'line' => sxp_demo_video_words( 'keep' ) ) );
	}
	$try['got'] = $at + 1;
	sxp_application_set( $record['id'], array( 'video_try' => $try ) );
	sxp_applicant_answer( true, array( 'got' => $try['got'] ) );
}

/**
 * Every piece is in: the video becomes the application's demo video, and the Subject Advisor is told.
 * After "Resubmit Video" the earlier video is deleted, and the earlier review and outcome are set aside for staff.
 */
function sxp_applicant_video_finish( $record ) {
	$try = sxp_application_part( $record, 'video_try' );
	if ( ! sxp_demo_video_is_kept( $try ) || (int) $try['got'] !== (int) $try['pieces'] ) {
		sxp_applicant_answer( false, array( 'line' => sxp_demo_video_words( 'lost' ) ) );
	}
	unset( $try['got'] );
	$set = array(
		'video'     => $try,
		'video_at'  => (string) sxp_now()->getTimestamp(),
		'video_try' => '',
	);
	if ( 'resubmit' === $record['outcome'] ) {
		$earlier   = sxp_application_part( $record, 'earlier' );
		$earlier[] = array(
			'review'     => sxp_application_part( $record, 'review' ),
			'outcome'    => $record['outcome'],
			'outcome_at' => (int) $record['outcome_at'],
			'outcome_by' => (int) $record['outcome_by'],
			'video_at'   => (int) $record['video_at'],
		);
		$set      += array(
			'earlier'      => $earlier,
			'review'       => '',
			'review_draft' => '',
			'outcome'      => '',
			'outcome_at'   => '',
			'outcome_by'   => '',
		);
	}
	sxp_demo_video_remove( sxp_application_part( $record, 'video' ) );
	sxp_application_set( $record['id'], $set );
	sxp_demo_mail_video( sxp_application_get( $record['id'] ) );
	sxp_applicant_answer( true );
}

/**
 * The applicant signs the tutor agreement by typing their first name and surname. What is kept: the name as typed,
 * the moment, and which file the agreement was.
 */
function sxp_applicant_sign( $record, $view ) {
	if ( 'sign' !== $view['act'] ) {
		return;
	}
	$name = trim( preg_replace( '/\s+/', ' ', sxp_posted( 'full_name' ) ) );
	if ( count( explode( ' ', $name ) ) < 2 || strlen( $name ) > 120 ) {
		sxp_applicant_try(
			array(
				'errors' => array( 'full_name' => 'Type your first name and surname.' ),
				'name'   => $name,
			)
		);
		return;
	}
	if ( ! sxp_within_limit( 'demo-sign-' . (int) $record['user'], 10 ) ) {
		sxp_applicant_try( array( 'errors' => array( 'form' => 'Too many forms were sent from this connection. Please try again in an hour.' ) ) );
		return;
	}
	sxp_application_set(
		$record['id'],
		array(
			'signed_at'   => (string) sxp_now()->getTimestamp(),
			'signed_name' => $name,
			'signed_file' => (string) (int) sxp_setting( 'agreement' ) . ' ' . basename( $view['agreement'] ),
		)
	);
	sxp_demo_mail_signed( sxp_application_get( $record['id'] ) );
	nocache_headers();
	wp_safe_redirect( add_query_arg( 'did', 'signed', function_exists( 'sxp_dash_home_url' ) ? sxp_dash_home_url() : home_url( '/' ) ) );
	exit;
}

// ---------- Emails ----------

/**
 * Where an applicant logs in.
 */
function sxp_applicant_login_url() {
	return function_exists( 'sxp_url' ) ? sxp_url( 'login', array( 'as' => 'tutor' ) ) : wp_login_url();
}

/**
 * The foot of every email to an applicant.
 */
function sxp_applicant_mail_foot() {
	$phone = function_exists( 'sxp_fact' ) ? sxp_fact( 'phone' ) : '';
	return array( '', 'If you have a question, WhatsApp us on ' . $phone . '.', '', 'ScienceXperts eTutoring' );
}

/**
 * Shortlisted: what comes next, and how to get in. A new account also gets the email with the link to choose a
 * password (the same one a family gets).
 */
function sxp_applicant_mail_shortlisted( $record, $new ) {
	$first = (string) strtok( trim( $record['full_name'] ), ' ' );
	$lines = array(
		'Hello ' . $first . ',',
		'',
		'You are shortlisted for the position of ' . $record['job_title'] . ' at ScienceXperts eTutoring.',
		'',
		'The next step is a demo lesson. Record a lesson for ' . sxp_application_course( $record ) . ' and upload the video on your application page. The ' . sxp_application_subject( $record ) . ' Subject Advisor reviews it within ' . sxp_demo_days() . ' days of your upload.',
		'',
		$new
			? 'We have made an account for you. A second email, "Your ScienceXperts eTutoring account", has the link to choose your password. Then log in here with your email, ' . $record['personal_email'] . ':'
			: 'Log in here with your email, ' . $record['personal_email'] . ':',
		sxp_applicant_login_url(),
	);
	wp_mail( $record['personal_email'], 'You are shortlisted: ' . $record['job_title'], implode( "\n", array_merge( $lines, sxp_applicant_mail_foot() ) ) );
	if ( $new ) {
		wp_new_user_notification( (int) $record['user'], null, 'user' );
	}
}

/**
 * The final outcome, to the applicant: the outcome only, never the ratings or the comments.
 */
function sxp_applicant_mail_outcome( $record ) {
	$first = (string) strtok( trim( $record['full_name'] ), ' ' );
	$top   = array( 'Hello ' . $first . ',', '' );
	if ( 'approved' === $record['outcome'] ) {
		$subject = 'Your application was approved: ' . $record['job_title'];
		$lines   = array(
			'Your application for the position of ' . $record['job_title'] . ' at ScienceXperts eTutoring was approved.',
			'',
			'The next step is your tutor agreement. Log in, read the agreement and sign it:',
			sxp_applicant_login_url(),
		);
	} elseif ( 'resubmit' === $record['outcome'] ) {
		$subject = 'Please upload a new demo video: ' . $record['job_title'];
		$lines   = array(
			'Thank you for your demo video for the position of ' . $record['job_title'] . '.',
			'',
			'We would like to see another demo lesson before we decide. Record it and upload it on your application page:',
			sxp_applicant_login_url(),
		);
	} else {
		$subject = 'Your application: ' . $record['job_title'];
		$lines   = array(
			'Thank you for applying for the position of ' . $record['job_title'] . ' at ScienceXperts eTutoring, and for the demo lesson you sent us.',
			'',
			'Your application was not approved this time.',
		);
	}
	wp_mail( $record['personal_email'], $subject, implode( "\n", array_merge( $top, $lines, sxp_applicant_mail_foot() ) ) );
}

/**
 * The tutor's dashboard is open, to the new tutor.
 */
function sxp_applicant_mail_tutor( $record ) {
	$first = (string) strtok( trim( $record['full_name'] ), ' ' );
	$lines = array(
		'Hello ' . $first . ',',
		'',
		'Welcome to the ScienceXperts eTutoring team. Your tutor dashboard is open.',
		'',
		'Log in here with your email, ' . $record['personal_email'] . ':',
		sxp_applicant_login_url(),
	);
	wp_mail( $record['personal_email'], 'Your tutor dashboard is open', implode( "\n", array_merge( $lines, sxp_applicant_mail_foot() ) ) );
}
