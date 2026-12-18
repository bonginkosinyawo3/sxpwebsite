<?php
/**
 * Reads every sample Proof of Payment in proofs/ with the site's own PDF reader and checks what the
 * first look for staff makes of it: fine, "check this one first" (and what is missing) or "check by eye".
 * Also checks the ways an amount, an account number and a reference may be written in a proof's text.
 *
 *   php site/tests/proof-cases.php            exit 0 when everything is as expected
 *
 * The samples are made by proofs/make.py. Every detail in them is made up.
 */

define( 'ABSPATH', '/' );
$plugin = dirname( __DIR__ ) . '/wp-content/plugins/sciencexperts/inc/';
require $plugin . 'pdf-text.php';
require $plugin . 'proof-check.php';

// What the two files ask of the rest of the plugin, as it stands on a site with its bank details filled in.
function sxp_fee_rand() {
	return 125;
}
function sxp_setting( $name ) {
	return 'account_number' === $name ? '1234567890' : '';
}
function sxp_code_looks_right( $code ) {
	return is_string( $code ) && 1 === preg_match( '/^(?:REG|SXP)-[1-9][0-9]{3,4}$/', $code );
}
function add_filter() {}
function add_action() {}

$failed = array();
$checks = 0;
$expect = function ( $ok, $what ) use ( &$failed, &$checks ) {
	++$checks;
	if ( ! $ok ) {
		$failed[] = $what;
	}
};

// ----- the samples: file => array( flag, missing ) -----
$samples = array(
	// written in many dialects, all with the fee, our account number and the reference
	'plain.pdf'          => array( 'fine', array() ),
	'packed.pdf'         => array( 'fine', array() ),
	'ttf.pdf'            => array( 'fine', array() ),
	'chrome.pdf'         => array( 'fine', array() ),
	'libreoffice.pdf'    => array( 'fine', array() ),
	'object-stream.pdf'  => array( 'fine', array() ),
	'letters.pdf'        => array( 'fine', array() ),
	'kerned.pdf'         => array( 'fine', array() ),
	'wide.pdf'           => array( 'fine', array() ),
	'named.pdf'          => array( 'fine', array() ),
	'form.pdf'           => array( 'fine', array() ),
	'inline-picture.pdf' => array( 'fine', array() ),
	'saved-twice.pdf'    => array( 'fine', array() ),
	// the same details written another way
	'spaced.pdf'         => array( 'fine', array() ),
	'zar.pdf'            => array( 'fine', array() ),
	'bare-amount.pdf'    => array( 'fine', array() ),
	// something is not there
	'wrong-amount.pdf'   => array( 'first', array( 'amount' ) ),
	'thousand.pdf'       => array( 'first', array( 'amount' ) ),
	'cents.pdf'          => array( 'first', array( 'amount' ) ),
	'other-account.pdf'  => array( 'first', array( 'account' ) ),
	'no-reference.pdf'   => array( 'first', array( 'reference' ) ),
	// cannot be read
	'picture-only.pdf'   => array( 'eye', array() ),
	'locked-old.pdf'     => array( 'eye', array() ),
	'locked-new.pdf'     => array( 'eye', array() ),
	'wide-untold.pdf'    => array( 'eye', array() ),
	'own-order.pdf'      => array( 'eye', array() ),
	'too-much.pdf'       => array( 'eye', array() ),
	'cut.pdf'            => array( 'eye', array() ),
	'noise.pdf'          => array( 'eye', array() ),
	'not-a-pdf.pdf'      => array( 'eye', array() ),
	'photo.jpg'          => array( 'eye', array() ),
	'screenshot.png'     => array( 'eye', array() ),
);
// The sample PDFs were made on 17 Dec, with a reference in the first format (SXP-). One of those stays good.
$record  = array( 'code' => 'SXP-1042', 'status' => 'proof_uploaded' );
$seen    = array();
foreach ( $samples as $file => $want ) {
	$path   = __DIR__ . '/proofs/' . $file;
	$seen[] = $file;
	if ( ! is_file( $path ) ) {
		$expect( false, "$file is not in proofs/" );
		continue;
	}
	$start = microtime( true );
	$room  = memory_get_usage();
	if ( function_exists( 'memory_reset_peak_usage' ) ) {
		memory_reset_peak_usage();
	}
	$look  = sxp_proof_look( array( 'tmp' => $path, 'ext' => strtolower( pathinfo( $file, PATHINFO_EXTENSION ) ) ), $record );
	$took  = microtime( true ) - $start;
	sort( $look['missing'] );
	$expect( $look['flag'] === $want[0] && $look['missing'] === $want[1], "$file: wanted {$want[0]} " . json_encode( $want[1] ) . ", got {$look['flag']} " . json_encode( $look['missing'] ) );
	$expect( 'fine' !== $want[0] || array( 'account', 'amount', 'reference' ) === ( function ( $found ) { sort( $found ); return $found; } )( $look['found'] ), "$file: not all three were found: " . json_encode( $look['found'] ) );
	$expect( $took < 2.0, "$file took " . round( $took, 2 ) . ' seconds' );
	// however much a file would unpack to, reading it never takes much room
	$used = ( memory_get_peak_usage() - $room ) / 1048576;
	$expect( ! function_exists( 'memory_reset_peak_usage' ) || $used < 24, "$file took " . round( $used ) . ' MB of memory' );
	$expect( ( 'pdf' === pathinfo( $file, PATHINFO_EXTENSION ) ? 'pdf' : 'picture' ) === $look['kind'], "$file: kind {$look['kind']}" );
}
// every sample in the folder is in the list above
foreach ( glob( __DIR__ . '/proofs/*.{pdf,jpg,png}', GLOB_BRACE ) as $path ) {
	$expect( in_array( basename( $path ), $seen, true ), basename( $path ) . ' is in proofs/ and not in the list' );
}

// A registration with no reference of its own (a claim from "Yes, I have registered"): only the other two are looked for.
$look = sxp_proof_look( array( 'tmp' => __DIR__ . '/proofs/no-reference.pdf', 'ext' => 'pdf' ), array( 'code' => '', 'status' => 'proof_uploaded' ) );
$expect( 'fine' === $look['flag'] && array( 'amount', 'account' ) === $look['found'] && '' === $look['code'], 'no reference to look for: ' . json_encode( $look ) );

// ----- an amount, written the ways banks write it -----
$amounts = array(
	'Amount: R125.00'                  => true,
	'Amount R 125.00'                  => true,
	'Amount R125,00'                   => true,
	'R125'                             => true,
	'ZAR 125.00'                       => true,
	'ZAR125'                           => true,
	'Amount 125.00'                    => true,
	'Amount: 125,00 ZAR'               => true,
	'Paid R125.00 on 2026-12-17'       => true,
	'2026-12-17 125.00'                => true,
	'Amount:R125.00Reference:REG-1042' => true,
	'-R125.00'                         => true,
	'R125.50'                          => false,
	'R125.5'                           => false,
	'R1 125.00'                        => false,
	'R1,125.00'                        => false,
	'R125 000.00'                      => false,
	'R125,000.00'                      => false,
	'R1250.00'                         => false,
	'R12.50'                           => false,
	'R100.00'                          => false,
	'Account 125'                      => false,
	'125 Main Road'                    => false,
	'REG-1250'                         => false,
	'Ref 9125.00'                      => false,
	'0125.001'                         => false,
	'Branch 250655'                    => false,
	''                                 => false,
);
foreach ( $amounts as $text => $want ) {
	$has = sxp_text_has( (string) $text, 125, '', '' );
	$expect( ( $has['amount'] ?? null ) === $want, 'amount in "' . $text . '": wanted ' . json_encode( $want ) . ', got ' . json_encode( $has['amount'] ?? null ) );
}
// a small move along the line inside the amount (Chromium writes these), and every letter placed by itself
$expect( true === sxp_text_has( "Amount\x1fR1\x1f25.00", 125, '', '' )['amount'], 'a move inside the amount' );
$expect( true === sxp_text_has( "R\x1f1\x1f2\x1f5\x1f.\x1f0\x1f0\x1f \x1fo\x1fn", 125, '', '' )['amount'], 'letters placed one by one' );
$expect( false === sxp_text_has( "Amount\x1fR1\x1f125.00", 125, '', '' )['amount'], 'a move inside another amount' );

// ----- our account number and the reference -----
$accounts = array(
	'Account number: 1234567890'    => true,
	'Acc 12 3456 7890'              => true,
	'Acc 1234-5678-90'              => true,
	"Account\x1f12345\x1f67890"     => true,
	'Account number: 1234567891'    => false,
	'Account number: ******7890'    => false,
	'Account number: 123456789'     => false,
);
foreach ( $accounts as $text => $want ) {
	$expect( sxp_text_has( (string) $text, 0, '1234567890', '' ) === array( 'account' => $want ), 'account in "' . $text . '"' );
}
$references = array(
	'Reference: REG-1042'       => true,
	'Ref reg-1042'              => true,
	'Ref REG1042'               => true,
	'Ref REG 1042 Thabo'        => true,
	"Ref\x1fR\x1fE\x1fG\x1f-\x1f1\x1f0\x1f4\x1f2" => true,
	'Ref REG-1043'              => false,
	'Ref REG-104'               => false,
	'Ref Thabo Mokoena'         => false,
);
foreach ( $references as $text => $want ) {
	$expect( sxp_text_has( (string) $text, 0, '', 'REG-1042' ) === array( 'reference' => $want ), 'reference in "' . $text . '"' );
}
// nothing to look for: nothing is looked for (the fee is not known, our account number is not filled in yet)
$expect( array() === sxp_text_has( 'R125.00 1234567890 REG-1042', 0, '', '' ), 'nothing to look for' );
$expect( array( 'amount' => true ) === sxp_text_has( 'R125.00 1234567890', 125, '12345', '' ), 'an account number too short to look for is left out' );

// ----- the words staff read -----
$stored = function ( $look ) {
	return array( 'status' => 'proof_uploaded', 'proof_check' => json_encode( $look ) );
};
$base   = array( 'kind' => 'pdf', 'fee' => 'R125', 'code' => 'REG-1042' );
$words  = array(
	'The PDF shows R125, our account number and the reference REG-1042.' => array( 'flag' => 'fine', 'found' => array( 'amount', 'account', 'reference' ), 'missing' => array() ),
	'The PDF shows R125 and our account number.' => array( 'flag' => 'fine', 'found' => array( 'amount', 'account' ), 'missing' => array() ),
	'Check this one first. The PDF does not show the reference REG-1042. It does show R125 and our account number.' => array( 'flag' => 'first', 'found' => array( 'amount', 'account' ), 'missing' => array( 'reference' ) ),
	'Check this one first. The PDF does not show R125, our account number and the reference REG-1042.' => array( 'flag' => 'first', 'found' => array(), 'missing' => array( 'amount', 'account', 'reference' ) ),
	'Check by eye. The site could not read the text in this PDF.' => array( 'flag' => 'eye', 'found' => array(), 'missing' => array() ),
	'Check by eye. The site cannot read a photo or a screenshot.' => array( 'flag' => 'eye', 'kind' => 'picture', 'found' => array(), 'missing' => array() ),
);
foreach ( $words as $want => $look ) {
	$got = sxp_proof_look_words( $stored( $look + $base ) );
	$expect( $got === $want, "words: wanted \"$want\", got \"$got\"" );
}
$expect( '' === sxp_proof_look_words( array( 'status' => 'proof_uploaded', 'proof_check' => '' ) ), 'no look, no words' );
$expect( '' === sxp_proof_look_words( array( 'status' => 'proof_uploaded', 'proof_check' => '{"flag":"first"}' ) ), 'a damaged note gives no words' );
$first = $stored( array( 'flag' => 'first', 'found' => array( 'amount' ), 'missing' => array( 'reference' ) ) + $base );
$expect( 'first' === sxp_proof_mark( $first ) && '' === sxp_proof_mark( array( 'status' => 'confirmed' ) + $first ), 'the mark goes once staff have confirmed' );
$expect( '' === sxp_proof_mark( $stored( array( 'flag' => 'fine', 'found' => array( 'amount' ), 'missing' => array() ) + $base ) ), 'nothing missing, no mark' );
$expect( 'First look at the proof: check this one first. The PDF does not show the reference REG-1042. It does show R125.' === sxp_proof_check_line( $first ), 'the line in the email to staff: ' . sxp_proof_check_line( $first ) );

echo json_encode(
	array(
		'checks' => $checks,
		'errors' => $failed,
	),
	JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES
) . "\n";
exit( $failed ? 1 : 0 );
