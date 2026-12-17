<?php
/**
 * Reads the words inside a PDF, here on the site. Nothing is sent to any other program or service.
 *
 * It is used for one thing: a first look at a Proof of Payment, for staff (see proof-check.php).
 * It is not a full PDF reader. It reads what a bank's proof normally is: pages of typed text.
 * A scan, a photo saved as a PDF, a locked file or a damaged one gives no text, and the caller is told so.
 *
 * How it goes:
 *   1. every numbered part of the file is listed (the parts kept inside packed "object streams" too);
 *   2. for each page, its drawing instructions are unpacked and read from start to end;
 *   3. each piece of text is turned into letters with the page's own table for the font it is drawn in.
 *
 * The file comes from a stranger, so every step has a limit: how much is unpacked, how deep the parts nest,
 * how long it may take. Anything unexpected ends the reading; it never ends the visit.
 */

defined( 'ABSPATH' ) || exit;

/**
 * The words in a PDF file.
 *
 * @param string $path The file.
 * @return string|null The text, lines apart. Null when the file's text cannot be read.
 *                     The character "\x1f" stands where the drawing moved along a line: it may be a gap
 *                     between words or nothing at all. See sxp_pdf_text_ways().
 */
function sxp_pdf_text( $path ) {
	if ( ! function_exists( 'gzuncompress' ) || ! is_string( $path ) || ! is_file( $path ) ) {
		return null;
	}
	try {
		// phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- a file on this site, just uploaded.
		$bytes = file_get_contents( $path, false, null, 0, 8 * 1024 * 1024 + 1 );
		if ( ! is_string( $bytes ) || strlen( $bytes ) > 8 * 1024 * 1024 ) {
			return null;
		}
		$reader = new Sxp_Pdf_Text( $bytes );
		return $reader->text();
	} catch ( \Throwable $problem ) {
		return null;
	}
}

/**
 * The two ways a PDF's text can be read: with a gap wherever the drawing moved along a line, and with none.
 * Most files draw a word at a time (gaps are right). Some place every letter by itself (no gaps is right).
 * Whoever looks for something in the text looks in both.
 *
 * @return string[] Two texts.
 */
function sxp_pdf_text_ways( $text ) {
	return array( str_replace( "\x1f", ' ', $text ), str_replace( "\x1f", '', $text ) );
}

/**
 * One part of a PDF's own language, read from a run of bytes: a number, a name, a piece of text, a list,
 * a dictionary, a pointer to a numbered part, or a word such as "obj" or "Tj".
 *
 * What read() gives back:
 *   a number            int or float
 *   a name              a string beginning with "/"
 *   text                array( 's', bytes )
 *   a pointer           array( 'r', number )
 *   a list              array( 'a', values )
 *   a dictionary        array( 'd', name => value )
 *   a word              array( 'k', word )      true, false and null come as words too
 *   the end             null
 */
final class Sxp_Pdf_Lexer {

	/**
	 * The bytes being read.
	 *
	 * @var string
	 */
	public $s;

	/**
	 * Where the reading is.
	 *
	 * @var int
	 */
	public $p;

	/**
	 * The number of bytes.
	 *
	 * @var int
	 */
	private $n;

	const SPACE = "\x00\t\n\x0c\r ";
	const ENDS  = "\x00\t\n\x0c\r ()<>[]{}/%";

	/**
	 * Starts reading some bytes at a place.
	 */
	public function __construct( $bytes, $at = 0 ) {
		$this->s = $bytes;
		$this->n = strlen( $bytes );
		$this->p = $at;
	}

	/**
	 * Moves past empty space and remarks.
	 */
	public function skip() {
		while ( $this->p < $this->n ) {
			$this->p += strspn( $this->s, self::SPACE, $this->p );
			if ( $this->p < $this->n && '%' === $this->s[ $this->p ] ) {
				$this->p += strcspn( $this->s, "\r\n", $this->p );
				continue;
			}
			break;
		}
	}

	/**
	 * Reads the next part.
	 *
	 * @param int $depth How deep inside lists and dictionaries this part is.
	 */
	public function read( $depth = 0 ) {
		$this->skip();
		if ( $this->p >= $this->n ) {
			return null;
		}
		if ( $depth > 40 ) {
			throw new RuntimeException( 'nested too deep' );
		}
		$c = $this->s[ $this->p ];
		if ( '/' === $c ) {
			$len      = strcspn( $this->s, self::ENDS, $this->p + 1 );
			$name     = substr( $this->s, $this->p + 1, $len );
			$this->p += 1 + $len;
			if ( false !== strpos( $name, '#' ) ) {
				$name = preg_replace_callback(
					'/#([0-9A-Fa-f]{2})/',
					function ( $found ) {
						return chr( hexdec( $found[1] ) );
					},
					$name
				);
			}
			return '/' . $name;
		}
		if ( '(' === $c ) {
			return array( 's', $this->text() );
		}
		if ( '<' === $c ) {
			if ( '<' === ( $this->s[ $this->p + 1 ] ?? '' ) ) {
				$this->p += 2;
				$pairs    = array();
				for ( $count = 0; $count < 4000; $count++ ) {
					$key = $this->read( $depth + 1 );
					if ( null === $key || ( is_array( $key ) && 'k' === $key[0] && '>>' === $key[1] ) ) {
						break;
					}
					if ( ! is_string( $key ) ) {
						continue; // not a name: the file is damaged here. Read on to the end of the dictionary.
					}
					$value = $this->read( $depth + 1 );
					if ( is_array( $value ) && 'k' === $value[0] && '>>' === $value[1] ) {
						break;
					}
					$pairs[ $key ] = $value;
				}
				return array( 'd', $pairs );
			}
			$end = strpos( $this->s, '>', $this->p );
			$end = false === $end ? $this->n : $end;
			$hex = preg_replace( '/[^0-9A-Fa-f]/', '', substr( $this->s, $this->p + 1, $end - $this->p - 1 ) );
			if ( strlen( $hex ) % 2 ) {
				$hex .= '0';
			}
			$this->p = min( $this->n, $end + 1 );
			return array( 's', (string) hex2bin( $hex ) );
		}
		if ( '>' === $c ) {
			$double   = '>' === ( $this->s[ $this->p + 1 ] ?? '' );
			$this->p += $double ? 2 : 1;
			return array( 'k', $double ? '>>' : '>' );
		}
		if ( '[' === $c ) {
			++$this->p;
			$list = array();
			for ( $count = 0; $count < 20000; $count++ ) {
				$value = $this->read( $depth + 1 );
				if ( null === $value || ( is_array( $value ) && 'k' === $value[0] && ']' === $value[1] ) ) {
					break;
				}
				$list[] = $value;
			}
			return array( 'a', $list );
		}
		if ( ']' === $c || '{' === $c || '}' === $c || ')' === $c ) {
			++$this->p;
			return array( 'k', $c );
		}
		$len  = max( 1, strcspn( $this->s, self::ENDS, $this->p ) );
		$word = substr( $this->s, $this->p, $len );
		$this->p += $len;
		if ( is_numeric( $word ) || preg_match( '/^[+-]?(?:\d+\.?\d*|\.\d+)$/', $word ) ) {
			$number = false === strpos( $word, '.' ) ? (int) $word : (float) $word;
			// "12 0 R" points to part 12.
			if ( is_int( $number ) && $number >= 0 && preg_match( '/\G[\x00\t\n\x0c\r ]+\d{1,5}[\x00\t\n\x0c\r ]+R(?![^\x00\t\n\x0c\r ()<>\[\]{}\/%])/', $this->s, $found, 0, $this->p ) ) {
				$this->p += strlen( $found[0] );
				return array( 'r', $number );
			}
			return $number;
		}
		return array( 'k', $word );
	}

	/**
	 * Reads text written between round brackets, with its escapes.
	 */
	private function text() {
		$out   = '';
		$open  = 1;
		$p     = $this->p + 1;
		$n     = $this->n;
		$s     = $this->s;
		$known = array(
			'n' => "\n",
			'r' => "\r",
			't' => "\t",
			'b' => "\x08",
			'f' => "\x0c",
		);
		while ( $p < $n ) {
			$run = strcspn( $s, '()\\', $p );
			if ( $run ) {
				$out .= substr( $s, $p, $run );
				$p   += $run;
				if ( $p >= $n ) {
					break;
				}
			}
			$c = $s[ $p ];
			if ( '(' === $c ) {
				++$open;
				$out .= '(';
				++$p;
			} elseif ( ')' === $c ) {
				--$open;
				++$p;
				if ( 0 === $open ) {
					break;
				}
				$out .= ')';
			} else {
				$next = $s[ $p + 1 ] ?? '';
				if ( isset( $known[ $next ] ) ) {
					$out .= $known[ $next ];
					$p   += 2;
				} elseif ( '' !== $next && false !== strpos( '01234567', $next ) ) {
					$len  = strspn( $s, '01234567', $p + 1, 3 );
					$out .= chr( octdec( substr( $s, $p + 1, $len ) ) & 255 );
					$p   += 1 + $len;
				} elseif ( "\r" === $next ) {
					$p += ( "\n" === ( $s[ $p + 2 ] ?? '' ) ) ? 3 : 2; // a line of text carried on: nothing is written.
				} elseif ( "\n" === $next ) {
					$p += 2;
				} else {
					$out .= $next;
					$p   += 2;
				}
			}
		}
		$this->p = $p;
		return $out;
	}
}

/**
 * Reads the text of one PDF file.
 */
final class Sxp_Pdf_Text {

	/**
	 * The file.
	 *
	 * @var string
	 */
	private $d;

	/**
	 * The numbered parts: number => array( value, where its packed data starts or -1, how long that is ).
	 *
	 * @var array
	 */
	private $parts = array();

	/**
	 * How many bytes have been unpacked so far.
	 *
	 * @var int
	 */
	private $unpacked = 0;

	/**
	 * The moment the reading must be over.
	 *
	 * @var float
	 */
	private $until;

	/**
	 * The tables for the fonts read so far: part number => table.
	 *
	 * @var array
	 */
	private $fonts = array();

	/**
	 * The text read so far.
	 *
	 * @var string
	 */
	private $out = '';

	/**
	 * How many letters were read, and how many of them could not be told.
	 *
	 * @var int[]
	 */
	private $count = array( 0, 0 );

	const MOVE        = "\x1f";            // the drawing moved along a line.
	const MOST_ONE    = 4194304;           // the most one packed part may unpack to: 4 MB.
	const MOST_ALL    = 33554432;          // the most the whole file may unpack to: 32 MB.
	const MOST_TEXT   = 300000;            // the most text that is read.
	const MOST_SECOND = 4.0;               // the longest the reading may take.

	/**
	 * Takes the file's bytes.
	 */
	public function __construct( $bytes ) {
		$this->d     = $bytes;
		$this->until = microtime( true ) + self::MOST_SECOND;
	}

	/**
	 * The file's text, or null when it cannot be read.
	 */
	public function text() {
		$start = strpos( substr( $this->d, 0, 1024 ), '%PDF-' );
		// A locked file: its text is scrambled, and we do not unscramble it.
		if ( false === $start || false !== strpos( $this->d, '/Encrypt' ) ) {
			return null;
		}
		$this->list_parts();
		$this->list_packed_parts();
		$pages = 0;
		foreach ( $this->parts as $part ) {
			$value = $part[0];
			if ( ! is_array( $value ) || 'd' !== $value[0] || '/Page' !== ( $value[1]['/Type'] ?? '' ) ) {
				continue;
			}
			if ( ++$pages > 60 || strlen( $this->out ) > self::MOST_TEXT ) {
				break;
			}
			$this->page( $value[1] );
			$this->out .= "\n";
		}
		list( $letters, $untold ) = $this->count;
		// Hardly any letters: a scan or a photo. Too many that could not be told: fonts this reader cannot read.
		if ( $letters < 20 || $untold * 3 > $letters ) {
			return null;
		}
		$text = preg_replace( '/[ \t]*\n\s*/', "\n", $this->out );
		return trim( preg_replace( '/[ \t]{2,}/', ' ', (string) $text ) );
	}

	/**
	 * Stops the reading when it has taken too long.
	 */
	private function watch() {
		if ( microtime( true ) > $this->until ) {
			throw new RuntimeException( 'took too long' );
		}
	}

	/**
	 * Lists every numbered part written in the open in the file. A part written again later in the file
	 * (a file that was changed and saved) replaces the earlier one.
	 */
	private function list_parts() {
		if ( ! preg_match_all( '/(?<![0-9])(\d{1,9})[\x00\t\n\x0c\r ]+\d{1,5}[\x00\t\n\x0c\r ]+obj(?![A-Za-z])/', $this->d, $found, PREG_OFFSET_CAPTURE ) ) {
			return;
		}
		$past = 0;
		foreach ( $found[0] as $at => $match ) {
			if ( $match[1] < $past ) {
				continue; // inside the packed data of the part before: not a part of its own.
			}
			if ( count( $this->parts ) > 20000 ) {
				break;
			}
			$this->watch();
			$lexer  = new Sxp_Pdf_Lexer( $this->d, $match[1] + strlen( $match[0] ) );
			$value  = $lexer->read();
			$number = (int) $found[1][ $at ][0];
			$from   = -1;
			$length = 0;
			$lexer->skip();
			if ( is_array( $value ) && 'd' === $value[0] && 'stream' === substr( $this->d, $lexer->p, 6 ) ) {
				$from = $lexer->p + 6;
				if ( "\r" === ( $this->d[ $from ] ?? '' ) ) {
					++$from;
				}
				if ( "\n" === ( $this->d[ $from ] ?? '' ) ) {
					++$from;
				}
				$said   = $value[1]['/Length'] ?? null;
				$length = is_int( $said ) ? $said : -1;
				// The length the part gives is believed only when "endstream" follows it.
				if ( $length < 0 || ! preg_match( '/\G[\r\n ]{0,3}endstream/', $this->d, $unused, 0, min( strlen( $this->d ), $from + $length ) ) ) {
					$end    = strpos( $this->d, 'endstream', $from );
					$length = ( false === $end ? strlen( $this->d ) : $end ) - $from;
				}
				$past = $from + $length;
			}
			$this->parts[ $number ] = array( $value, $from, $length );
		}
	}

	/**
	 * Lists the parts that are kept packed together inside other parts ("object streams").
	 */
	private function list_packed_parts() {
		foreach ( $this->parts as $number => $part ) {
			$value = $part[0];
			if ( ! is_array( $value ) || 'd' !== $value[0] || '/ObjStm' !== ( $value[1]['/Type'] ?? '' ) ) {
				continue;
			}
			$this->watch();
			$data  = $this->unpack( $number );
			$count = $this->get( $value[1]['/N'] ?? 0 );
			$first = $this->get( $value[1]['/First'] ?? 0 );
			if ( null === $data || ! is_int( $count ) || ! is_int( $first ) || $count < 1 || $count > 20000 || $first < 1 ) {
				continue;
			}
			$head  = new Sxp_Pdf_Lexer( substr( $data, 0, $first ) );
			$where = array();
			for ( $i = 0; $i < $count; $i++ ) {
				$inside = $head->read();
				$offset = $head->read();
				if ( ! is_int( $inside ) || ! is_int( $offset ) ) {
					break;
				}
				$where[ $inside ] = $offset;
			}
			foreach ( $where as $inside => $offset ) {
				if ( isset( $this->parts[ $inside ] ) && -1 !== $this->parts[ $inside ][1] ) {
					continue; // a part with packed data of its own is never kept inside another.
				}
				$lexer                  = new Sxp_Pdf_Lexer( $data, $first + $offset );
				$this->parts[ $inside ] = array( $lexer->read(), -1, 0 );
			}
		}
	}

	/**
	 * A value, followed to the numbered part it points to when it is a pointer.
	 */
	private function get( $value ) {
		for ( $hop = 0; $hop < 8 && is_array( $value ) && 'r' === $value[0]; $hop++ ) {
			$value = $this->parts[ $value[1] ][0] ?? null;
		}
		return ( is_array( $value ) && 'r' === $value[0] ) ? null : $value;
	}

	/**
	 * A dictionary's entries, or an empty list when the value is not a dictionary.
	 */
	private function dict( $value ) {
		$value = $this->get( $value );
		return ( is_array( $value ) && 'd' === $value[0] ) ? $value[1] : array();
	}

	/**
	 * The unpacked data of a numbered part, or null when it has none or it cannot be unpacked.
	 */
	private function unpack( $number ) {
		$part = $this->parts[ $number ] ?? null;
		if ( ! $part || $part[1] < 0 || ! is_array( $part[0] ) || 'd' !== $part[0][0] ) {
			return null;
		}
		$dict = $part[0][1];
		// Pictures are never unpacked: they hold no text.
		if ( '/Image' === ( $dict['/Subtype'] ?? '' ) ) {
			return null;
		}
		$data    = substr( $this->d, $part[1], $part[2] );
		$filters = $this->get( $dict['/Filter'] ?? null );
		$filters = is_string( $filters ) ? array( $filters ) : ( ( is_array( $filters ) && 'a' === $filters[0] ) ? $filters[1] : array() );
		$extras  = $this->get( $dict['/DecodeParms'] ?? null );
		$extras  = ( is_array( $extras ) && 'a' === $extras[0] ) ? $extras[1] : array( $extras );
		foreach ( array_values( $filters ) as $at => $filter ) {
			$filter = $this->get( $filter );
			$extra  = $this->dict( $extras[ $at ] ?? null );
			if ( (int) $this->get( $extra['/Predictor'] ?? 1 ) > 1 ) {
				return null; // a way of packing that pages of text do not use.
			}
			if ( '/FlateDecode' === $filter || '/Fl' === $filter ) {
				$data = $this->inflate( $data );
			} elseif ( '/ASCIIHexDecode' === $filter || '/AHx' === $filter ) {
				$hex  = preg_replace( '/[^0-9A-Fa-f]/', '', (string) strstr( $data . '>', '>', true ) );
				$data = (string) hex2bin( strlen( $hex ) % 2 ? $hex . '0' : $hex );
			} elseif ( '/ASCII85Decode' === $filter || '/A85' === $filter ) {
				$data = $this->ascii85( $data );
			} else {
				return null;
			}
			if ( null === $data ) {
				return null;
			}
		}
		$this->unpacked += strlen( $data );
		if ( strlen( $data ) > self::MOST_ONE || $this->unpacked > self::MOST_ALL ) {
			throw new RuntimeException( 'unpacks to too much' );
		}
		return $data;
	}

	/**
	 * Unpacks data packed the usual way (the same way a zip file is packed).
	 */
	private function inflate( $data ) {
		// phpcs:disable WordPress.PHP.NoSilencedErrors.Discouraged -- data that does not unpack is an answer, not an error to report.
		$out = @gzuncompress( $data, self::MOST_ONE );
		if ( false === $out ) {
			// A few programs write the data without its two opening bytes being right, or cut the closing ones.
			$out = @gzinflate( substr( $data, 2 ), self::MOST_ONE );
		}
		if ( false === $out && function_exists( 'inflate_init' ) ) {
			// Data that is cut short or damaged at its end: unpacked a little at a time, as far as it goes,
			// and never past the limit however much it would unpack to.
			$how = @inflate_init( ZLIB_ENCODING_DEFLATE );
			$out = $how ? '' : false;
			$n   = strlen( $data );
			for ( $at = 0; $how && $at < $n; $at += 2048 ) {
				$more = @inflate_add( $how, substr( $data, $at, 2048 ), ZLIB_SYNC_FLUSH );
				if ( ! is_string( $more ) ) {
					break;
				}
				$out .= $more;
				if ( strlen( $out ) > self::MOST_ONE ) {
					$out = false;
					break;
				}
			}
			$out = ( is_string( $out ) && '' !== $out ) ? $out : false;
		}
		// phpcs:enable
		return false === $out ? null : $out;
	}

	/**
	 * Unpacks data written as printable characters, five for every four bytes.
	 */
	private function ascii85( $data ) {
		$end  = strpos( $data, '~>' );
		$data = preg_replace( '/[\x00\t\n\x0c\r ]/', '', false === $end ? $data : substr( $data, 0, $end ) );
		if ( 0 === strpos( $data, '<~' ) ) {
			$data = substr( $data, 2 );
		}
		$out   = '';
		$group = array();
		$n     = strlen( $data );
		for ( $i = 0; $i < $n; $i++ ) {
			$c = ord( $data[ $i ] );
			if ( 122 === $c && ! $group ) { // "z" stands for four empty bytes.
				$out .= "\0\0\0\0";
				continue;
			}
			if ( $c < 33 || $c > 117 ) {
				return null;
			}
			$group[] = $c - 33;
			if ( 5 === count( $group ) ) {
				$out  .= pack( 'N', ( ( ( $group[0] * 85 + $group[1] ) * 85 + $group[2] ) * 85 + $group[3] ) * 85 + $group[4] & 0xFFFFFFFF );
				$group = array();
			}
		}
		$left = count( $group );
		if ( $left > 1 ) {
			$group = array_pad( $group, 5, 84 );
			$out  .= substr( pack( 'N', ( ( ( $group[0] * 85 + $group[1] ) * 85 + $group[2] ) * 85 + $group[3] ) * 85 + $group[4] & 0xFFFFFFFF ), 0, $left - 1 );
		}
		return $out;
	}

	/**
	 * Reads one page: its own drawing instructions, with the fonts and drawings the page (or the group of
	 * pages it belongs to) names.
	 */
	private function page( $page ) {
		$named = array();
		$from  = $page;
		for ( $up = 0; $up < 12; $up++ ) {
			if ( isset( $from['/Resources'] ) ) {
				$named = $this->dict( $from['/Resources'] );
				break;
			}
			if ( ! isset( $from['/Parent'] ) ) {
				break;
			}
			$from = $this->dict( $from['/Parent'] );
		}
		$contents = $page['/Contents'] ?? null;
		$resolved = $this->get( $contents );
		$list     = ( is_array( $resolved ) && 'a' === $resolved[0] ) ? $resolved[1] : array( $contents );
		$all      = '';
		foreach ( $list as $one ) {
			if ( is_array( $one ) && 'r' === $one[0] ) {
				$data = $this->unpack( $one[1] );
				$all .= null === $data ? '' : $data . "\n";
			}
		}
		$this->draw( $all, $named, 0 );
	}

	/**
	 * Reads drawing instructions from start to end, adding the text they draw to what was read so far.
	 *
	 * @param string $data  The instructions.
	 * @param array  $named The fonts and drawings the instructions may name.
	 * @param int    $depth How many drawings deep this is (a drawing may hold drawings).
	 */
	private function draw( $data, $named, $depth ) {
		$fonts    = $this->dict( $named['/Font'] ?? null );
		$drawings = $this->dict( $named['/XObject'] ?? null );
		$lexer    = new Sxp_Pdf_Lexer( $data );
		$held     = array();   // the values waiting for the word that uses them.
		$font     = null;      // the table of the font being drawn in.
		$line     = null;      // how high on the page the last piece of text was placed.
		$steps    = 0;
		while ( null !== ( $token = $lexer->read() ) ) { // phpcs:ignore Generic.CodeAnalysis.AssignmentInCondition, WordPress.CodeAnalysis.AssignmentInCondition
			if ( 0 === ( ++$steps & 1023 ) ) {
				$this->watch();
				if ( strlen( $this->out ) > self::MOST_TEXT ) {
					return;
				}
			}
			if ( ! is_array( $token ) || 'k' !== $token[0] ) {
				if ( count( $held ) < 64 ) {
					$held[] = $token;
				}
				continue;
			}
			$word = $token[1];
			$last = $held ? $held[ count( $held ) - 1 ] : null;
			if ( 'Tj' === $word || "'" === $word || '"' === $word ) {
				if ( 'Tj' !== $word ) {
					$this->out .= "\n";
				}
				if ( is_array( $last ) && 's' === $last[0] ) {
					$this->out .= $this->letters( $last[1], $font );
				}
			} elseif ( 'TJ' === $word ) {
				if ( is_array( $last ) && 'a' === $last[0] ) {
					foreach ( $last[1] as $piece ) {
						if ( is_array( $piece ) && 's' === $piece[0] ) {
							$this->out .= $this->letters( $piece[1], $font );
						} elseif ( ( is_int( $piece ) || is_float( $piece ) ) && $piece < -180 ) {
							$this->out .= ' '; // a wide step to the right: the gap between two words.
						}
					}
				}
			} elseif ( 'Tf' === $word ) {
				$name = $held[ count( $held ) - 2 ] ?? null;
				$font = ( is_string( $name ) && isset( $fonts[ $name ] ) ) ? $this->font( $fonts[ $name ] ) : null;
			} elseif ( 'Td' === $word || 'TD' === $word ) {
				$this->out .= ( is_int( $last ) || is_float( $last ) ) && abs( $last ) < 0.01 ? self::MOVE : "\n";
			} elseif ( 'Tm' === $word ) {
				$height     = ( is_int( $last ) || is_float( $last ) ) ? (float) $last : null;
				$this->out .= ( null !== $height && null !== $line && abs( $height - $line ) < 0.01 ) ? self::MOVE : "\n";
				$line       = $height;
			} elseif ( 'T*' === $word || 'BT' === $word || 'ET' === $word ) {
				$this->out .= "\n";
				$line       = 'T*' === $word ? null : $line;
			} elseif ( 'Do' === $word ) {
				if ( is_string( $last ) && isset( $drawings[ $last ] ) && $depth < 6 && is_array( $drawings[ $last ] ) && 'r' === $drawings[ $last ][0] ) {
					$inner = $this->dict( $drawings[ $last ] );
					if ( '/Form' === ( $inner['/Subtype'] ?? '' ) ) {
						$inside = $this->unpack( $drawings[ $last ][1] );
						if ( null !== $inside ) {
							$this->out .= "\n";
							$this->draw( $inside, isset( $inner['/Resources'] ) ? $this->dict( $inner['/Resources'] ) : $named, $depth + 1 );
							$this->out .= "\n";
						}
					}
				}
			} elseif ( 'ID' === $word ) {
				// A small picture written among the instructions: move past its data.
				if ( preg_match( '/[\x00\t\n\x0c\r ]EI(?=[\x00\t\n\x0c\r ]|$)/', $lexer->s, $found, PREG_OFFSET_CAPTURE, $lexer->p ) ) {
					$lexer->p = $found[0][1] + 3;
				} else {
					return;
				}
			}
			$held = array();
		}
	}

	/**
	 * The table for a font: how many bytes stand for one letter, and which letter each number is.
	 *
	 * @return array|null array( 'bytes' => 1 or 2, 'map' => number => letters or null, 'plain' => bool ).
	 *                    'plain' says a number without an entry is the letter with that number (as in plain text).
	 *                    Null when the font's letters cannot be told.
	 */
	private function font( $pointer ) {
		$key = ( is_array( $pointer ) && 'r' === $pointer[0] ) ? $pointer[1] : null;
		if ( null !== $key && array_key_exists( $key, $this->fonts ) ) {
			return $this->fonts[ $key ];
		}
		$font  = $this->dict( $pointer );
		$table = null;
		$wide  = '/Type0' === ( $font['/Subtype'] ?? '' );
		$map   = null;
		if ( isset( $font['/ToUnicode'] ) && is_array( $font['/ToUnicode'] ) && 'r' === $font['/ToUnicode'][0] ) {
			$data = $this->unpack( $font['/ToUnicode'][1] );
			$map  = null === $data ? null : $this->letter_map( $data );
		}
		if ( $map ) {
			// A font of the wide kind writes two bytes for a letter; every other font writes one.
			$table = array(
				'bytes' => $wide ? 2 : 1,
				'map'   => $map,
				'plain' => ! $wide,
			);
		} elseif ( ! $wide ) {
			$encoding = $this->get( $font['/Encoding'] ?? null );
			$details  = $this->dict( $font['/FontDescriptor'] ?? null );
			$own      = (int) $this->get( $details['/Flags'] ?? 0 ) & 4; // a font with an order of letters of its own.
			if ( null !== $encoding || ! $own ) {
				$changes = array();
				if ( is_array( $encoding ) && 'd' === $encoding[0] ) {
					$listed = $this->get( $encoding[1]['/Differences'] ?? null );
					$at     = 0;
					foreach ( ( is_array( $listed ) && 'a' === $listed[0] ) ? $listed[1] : array() as $entry ) {
						if ( is_int( $entry ) ) {
							$at = $entry;
						} elseif ( is_string( $entry ) ) {
							$changes[ $at++ ] = self::letter_named( substr( $entry, 1 ) );
						}
					}
				}
				$table = array(
					'bytes' => 1,
					'map'   => $changes,
					'plain' => true,
				);
			}
		}
		if ( null !== $key ) {
			$this->fonts[ $key ] = $table;
		}
		return $table;
	}

	/**
	 * The letter a font calls by a name: "seven" is 7, "hyphen" is -, "A" is A. Null when the name tells nothing.
	 */
	private static function letter_named( $name ) {
		static $names = array(
			'space'        => ' ',
			'zero'         => '0',
			'one'          => '1',
			'two'          => '2',
			'three'        => '3',
			'four'         => '4',
			'five'         => '5',
			'six'          => '6',
			'seven'        => '7',
			'eight'        => '8',
			'nine'         => '9',
			'hyphen'       => '-',
			'minus'        => '-',
			'endash'       => '-',
			'emdash'       => '-',
			'period'       => '.',
			'comma'        => ',',
			'colon'        => ':',
			'semicolon'    => ';',
			'slash'        => '/',
			'backslash'    => '\\',
			'underscore'   => '_',
			'parenleft'    => '(',
			'parenright'   => ')',
			'bracketleft'  => '[',
			'bracketright' => ']',
			'plus'         => '+',
			'equal'        => '=',
			'asterisk'     => '*',
			'numbersign'   => '#',
			'at'           => '@',
			'ampersand'    => '&',
			'percent'      => '%',
			'dollar'       => '$',
			'exclam'       => '!',
			'question'     => '?',
			'quotesingle'  => "'",
			'quoteright'   => "'",
			'quoteleft'    => "'",
			'quotedbl'     => '"',
			'less'         => '<',
			'greater'      => '>',
			'bar'          => '|',
			'nbspace'      => ' ',
		);
		if ( isset( $names[ $name ] ) ) {
			return $names[ $name ];
		}
		if ( 1 === strlen( $name ) && ctype_alpha( $name ) ) {
			return $name;
		}
		if ( preg_match( '/^uni([0-9A-Fa-f]{4})$/', $name, $found ) ) {
			return self::utf8( hexdec( $found[1] ) );
		}
		return null;
	}

	/**
	 * One letter, from its number in the world's list of letters (Unicode).
	 */
	private static function utf8( $number ) {
		if ( $number < 0x80 ) {
			return chr( $number );
		}
		if ( $number < 0x800 ) {
			return chr( 0xC0 | $number >> 6 ) . chr( 0x80 | $number & 0x3F );
		}
		if ( $number < 0x10000 ) {
			return chr( 0xE0 | $number >> 12 ) . chr( 0x80 | $number >> 6 & 0x3F ) . chr( 0x80 | $number & 0x3F );
		}
		return chr( 0xF0 | $number >> 18 & 0x07 ) . chr( 0x80 | $number >> 12 & 0x3F ) . chr( 0x80 | $number >> 6 & 0x3F ) . chr( 0x80 | $number & 0x3F );
	}

	/**
	 * Letters from the way a font's table writes them: two bytes for each, or four for the rarest.
	 */
	private static function utf16( $bytes ) {
		$out = '';
		$n   = strlen( $bytes ) - 1;
		for ( $i = 0; $i < $n; $i += 2 ) {
			$unit = ord( $bytes[ $i ] ) << 8 | ord( $bytes[ $i + 1 ] );
			if ( $unit >= 0xD800 && $unit < 0xDC00 && $i + 3 <= $n ) {
				$low  = ord( $bytes[ $i + 2 ] ) << 8 | ord( $bytes[ $i + 3 ] );
				$unit = 0x10000 + ( ( $unit & 0x3FF ) << 10 | $low & 0x3FF );
				$i   += 2;
			}
			$out .= self::utf8( $unit );
		}
		return $out;
	}

	/**
	 * Reads a font's own table of letters (its "ToUnicode" part).
	 *
	 * @return array number => letters.
	 */
	private function letter_map( $data ) {
		$lexer  = new Sxp_Pdf_Lexer( $data );
		$map    = array();
		$mode   = '';
		$held   = array();
		$steps  = 0;
		$number = function ( $bytes ) {
			$n = 0;
			foreach ( str_split( substr( $bytes, 0, 4 ) ) as $byte ) {
				$n = $n << 8 | ord( $byte );
			}
			return $n;
		};
		while ( null !== ( $token = $lexer->read() ) ) { // phpcs:ignore Generic.CodeAnalysis.AssignmentInCondition, WordPress.CodeAnalysis.AssignmentInCondition
			if ( ++$steps > 400000 || count( $map ) > 70000 ) {
				break;
			}
			if ( is_array( $token ) && 'k' === $token[0] ) {
				$word = $token[1];
				if ( 'beginbfchar' === $word || 'beginbfrange' === $word ) {
					$mode = $word;
				} elseif ( 0 === strpos( $word, 'end' ) ) {
					$mode = '';
				}
				$held = array();
				continue;
			}
			if ( '' === $mode ) {
				continue;
			}
			$held[] = $token;
			if ( 'beginbfchar' === $mode && 2 === count( $held ) ) {
				if ( is_array( $held[0] ) && 's' === $held[0][0] && is_array( $held[1] ) && 's' === $held[1][0] ) {
					$map[ $number( $held[0][1] ) ] = self::utf16( $held[1][1] );
				}
				$held = array();
			} elseif ( 'beginbfrange' === $mode && 3 === count( $held ) ) {
				list( $low, $high, $to ) = $held;
				$held                    = array();
				if ( ! is_array( $low ) || 's' !== $low[0] || ! is_array( $high ) || 's' !== $high[0] || ! is_array( $to ) ) {
					continue;
				}
				$low  = $number( $low[1] );
				$high = min( $number( $high[1] ), $low + 65535 );
				if ( 'a' === $to[0] ) {
					foreach ( $to[1] as $at => $one ) {
						if ( $low + $at <= $high && is_array( $one ) && 's' === $one[0] ) {
							$map[ $low + $at ] = self::utf16( $one[1] );
						}
					}
				} elseif ( 's' === $to[0] && strlen( $to[1] ) >= 2 ) {
					// The first number is the letter given; each next number is the next letter.
					$start = substr( $to[1], 0, -2 );
					$end   = ord( $to[1][ strlen( $to[1] ) - 2 ] ) << 8 | ord( $to[1][ strlen( $to[1] ) - 1 ] );
					for ( $code = $low; $code <= $high; $code++ ) {
						$unit         = ( $end + $code - $low ) & 0xFFFF;
						$map[ $code ] = self::utf16( $start . chr( $unit >> 8 ) . chr( $unit & 255 ) );
					}
				}
			}
		}
		return $map;
	}

	/**
	 * Turns the bytes of a piece of drawn text into letters, with the table of the font it is drawn in.
	 */
	private function letters( $bytes, $font ) {
		$n = strlen( $bytes );
		if ( null === $font ) {
			$this->count[0] += $n;
			$this->count[1] += $n;
			return '';
		}
		$out  = '';
		$step = $font['bytes'];
		$map  = $font['map'];
		for ( $i = 0; $i + $step <= $n; $i += $step ) {
			$code = 1 === $step ? ord( $bytes[ $i ] ) : ( ord( $bytes[ $i ] ) << 8 | ord( $bytes[ $i + 1 ] ) );
			++$this->count[0];
			if ( array_key_exists( $code, $map ) ) {
				if ( null === $map[ $code ] ) {
					++$this->count[1];
				} else {
					$out .= $map[ $code ];
				}
			} elseif ( $font['plain'] ) {
				// Plain text: the letters, digits and signs of a keyboard have the same numbers everywhere.
				$out .= ( $code >= 32 && $code < 127 ) ? chr( $code ) : ( 160 === $code || $code < 32 ? ' ' : '' );
			} else {
				++$this->count[1];
			}
		}
		return $out;
	}
}
