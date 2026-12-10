<?php
/**
 * Files that people send with a form and that only staff may open: a Proof of Payment, and the documents
 * that come with a tutor application.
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
 * 'sxp-applications' for tutor applications, 'sxp-proofs' for Proof of Payment files.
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
	$key = sxp_file_key();
	// phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- a file PHP just received, read from this server's own disk.
	$plain = is_array( $checked ) ? file_get_contents( $checked['tmp'] ) : false;
	if ( '' === $key || false === $plain || '' === $plain ) {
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
 * person is a signed-in administrator who followed the record's own link.
 *
 * @param array|null $kept   From a record.
 * @param string     $folder See sxp_file_dir().
 * @param string     $name   The name the file is given on the way out, without its ending.
 */
function sxp_file_send( $kept, $folder, $name ) {
	$plain = $kept ? sxp_file_open( $kept, $folder ) : null;
	// Only the kinds the forms take are ever sent back, whatever the record says.
	if ( null === $plain || ! in_array( $kept['type'], array( 'application/pdf', 'image/jpeg', 'image/png' ), true ) ) {
		wp_die( 'This file is no longer on the site.', '', array( 'response' => 404 ) );
	}
	nocache_headers();
	header( 'Content-Type: ' . $kept['type'] );
	header( 'Content-Length: ' . strlen( $plain ) );
	header( 'Content-Disposition: inline; filename="' . preg_replace( '/[^a-z0-9-]/', '', $name ) . '.' . preg_replace( '/[^a-z]/', '', (string) $kept['ext'] ) . '"' );
	header( 'X-Content-Type-Options: nosniff' );
	header( 'X-Robots-Tag: noindex' );
	echo $plain; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- the file itself, sent as a file.
	exit;
}
