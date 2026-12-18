<?php
/**
 * Class plans (owner, 17 Dec: "Class plans posted by tutors"; 18 Dec: "add class plans to the site"): what a live
 * lesson will be about, posted by its tutor before the lesson. The mock: mock/templates/class-plans.html.
 *
 * A plan has five parts, as in the mock: the topic (the only one that must be there), what the class is about, the
 * points it covers, what to do before it, and the materials (files). It belongs to one lesson on one date: the
 * course, the day and the starting time. Learners and parents read it in Class Details (the theme's inc/live.php).
 *
 * Who may post one: the course's own tutor, and an administrator for any course (Proposed). Only for a lesson that
 * is still ahead, in the next seven days, which is what the Class Plans page lists.
 *
 * A plan is kept as a record of its own (the topic is its title, whoever saved it first its author). The materials
 * go to the Media Library, as a lesson's files do, so the file viewer opens them. Nothing here is emailed.
 * The page and its form are the theme's (page-class-plans.php, assets/js/plans.js).
 *
 * @package ScienceXperts
 */

defined( 'ABSPATH' ) || exit;

/**
 * The name class plans are kept under.
 */
function sxp_plan_type() {
	return 'sxp_class_plan';
}

add_action(
	'init',
	function () {
		register_post_type(
			sxp_plan_type(),
			array(
				'labels'       => array(
					'name'          => 'Class Plans',
					'singular_name' => 'Class Plan',
				),
				'public'       => false,
				'show_ui'      => false,
				'show_in_rest' => false,
				'supports'     => array( 'title', 'author' ),
				'rewrite'      => false,
				'query_var'    => false,
			)
		);
	}
);

/**
 * How much a plan may hold. A plan is read on a phone before a lesson, so it stays short.
 */
function sxp_plan_limits() {
	return array(
		'topic'  => 150,
		'about'  => 800,
		'points' => 10,
		'point'  => 160,
		'prep'   => 500,
		'files'  => 6,
		'file'   => 20 * MB_IN_BYTES,
	);
}

/**
 * The kinds of file a plan's materials may be, as WordPress names them: the ones the mock's form takes.
 */
function sxp_plan_file_kinds() {
	return array(
		'pdf'      => 'application/pdf',
		'doc'      => 'application/msword',
		'docx'     => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
		'ppt'      => 'application/vnd.ms-powerpoint',
		'pptx'     => 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
		'xls'      => 'application/vnd.ms-excel',
		'xlsx'     => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
		'jpg|jpeg' => 'image/jpeg',
		'png'      => 'image/png',
	);
}

/**
 * How long a line is, in characters as a person counts them (an accented letter is one).
 */
function sxp_plan_len( $line ) {
	return function_exists( 'mb_strlen' ) ? mb_strlen( (string) $line, 'UTF-8' ) : strlen( (string) $line );
}

/**
 * The short word beside a material's name, as the mock's form writes it: a picture by its own kind (JPG, PNG).
 *
 * @param string $ext The file's ending.
 */
function sxp_plan_file_word( $ext ) {
	$ext   = strtolower( (string) $ext );
	$words = array(
		'jpg'  => 'JPG',
		'jpeg' => 'JPG',
		'png'  => 'PNG',
	);
	return $words[ $ext ] ?? sxp_file_word( $ext );
}

/**
 * The lines the form shows when something is not right.
 */
function sxp_plan_words( $which ) {
	$limits = sxp_plan_limits();
	$lines  = array(
		'topic'  => 'Add the topic first.',
		'long'   => 'Keep the topic under ' . $limits['topic'] . ' characters.',
		'about'  => 'Keep this under ' . $limits['about'] . ' characters.',
		'points' => 'Keep to ' . $limits['points'] . ' points, each under ' . $limits['point'] . ' characters.',
		'prep'   => 'Keep this under ' . $limits['prep'] . ' characters.',
		'kind'   => 'Add PDF, Word, PowerPoint or Excel files, or JPG or PNG pictures.',
		'big'    => 'A file is too big. The limit is ' . (int) round( $limits['file'] / MB_IN_BYTES ) . ' MB for each file.',
		'many'   => 'A class plan takes up to ' . $limits['files'] . ' files.',
		'lost'   => 'A file did not upload. Please try again.',
		'all'    => 'The files are too big to send together. Add fewer files and try again.',
		'again'  => 'Something went wrong while sending the form. Please try again.',
		'gone'   => 'That lesson is no longer in the next seven days.',
		'often'  => 'Too many class plans were saved from this connection. Please try again in an hour.',
		'keep'   => 'We could not save the class plan just now. Please try again in a few minutes.',
	);
	return $lines[ $which ] ?? '';
}

/**
 * The name one lesson on one date goes by, in an address and in the records: caps-11-life-sciences-20270209-1800.
 *
 * @param array $lesson From sxp_lesson_on().
 */
function sxp_plan_key( $lesson ) {
	return $lesson['course'] . '-' . $lesson['start']->format( 'Ymd-Hi' );
}

/**
 * May this person post a class plan at all? A tutor and an administrator may.
 *
 * @param int|WP_User $user An account, or its number.
 */
function sxp_plan_poster( $user ) {
	$user = is_object( $user ) ? $user : get_userdata( (int) $user );
	return $user && ! empty( $user->ID ) && ( user_can( $user, 'manage_options' ) || sxp_is_tutor( $user ) );
}

/**
 * May this person post or change the plan of this lesson? The course's own tutor, and an administrator.
 *
 * @param int|WP_User $user   An account, or its number.
 * @param array       $lesson From sxp_lesson_on().
 */
function sxp_plan_may_edit( $user, $lesson ) {
	$user = is_object( $user ) ? $user : get_userdata( (int) $user );
	if ( ! $user || empty( $user->ID ) || ! is_array( $lesson ) || empty( $lesson['course'] ) ) {
		return false;
	}
	return user_can( $user, 'manage_options' ) || sxp_team_teaches( $user, (string) $lesson['course'] );
}

/**
 * The live lessons a person may post a plan for: the ones ahead, in their own courses, soonest first.
 *
 * @return array[] Each from sxp_lesson_on().
 */
function sxp_plan_lessons( $user_id, $days = 7 ) {
	$lessons = array();
	if ( ! sxp_plan_poster( (int) $user_id ) ) {
		return $lessons;
	}
	foreach ( sxp_learner_lessons( (int) $user_id, $days ) as $lesson ) {
		if ( sxp_plan_may_edit( (int) $user_id, $lesson ) ) {
			$lessons[] = $lesson;
		}
	}
	sxp_plans_load( $lessons );
	return $lessons;
}

/**
 * One of those lessons, by its name in the address, or null.
 */
function sxp_plan_lesson( $user_id, $key ) {
	foreach ( sxp_plan_lessons( $user_id ) as $lesson ) {
		if ( sxp_plan_key( $lesson ) === $key ) {
			return $lesson;
		}
	}
	return null;
}

/**
 * The plans read so far while this page is drawn: lesson's name => the plan, or null when the lesson has none.
 *
 * @param string|null $key  With a name: that lesson's entry is set to $plan.
 * @param array|null  $plan The plan, or null.
 */
function sxp_plans_known( $key = null, $plan = null ) {
	static $known = array();
	if ( null !== $key ) {
		$known[ $key ] = $plan;
	}
	return $known;
}

/**
 * Reads the plans of these lessons in one go, so a page of lessons asks once.
 *
 * @param array[] $lessons Each from sxp_lesson_on().
 */
function sxp_plans_load( $lessons ) {
	$known = sxp_plans_known();
	$keys  = array();
	foreach ( $lessons as $lesson ) {
		$key = sxp_plan_key( $lesson );
		if ( ! array_key_exists( $key, $known ) ) {
			$keys[ $key ] = true;
		}
	}
	if ( ! $keys ) {
		return;
	}
	$found = get_posts(
		array(
			'post_type'        => sxp_plan_type(),
			'post_status'      => 'publish',
			'posts_per_page'   => 300,
			'orderby'          => 'ID',
			'order'            => 'ASC',
			'no_found_rows'    => true,
			'suppress_filters' => true,
			'meta_query'       => array( // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_query -- one short list of lessons, asked once a page.
				array(
					'key'     => '_sxp_plan_key',
					'value'   => array_map( 'strval', array_keys( $keys ) ),
					'compare' => 'IN',
				),
			),
		)
	);
	foreach ( array_keys( $keys ) as $key ) {
		sxp_plans_known( (string) $key, null );
	}
	// Should a lesson ever have two (two people saving at the same moment), the later one counts.
	foreach ( $found as $post ) {
		$key = (string) get_post_meta( $post->ID, '_sxp_plan_key', true );
		if ( isset( $keys[ $key ] ) ) {
			sxp_plans_known( $key, sxp_plan_read( $post ) );
		}
	}
}

/**
 * A plan as the pages use it, from its record.
 *
 * @return array id, topic, about, outline (the points), prep, files (each: id, name, url, word), by (who posted
 *               it) and by_name.
 */
function sxp_plan_read( $post ) {
	$kept  = get_post_meta( $post->ID, '_sxp_plan', true );
	$kept  = is_array( $kept ) ? $kept : array();
	$files = array();
	foreach ( (array) ( $kept['files'] ?? array() ) as $id ) {
		$url = is_scalar( $id ) ? wp_get_attachment_url( (int) $id ) : false;
		if ( $url ) {
			$files[] = array(
				'id'   => (int) $id,
				'name' => (string) get_the_title( (int) $id ),
				'url'  => (string) $url,
				'word' => sxp_plan_file_word( pathinfo( (string) wp_parse_url( $url, PHP_URL_PATH ), PATHINFO_EXTENSION ) ),
			);
		}
	}
	$author = get_userdata( (int) $post->post_author );
	return array(
		'id'      => (int) $post->ID,
		'topic'   => (string) $post->post_title,
		'about'   => is_string( $kept['about'] ?? null ) ? $kept['about'] : '',
		'outline' => array_values( array_filter( (array) ( $kept['outline'] ?? array() ), 'is_string' ) ),
		'prep'    => is_string( $kept['prep'] ?? null ) ? $kept['prep'] : '',
		'files'   => $files,
		'by'      => (int) $post->post_author,
		'by_name' => $author ? (string) $author->display_name : '',
	);
}

/**
 * The plan of one lesson, or null when its tutor has not posted one.
 *
 * @param array $lesson From sxp_lesson_on().
 */
function sxp_plan_for( $lesson ) {
	sxp_plans_load( array( $lesson ) );
	return sxp_plans_known()[ sxp_plan_key( $lesson ) ] ?? null;
}

// ---------- What the form sends ----------

/**
 * What came of the form, for the page to show: errors (box => line; 'form' for the whole form) and values (what
 * was typed, so it is not lost: topic, about, outline, prep, keep).
 */
function sxp_plan_try( $set = null ) {
	static $try = array(
		'errors' => array(),
		'values' => null,
	);
	if ( is_array( $set ) ) {
		$try = $set + array(
			'errors' => array(),
			'values' => null,
		);
	}
	return $try;
}

/**
 * The one-time code a plan's form carries.
 */
function sxp_plan_code( $user_id, $key ) {
	return wp_create_nonce( 'sxp_plan_' . (int) $user_id . '_' . $key );
}

/**
 * Looks at one file sent as a material, without keeping it.
 *
 * @param array $file One file as PHP hands it over.
 * @return string '' when it can be kept, else which line says why not: big, lost or kind.
 */
function sxp_plan_file_problem( $file ) {
	$size = isset( $file['size'] ) && is_scalar( $file['size'] ) ? (int) $file['size'] : 0;
	if ( in_array( (int) $file['error'], array( UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE ), true ) || $size > sxp_plan_limits()['file'] ) {
		return 'big';
	}
	$tmp = isset( $file['tmp_name'] ) && is_string( $file['tmp_name'] ) ? $file['tmp_name'] : '';
	// Only a file PHP itself received with this form is read. (The project's tests hand files over differently.)
	$received = '' !== $tmp && ( is_uploaded_file( $tmp ) || ( defined( 'SXP_TESTING' ) && SXP_TESTING && is_file( $tmp ) ) );
	if ( UPLOAD_ERR_OK !== (int) $file['error'] || ! $received || $size < 1 ) {
		return 'lost';
	}
	// The file's ending and what the file really is must both be one of the kinds a plan takes.
	$kinds = sxp_plan_file_kinds();
	$found = wp_check_filetype_and_ext( $tmp, isset( $file['name'] ) && is_string( $file['name'] ) ? $file['name'] : '', $kinds );
	if ( empty( $found['ext'] ) || empty( $found['type'] ) || ! in_array( $found['type'], $kinds, true ) ) {
		return 'kind';
	}
	// phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- a file PHP just received, read from this server's own disk.
	$start = (string) file_get_contents( $tmp, false, null, 0, 1024 );
	// WordPress lets a plain zip pass for any document its ending names: a PDF must start as a PDF does, and a
	// newer Office file as the zip inside it does.
	if ( ( 'application/pdf' === $found['type'] && false === strpos( $start, '%PDF-' ) ) || ( in_array( $found['ext'], array( 'docx', 'pptx', 'xlsx' ), true ) && 0 !== strpos( $start, "PK\x03\x04" ) ) ) {
		return 'kind';
	}
	return '';
}

/**
 * Runs before the Class Plans page is drawn: saves the plan its form sent.
 * The lesson is named in the address (?plan=), so it is still known when a form too big for the site arrives empty.
 */
function sxp_plan_handle() {
	if ( ! sxp_is_post() || ! is_user_logged_in() || ! is_page( 'class-plans' ) ) {
		return;
	}
	// phpcs:disable WordPress.Security.NonceVerification.Missing -- the code is checked below; this only tells an empty form apart.
	if ( empty( $_POST ) ) {
		// PHP drops every box of a form that is bigger than the site takes.
		if ( (int) ( $_SERVER['CONTENT_LENGTH'] ?? 0 ) > 0 ) {
			sxp_plan_try( array( 'errors' => array( 'files' => sxp_plan_words( 'all' ) ) ) );
		}
		return;
	}
	// phpcs:enable
	if ( 'save' !== sxp_posted( 'sxp_plan' ) ) {
		return;
	}
	$user_id = get_current_user_id();
	$key     = sxp_asked( 'plan' );
	$lesson  = sxp_plan_lesson( $user_id, $key );
	if ( ! $lesson ) {
		sxp_plan_try( array( 'errors' => array( 'form' => sxp_plan_words( sxp_plan_poster( $user_id ) ? 'gone' : 'again' ) ) ) );
		return;
	}
	$limits = sxp_plan_limits();
	$had    = sxp_plan_for( $lesson );
	$topic  = trim( preg_replace( '/\s+/', ' ', sxp_posted( 'topic' ) ) );
	$about  = sxp_posted( 'about', 'message' );
	$prep   = sxp_posted( 'prep', 'message' );
	$typed  = sxp_posted( 'outline', 'message' );
	$points = array();
	foreach ( explode( "\n", $typed ) as $point ) {
		$point = trim( preg_replace( '/\s+/', ' ', $point ) );
		if ( '' !== $point ) {
			$points[] = $point;
		}
	}
	// The files already on the plan that the form still lists.
	$keep = array();
	foreach ( $had ? $had['files'] : array() as $file ) {
		if ( in_array( (string) $file['id'], sxp_posted_list( 'keep' ), true ) ) {
			$keep[] = (int) $file['id'];
		}
	}
	$values = array(
		'topic'   => $topic,
		'about'   => $about,
		'outline' => implode( "\n", $points ),
		'prep'    => $prep,
		'keep'    => $keep,
	);
	if ( ! wp_verify_nonce( sxp_posted( 'code' ), 'sxp_plan_' . $user_id . '_' . $key ) ) {
		sxp_plan_try(
			array(
				'errors' => array( 'form' => sxp_plan_words( 'again' ) ),
				'values' => $values,
			)
		);
		return;
	}
	$errors = array();
	if ( '' === $topic ) {
		$errors['topic'] = sxp_plan_words( 'topic' );
	} elseif ( sxp_plan_len( $topic ) > $limits['topic'] ) {
		$errors['topic'] = sxp_plan_words( 'long' );
	}
	if ( sxp_plan_len( $about ) > $limits['about'] ) {
		$errors['about'] = sxp_plan_words( 'about' );
	}
	if ( count( $points ) > $limits['points'] || ( $points && max( array_map( 'sxp_plan_len', $points ) ) > $limits['point'] ) ) {
		$errors['outline'] = sxp_plan_words( 'points' );
	}
	if ( sxp_plan_len( $prep ) > $limits['prep'] ) {
		$errors['prep'] = sxp_plan_words( 'prep' );
	}
	$sent = sxp_upload_list( 'materials' );
	if ( count( $keep ) + count( $sent ) > $limits['files'] ) {
		$errors['files'] = sxp_plan_words( 'many' );
	} else {
		foreach ( $sent as $file ) {
			$problem = sxp_plan_file_problem( $file );
			if ( '' !== $problem ) {
				$errors['files'] = sxp_plan_words( $problem );
				break;
			}
		}
	}
	if ( ! $errors && ! sxp_within_limit( 'class-plan-' . $user_id, 60 ) ) {
		$errors['form'] = sxp_plan_words( 'often' );
	}
	if ( $errors ) {
		sxp_plan_try(
			array(
				'errors' => $errors,
				'values' => $values,
			)
		);
		return;
	}

	// The record: the topic is its title. Whoever posted the plan first stays its author.
	if ( $had ) {
		$id = (int) $had['id'];
		wp_update_post(
			wp_slash(
				array(
					'ID'         => $id,
					'post_title' => $topic,
				)
			)
		);
	} else {
		$id = wp_insert_post(
			wp_slash(
				array(
					'post_type'   => sxp_plan_type(),
					'post_status' => 'publish',
					'post_title'  => $topic,
					'post_author' => $user_id,
				)
			),
			true
		);
		if ( is_wp_error( $id ) || ! $id ) {
			sxp_plan_try(
				array(
					'errors' => array( 'form' => sxp_plan_words( 'keep' ) ),
					'values' => $values,
				)
			);
			return;
		}
		$id = (int) $id;
		update_post_meta( $id, '_sxp_plan_key', wp_slash( $key ) );
	}

	// The new materials go to the Media Library, each under its file's name, as a lesson's files are kept.
	$lost = false;
	if ( $sent && ! function_exists( 'media_handle_upload' ) ) {
		require_once ABSPATH . 'wp-admin/includes/file.php';
		require_once ABSPATH . 'wp-admin/includes/image.php';
		require_once ABSPATH . 'wp-admin/includes/media.php';
	}
	foreach ( $sent as $file ) {
		$_FILES['sxp_material'] = $file;
		$made                   = media_handle_upload(
			'sxp_material',
			$id,
			wp_slash( array( 'post_title' => sanitize_text_field( pathinfo( (string) $file['name'], PATHINFO_FILENAME ) ) ) ),
			array(
				'test_form' => false,
				'mimes'     => sxp_plan_file_kinds(),
			)
		);
		if ( is_wp_error( $made ) || ! $made ) {
			$lost = true;
			continue;
		}
		$keep[] = (int) $made;
	}
	unset( $_FILES['sxp_material'] );

	update_post_meta(
		$id,
		'_sxp_plan',
		wp_slash(
			array(
				'about'   => $about,
				'outline' => $points,
				'prep'    => $prep,
				'files'   => $keep,
			)
		)
	);
	// A file taken off the plan goes from the Media Library too, when it was put there for this plan.
	foreach ( $had ? $had['files'] : array() as $file ) {
		if ( ! in_array( (int) $file['id'], $keep, true ) && 'attachment' === get_post_type( (int) $file['id'] ) && (int) wp_get_post_parent_id( (int) $file['id'] ) === $id ) {
			wp_delete_attachment( (int) $file['id'], true );
		}
	}
	nocache_headers();
	wp_safe_redirect( sxp_page_url( 'plans', array( 'did' => $lost ? 'some' : 'saved' ) ) );
	exit;
}
add_action( 'template_redirect', 'sxp_plan_handle', 5 );

// A plan that is deleted takes its materials with it.
add_action(
	'before_delete_post',
	function ( $id ) {
		if ( sxp_plan_type() !== get_post_type( $id ) ) {
			return;
		}
		$kept = get_post_meta( $id, '_sxp_plan', true );
		foreach ( (array) ( is_array( $kept ) ? ( $kept['files'] ?? array() ) : array() ) as $file ) {
			if ( is_scalar( $file ) && 'attachment' === get_post_type( (int) $file ) && (int) wp_get_post_parent_id( (int) $file ) === (int) $id ) {
				wp_delete_attachment( (int) $file, true );
			}
		}
	}
);
