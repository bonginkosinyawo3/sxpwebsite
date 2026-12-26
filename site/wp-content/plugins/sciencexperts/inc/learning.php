<?php
/**
 * What a learner is enrolled in and how far they are, read from Tutor LMS's records for the dashboard.
 *
 * Tutor LMS keeps a course's topics as posts under the course, and a topic's steps (lessons, quizzes,
 * assignments) as posts under the topic, each in the order the tutor gave them. A finished lesson is a note
 * on the learner's account. This file reads those with WordPress's own functions, and asks Tutor LMS only
 * what it alone knows: which courses a person is enrolled in, and whether a quiz or an assignment was handed in.
 * With Tutor LMS switched off, a learner simply has no courses.
 *
 * It also reads what a lesson holds, for the course page: its recording, its text and its files.
 */

defined( 'ABSPATH' ) || exit;

/**
 * Tutor LMS's tools, when Tutor LMS is on and has the tool asked for.
 *
 * @param string $tool The name of one of its functions.
 * @return object|null
 */
function sxp_tutor_tools( $tool ) {
	if ( ! function_exists( 'tutor_utils' ) ) {
		return null;
	}
	$tools = tutor_utils();
	return is_callable( array( $tools, $tool ) ) ? $tools : null;
}

/**
 * The kinds of step a topic can hold, as Tutor LMS and its add-ons list them.
 */
function sxp_step_kinds() {
	$kinds = apply_filters( 'tutor_course_contents_post_types', array( 'lesson', 'tutor_quiz' ) );
	$kinds = is_array( $kinds ) ? array_filter( $kinds, 'is_string' ) : array();
	return array_values( array_unique( array_merge( array( 'lesson', 'tutor_quiz', 'tutor_assignments' ), $kinds ) ) );
}

/**
 * Is this course one of the year's: made by Course Set-Up, and the one its key stands for?
 */
function sxp_is_year_course( $course_id ) {
	$course_id = (int) $course_id;
	if ( ! $course_id || ! function_exists( 'sxp_course_id' ) ) {
		return false;
	}
	$key = (string) get_post_meta( $course_id, '_sxp_course_key', true );
	return '' !== $key && isset( sxp_courses_expected()[ $key ] ) && sxp_course_id( $key ) === $course_id;
}

/**
 * The year's courses a person is enrolled in, in the order of the catalogue. Only courses that are published.
 * Asked once for each person while a page is drawn.
 *
 * A member of the team (a tutor, a Subject Advisor, an administrator) is not enrolled in anything: for them these
 * are the courses they work with (sxp_team_course_ids() in inc/portal.php), so the dashboard's pages show them
 * what their learners see.
 *
 * @return int[] The courses' numbers.
 */
function sxp_learner_course_ids( $user_id ) {
	static $known = array();
	$user_id = (int) $user_id;
	if ( isset( $known[ $user_id ] ) ) {
		return $known[ $user_id ];
	}
	if ( $user_id && function_exists( 'sxp_is_team' ) && sxp_is_team( $user_id ) ) {
		$known[ $user_id ] = sxp_team_course_ids( $user_id );
		return $known[ $user_id ];
	}
	$tools = sxp_tutor_tools( 'get_enrolled_courses_ids_by_user' );
	if ( ! $tools || ! $user_id ) {
		return array();
	}
	$order = array_flip( array_keys( sxp_courses_expected() ) );
	$ours  = array();
	foreach ( array_unique( array_map( 'intval', (array) $tools->get_enrolled_courses_ids_by_user( $user_id ) ) ) as $id ) {
		if ( $id && 'publish' === get_post_status( $id ) && sxp_is_year_course( $id ) ) {
			$ours[ $order[ (string) get_post_meta( $id, '_sxp_course_key', true ) ] ] = $id;
		}
	}
	ksort( $ours );
	$known[ $user_id ] = array_values( $ours );
	return $known[ $user_id ];
}

/**
 * The learners of a course: the accounts with an enrolment in it that is in force, from Tutor LMS's own list. The
 * team is left out: an administrator who enrolled to look around is not in the class.
 *
 * @return int[] Account numbers, lowest first.
 */
function sxp_course_learner_ids( $course_id ) {
	$tools = sxp_tutor_tools( 'get_students_data_by_course_id' );
	if ( ! $tools || ! (int) $course_id ) {
		return array();
	}
	$ids = array();
	foreach ( array_unique( array_map( 'intval', (array) $tools->get_students_data_by_course_id( (int) $course_id, 'ID' ) ) ) as $learner ) {
		if ( $learner && ! ( function_exists( 'sxp_is_team' ) && sxp_is_team( $learner ) ) ) {
			$ids[] = $learner;
		}
	}
	sort( $ids );
	return $ids;
}

/**
 * Has the course's tutor hidden this step from learners and parents (owner, 9 Dec: the eye)? Kept on the step as
 * a note of our own, which Tutor LMS does not read: the step stays as it is in the course builder.
 */
function sxp_step_hidden( $step_id ) {
	return '1' === (string) get_post_meta( (int) $step_id, '_sxp_hidden', true );
}

/**
 * A course's steps, in order: each with its number, name, kind and the topic it belongs to.
 * Only what is published: a topic or a step still being written does not show. A step its tutor has hidden is
 * left out too, unless every step is asked for: learners and parents never get those, the team does.
 *
 * @param int  $course_id The course.
 * @param bool $all       True for the team's view: the hidden steps too, each marked.
 * @return array[] Each: id, title, kind (the kind of post), topic (the topic's name), topic_id,
 *                 n (a lesson's place among its topic's lessons, from 1; 0 for a quiz or an assignment),
 *                 icon (the sign beside it in the topic list: video, text, file, quiz or assignment),
 *                 hidden (true when its tutor has hidden it from learners).
 */
function sxp_course_steps( $course_id, $all = false ) {
	$common = array(
		'post_status'            => 'publish',
		'posts_per_page'         => -1,
		'orderby'                => 'menu_order',
		'order'                  => 'ASC',
		'no_found_rows'          => true,
		'suppress_filters'       => true,
		'update_post_term_cache' => false,
	);
	$topics = get_posts(
		array_merge(
			$common,
			array(
				'post_type'   => 'topics',
				'post_parent' => (int) $course_id,
			)
		)
	);
	if ( ! $topics ) {
		return array();
	}
	$in_topic = array();
	foreach ( $topics as $topic ) {
		$in_topic[ (int) $topic->ID ] = array();
	}
	$steps = get_posts(
		array_merge(
			$common,
			array(
				'post_type'       => sxp_step_kinds(),
				'post_parent__in' => array_keys( $in_topic ),
			)
		)
	);
	foreach ( $steps as $step ) {
		if ( isset( $in_topic[ (int) $step->post_parent ] ) ) {
			$in_topic[ (int) $step->post_parent ][] = $step;
		}
	}
	$list = array();
	foreach ( $topics as $topic ) {
		$n = 0;
		foreach ( $in_topic[ (int) $topic->ID ] as $step ) {
			$hidden = sxp_step_hidden( $step->ID );
			if ( $hidden && ! $all ) {
				continue;
			}
			$test = in_array( $step->post_type, array( 'tutor_quiz', 'tutor_assignments' ), true );
			if ( 'tutor_quiz' === $step->post_type ) {
				$icon = 'quiz';
			} elseif ( 'tutor_assignments' === $step->post_type ) {
				$icon = 'assignment';
			} elseif ( sxp_lesson_video( $step->ID ) ) {
				$icon = 'video';
			} else {
				// A lesson that is only a file shows the file's sign.
				$icon = ( '' === trim( (string) $step->post_content ) && sxp_lesson_files( $step->ID ) ) ? 'file' : 'text';
			}
			$list[] = array(
				'id'       => (int) $step->ID,
				'title'    => get_the_title( $step ),
				'kind'     => $step->post_type,
				'topic'    => get_the_title( $topic ),
				'topic_id' => (int) $topic->ID,
				'n'        => $test ? 0 : ++$n,
				'icon'     => $icon,
				'hidden'   => $hidden,
			);
		}
	}
	return $list;
}

/**
 * The course a step (a lesson, a quiz or an assignment) belongs to: the course of its topic. 0 when it has none.
 */
function sxp_step_course_id( $step_id ) {
	$topic = (int) wp_get_post_parent_id( (int) $step_id );
	if ( ! $topic || 'topics' !== get_post_type( $topic ) ) {
		return 0;
	}
	$course = (int) wp_get_post_parent_id( $topic );
	return ( $course && function_exists( 'sxp_tutor_course_type' ) && sxp_tutor_course_type() === get_post_type( $course ) ) ? $course : 0;
}

/**
 * May this person open this lesson on our course page? Only a published lesson in a published topic of one of
 * the year's courses that the person is enrolled in. A lesson its tutor has hidden opens for the team only.
 */
function sxp_lesson_is_open( $lesson_id, $user_id ) {
	$lesson_id = (int) $lesson_id;
	if ( ! $lesson_id || 'lesson' !== get_post_type( $lesson_id ) || 'publish' !== get_post_status( $lesson_id ) ) {
		return false;
	}
	if ( sxp_step_hidden( $lesson_id ) && ! ( function_exists( 'sxp_is_team' ) && sxp_is_team( $user_id ) ) ) {
		return false;
	}
	if ( 'publish' !== get_post_status( (int) wp_get_post_parent_id( $lesson_id ) ) ) {
		return false;
	}
	$course = sxp_step_course_id( $lesson_id );
	return $course && in_array( $course, sxp_learner_course_ids( $user_id ), true );
}

/**
 * A lesson's recording, as the course page plays it, or null when the lesson has none we can show.
 * Tutor LMS keeps a recording as a YouTube or Vimeo address, an uploaded video, a link to a video file, or an
 * embed code (what Microsoft Stream and others give). From an embed code only the frame's address is taken.
 *
 * @return array|null kind 'frame' with src, or kind 'file' with src and poster.
 */
function sxp_lesson_video( $lesson_id ) {
	$video = maybe_unserialize( get_post_meta( (int) $lesson_id, '_video', true ) );
	if ( ! is_array( $video ) ) {
		return null;
	}
	$text = function ( $key ) use ( $video ) {
		return is_string( $video[ $key ] ?? null ) ? trim( $video[ $key ] ) : '';
	};
	switch ( $text( 'source' ) ) {
		case 'youtube':
			if ( preg_match( '~(?:youtu\.be/|youtube(?:-nocookie)?\.com/(?:watch\?(?:[^#]*&)?v=|embed/|shorts/|live/|v/))([A-Za-z0-9_-]{6,20})~', $text( 'source_youtube' ), $m ) ) {
				return array(
					'kind' => 'frame',
					'src'  => 'https://www.youtube-nocookie.com/embed/' . $m[1] . '?rel=0',
				);
			}
			return null;
		case 'vimeo':
			if ( preg_match( '~vimeo\.com/(?:video/)?(\d+)(?:/([0-9a-f]+))?~', $text( 'source_vimeo' ), $m ) ) {
				return array(
					'kind' => 'frame',
					'src'  => 'https://player.vimeo.com/video/' . $m[1] . ( isset( $m[2] ) ? '?h=' . $m[2] : '' ),
				);
			}
			return null;
		case 'html5':
			$src = wp_get_attachment_url( (int) ( $video['source_video_id'] ?? 0 ) );
			return $src ? array(
				'kind'   => 'file',
				'src'    => (string) $src,
				'poster' => (string) wp_get_attachment_url( (int) ( $video['poster'] ?? 0 ) ),
			) : null;
		case 'external_url':
			$src = esc_url_raw( $text( 'source_external_url' ), array( 'https', 'http' ) );
			return '' !== $src ? array(
				'kind'   => 'file',
				'src'    => $src,
				'poster' => '',
			) : null;
		case 'embedded':
			if ( preg_match( '~<iframe\b[^>]*?\ssrc\s*=\s*(["\'])(.*?)\1~is', $text( 'source_embedded' ), $m ) ) {
				$src = esc_url_raw( html_entity_decode( trim( $m[2] ), ENT_QUOTES ), array( 'https' ) );
				return '' !== $src ? array(
					'kind' => 'frame',
					'src'  => $src,
				) : null;
			}
			return null;
	}
	return null;
}

/**
 * A lesson's text, made ready for the page the way WordPress makes a post's text ready: paragraphs, quotes and
 * dashes, a video address on a line of its own turned into its player, shortcodes, and pictures sized for the screen.
 * WordPress's own steps are called one by one, not its "the_content" filter, so that nothing another plugin
 * adds to every post (share buttons, related posts) lands inside a lesson.
 *
 * @param WP_Post $lesson The lesson.
 * @return string HTML, or '' for a lesson with no text.
 */
function sxp_lesson_text( $lesson ) {
	$text = (string) ( $lesson->post_content ?? '' );
	if ( '' === trim( $text ) ) {
		return '';
	}
	// A formula (22 Dec; the theme's assets/js/formulas.js draws it) is set aside first and put back at the end, as it
	// was typed: WordPress's tidying would otherwise curl its apostrophes, turn 2x3 into a multiplication sign and
	// break a formula typed over several lines.
	list( $text, $formulas ) = sxp_formulas_aside( $text );
	global $wp_embed;
	if ( is_object( $wp_embed ) ) {
		$text = $wp_embed->autoembed( $text );
	}
	// Text made of blocks carries its own paragraphs; anything else gets them from its line breaks.
	$text = has_blocks( $text ) ? do_blocks( $text ) : wpautop( $text );
	$text = wptexturize( $text );
	$text = shortcode_unautop( $text );
	$text = do_shortcode( $text );
	$text = wp_filter_content_tags( $text );
	return trim( $formulas ? strtr( $text, $formulas ) : $text );
}

/**
 * Sets the formulas in a text aside: each stretch between \( and \), \[ and \], or $$ and $$ becomes a word of
 * plain letters that nothing changes, to be put back afterwards with strtr().
 *
 * @return array The text with the words in place, and the words => the formulas as they were typed.
 */
function sxp_formulas_aside( $text ) {
	$kept = array();
	if ( false === strpos( $text, '\\(' ) && false === strpos( $text, '\\[' ) && false === strpos( $text, '$$' ) ) {
		return array( $text, $kept );
	}
	$text = (string) preg_replace_callback(
		'/\\\\\((.+?)\\\\\)|\\\\\[(.+?)\\\\\]|\$\$(.+?)\$\$/s',
		function ( $found ) use ( &$kept ) {
			// The word: letters only, so that no rule about numbers or punctuation meets it.
			$n    = count( $kept );
			$word = 'SXPFORMULA';
			do {
				$word .= chr( 97 + $n % 26 );
				$n     = intdiv( $n, 26 );
			} while ( $n > 0 );
			$word         .= 'END';
			$kept[ $word ] = $found[0];
			return $word;
		},
		$text
	);
	return array( $text, $kept );
}

/**
 * The short word in the square beside a file, by the file's ending.
 */
function sxp_file_word( $ext ) {
	$ext   = strtolower( (string) $ext );
	$words = array(
		'pdf'  => 'PDF',
		'doc'  => 'DOC',
		'docx' => 'DOC',
		'ppt'  => 'PPT',
		'pptx' => 'PPT',
		'xls'  => 'XLS',
		'xlsx' => 'XLS',
		'csv'  => 'XLS',
		'jpg'  => 'IMG',
		'jpeg' => 'IMG',
		'png'  => 'IMG',
		'gif'  => 'IMG',
		'webp' => 'IMG',
		'mp4'  => 'VID',
		'mov'  => 'VID',
		'mp3'  => 'AUD',
		'zip'  => 'ZIP',
	);
	return $words[ $ext ] ?? ( preg_match( '/^[a-z0-9]{1,4}$/', $ext ) ? strtoupper( $ext ) : 'FILE' );
}

/**
 * The files a tutor attached to a lesson, in the tutor's order. An assignment keeps its question paper the same
 * way, under a name of its own (_tutor_assignment_attachments).
 *
 * @param int    $lesson_id The lesson, or the assignment.
 * @param string $key       The name Tutor LMS keeps the list under.
 * @return array[] Each: name, url, word (the short word for the file's kind).
 */
function sxp_lesson_files( $lesson_id, $key = '_tutor_attachments' ) {
	$ids   = maybe_unserialize( get_post_meta( (int) $lesson_id, $key, true ) );
	$files = array();
	foreach ( is_array( $ids ) ? $ids : array() as $id ) {
		$url = is_scalar( $id ) ? wp_get_attachment_url( (int) $id ) : false;
		if ( ! $url ) {
			continue;
		}
		$files[] = array(
			'name' => get_the_title( (int) $id ),
			'url'  => (string) $url,
			'word' => sxp_file_word( pathinfo( (string) wp_parse_url( $url, PHP_URL_PATH ), PATHINFO_EXTENSION ) ),
		);
	}
	return $files;
}

/**
 * Has this person finished this step? A lesson: marked complete. A quiz or an assignment: handed in (inc/assessments.php).
 */
function sxp_step_done( $step, $user_id ) {
	if ( 'tutor_quiz' === $step['kind'] ) {
		return sxp_quiz_sent( $step['id'], $user_id );
	}
	if ( 'tutor_assignments' === $step['kind'] ) {
		$tools = sxp_tutor_tools( 'is_assignment_submitted' );
		return $tools ? (bool) $tools->is_assignment_submitted( (int) $step['id'], (int) $user_id ) : false;
	}
	return (bool) get_user_meta( (int) $user_id, '_tutor_completed_lesson_id_' . (int) $step['id'], true );
}

/**
 * One course as one person sees it: its steps in order, each marked done or not. A step its tutor has hidden is
 * not there for a learner, so it is not counted and Previous and Next pass over it; the team gets every step.
 *
 * @return array id, title, steps (as sxp_course_steps(), each with done), done (how many),
 *               next (the place in steps of the first one not done, or of the last when all are; null with no steps).
 */
function sxp_course_view( $course_id, $user_id ) {
	$steps = sxp_course_steps( $course_id, function_exists( 'sxp_is_team' ) && sxp_is_team( $user_id ) );
	$done  = 0;
	$next  = null;
	foreach ( $steps as $at => $step ) {
		$steps[ $at ]['done'] = sxp_step_done( $step, $user_id );
		if ( $steps[ $at ]['done'] ) {
			++$done;
		} elseif ( null === $next ) {
			$next = $at;
		}
	}
	if ( null === $next && $steps ) {
		$next = count( $steps ) - 1;
	}
	return array(
		'id'    => (int) $course_id,
		'title' => get_the_title( (int) $course_id ),
		'steps' => $steps,
		'done'  => $done,
		'next'  => $next,
	);
}

/**
 * A person's courses as the dashboard shows them.
 *
 * @return array[] Each: id, key (the course's key, such as caps-11-mathematics), title, curric (as people read it: CAPS),
 *                 grade, subject, total (steps), done (steps finished), topics (how many topics hold those steps),
 *                 hidden (how many of the steps are hidden from learners: only the team is given those),
 *                 topic (the topic of the first step not yet finished, or of the last step when all are),
 *                 link (that step's address, or the course's own when it has no steps yet).
 */
function sxp_learner_courses( $user_id ) {
	$courses = array();
	$known   = sxp_courses_expected();
	foreach ( sxp_learner_course_ids( $user_id ) as $id ) {
		$view      = sxp_course_view( $id, $user_id );
		$next      = null === $view['next'] ? null : $view['steps'][ $view['next'] ];
		// The curriculum, grade and subject are the ones the course's key stands for.
		$key       = (string) get_post_meta( $id, '_sxp_course_key', true );
		$course    = $known[ $key ];
		$courses[] = array(
			'id'      => $id,
			'key'     => $key,
			'title'   => $view['title'],
			'curric'  => $course['label'],
			'grade'   => (string) $course['grade'],
			'subject' => $course['subject'],
			'total'   => count( $view['steps'] ),
			'topics'  => count( array_unique( array_column( $view['steps'], 'topic_id' ) ) ),
			'hidden'  => count( array_filter( array_column( $view['steps'], 'hidden' ) ) ),
			'done'    => $view['done'],
			'topic'   => $next ? $next['topic'] : '',
			'link'    => (string) get_permalink( $next ? $next['id'] : $id ),
		);
	}
	return $courses;
}
