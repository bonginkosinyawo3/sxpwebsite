<?php
/**
 * The tutor agreement (owner, 23 Dec): "for the signing, add a functionality to draw signature or add a signature
 * from their device and then a text box to put in their initials, so that when you download the signed and
 * initialed agreement the initials are on the bottom of every page, and details filled and the signature in the
 * right places, same for signature of a witness", with the owner's contract (a Word file) and the Important
 * Policies for Tutors (a PDF) that goes out with it.
 *
 * How it works:
 *  - A director uploads the contract as a Word file under Registrations, Settings. The site reads it once
 *    (sxp_agreement_read()) into a list of blocks: paragraphs with their bold words and numbers, the lines that
 *    have a blank, the lines to sign on, the table of Annexure A. Each blank and each line to sign on is named by
 *    the words beside it ("Full Name:", "Tutor", "Witness"). The file itself is kept locked, and so is the
 *    policies PDF. Neither is ever in the Media Library, whose files anyone with the address can open: the
 *    contract holds the pay rates.
 *  - An approved applicant reads the agreement on their page, fills in what it asks, signs (a drawing, or a
 *    picture from their device), types their initials, and has a witness sign. What is kept is locked: the ID
 *    number, the banking details and each signature.
 *  - A director countersigns for the company (inc/agreement-sign.php).
 *  - The signed copy is a PDF the browser draws (the theme's assets/js/agreement-pdf.js) from what this file hands
 *    over (sxp_agreement_pdf_data()): to the tutor it belongs to and to the directors, nobody else.
 *
 * A version of the agreement is never changed once read: a tutor's signed copy shows the words they signed, also
 * after a newer contract is uploaded.
 */

defined( 'ABSPATH' ) || exit;

/**
 * The folder the contract, the policies and the signatures are locked in.
 */
function sxp_agreement_folder() {
	return 'sxp-agreement';
}

/**
 * The kind of file the contract is: a Word document.
 */
function sxp_agreement_kinds() {
	return array( 'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' );
}

// ---------- Reading the Word file ----------

/**
 * One file from inside a Word document (which is a zip), or '' when it is not there or is too big to be one.
 */
function sxp_agreement_unzip( $path, $inside, $most = 4194304 ) {
	if ( class_exists( 'ZipArchive' ) ) {
		$zip = new ZipArchive();
		if ( true !== $zip->open( $path ) ) {
			return '';
		}
		$stat = $zip->statName( $inside );
		$text = ( is_array( $stat ) && (int) $stat['size'] > 0 && (int) $stat['size'] <= $most ) ? $zip->getFromName( $inside ) : '';
		$zip->close();
		return is_string( $text ) ? $text : '';
	}
	// WordPress carries its own unzipper for servers without ZipArchive.
	if ( ! class_exists( 'PclZip' ) && defined( 'ABSPATH' ) && is_file( ABSPATH . 'wp-admin/includes/class-pclzip.php' ) ) {
		require_once ABSPATH . 'wp-admin/includes/class-pclzip.php';
	}
	if ( ! class_exists( 'PclZip' ) ) {
		return '';
	}
	$zip  = new PclZip( $path );
	$list = $zip->extract( PCLZIP_OPT_BY_NAME, $inside, PCLZIP_OPT_EXTRACT_AS_STRING );
	$one  = is_array( $list ) && isset( $list[0]['content'], $list[0]['size'] ) && (int) $list[0]['size'] <= $most ? $list[0]['content'] : '';
	return is_string( $one ) ? $one : '';
}

/**
 * The words of one paragraph of a Word document, as runs: array( text, 1 when bold else 0 ). A tab is "\t".
 * Also what the runs say about the paragraph as a whole: its largest letter size in half points (0 when none is
 * given), whether it is underlined, and whether it asks for a new page.
 *
 * @return array runs, size, underlined, breaks
 */
function sxp_agreement_runs( $paragraph, $xpath ) {
	$runs  = array();
	$size  = 0;
	$lined = false;
	$break = false;
	foreach ( $xpath->query( './/w:r', $paragraph ) as $run ) {
		$bold = 0;
		foreach ( $xpath->query( './w:rPr/w:b', $run ) as $b ) {
			$bold = in_array( $b->getAttribute( 'w:val' ), array( '0', 'false', 'off' ), true ) ? 0 : 1;
		}
		foreach ( $xpath->query( './w:rPr/w:sz', $run ) as $sz ) {
			$size = max( $size, (int) $sz->getAttribute( 'w:val' ) );
		}
		foreach ( $xpath->query( './w:rPr/w:u', $run ) as $u ) {
			$lined = $lined || 'none' !== $u->getAttribute( 'w:val' );
		}
		$text = '';
		foreach ( $run->childNodes as $piece ) {
			if ( 't' === $piece->localName ) {
				$text .= $piece->textContent;
			} elseif ( 'tab' === $piece->localName ) {
				$text .= "\t";
			} elseif ( 'noBreakHyphen' === $piece->localName ) {
				$text .= '-';
			} elseif ( 'br' === $piece->localName ) {
				if ( 'page' === $piece->getAttribute( 'w:type' ) ) {
					$break = true;
				} else {
					$text .= ' ';
				}
			}
		}
		if ( '' === $text ) {
			continue;
		}
		$last = count( $runs ) - 1;
		if ( $last >= 0 && $runs[ $last ][1] === $bold ) {
			$runs[ $last ][0] .= $text;
		} else {
			$runs[] = array( $text, $bold );
		}
	}
	return array(
		'runs'       => $runs,
		'size'       => $size,
		'underlined' => $lined,
		'breaks'     => $break,
	);
}

/**
 * The runs of a paragraph as plain text.
 */
function sxp_agreement_plain( $runs ) {
	$text = '';
	foreach ( $runs as $run ) {
		$text .= $run[0];
	}
	return $text;
}

/**
 * The name of a blank, from the words that stand before it on its line. '' when the words say nothing we know.
 * A date's parts are named place, day, month and year; the caller puts the party before them.
 */
function sxp_agreement_blank_name( $before ) {
	$before = strtolower( trim( preg_replace( '/\s+/', ' ', (string) $before ) ) );
	$rules  = array(
		'/signed at$/'                              => 'place',
		'/on this$/'                                => 'day',
		'/day of$/'                                 => 'month',
		'/(^|\s)20$/'                               => 'year',
		'/(full )?names?:?$/'                       => 'name',
		'/(id|identity|passport)( no\.?| number)?:?$/' => 'idno',
		'/date:?$/'                                 => 'date',
	);
	foreach ( $rules as $rule => $name ) {
		if ( 1 === preg_match( $rule, $before ) ) {
			return $name;
		}
	}
	return '';
}

/**
 * Who signs on a line, from the words under it: tutor, company, witness, or '' when the words name nobody we know.
 */
function sxp_agreement_signer( $label ) {
	$label = strtolower( (string) $label );
	if ( false !== strpos( $label, 'witness' ) ) {
		return 'witness';
	}
	if ( 1 === preg_match( '/on behalf|company|sciencexperts|director|management/', $label ) ) {
		return 'company';
	}
	if ( 1 === preg_match( '/\btutor\b|contractor|subject advisor/', $label ) ) {
		return 'tutor';
	}
	return '';
}

/**
 * What goes in an empty cell of the agreement's table, from the label beside it. '' when it stays empty.
 */
function sxp_agreement_cell_name( $label ) {
	$label = strtolower( (string) $label );
	$rules = array(
		'/email.*tutor|tutor.*email/' => 'email',
		'/bank/'                      => 'banking',
		'/subject/'                   => 'subjects',
		'/grade/'                     => 'grades',
		'/\bid\b|identity|passport/'  => 'idno',
		'/full names?|^tutor\b|^name/' => 'name',
	);
	foreach ( $rules as $rule => $name ) {
		if ( 1 === preg_match( $rule, $label ) ) {
			return $name;
		}
	}
	return '';
}

/**
 * Reads the contract, a Word file, into the blocks the agreement is drawn from.
 *
 * The blocks (the theme's assets/js/agreement-pdf.js draws the same list as a PDF):
 *   p   a paragraph: runs, and when they differ from plain text: a 'c' (centred), pt (letter size), l (indent in
 *       points), h and n (a number hanging before the text, such as 1.1 or (a)), nb (0 when the number is not
 *       bold), u (underlined), sa (the space after it), sb (the space before it)
 *   f   a line with blanks: parts, each a text or array( 'b' => the blank's name )
 *   s   a line to sign on: who (tutor, tutor_witness, company, company_witness, other) and its label
 *   s2  two lines to sign on side by side: cols, each who, label and, when a date is asked under it, date
 *   t   a table of two columns: rows of label and text, or array( 'b' => name ) for a cell to fill in
 *   br  a new page        gap  an empty line
 *
 * @param string $path The Word file.
 * @return array|WP_Error blocks, and found: the names of the blanks and of the lines to sign on that were found.
 */
function sxp_agreement_read( $path ) {
	$sorry = new WP_Error( 'sxp_agreement_file', 'This file could not be read as a Word document. Save the agreement as a Word file (.docx) and try again.' );
	$xml   = sxp_agreement_unzip( $path, 'word/document.xml' );
	if ( '' === $xml || ! class_exists( 'DOMDocument' ) ) {
		return $sorry;
	}
	$dom = new DOMDocument();
	// No file or address named inside the document is ever opened.
	if ( ! @$dom->loadXML( $xml, LIBXML_NONET | LIBXML_COMPACT ) ) { // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged -- a file that is not XML is answered below.
		return $sorry;
	}
	$xpath = new DOMXPath( $dom );
	$xpath->registerNamespace( 'w', 'http://schemas.openxmlformats.org/wordprocessingml/2006/main' );
	$body = $xpath->query( '/w:document/w:body' )->item( 0 );
	if ( ! $body ) {
		return $sorry;
	}
	// The letter size plain text has in this document, in half points: its paragraphs are drawn at our own size,
	// and a heading as much bigger as the document has it.
	$plain_size = 22;
	$styles     = sxp_agreement_unzip( $path, 'word/styles.xml' );
	if ( '' !== $styles && 1 === preg_match( '/<w:rPrDefault>.*?<w:sz w:val="(\d+)"/s', $styles, $found ) ) {
		$plain_size = max( 16, min( 28, (int) $found[1] ) );
	}

	// First every paragraph and table as it stands, in order.
	$read = array();
	foreach ( $body->childNodes as $node ) {
		if ( 'tbl' === $node->localName ) {
			$rows = array();
			foreach ( $xpath->query( './w:tr', $node ) as $tr ) {
				$cells = array();
				foreach ( $xpath->query( './w:tc', $tr ) as $tc ) {
					$lines = array();
					foreach ( $xpath->query( './/w:p', $tc ) as $p ) {
						$lines[] = trim( preg_replace( '/\s+/', ' ', sxp_agreement_plain( sxp_agreement_runs( $p, $xpath )['runs'] ) ) );
					}
					$cells[] = trim( implode( ' ', array_filter( $lines, 'strlen' ) ) );
				}
				if ( $cells ) {
					$rows[] = $cells;
				}
			}
			$read[] = array(
				'table' => $rows,
			);
			continue;
		}
		if ( 'p' !== $node->localName ) {
			continue;
		}
		$got  = sxp_agreement_runs( $node, $xpath );
		$one  = array(
			'runs'   => $got['runs'],
			'text'   => sxp_agreement_plain( $got['runs'] ),
			'size'   => $got['size'],
			'u'      => $got['underlined'],
			'centre' => false,
			'left'   => 0,
			'hang'   => 0,
			'after'  => null,
			'break'  => $got['breaks'] || $xpath->query( './w:pPr/w:pageBreakBefore', $node )->length > 0,
		);
		foreach ( $xpath->query( './w:pPr/w:jc', $node ) as $jc ) {
			$one['centre'] = 'center' === $jc->getAttribute( 'w:val' );
		}
		foreach ( $xpath->query( './w:pPr/w:ind', $node ) as $ind ) {
			$one['left'] = (int) $ind->getAttribute( 'w:left' ) + (int) $ind->getAttribute( 'w:start' );
			$one['hang'] = (int) $ind->getAttribute( 'w:hanging' );
		}
		foreach ( $xpath->query( './w:pPr/w:spacing', $node ) as $spacing ) {
			if ( '' !== $spacing->getAttribute( 'w:after' ) ) {
				$one['after'] = (int) $spacing->getAttribute( 'w:after' );
			}
		}
		$read[] = $one;
	}

	// Then what each one is.
	$blocks = array();
	$found  = array();
	$party  = '';       // who signed last, for the witness under them: tutor or company.
	$count  = count( $read );
	$look   = function ( $from ) use ( $read, $count ) {
		// The next paragraph that says something, and where it is.
		for ( $i = $from; $i < $count; $i++ ) {
			if ( isset( $read[ $i ]['table'] ) ) {
				return array( null, $i );
			}
			if ( '' !== trim( $read[ $i ]['text'] ) ) {
				return array( $read[ $i ], $i );
			}
		}
		return array( null, $count );
	};
	$twips  = function ( $n ) {
		return round( max( 0, min( 2880, (int) $n ) ) / 20, 1 );
	};
	$skip   = array();
	for ( $i = 0; $i < $count; $i++ ) {
		if ( isset( $skip[ $i ] ) ) {
			continue;
		}
		$one = $read[ $i ];
		if ( isset( $one['table'] ) ) {
			$rows = array();
			foreach ( $one['table'] as $cells ) {
				$label = (string) ( $cells[0] ?? '' );
				$value = trim( implode( ' ', array_slice( $cells, 1 ) ) );
				$name  = '' === $value ? sxp_agreement_cell_name( $label ) : '';
				if ( '' !== $name ) {
					$found[] = $name;
				}
				$rows[] = array( $label, '' !== $name ? array( 'b' => $name ) : $value );
			}
			if ( $rows ) {
				$blocks[] = array(
					'k'    => 't',
					'rows' => $rows,
				);
			}
			continue;
		}
		if ( $one['break'] ) {
			$blocks[] = array( 'k' => 'br' );
		}
		$text = $one['text'];
		if ( '' === trim( $text ) ) {
			$last = end( $blocks );
			if ( $blocks && 'gap' !== $last['k'] && 'br' !== $last['k'] ) {
				$blocks[] = array( 'k' => 'gap' );
			}
			continue;
		}

		// A line of nothing but blanks is a line to sign on. Who signs is said under it.
		if ( 1 === preg_match( '/^[\s_]*_{6,}[\s_]*$/', $text ) ) {
			$places            = preg_match_all( '/_{6,}/', $text );
			list( $under, $at ) = $look( $i + 1 );
			$labels            = $under ? array_values( array_filter( array_map( 'trim', preg_split( '/\t+|\s{3,}/', trim( $under['text'] ) ) ), 'strlen' ) ) : array();
			if ( $under && 1 !== preg_match( '/_{3,}/', $under['text'] ) ) {
				$skip[ $at ] = true;
			} else {
				$labels = array();
			}
			$cols = array();
			for ( $c = 0; $c < max( 1, min( 2, $places ) ); $c++ ) {
				$label = (string) ( $labels[ $c ] ?? '' );
				$who   = sxp_agreement_signer( $label );
				if ( 'witness' === $who ) {
					$who = '' !== $party ? $party . '_witness' : 'other';
				} elseif ( '' !== $who ) {
					$party = $who;
				} else {
					$who = 'other';
				}
				if ( 'other' !== $who ) {
					$found[] = 'sign:' . $who;
				}
				$cols[] = array(
					'who'   => $who,
					'label' => $label,
				);
			}
			if ( 1 === count( $cols ) ) {
				$blocks[] = array( 'k' => 's' ) + $cols[0];
				continue;
			}
			// Two side by side: a line of dates may follow under them.
			list( $dates, $at ) = $look( $at + 1 );
			if ( $dates && 2 === preg_match_all( '/date:?\s*_{3,}/i', $dates['text'] ) ) {
				$skip[ $at ] = true;
				foreach ( $cols as $c => $col ) {
					$side               = in_array( $col['who'], array( 'tutor', 'company' ), true ) ? $col['who'] : '';
					$cols[ $c ]['date'] = '' !== $side ? $side . '_date' : '';
				}
			}
			$blocks[] = array(
				'k'    => 's2',
				'cols' => $cols,
			);
			continue;
		}

		// A line with blanks in it.
		if ( 1 === preg_match( '/_{3,}/', $text ) ) {
			$pieces = preg_split( '/(_{3,})/', $text, -1, PREG_SPLIT_DELIM_CAPTURE );
			$parts  = array();
			$before = '';
			$dated  = false;
			foreach ( $pieces as $piece ) {
				if ( '' === $piece ) {
					continue;
				}
				if ( 1 === preg_match( '/^_{3,}$/', $piece ) ) {
					$name    = sxp_agreement_blank_name( $before );
					$dated   = $dated || in_array( $name, array( 'place', 'day', 'month', 'year', 'date' ), true );
					$parts[] = array( 'b' => $name );
					$before  = '';
				} else {
					$parts[] = $piece;
					$before  = $piece;
				}
			}
			// A date belongs to whoever signs next under it.
			if ( $dated ) {
				$side = 'tutor' === $party && in_array( 'sign:tutor', $found, true ) ? 'company' : 'tutor';
				for ( $j = $i + 1; $j < $count; $j++ ) {
					if ( isset( $read[ $j ]['table'] ) || 1 !== preg_match( '/^[\s_]*_{6,}[\s_]*$/', $read[ $j ]['text'] ) ) {
						continue;
					}
					list( $under ) = $look( $j + 1 );
					$who           = $under ? sxp_agreement_signer( strtok( trim( $under['text'] ), "\t" ) ) : '';
					if ( in_array( $who, array( 'tutor', 'company' ), true ) ) {
						$side = $who;
					}
					break;
				}
				foreach ( $parts as $p => $part ) {
					if ( is_array( $part ) && in_array( $part['b'], array( 'place', 'day', 'month', 'year', 'date' ), true ) ) {
						$parts[ $p ]['b'] = $side . '_' . $part['b'];
					}
				}
			}
			foreach ( $parts as $part ) {
				if ( is_array( $part ) && '' !== $part['b'] ) {
					$found[] = $part['b'];
				}
			}
			$block = array(
				'k'     => 'f',
				'parts' => $parts,
			);
			if ( $one['left'] > 0 ) {
				$block['l'] = $twips( $one['left'] );
			}
			$blocks[] = $block;
			continue;
		}

		// Plain words: a paragraph, with its number hanging before it when it has one.
		$block = array(
			'k'    => 'p',
			'runs' => $one['runs'],
		);
		if ( $one['hang'] > 0 && 1 === preg_match( '/^([^\t]{1,14})\t/', $text, $number ) ) {
			$block['n'] = trim( $number[1] );
			$block['h'] = $twips( $one['hang'] );
			if ( empty( $one['runs'][0][1] ) ) {
				$block['nb'] = 0;
			}
			// The number and its tab leave the runs.
			$cut  = strlen( $number[0] );
			$runs = array();
			foreach ( $one['runs'] as $run ) {
				if ( $cut >= strlen( $run[0] ) ) {
					$cut -= strlen( $run[0] );
					continue;
				}
				$runs[] = array( substr( $run[0], $cut ), $run[1] );
				$cut    = 0;
			}
			$block['runs'] = $runs;
		}
		foreach ( $block['runs'] as $r => $run ) {
			$block['runs'][ $r ][0] = str_replace( "\t", ' ', $run[0] );
		}
		if ( $one['left'] > 0 ) {
			$block['l'] = $twips( $one['left'] );
		}
		if ( $one['centre'] ) {
			$block['a'] = 'c';
		}
		if ( $one['u'] ) {
			$block['u'] = 1;
		}
		if ( $one['size'] > $plain_size ) {
			$block['pt'] = round( 10.5 * min( 1.6, $one['size'] / $plain_size ), 1 );
			$block['sb'] = 6;
		}
		if ( null !== $one['after'] ) {
			$block['sa'] = round( max( 0, min( 280, $one['after'] ) ) / 20, 1 );
		}
		$blocks[] = $block;
	}
	// An agreement ends with its last words, not with an empty line.
	while ( $blocks && in_array( end( $blocks )['k'], array( 'gap', 'br' ), true ) ) {
		array_pop( $blocks );
	}
	$found = array_values( array_unique( $found ) );
	if ( ! in_array( 'sign:tutor', $found, true ) ) {
		return new WP_Error( 'sxp_agreement_sign', 'The site could not find where the tutor signs in this file. It looks for a line of underscores with the word Tutor under it.' );
	}
	return array(
		'blocks' => $blocks,
		'found'  => $found,
	);
}

/**
 * What the site found in the agreement, in words, for Settings: "Full Name, ID Number, …".
 */
function sxp_agreement_found_words( $found ) {
	$words = array(
		'name'                 => 'Full Name',
		'idno'                 => 'ID Number',
		'tutor_place'          => 'where and when the tutor signs',
		'sign:tutor'           => "the tutor's signature",
		'sign:tutor_witness'   => "the tutor's witness",
		'company_place'        => 'where and when the company signs',
		'sign:company'         => "the company's signature",
		'sign:company_witness' => "the company's witness",
		'subjects'             => 'the agreed subjects',
		'grades'               => 'the grades',
		'email'                => "the tutor's email address",
		'banking'              => 'the banking details',
	);
	$out   = array();
	foreach ( $words as $key => $word ) {
		if ( in_array( $key, (array) $found, true ) ) {
			$out[] = $word;
		}
	}
	return $out;
}

// ---------- Keeping the agreement and the policies ----------

/**
 * The agreement tutors sign now, or null while none is uploaded: name (the file's name), at, by, hash and found.
 * Its blocks are kept apart (sxp_agreement_blocks()), because they are only needed where the agreement is shown.
 */
function sxp_agreement_now() {
	$kept = get_option( 'sxp_agreement', array() );
	if ( ! is_array( $kept ) || empty( $kept['hash'] ) || ! is_string( $kept['hash'] ) || ! sxp_agreement_blocks( $kept['hash'] ) ) {
		return null;
	}
	return array(
		'name'  => is_string( $kept['name'] ?? null ) ? $kept['name'] : 'Tutor agreement',
		'at'    => (int) ( $kept['at'] ?? 0 ),
		'by'    => (int) ( $kept['by'] ?? 0 ),
		'hash'  => $kept['hash'],
		'found' => is_array( $kept['found'] ?? null ) ? array_values( array_filter( $kept['found'], 'is_string' ) ) : array(),
	);
}

/**
 * The blocks of one version of the agreement, by its hash. Empty when there is no such version.
 */
function sxp_agreement_blocks( $hash ) {
	if ( ! is_string( $hash ) || 1 !== preg_match( '/^[a-f0-9]{16}$/', $hash ) ) {
		return array();
	}
	$blocks = json_decode( sxp_secret_open( get_option( 'sxp_agreement_v_' . $hash, '' ) ), true );
	return is_array( $blocks ) ? $blocks : array();
}

/**
 * The policies document that goes with the agreement, or null: name, at and file (where it is kept, locked).
 */
function sxp_agreement_policies() {
	$kept = get_option( 'sxp_agreement_policies', array() );
	if ( ! is_array( $kept ) || ! sxp_file_is_kept( $kept['file'] ?? null ) ) {
		return null;
	}
	return array(
		'name' => is_string( $kept['name'] ?? null ) ? $kept['name'] : 'Important Policies for Tutors',
		'at'   => (int) ( $kept['at'] ?? 0 ),
		'file' => $kept['file'],
	);
}

/**
 * Takes the two files Settings sends: the contract (box agreement_file, a Word file) and the policies (box
 * policies_file, a PDF). Each is checked, locked and kept; the contract is read first, and refused when the site
 * cannot find where the tutor signs. The caller has checked who is asking.
 *
 * @return string[] A line for each file that was not taken.
 */
function sxp_agreement_take() {
	$said = array();
	$name = function ( $box ) {
		// phpcs:ignore WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput -- the caller checked the form; this is only the name shown back to the director.
		$sent = isset( $_FILES[ $box ]['name'] ) && is_string( $_FILES[ $box ]['name'] ) ? $_FILES[ $box ]['name'] : '';
		return substr( sanitize_text_field( wp_basename( str_replace( '\\', '/', $sent ) ) ), 0, 120 );
	};

	$doc = sxp_upload_check( 'agreement_file', sxp_agreement_kinds() );
	if ( is_wp_error( $doc ) ) {
		$said[] = 'Tutor Agreement: ' . ( 'sxp_file_type' === $doc->get_error_code() ? 'upload a Word file (.docx).' : $doc->get_error_message() );
	} elseif ( $doc ) {
		$read = sxp_agreement_read( $doc['tmp'] );
		if ( is_wp_error( $read ) ) {
			$said[] = 'Tutor Agreement: ' . $read->get_error_message();
		} else {
			$hash = substr( hash_file( 'sha256', $doc['tmp'] ), 0, 16 );
			$kept = sxp_file_lock( $doc, sxp_agreement_folder() );
			$text = sxp_secret_lock( wp_json_encode( $read['blocks'] ) );
			if ( ! $kept || '' === $text ) {
				$said[] = 'Tutor Agreement: the file could not be kept. Please try again.';
			} else {
				update_option( 'sxp_agreement_v_' . $hash, $text, false );
				update_option(
					'sxp_agreement',
					array(
						'name'  => $name( 'agreement_file' ),
						'at'    => sxp_now()->getTimestamp(),
						'by'    => (int) get_current_user_id(),
						'hash'  => $hash,
						'found' => $read['found'],
						'file'  => $kept,
					),
					false
				);
			}
		}
	}

	$pdf = sxp_upload_check( 'policies_file', array( 'pdf' => 'application/pdf' ) );
	if ( is_wp_error( $pdf ) ) {
		$said[] = 'Important Policies For Tutors: ' . ( 'sxp_file_type' === $pdf->get_error_code() ? 'upload a PDF.' : $pdf->get_error_message() );
	} elseif ( $pdf ) {
		$kept = sxp_file_lock( $pdf, sxp_agreement_folder() );
		if ( ! $kept ) {
			$said[] = 'Important Policies For Tutors: the file could not be kept. Please try again.';
		} else {
			$old = sxp_agreement_policies();
			update_option(
				'sxp_agreement_policies',
				array(
					'name' => $name( 'policies_file' ),
					'at'   => sxp_now()->getTimestamp(),
					'file' => $kept,
				),
				false
			);
			// The policies are a file to read, not a record of what was signed: the old one goes.
			if ( $old ) {
				sxp_file_remove( array( $old['file'] ), sxp_agreement_folder() );
			}
		}
	}
	return $said;
}
