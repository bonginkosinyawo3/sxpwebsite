<?php
/**
 * A first look at a Proof of Payment, for staff only (owner, 17 Dec).
 *
 * When a PDF comes in with a registration, the site reads its text (pdf-text.php: here on the site, nothing
 * is sent anywhere) and looks for three things: the fee, our account number and the registration's payment
 * reference. When one of them is not there, the registration is marked "Check This One First" in WP Admin.
 * A photo or a screenshot cannot be read, and neither can a scanned or locked PDF: those are marked
 * "Check by Eye".
 *
 * This is a help with the order of the work and nothing more. Anyone can type the right words into a PDF,
 * so staff still confirm every EFT against the bank statement before choosing "Confirmed by Staff".
 * The family is never shown any of this, and no file is ever refused because of it.
 */

defined( 'ABSPATH' ) || exit;

/**
 * Is an amount of money in the text: the whole number of rand, with ",00" or ".00" or with R or ZAR before it?
 * "R125", "R 125.00", "ZAR 125,00" and "125.00" are R125. "R1 125.00", "R125.50" and a bare "125" are not.
 * (The end of a date or a time, as in "2026-12-17 125.00", is not the thousands of an amount.)
 */
function sxp_text_has_amount( $text, $rand ) {
	if ( $rand < 1 || ! preg_match_all( '/(?<![0-9])(?<![0-9][.,])((?<![0-9][-\/:])[0-9]{1,3}(?:[ ,][0-9]{3})+|[0-9]+)(?:[.,]([0-9]{2}))?(?![0-9]|[.,][0-9])/', $text, $numbers, PREG_SET_ORDER | PREG_OFFSET_CAPTURE ) ) {
		return false;
	}
	foreach ( $numbers as $number ) {
		$cents = isset( $number[2] ) ? $number[2][0] : '';
		if ( (int) preg_replace( '/\D/', '', $number[1][0] ) !== $rand || ( '' !== $cents && '00' !== $cents ) ) {
			continue;
		}
		$before = substr( $text, max( 0, $number[0][1] - 4 ), min( 4, $number[0][1] ) );
		if ( '' !== $cents || preg_match( '/(?:R|ZAR) ?$/', $before ) ) {
			return true;
		}
	}
	return false;
}

/**
 * Looks in a PDF's text for the fee, our account number and a payment reference.
 *
 * Banks lay their proofs out in many ways, so the looking is forgiving: spaces, dashes and capitals in an
 * account number or a reference do not count, and the amount may be written in any of the usual ways.
 *
 * @param string $text    From sxp_pdf_text().
 * @param int    $rand    The fee in rand. 0 leaves it out.
 * @param string $account Our account number. Fewer than six digits leaves it out.
 * @param string $code    The payment reference, such as REG-1042. Empty leaves it out.
 * @return array What was looked for => whether it is there: 'amount', 'account', 'reference'.
 */
function sxp_text_has( $text, $rand, $account, $code ) {
	$text = str_replace( "\xC2\xA0", ' ', $text );
	$has  = array();
	if ( $rand > 0 ) {
		// Read three ways: a gap wherever the drawing moved along a line, no gap there, and no gaps at all.
		$ways          = sxp_pdf_text_ways( $text );
		$ways[]        = str_replace( ' ', '', $ways[1] );
		$has['amount'] = false;
		foreach ( $ways as $way ) {
			$has['amount'] = $has['amount'] || sxp_text_has_amount( $way, $rand );
		}
	}
	$digits = preg_replace( '/\D/', '', (string) $account );
	if ( strlen( $digits ) >= 6 ) {
		$has['account'] = false !== strpos( preg_replace( '/\D/', '', $text ), $digits );
	}
	$plain = strtoupper( preg_replace( '/[^A-Za-z0-9]/', '', (string) $code ) );
	if ( '' !== $plain ) {
		$has['reference'] = false !== strpos( strtoupper( preg_replace( '/[^A-Za-z0-9]/', '', $text ) ), $plain );
	}
	return $has;
}

/**
 * Looks at one Proof of Payment before it is locked away.
 *
 * @param array $checked From sxp_proof_check(): the file as it was sent.
 * @param array $record  The registration it came with. Its reference is looked for when it has one: a claim
 *                       from the "Yes, I have registered" step has none, because no reference was shown there.
 * @return array 'flag' is 'first' (check this one first), 'eye' (check by eye) or 'fine'; 'kind' is pdf or picture;
 *               'found' and 'missing' list amount, account and reference; 'fee' and 'code' are what was looked for.
 */
function sxp_proof_look( $checked, $record ) {
	// the fee this registration was made at, which is the amount its proof should show
	$rand = sxp_registration_fee_rand( $record );
	$code = sxp_code_looks_right( $record['code'] ?? '' ) ? $record['code'] : '';
	$look = array(
		'flag'    => 'eye',
		'kind'    => 'pdf' === ( $checked['ext'] ?? '' ) ? 'pdf' : 'picture',
		'found'   => array(),
		'missing' => array(),
		'fee'     => $rand ? 'R' . $rand : '',
		'code'    => $code,
	);
	$text = 'pdf' === $look['kind'] ? sxp_pdf_text( $checked['tmp'] ?? '' ) : null;
	if ( null === $text ) {
		return $look;
	}
	foreach ( sxp_text_has( $text, $rand, sxp_setting( 'account_number' ), $code ) as $what => $there ) {
		$look[ $there ? 'found' : 'missing' ][] = $what;
	}
	$look['flag'] = $look['missing'] ? 'first' : 'fine';
	return $look;
}

/**
 * What the first look at a registration's newest Proof of Payment found, or null when none was taken.
 */
function sxp_proof_looked( $record ) {
	$look = json_decode( (string) ( $record['proof_check'] ?? '' ), true );
	return ( is_array( $look ) && isset( $look['flag'], $look['found'], $look['missing'] ) && is_array( $look['found'] ) && is_array( $look['missing'] ) ) ? $look : null;
}

/**
 * The mark a registration carries in the list: 'first', 'eye' or ''.
 * Only while its proof is waiting to be checked: once staff have confirmed the payment the mark is gone.
 */
function sxp_proof_mark( $record ) {
	$look = 'proof_uploaded' === $record['status'] ? sxp_proof_looked( $record ) : null;
	return ( $look && in_array( $look['flag'], array( 'first', 'eye' ), true ) ) ? $look['flag'] : '';
}

/**
 * The marks as staff read them.
 */
function sxp_proof_marks() {
	return array(
		'first' => 'Check This One First',
		'eye'   => 'Check by Eye',
	);
}

/**
 * A list in words: "R125, our account number and the reference REG-1042".
 */
function sxp_words_list( $items ) {
	$items = array_values( $items );
	$last  = array_pop( $items );
	return $items ? implode( ', ', $items ) . ' and ' . $last : (string) $last;
}

/**
 * What the first look found, in a sentence or two for staff. Empty when no look was taken.
 */
function sxp_proof_look_words( $record ) {
	$look = sxp_proof_looked( $record );
	if ( ! $look ) {
		return '';
	}
	if ( 'eye' === $look['flag'] ) {
		return 'Check by eye. ' . ( 'pdf' === ( $look['kind'] ?? '' ) ? 'The site could not read the text in this PDF.' : 'The site cannot read a photo or a screenshot.' );
	}
	$names = array(
		'amount'    => (string) ( $look['fee'] ?? '' ),
		'account'   => 'our account number',
		'reference' => 'the reference ' . ( $look['code'] ?? '' ),
	);
	$words = function ( $list ) use ( $names ) {
		return sxp_words_list( array_values( array_intersect_key( $names, array_flip( $list ) ) ) );
	};
	if ( 'first' === $look['flag'] ) {
		return 'Check this one first. The PDF does not show ' . $words( $look['missing'] ) . '.' . ( $look['found'] ? ' It does show ' . $words( $look['found'] ) . '.' : '' );
	}
	return 'The PDF shows ' . $words( $look['found'] ) . '.';
}

/**
 * The same, as one line of the email that tells staff about a registration.
 */
function sxp_proof_check_line( $record ) {
	$words = sxp_proof_look_words( $record );
	return '' !== $words ? 'First look at the proof: ' . lcfirst( $words ) : '';
}

// ---------- In the list of registrations ----------

/**
 * The registrations whose proof is waiting to be checked and carries a mark, newest first.
 *
 * @param string $mark 'first' or 'eye'.
 * @return int[] Their numbers, 200 at most.
 */
function sxp_registrations_marked( $mark ) {
	return array_map(
		'intval',
		get_posts(
			array(
				'post_type'        => 'sxp_registration',
				'post_status'      => 'private',
				'meta_query'       => sxp_proof_mark_query( $mark ), // phpcs:ignore WordPress.DB.SlowDBQuery -- a small list, by two exact values.
				'posts_per_page'   => 200,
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
 * How the list is narrowed to one mark.
 */
function sxp_proof_mark_query( $mark ) {
	return array(
		array(
			'key'   => '_sxp_status',
			'value' => 'proof_uploaded',
		),
		array(
			'key'   => '_sxp_proof_flag',
			'value' => $mark,
		),
	);
}

/**
 * The links above the list of registrations: one for each mark that some registration carries.
 * Staff press "Check This One First" to see only those.
 */
function sxp_registration_views( $views ) {
	// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- only chooses which registrations are listed.
	$shown = isset( $_GET['sxp_mark'] ) ? sanitize_key( wp_unslash( $_GET['sxp_mark'] ) ) : '';
	foreach ( sxp_proof_marks() as $mark => $label ) {
		$count = count( sxp_registrations_marked( $mark ) );
		if ( $count ) {
			$views[ 'sxp_' . $mark ] = '<a href="' . esc_url( admin_url( 'edit.php?post_type=sxp_registration&sxp_mark=' . $mark ) ) . '"' . ( $shown === $mark ? ' class="current" aria-current="page"' : '' ) . '>' . esc_html( $label ) . ' <span class="count">(' . (int) $count . ')</span></a>';
		}
	}
	// Registered, the fee in, and no package paid for on the website (22 Dec; inc/nudges.php).
	$none = function_exists( 'sxp_registrations_without_package' ) ? count( sxp_registrations_without_package() ) : 0;
	if ( $none ) {
		$views['sxp_no_package'] = '<a href="' . esc_url( admin_url( 'edit.php?post_type=sxp_registration&sxp_mark=no_package' ) ) . '"' . ( 'no_package' === $shown ? ' class="current" aria-current="page"' : '' ) . '>No Package Yet <span class="count">(' . (int) $none . ')</span></a>';
	}
	return $views;
}
add_filter( 'views_edit-sxp_registration', 'sxp_registration_views' );

add_action(
	'pre_get_posts',
	function ( $query ) {
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- only chooses which registrations are listed.
		$mark = isset( $_GET['sxp_mark'] ) ? sanitize_key( wp_unslash( $_GET['sxp_mark'] ) ) : '';
		if ( is_admin() && $query->is_main_query() && 'sxp_registration' === $query->get( 'post_type' ) && isset( sxp_proof_marks()[ $mark ] ) ) {
			$query->set( 'meta_query', sxp_proof_mark_query( $mark ) );
		}
		// Home's row "Proofs Of Payment To Check" leads here: every registration with a proof that waits.
		if ( is_admin() && $query->is_main_query() && 'sxp_registration' === $query->get( 'post_type' ) && 'to_check' === $mark ) {
			$query->set(
				'meta_query',
				array(
					array(
						'key'   => '_sxp_status',
						'value' => 'proof_uploaded',
					),
				)
			);
		}
		if ( is_admin() && $query->is_main_query() && 'sxp_registration' === $query->get( 'post_type' ) && 'no_package' === $mark && function_exists( 'sxp_registrations_without_package' ) ) {
			$ids = sxp_registrations_without_package();
			$query->set( 'post__in', $ids ? $ids : array( 0 ) );
		}
	}
);

/**
 * The mark as it is printed under "Registration Fee" in the list. Empty when the registration carries none.
 */
function sxp_proof_mark_html( $record ) {
	$mark = sxp_proof_mark( $record );
	if ( '' === $mark ) {
		return '';
	}
	$words = sxp_proof_look_words( $record );
	// The first sentence says what the label says already.
	$rest = trim( (string) substr( $words, (int) strpos( $words, '. ' ) + 2 ) );
	return '<br><strong' . ( 'first' === $mark ? ' style="color:#b32d2e"' : '' ) . '>' . esc_html( sxp_proof_marks()[ $mark ] ) . '</strong><br>' . esc_html( $rest );
}
