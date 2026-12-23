<?php
/**
 * Marking (owner, 5 Dec: "Marking: tutor views scripts, marks them, returns the marked script and mark. Option to
 * return all at once or individually."; 23 Dec: build it properly. Proposed in its details).
 *
 * A script is what one learner handed in for an assignment: the note Tutor LMS keeps of it (inc/assess-do.php,
 * sxp_assignment_hand_in()), the newest one when an assignment was handed in more than once. The tutor of the
 * course, the Subject Advisor of its subject and a director open its files, give it a mark and a comment, and add
 * the marked script as files. A VA has no Marking.
 *
 * Where a script stands:
 *   todo  no mark yet.
 *   held  marked, and not returned: the mark, the comment and the marked script are kept with the note under our
 *         own name (sxp_mark_held), where nothing shows them to the learner.
 *   back  returned: the mark, the comment and the time are written under the names Tutor LMS uses itself
 *         (assignment_mark, instructor_note, evaluate_time; not proven yet, as inc/assessments.php says), so the
 *         learner's pages and Tutor LMS's own screens show them; the marked script's files are kept beside them
 *         (sxp_marked_files). A script marked on Tutor LMS's own screen counts as returned too.
 *
 * The marked script's files are locked like the learner's own (the sxp-work folder) and open through the
 * assignment's page for the people sxp_work_may_see() names, once the script is returned. The learner and their
 * parents are emailed when it is returned: the email carries no mark, no comment and no file. A returned mark can
 * still be corrected; nobody is emailed again.
 */

defined( 'ABSPATH' ) || exit;

/**
 * The Marking page's address.
 */
function sxp_marking_page_url( $args = array() ) {
	return sxp_page_url( 'marking', $args );
}

/**
 * The limits of a mark's form (Proposed): how many files a marked script is, and how long the comment may be.
 */
function sxp_marking_limits() {
	return array(
		'files'   => 5,
		'comment' => 2000,
	);
}

/**
 * The kinds of file a marked script may be: a PDF or photos.
 */
function sxp_marking_kinds() {
	return sxp_file_kinds();
}

/**
 * May this person mark this assignment's scripts? A director any; a tutor those of their own courses; a Subject
 * Advisor those of their subjects' courses. Never a VA.
 *
 * @param int|WP_User $user          An account, or its number.
 * @param int         $assignment_id The assignment.
 */
function sxp_marking_may( $user, $assignment_id ) {
	$user = is_object( $user ) ? $user : get_userdata( (int) $user );
	if ( ! $user || empty( $user->ID ) || 'assignment' !== sxp_assess_kind( $assignment_id ) ) {
		return false;
	}
	if ( user_can( $user, 'manage_options' ) ) {
		return true;
	}
	if ( sxp_is_va( $user ) ) {
		return false;
	}
	$key = (string) get_post_meta( sxp_step_course_id( $assignment_id ), '_sxp_course_key', true );
	return '' !== $key && ( sxp_team_teaches( $user, $key ) || sxp_team_advises( $user, $key ) );
}

/**
 * What an assignment is out of, as a number; 0 when its tutor has set no total.
 */
function sxp_marking_total( $assignment_id ) {
	$tools = sxp_tutor_tools( 'get_assignment_option' );
	$of    = $tools ? $tools->get_assignment_option( (int) $assignment_id, 'total_mark' ) : '';
	return is_numeric( $of ) && (float) $of > 0 ? (float) $of : 0.0;
}

/**
 * A mark as it is written: "22.5", "30". No more than two places after the point.
 */
function sxp_marking_number( $mark ) {
	return (string) round( (float) $mark, 2 );
}

/**
 * The tutor's words as plain text, for the comment box: Tutor LMS's own screen may have saved them as HTML.
 */
function sxp_marking_plain( $said ) {
	$said = preg_replace( '#<br\s*/?>|</p>#i', "\n", (string) $said );
	return trim( preg_replace( "/\n{3,}/", "\n\n", wp_strip_all_tags( $said ) ) );
}

/**
 * The files kept under one name with a note, the whole ones only.
 *
 * @return array[] Each as sxp_file_lock() gives it, with its name.
 */
function sxp_marking_kept( $note_id, $name ) {
	$kept = get_comment_meta( (int) $note_id, $name, true );
	return array_values( array_filter( is_array( $kept ) ? $kept : array(), 'sxp_file_is_kept' ) );
}

/**
 * One script, from the note Tutor LMS keeps of it.
 *
 * @param object $note The note (a comment on the assignment).
 * @return array id (the note's number), assignment, learner, name, sent (when it was handed in), files (how many
 *               files were handed in on our page), state (todo, held or back), mark ('' when there is none),
 *               comment (plain text), marked (the marked script's files, as kept), at (when it was marked, or
 *               returned once it is back; 0 when not known).
 */
function sxp_marking_script( $note ) {
	$id      = (int) $note->comment_ID;
	$learner = (int) $note->user_id;
	$user    = get_userdata( $learner );
	$work    = get_comment_meta( $id, 'sxp_work_files', true );
	$one     = array(
		'id'         => $id,
		'assignment' => (int) $note->comment_post_ID,
		'learner'    => $learner,
		'name'       => $user ? (string) $user->display_name : 'A learner whose account is closed',
		'sent'       => max( 1, sxp_gmt_clock( $note->comment_date_gmt ?? '' ) ),
		'files'      => is_array( $work ) ? count( array_filter( $work, 'sxp_file_is_kept' ) ) : 0,
		'state'      => 'todo',
		'mark'       => '',
		'comment'    => '',
		'marked'     => array(),
		'at'         => 0,
	);
	$got     = get_comment_meta( $id, 'assignment_mark', true );
	$held    = get_comment_meta( $id, 'sxp_mark_held', true );
	if ( '' !== (string) $got ) {
		$back = (int) get_comment_meta( $id, 'sxp_mark_returned', true );
		$one  = array(
			'state'   => 'back',
			'mark'    => sxp_marking_number( $got ),
			'comment' => sxp_marking_plain( get_comment_meta( $id, 'instructor_note', true ) ),
			'marked'  => sxp_marking_kept( $id, 'sxp_marked_files' ),
			'at'      => $back ? $back : sxp_tutor_clock( get_comment_meta( $id, 'evaluate_time', true ) ),
		) + $one;
	} elseif ( is_array( $held ) && isset( $held['mark'] ) ) {
		$one = array(
			'state'   => 'held',
			'mark'    => sxp_marking_number( $held['mark'] ),
			'comment' => (string) ( $held['comment'] ?? '' ),
			'marked'  => array_values( array_filter( (array) ( $held['files'] ?? array() ), 'sxp_file_is_kept' ) ),
			'at'      => (int) ( $held['at'] ?? 0 ),
		) + $one;
	}
	return $one;
}

/**
 * The scripts handed in for an assignment: each learner's newest, the one waiting longest first.
 *
 * @return array[] Each as sxp_marking_script().
 */
function sxp_marking_scripts( $assignment_id ) {
	static $known = array();
	$assignment_id = (int) $assignment_id;
	if ( isset( $known[ $assignment_id ] ) ) {
		return $known[ $assignment_id ];
	}
	$notes  = get_comments(
		array(
			'post_id' => $assignment_id,
			'type'    => 'tutor_assignment',
			'status'  => 'submitted',
			'number'  => 1000,
			'orderby' => 'comment_ID',
			'order'   => 'ASC',
		)
	);
	$latest = array();
	foreach ( is_array( $notes ) ? $notes : array() as $note ) {
		$learner = (int) ( $note->user_id ?? 0 );
		if ( $learner && ( ! isset( $latest[ $learner ] ) || (int) $note->comment_ID > (int) $latest[ $learner ]->comment_ID ) ) {
			$latest[ $learner ] = $note;
		}
	}
	$scripts = array_map( 'sxp_marking_script', array_values( $latest ) );
	usort(
		$scripts,
		function ( $a, $b ) {
			return array( $a['sent'], $a['id'] ) <=> array( $b['sent'], $b['id'] );
		}
	);
	$known[ $assignment_id ] = $scripts;
	return $scripts;
}

/**
 * One script by its note's number, when it is the newest its learner handed in for this assignment; else null.
 */
function sxp_marking_get( $assignment_id, $script_id ) {
	foreach ( sxp_marking_scripts( $assignment_id ) as $one ) {
		if ( $one['id'] === (int) $script_id ) {
			return $one;
		}
	}
	return null;
}

/**
 * How many of these scripts stand where: todo, held, back.
 */
function sxp_marking_count( $scripts ) {
	$count = array(
		'todo' => 0,
		'held' => 0,
		'back' => 0,
	);
	foreach ( $scripts as $one ) {
		++$count[ $one['state'] ];
	}
	return $count;
}

/**
 * The count in words: "3 to mark, 1 marked and not returned, 2 returned."
 *
 * @param array  $count From sxp_marking_count().
 * @param string $join  What goes between the parts.
 */
function sxp_marking_tally( $count, $join = ', ' ) {
	$parts = array_filter(
		array(
			$count['todo'] ? $count['todo'] . ' to mark' : '',
			$count['held'] ? $count['held'] . ' marked and not returned' : '',
			$count['back'] ? $count['back'] . ' returned' : '',
		)
	);
	return $parts ? implode( $join, $parts ) . '.' : '';
}

/**
 * The assignments a person marks, each with its scripts: those of the courses they work with that have something
 * handed in.
 *
 * @return array[] Each: id, title, course (its key), scripts, count.
 */
function sxp_marking_list( $user_id ) {
	$user = get_userdata( (int) $user_id );
	if ( ! $user || sxp_is_va( $user ) || ! sxp_is_team( $user ) ) {
		return array();
	}
	$list = array();
	foreach ( sxp_team_course_keys( $user ) as $key ) {
		$course_id = (int) sxp_course_id( $key );
		if ( ! $course_id ) {
			continue;
		}
		foreach ( sxp_course_steps( $course_id, true ) as $step ) {
			if ( 'tutor_assignments' !== $step['kind'] || ! sxp_marking_may( $user, $step['id'] ) ) {
				continue;
			}
			$scripts = sxp_marking_scripts( $step['id'] );
			if ( $scripts ) {
				$list[] = array(
					'id'      => (int) $step['id'],
					'title'   => (string) $step['title'],
					'course'  => $key,
					'scripts' => $scripts,
					'count'   => sxp_marking_count( $scripts ),
				);
			}
		}
	}
	return $list;
}

/**
 * The address one file of a marked script opens at. The assignment's page checks who is asking
 * (sxp_marking_send()).
 */
function sxp_marking_file_url( $assignment_id, $learner_id, $n ) {
	return sxp_page_url(
		'assessment',
		array(
			'id'      => (int) $assignment_id,
			'learner' => (int) $learner_id,
			'marked'  => (int) $n,
		)
	);
}

/**
 * The marked script a learner was given back for an assignment, for their own page.
 *
 * @return array[] Each: name, word, url. Empty while nothing is returned.
 */
function sxp_marking_returned_files( $assignment_id, $user_id ) {
	$note = sxp_assignment_note( $assignment_id, $user_id );
	if ( ! $note || '' === (string) get_comment_meta( (int) $note->comment_ID, 'assignment_mark', true ) ) {
		return array();
	}
	$files = array();
	foreach ( sxp_marking_kept( (int) $note->comment_ID, 'sxp_marked_files' ) as $at => $file ) {
		$files[] = array(
			'name' => (string) ( $file['name'] ?? ( 'File ' . ( $at + 1 ) ) ),
			'word' => sxp_file_word( $file['ext'] ),
			'url'  => sxp_marking_file_url( $assignment_id, $user_id, $at + 1 ),
		);
	}
	return $files;
}

/**
 * Sends one file of a marked script to the person asking, when they may see it, and ends the visit. A returned
 * script: the people who may open the learner's own work. One still held: the people who mark it.
 */
function sxp_marking_send( $assignment_id ) {
	$viewer  = wp_get_current_user();
	$learner = (int) sxp_asked( 'learner' );
	if ( ! $learner ) {
		$learner = sxp_is_parent( $viewer ) ? sxp_parent_child( (int) $viewer->ID ) : (int) $viewer->ID;
	}
	$note   = 'assignment' === sxp_assess_kind( $assignment_id ) ? sxp_assignment_note( $assignment_id, $learner ) : null;
	$script = $note ? sxp_marking_script( $note ) : null;
	$may    = $script && ( 'back' === $script['state'] ? sxp_work_may_see( $assignment_id, $learner, $viewer ) : sxp_marking_may( $viewer, $assignment_id ) );
	if ( ! $may ) {
		wp_die( 'This file is not yours to open.', '', array( 'response' => 403 ) );
	}
	$n = (int) sxp_asked( 'marked' );
	sxp_file_send( $script['marked'][ $n - 1 ] ?? null, sxp_work_folder(), 'assignment-' . (int) $assignment_id . '-marked-' . $n, sxp_marking_kinds() );
}

/**
 * Tells a learner and their parents that a marked script is back. One person an email; no mark, no comment and
 * no file in it.
 */
function sxp_mail_marked( $assignment_id, $learner_id ) {
	$learner = get_userdata( (int) $learner_id );
	if ( ! $learner ) {
		return;
	}
	$title = trim( (string) get_the_title( (int) $assignment_id ) );
	$title = '' !== $title ? $title : 'your assignment';
	$link  = sxp_assess_url( (int) $assignment_id, 'assessments' );
	$first = trim( (string) $learner->first_name );
	$first = '' !== $first ? $first : 'Your child';
	if ( is_email( $learner->user_email ) ) {
		$lines = array(
			'Your tutor has marked ' . $title . ' and returned it.',
			'',
			'Your mark, what your tutor wrote and your marked script are on your dashboard, under Assessments.',
			'',
			'See it: ' . $link,
			'',
			'ScienceXperts eTutoring',
		);
		wp_mail( $learner->user_email, 'Your marked assignment: ' . $title, implode( "\n", $lines ) );
	}
	foreach ( sxp_parents_of( (int) $learner->ID ) as $parent ) {
		if ( ! is_email( $parent->user_email ) ) {
			continue;
		}
		$lines = array(
			$first . "'s tutor has marked " . $title . ' and returned it.',
			'',
			'The mark, what the tutor wrote and the marked script are on your dashboard, under Assessments.',
			'',
			'See it: ' . $link,
			'',
			'ScienceXperts eTutoring',
		);
		wp_mail( $parent->user_email, $first . "'s marked assignment: " . $title, implode( "\n", $lines ) );
	}
}

/**
 * Gives a marked script back to its learner: writes the mark where the learner's pages and Tutor LMS read it,
 * and emails the learner and their parents.
 *
 * @param array $script  From sxp_marking_script(), held.
 * @param array $given   mark, comment, files (as kept).
 * @param int   $by      Who returned it.
 */
function sxp_marking_give( $script, $given, $by ) {
	$id = (int) $script['id'];
	update_comment_meta( $id, 'assignment_mark', sxp_marking_number( $given['mark'] ) );
	update_comment_meta( $id, 'instructor_note', (string) $given['comment'] );
	update_comment_meta( $id, 'evaluate_time', current_time( 'mysql' ) );
	update_comment_meta( $id, 'sxp_marked_files', array_values( (array) $given['files'] ) );
	update_comment_meta( $id, 'sxp_mark_returned', sxp_now()->getTimestamp() );
	update_comment_meta( $id, 'sxp_mark_by', (int) $by );
	delete_comment_meta( $id, 'sxp_mark_held' );
	sxp_mail_marked( $script['assignment'], $script['learner'] );
}

/**
 * Returns one script that is marked and held.
 *
 * @return bool True when it was returned.
 */
function sxp_marking_return( $script, $by ) {
	if ( ! $script || 'held' !== $script['state'] ) {
		return false;
	}
	sxp_marking_give(
		$script,
		array(
			'mark'    => $script['mark'],
			'comment' => $script['comment'],
			'files'   => $script['marked'],
		),
		$by
	);
	return true;
}

/**
 * Saves the mark typed for a script: the mark, the comment, and the marked script's files (those the form still
 * names stay, the files sent now are added).
 *
 * @param array $script From sxp_marking_script().
 * @param int   $by     Who is marking.
 * @param bool  $give   True to return it to the learner as well.
 * @param array $errors Filled with what was not right, by the form's part (mark, comment, files, form).
 * @return string kept, returned or changed; '' when it was not saved.
 */
function sxp_marking_save( $script, $by, $give, &$errors ) {
	$limits = sxp_marking_limits();
	$total  = sxp_marking_total( $script['assignment'] );
	$typed  = str_replace( ',', '.', trim( sxp_posted( 'mark' ) ) );
	$said   = trim( sxp_posted( 'comment', 'message' ) );
	$keep   = array_map( 'strval', sxp_posted_list( 'keep' ) );
	$sent   = sxp_upload_list( 'marked' );
	if ( $total <= 0 ) {
		$errors['mark'] = 'This assignment has no total marks yet. Set them in Tutor LMS first.';
	} elseif ( '' === $typed ) {
		$errors['mark'] = 'Add the mark first.';
	} elseif ( 1 !== preg_match( '/^\d{1,4}(\.\d{1,2})?$/', $typed ) || (float) $typed > $total ) {
		$errors['mark'] = 'The mark is a number from 0 to ' . sxp_marking_number( $total ) . '.';
	}
	if ( sxp_plan_len( $said ) > $limits['comment'] ) {
		$errors['comment'] = 'Please keep the comment to 2 000 characters or fewer.';
	}
	$stay = array();
	$drop = array();
	foreach ( $script['marked'] as $file ) {
		if ( in_array( $file['file'], $keep, true ) ) {
			$stay[] = $file;
		} else {
			$drop[] = $file;
		}
	}
	$checked = array();
	if ( count( $stay ) + count( $sent ) > $limits['files'] ) {
		$errors['files'] = 'Add up to ' . $limits['files'] . ' files.';
	} else {
		foreach ( $sent as $file ) {
			$one = sxp_upload_check_one( $file, sxp_marking_kinds() );
			if ( is_wp_error( $one ) || ! $one ) {
				$code            = is_wp_error( $one ) ? $one->get_error_code() : '';
				$errors['files'] = 'sxp_too_big' === $code ? 'The file is too big. The limit is 8 MB for each file.' : ( 'sxp_file_type' === $code ? 'Add photos (JPG or PNG) or a PDF.' : 'The files did not upload. Please try again.' );
				break;
			}
			$checked[] = $one + array( 'name' => sxp_work_name( $file['name'], $one['ext'] ) );
		}
	}
	if ( $errors ) {
		return '';
	}
	$new = array();
	foreach ( $checked as $file ) {
		$one = sxp_file_lock( $file, sxp_work_folder() );
		if ( ! $one ) {
			sxp_file_remove( $new, sxp_work_folder() );
			$errors['form'] = 'We could not save the mark just now. Please try again in a few minutes.';
			return '';
		}
		$new[] = $one + array( 'name' => $file['name'] );
	}
	$given = array(
		'mark'    => sxp_marking_number( $typed ),
		'comment' => $said,
		'files'   => array_merge( $stay, $new ),
	);
	$id    = (int) $script['id'];
	if ( 'back' === $script['state'] ) {
		// A returned mark corrected: the learner sees the new one; nobody is emailed again.
		update_comment_meta( $id, 'assignment_mark', $given['mark'] );
		update_comment_meta( $id, 'instructor_note', $given['comment'] );
		update_comment_meta( $id, 'sxp_marked_files', $given['files'] );
		update_comment_meta( $id, 'sxp_mark_changed', sxp_now()->getTimestamp() );
		$did = 'changed';
	} elseif ( $give ) {
		sxp_marking_give( $script, $given, $by );
		$did = 'returned';
	} else {
		update_comment_meta(
			$id,
			'sxp_mark_held',
			$given + array(
				'at' => sxp_now()->getTimestamp(),
				'by' => (int) $by,
			)
		);
		$did = 'kept';
	}
	sxp_file_remove( $drop, sxp_work_folder() );
	return $did;
}

// A note that is deleted takes its marked script with it, returned or not.
add_action(
	'delete_comment',
	function ( $comment_id ) {
		$held  = get_comment_meta( (int) $comment_id, 'sxp_mark_held', true );
		$files = array_merge( sxp_marking_kept( (int) $comment_id, 'sxp_marked_files' ), is_array( $held ) ? array_filter( (array) ( $held['files'] ?? array() ), 'sxp_file_is_kept' ) : array() );
		if ( $files ) {
			sxp_file_remove( $files, sxp_work_folder() );
		}
	}
);

// So does an account that is deleted: a learner's marked scripts go with their work.
add_action(
	'delete_user',
	function ( $user_id ) {
		$notes = get_comments(
			array(
				'user_id' => (int) $user_id,
				'type'    => 'tutor_assignment',
				'status'  => 'any',
				'number'  => 500,
			)
		);
		foreach ( is_array( $notes ) ? $notes : array() as $note ) {
			$id    = (int) $note->comment_ID;
			$held  = get_comment_meta( $id, 'sxp_mark_held', true );
			$files = array_merge( sxp_marking_kept( $id, 'sxp_marked_files' ), is_array( $held ) ? array_filter( (array) ( $held['files'] ?? array() ), 'sxp_file_is_kept' ) : array() );
			if ( $files ) {
				sxp_file_remove( $files, sxp_work_folder() );
				delete_comment_meta( $id, 'sxp_marked_files' );
				delete_comment_meta( $id, 'sxp_mark_held' );
			}
		}
	},
	9
);

/**
 * What waits for a tutor on Home: the scripts of their own courses that have no mark yet.
 *
 * @return array[] None, or one row for the team's Home (dash-team.php).
 */
function sxp_marking_waiting( $user_id ) {
	$user = get_userdata( (int) $user_id );
	if ( ! $user || ! sxp_is_tutor( $user ) || user_can( $user, 'sxp_office' ) ) {
		return array();
	}
	$count = 0;
	$from  = array();
	$first = 0;
	foreach ( sxp_marking_list( $user->ID ) as $one ) {
		if ( ! $one['count']['todo'] || ! sxp_team_teaches( $user, $one['course'] ) ) {
			continue;
		}
		$count += $one['count']['todo'];
		$from[] = $one['title'];
		foreach ( $one['scripts'] as $script ) {
			if ( 'todo' === $script['state'] && ( ! $first || $script['sent'] < $first ) ) {
				$first = $script['sent'];
			}
		}
	}
	if ( ! $count ) {
		return array();
	}
	return array(
		array(
			'count'  => $count,
			'title'  => 1 === $count ? 'Script To Mark' : 'Scripts To Mark',
			'line'   => 1 === count( $from ) ? 'Handed in for ' . $from[0] . '.' : 'Handed in for your assignments.',
			'button' => 'Open Marking',
			'ghost'  => false,
			'link'   => sxp_marking_page_url(),
			'at'     => $first,
		),
	);
}

/**
 * What the mark's form was sent with when it could not be saved, for the page to show again.
 *
 * @param array|null $set To keep: errors (by the form's part), values (mark, comment).
 */
function sxp_marking_try( $set = null ) {
	static $try = array(
		'errors' => array(),
		'values' => array(),
	);
	if ( is_array( $set ) ) {
		$try = $set + array(
			'errors' => array(),
			'values' => array(),
		);
	}
	return $try;
}

/**
 * The one-time code a form on the Marking page carries: for one person, one thing, and one script or assignment.
 */
function sxp_marking_code( $form, $id ) {
	return wp_create_nonce( 'sxp_marking_' . $form . '_' . (int) get_current_user_id() . '_' . (int) $id );
}

/**
 * Runs before the Marking page is drawn: saves a mark, returns one script, or returns every marked script of an
 * assignment. After the theme's own check that the visitor may have the page (inc/dash.php).
 */
function sxp_marking_handle() {
	if ( ! is_page( 'marking' ) || ! is_user_logged_in() || ! sxp_is_post() ) {
		return;
	}
	$wish = sxp_posted( 'sxp_marking' );
	if ( ! in_array( $wish, array( 'keep', 'give', 'back', 'all' ), true ) ) {
		return;
	}
	$me         = (int) get_current_user_id();
	$assignment = (int) sxp_posted( 'id' );
	nocache_headers();
	if ( ! sxp_marking_may( $me, $assignment ) ) {
		wp_safe_redirect( sxp_marking_page_url() );
		exit;
	}
	$here = array( 'id' => (string) $assignment );
	if ( 'all' === $wish ) {
		$n = 0;
		if ( wp_verify_nonce( sxp_posted( 'code' ), 'sxp_marking_all_' . $me . '_' . $assignment ) ) {
			foreach ( sxp_marking_scripts( $assignment ) as $script ) {
				$n += sxp_marking_return( $script, $me ) ? 1 : 0;
			}
		}
		wp_safe_redirect( sxp_marking_page_url( $here + ( $n ? array( 'did' => 'all', 'n' => (string) $n ) : array( 'did' => 'again' ) ) ) );
		exit;
	}
	$script = sxp_marking_get( $assignment, (int) sxp_posted( 'script' ) );
	if ( ! $script ) {
		wp_safe_redirect( sxp_marking_page_url( $here + array( 'did' => 'again' ) ) );
		exit;
	}
	if ( 'back' === $wish ) {
		$good = wp_verify_nonce( sxp_posted( 'code' ), 'sxp_marking_back_' . $me . '_' . $script['id'] );
		wp_safe_redirect( sxp_marking_page_url( $here + array( 'did' => $good && sxp_marking_return( $script, $me ) ? 'returned' : 'again' ) ) );
		exit;
	}
	$errors = array();
	$did    = '';
	if ( ! wp_verify_nonce( sxp_posted( 'code' ), 'sxp_marking_save_' . $me . '_' . $script['id'] ) ) {
		$errors['form'] = 'This page was open for a long time. Please try again.';
	} else {
		$did = sxp_marking_save( $script, $me, 'give' === $wish, $errors );
	}
	if ( '' !== $did ) {
		wp_safe_redirect( sxp_marking_page_url( $here + array( 'did' => $did ) ) );
		exit;
	}
	sxp_marking_try(
		array(
			'errors' => $errors,
			'values' => array(
				'mark'    => trim( sxp_posted( 'mark' ) ),
				'comment' => sxp_posted( 'comment', 'message' ),
				'keep'    => array_map( 'strval', sxp_posted_list( 'keep' ) ),
			),
		)
	);
}
add_action( 'template_redirect', 'sxp_marking_handle', 5 );
