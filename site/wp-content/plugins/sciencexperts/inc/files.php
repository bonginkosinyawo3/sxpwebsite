<?php
/**
 * Files that people send with a form and that only staff may open: a Proof of Payment, and the documents
 * that come with a tutor application. Kept the same way: a person's profile picture (inc/profile.php) and the
 * work a learner hands in for an assignment (inc/assess-do.php), each with its own rule for who may open it.
 *
 * A file is looked at first: its size, and that it really is the kind its name says. It is then locked
 * (encrypted) before it is written to the site's files, under a name nobody can guess, in a folder of its
 * own inside the uploads folder. It has no address of its own: staff open it from the record's screen in
 * WP Admin, and the site unlocks it for a signed-in administrator only. A file is never put in an email.
 */

defined( 'ABSPATH' ) || exit;

/**
 * The kinds of file the forms take: a document may be a PDF or a picture, a photo only a picture.
 */
function sxp_file_kinds( $only_pictures = false ) {
	$pictures = array(
		'jpg|jpeg' => 'image/jpeg',
		'png'      => 'image/png',
	);
	return $only_pictures ? $pictures : array( 'pdf' => 'application/pdf' ) + $pictures;
}

/**
 * Looks at one file sent with a form, without keeping it.
 *
 * @param string $box   The file box's name.
 * @param array  $kinds The kinds allowed: endings => kind, as WordPress writes them ('jpg|jpeg' => 'image/jpeg').
 * @return array|WP_Error|null The file (tmp, ext, type), a problem to show, or null when no file was sent.
 */
function sxp_upload_check( $box, $kinds ) {
	// phpcs:disable WordPress.Security.NonceVerification, WordPress.Security.ValidatedSanitizedInput -- a public form, see sxp_form_ok(); every part is checked in sxp_upload_check_one().
	if ( empty( $_FILES[ $box ] ) || ! is_array( $_FILES[ $box ] ) || ! isset( $_FILES[ $box ]['error'] ) || is_array( $_FILES[ $box ]['error'] ) ) {
		return null;
	}
	return sxp_upload_check_one( $_FILES[ $box ], $kinds );
	// phpcs:enable
}

/**
 * The files sent in a box that takes several (name="sxp_work[]"), each as PHP hands a single file over.
 * A place in the box that was left empty is not in the list.
 *
 * @param string $box The file box's name, without the [].
 * @return array[] Each: name, type, tmp_name, error, size.
 */
function sxp_upload_list( $box ) {
	// phpcs:disable WordPress.Security.NonceVerification, WordPress.Security.ValidatedSanitizedInput -- the caller checks the form; every part of each file is checked in sxp_upload_check_one().
	if ( empty( $_FILES[ $box ] ) || ! is_array( $_FILES[ $box ] ) || ! isset( $_FILES[ $box ]['error'] ) || ! is_array( $_FILES[ $box ]['error'] ) ) {
		return array();
	}
	$list = array();
	foreach ( $_FILES[ $box ]['error'] as $at => $error ) {
		if ( is_array( $error ) || UPLOAD_ERR_NO_FILE === (int) $error ) {
			continue;
		}
		$one = array();
		foreach ( array( 'name', 'type', 'tmp_name', 'error', 'size' ) as $part ) {
			$one[ $part ] = ( isset( $_FILES[ $box ][ $part ][ $at ] ) && is_scalar( $_FILES[ $box ][ $part ][ $at ] ) ) ? $_FILES[ $box ][ $part ][ $at ] : '';
		}
		$list[] = $one;
	}
	// phpcs:enable
	return $list;
}

/**
 * Looks at one file as PHP hands it over (one entry of $_FILES), without keeping it.
 *
 * @param array $file  name, tmp_name, error, size.
 * @param array $kinds The kinds allowed, as in sxp_upload_check().
 * @param int   $limit The size limit in MB. Left out: 8 MB.
 * @return array|WP_Error|null The file (tmp, ext, type), a problem to show, or null when no file was sent.
 */
function sxp_upload_check_one( $file, $kinds, $limit = 8 ) {
	if ( ! is_array( $file ) || ! isset( $file['error'] ) || is_array( $file['error'] ) || UPLOAD_ERR_NO_FILE === (int) $file['error'] ) {
		return null;
	}
	$size = isset( $file['size'] ) && is_scalar( $file['size'] ) ? (int) $file['size'] : 0;
	if ( in_array( (int) $file['error'], array( UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE ), true ) || $size > (int) $limit * MB_IN_BYTES ) {
		return new WP_Error( 'sxp_too_big', 'The file is too big. The limit is ' . (int) $limit . ' MB.' );
	}
	$tmp = isset( $file['tmp_name'] ) && is_string( $file['tmp_name'] ) ? $file['tmp_name'] : '';
	// Only a file PHP itself received with this form is read. (The project's tests hand files over differently.)
	$received = '' !== $tmp && ( is_uploaded_file( $tmp ) || ( defined( 'SXP_TESTING' ) && SXP_TESTING && is_file( $tmp ) ) );
	if ( UPLOAD_ERR_OK !== (int) $file['error'] || ! $received || $size < 1 ) {
		return new WP_Error( 'sxp_upload', 'The file did not upload. Please try again.' );
	}
	// The file's ending and what the file really is must both be one of the kinds allowed.
	$found = wp_check_filetype_and_ext( $tmp, isset( $file['name'] ) && is_string( $file['name'] ) ? $file['name'] : '', $kinds );
	$wrong = new WP_Error( 'sxp_file_type', isset( $kinds['pdf'] ) ? 'Upload a PDF, JPG or PNG file.' : 'Upload a JPG or PNG file.' );
	if ( empty( $found['ext'] ) || empty( $found['type'] ) || ! in_array( $found['type'], $kinds, true ) ) {
		return $wrong;
	}
	// WordPress lets a file it cannot tell apart (a plain zip) pass for any document its ending names. So a PDF
	// must also start the way a PDF does, and a Word, Excel or PowerPoint document the way the zip inside it does.
	// phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- a file PHP just received, read from this server's own disk.
	$start = (string) file_get_contents( $tmp, false, null, 0, 1024 );
	if ( ( 'application/pdf' === $found['type'] && false === strpos( $start, '%PDF-' ) ) || ( in_array( $found['ext'], array( 'docx', 'xlsx', 'pptx' ), true ) && 0 !== strpos( $start, "PK\x03\x04" ) ) ) {
		return $wrong;
	}
	return array(
		'tmp'  => $tmp,
		'ext'  => 'jpeg' === $found['ext'] ? 'jpg' : $found['ext'],
		'type' => $found['type'],
	);
}

/**
 * The key the files are locked with. Made once, when the first file comes in, and kept with the site's
 * settings. It is not loaded with every page.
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
 * One of the folders locked files are kept in, inside the uploads folder:
 * 'sxp-applications' for tutor applications, 'sxp-proofs' for Proof of Payment files, 'sxp-pictures' for
 * profile pictures, 'sxp-work' for the work learners hand in.
 */
function sxp_file_dir( $folder ) {
	$uploads = wp_upload_dir( null, false );
	return rtrim( $uploads['basedir'], '/' ) . '/' . $folder;
}

/**
 * Whether this is what sxp_file_lock() gives back: a kept file's name, ending and kind.
 */
function sxp_file_is_kept( $kept ) {
	return is_array( $kept ) && isset( $kept['file'], $kept['type'], $kept['ext'] ) && is_string( $kept['file'] ) && 1 === preg_match( '/^[a-f0-9]{32}\.bin$/', $kept['file'] );
}

/**
 * Locks a checked file and writes it to a folder.
 *
 * @param array  $checked From sxp_upload_check().
 * @param string $folder  See sxp_file_dir().
 * @return array|null Where it is kept (file, ext, type), or null when it could not be kept.
 */
function sxp_file_lock( $checked, $folder ) {
	// phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- a file PHP just received, read from this server's own disk.
	$plain = is_array( $checked ) ? file_get_contents( $checked['tmp'] ) : false;
	return false === $plain ? null : sxp_file_lock_bytes( $plain, $checked['ext'], $checked['type'], $folder );
}

/**
 * Locks what a file holds and keeps it, as sxp_file_lock() does for a file a form sent. For a file the site made
 * itself from what a form sent and checked: a signature that was drawn (inc/agreement-sign.php).
 *
 * @param string $plain  What the file holds.
 * @param string $ext    Its ending, without the dot.
 * @param string $type   Its kind, as 'image/png'.
 * @param string $folder See sxp_file_dir().
 * @return array|null file, ext and type, or null when it could not be kept.
 */
function sxp_file_lock_bytes( $plain, $ext, $type, $folder ) {
	$key     = sxp_file_key();
	$checked = array(
		'ext'  => (string) $ext,
		'type' => (string) $type,
	);
	if ( '' === $key || ! is_string( $plain ) || '' === $plain ) {
		return null;
	}
	$nonce  = random_bytes( SODIUM_CRYPTO_SECRETBOX_NONCEBYTES );
	$locked = $nonce . sodium_crypto_secretbox( $plain, $nonce, $key );
	$dir    = sxp_file_dir( $folder );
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
 * Checks and locks every file sent in a box that takes several (name="proof[]"): all of them, or none.
 *
 * @param string $box    The file box's name, without the [].
 * @param array  $kinds  The kinds allowed, as in sxp_upload_check().
 * @param string $folder See sxp_file_dir().
 * @param int    $room   How many files may still be added.
 * @param int    $limit  The size limit for each file, in MB.
 * @param string $say    The kinds in words, for the line shown when a file is of another kind: "a PDF, a JPG or a PNG".
 * @return array[]|WP_Error The kept files (file, ext, type, and name: the name the device gave it, tidied), or the
 *                          line to show. The codes: sxp_many, sxp_too_big, sxp_file_type, sxp_upload, sxp_save.
 */
function sxp_files_take( $box, $kinds, $folder, $room, $limit, $say ) {
	$sent = sxp_upload_list( $box );
	if ( count( $sent ) > max( 0, (int) $room ) ) {
		return new WP_Error( 'sxp_many', 'Too many files.' );
	}
	$checked = array();
	foreach ( $sent as $file ) {
		$one  = sxp_upload_check_one( $file, $kinds, $limit );
		$name = sanitize_text_field( wp_basename( str_replace( '\\', '/', (string) $file['name'] ) ) );
		if ( is_wp_error( $one ) ) {
			if ( 'sxp_too_big' === $one->get_error_code() ) {
				return new WP_Error( 'sxp_too_big', '"' . $name . '" is too big. The limit is ' . (int) $limit . ' MB for each file.' );
			}
			if ( 'sxp_file_type' === $one->get_error_code() ) {
				return new WP_Error( 'sxp_file_type', '"' . $name . '" could not be used. Add ' . $say . '.' );
			}
			return new WP_Error( 'sxp_upload', 'The files did not upload. Please try again.' );
		}
		if ( $one ) {
			$name      = trim( preg_replace( '/\.[A-Za-z0-9]{1,5}$/', '', $name ) );
			$name      = function_exists( 'mb_substr' ) ? mb_substr( $name, 0, 80 ) : substr( $name, 0, 80 );
			$checked[] = $one + array( 'name' => '' === $name ? 'File' : $name );
		}
	}
	$kept = array();
	foreach ( $checked as $file ) {
		$one = sxp_file_lock( $file, $folder );
		if ( ! $one ) {
			sxp_file_remove( $kept, $folder );
			return new WP_Error( 'sxp_save', 'We could not save the files just now. Please try again in a few minutes.' );
		}
		$kept[] = $one + array( 'name' => $file['name'] );
	}
	return $kept;
}

/**
 * A kept file with its name, as a record holds it (from sxp_files_take()). Null when it is not one.
 */
function sxp_file_named( $kept ) {
	if ( ! sxp_file_is_kept( $kept ) || ! is_string( $kept['ext'] ) || ! is_string( $kept['type'] ) ) {
		return null;
	}
	return array(
		'file' => $kept['file'],
		'ext'  => $kept['ext'],
		'type' => $kept['type'],
		'name' => is_string( $kept['name'] ?? null ) && '' !== $kept['name'] ? $kept['name'] : 'File',
	);
}

/**
 * Unlocks a kept file.
 *
 * @param array  $kept   From sxp_file_lock().
 * @param string $folder See sxp_file_dir().
 * @return string|null What the file holds, or null when it is missing or cannot be unlocked.
 */
function sxp_file_open( $kept, $folder ) {
	if ( ! sxp_file_is_kept( $kept ) ) {
		return null;
	}
	$path = sxp_file_dir( $folder ) . '/' . $kept['file'];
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
 * Removes kept files from a folder. Used when a record could not be saved, and when one is deleted.
 *
 * @param array[] $files  Each from sxp_file_lock().
 * @param string  $folder See sxp_file_dir().
 */
function sxp_file_remove( $files, $folder ) {
	foreach ( $files as $kept ) {
		if ( ! sxp_file_is_kept( $kept ) ) {
			continue;
		}
		$path = sxp_file_dir( $folder ) . '/' . $kept['file'];
		if ( is_file( $path ) ) {
			wp_delete_file( $path );
		}
	}
}

/**
 * Sends a kept file to the person asking, and ends the visit. The caller has already checked that this
 * person may open it: a signed-in administrator who followed the record's own link, or, for work a learner
 * handed in, one of the people sxp_work_may_see() names.
 *
 * @param array|null $kept   From a record.
 * @param string     $folder See sxp_file_dir().
 * @param string     $name   The name the file is given on the way out, without its ending.
 * @param array|null $kinds  The kinds that may be sent, as in sxp_upload_check(). Left out: a PDF or a picture.
 */
function sxp_file_send( $kept, $folder, $name, $kinds = null ) {
	$plain = $kept ? sxp_file_open( $kept, $folder ) : null;
	// Only the kinds the forms take are ever sent back, whatever the record says.
	if ( null === $plain || ! in_array( $kept['type'], array_values( is_array( $kinds ) ? $kinds : sxp_file_kinds() ), true ) ) {
		wp_die( 'This file is no longer on the site.', '', array( 'response' => 404 ) );
	}
	// A PDF or a picture opens in the browser. Anything else (a Word document) is saved to the device.
	$shows = in_array( $kept['type'], array( 'application/pdf', 'image/jpeg', 'image/png' ), true );
	nocache_headers();
	header( 'Content-Type: ' . $kept['type'] );
	header( 'Content-Length: ' . strlen( $plain ) );
	header( 'Content-Disposition: ' . ( $shows ? 'inline' : 'attachment' ) . '; filename="' . preg_replace( '/[^a-z0-9-]/', '', $name ) . '.' . preg_replace( '/[^a-z]/', '', (string) $kept['ext'] ) . '"' );
	header( 'X-Content-Type-Options: nosniff' );
	header( 'X-Robots-Tag: noindex' );
	echo $plain; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- the file itself, sent as a file.
	exit;
}
