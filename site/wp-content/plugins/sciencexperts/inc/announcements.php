<?php
/**
 * Announcements (plan/requirements.md, 3b): staff post one under WP Admin, Registrations, Announcements, and
 * learners read it on their dashboard (the theme's inc/news.php draws it, in the mock's look).
 *
 * An announcement is a record of its own kind: WordPress's title box, and one box of ours with the text, who it
 * is for, whether it is Important, and one optional button. WordPress's Publish box posts it now, at a set time,
 * or keeps it as a draft; only a published one is shown.
 *
 * Who it is for is one of: everyone, every learner of one grade, or the learners of one course. A learner reads
 * the ones for everyone, for a grade they have a course in, and for their own courses. One with nothing saved
 * for "who" is shown to nobody. Send To (12 Dec, Proposed, as the mock's samples have it) says whether learners,
 * their parents, or both read it; a parent reads the ones sent to parents for their learner's grade and courses.
 * One saved before Send To existed counts as sent to learners only, as it was when it was posted.
 *
 * Nothing on the dashboard marks an announcement as read or not (owner, 9 Dec). The only sign is a number beside
 * Announcements in the menu: how many were posted since the person last opened the Announcements page.
 * Only administrators post for now; tutors and Subject Advisors get their own way in with their dashboards.
 *
 * An announcement can also go by email, once (22 Dec, Proposed): the Email tick, in inc/announce-mail.php.
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'init',
	function () {
		$only_admins = array_fill_keys( array( 'edit_post', 'read_post', 'delete_post', 'edit_posts', 'edit_others_posts', 'publish_posts', 'read_private_posts', 'delete_posts', 'delete_private_posts', 'delete_published_posts', 'delete_others_posts', 'edit_private_posts', 'edit_published_posts', 'create_posts' ), 'sxp_office' ); // a director or a VA (inc/va.php)
		register_post_type(
			'sxp_announcement',
			array(
				'labels'              => array(
					'name'               => 'Announcements',
					'singular_name'      => 'Announcement',
					'add_new'            => 'Add Announcement',
					'add_new_item'       => 'New Announcement',
					'edit_item'          => 'Edit Announcement',
					'search_items'       => 'Search Announcements',
					'not_found'          => 'No announcements yet.',
					'not_found_in_trash' => 'No announcements in the bin.',
					'all_items'          => 'Announcements',
				),
				'public'              => false,
				'show_ui'             => true,
				'show_in_menu'        => 'edit.php?post_type=sxp_registration',
				'show_in_rest'        => false,
				'exclude_from_search' => true,
				'publicly_queryable'  => false,
				'has_archive'         => false,
				'rewrite'             => false,
				'query_var'           => false,
				'supports'            => array( 'title' ),
				'capabilities'        => $only_admins,
				'map_meta_cap'        => false,
			)
		);
	}
);

/**
 * Who an announcement can be for: the key that is saved => the words staff choose from.
 * 'all', then for each grade 'set:caps-11' and its courses as 'course:caps-11-mathematics'.
 */
function sxp_announcement_audiences() {
	$list = array( 'all' => 'Everyone' );
	foreach ( sxp_courses_expected() as $key => $course ) {
		$set = 'set:' . $course['curric'] . '-' . (int) $course['grade'];
		if ( ! isset( $list[ $set ] ) ) {
			$list[ $set ] = $course['label'] . ' Grade ' . (int) $course['grade'] . ', every subject';
		}
		$list[ 'course:' . $key ] = $course['title'];
	}
	return $list;
}

/**
 * The longest a button's words may be.
 */
function sxp_announcement_button_length() {
	return 30;
}

/**
 * An address a button may lead to, cleaned: a full https or http address, or a path on this site ("/timetable/").
 * Anything else gives ''.
 */
function sxp_announcement_address( $typed ) {
	$typed = trim( (string) $typed );
	if ( preg_match( '#^/(?!/)[^\s<>"\'\\\\]*$#', $typed ) ) {
		return $typed;
	}
	return preg_match( '#^https?://[^\s<>"\']+$#i', $typed ) ? (string) esc_url_raw( $typed, array( 'http', 'https' ) ) : '';
}

/**
 * One announcement as the dashboard shows it, or null when the record is not an announcement.
 *
 * @return array|null id, title, text (its paragraphs), at (when it was posted, South African time), for (the key
 *                    from sxp_announcement_audiences()), subject (the course's subject, or '' when it is not for
 *                    one course), course (the course's key, or ''), important, files (as sxp_media_files() gives
 *                    them; a file deleted from the Media Library is left out), and button: null, or kind
 *                    ('course' or 'link'), words and address (for 'link' only).
 */
function sxp_announcement( $post ) {
	$post = is_object( $post ) ? $post : get_post( (int) $post );
	if ( ! $post || 'sxp_announcement' !== $post->post_type ) {
		return null;
	}
	$for    = (string) get_post_meta( $post->ID, '_sxp_for', true );
	$key    = 0 === strpos( $for, 'course:' ) ? substr( $for, 7 ) : '';
	$known  = sxp_courses_expected();
	$course = ( '' !== $key && isset( $known[ $key ] ) ) ? $known[ $key ] : null;
	$kind   = (string) get_post_meta( $post->ID, '_sxp_button', true );
	$button = null;
	if ( 'course' === $kind && $course ) {
		$button = array( 'kind' => 'course', 'words' => 'Open Course', 'address' => '' );
	} elseif ( 'link' === $kind ) {
		$words   = trim( (string) get_post_meta( $post->ID, '_sxp_button_words', true ) );
		$address = sxp_announcement_address( get_post_meta( $post->ID, '_sxp_button_address', true ) );
		if ( '' !== $words && '' !== $address ) {
			$button = array( 'kind' => 'link', 'words' => $words, 'address' => $address );
		}
	}
	$lines = preg_split( '/\R+/', trim( (string) get_post_meta( $post->ID, '_sxp_text', true ) ) );
	return array(
		'id'        => (int) $post->ID,
		'title'     => (string) $post->post_title,
		'text'      => array_values( array_filter( array_map( 'trim', $lines ), 'strlen' ) ),
		'at'        => ( new DateTimeImmutable( '@' . (int) get_post_timestamp( $post ) ) )->setTimezone( new DateTimeZone( 'Africa/Johannesburg' ) ),
		'for'       => $for,
		'subject'   => $course ? $course['subject'] : '',
		'course'    => $course ? $key : '',
		'important' => '1' === (string) get_post_meta( $post->ID, '_sxp_important', true ),
		'to'        => sxp_announcement_to( $post->ID ),
		'files'     => sxp_media_files( array_slice( (array) get_post_meta( $post->ID, '_sxp_files', true ), 0, sxp_announcement_files_most() ) ),
		'button'    => $button,
	);
}

/**
 * Who an announcement is sent to: the key that is saved => the words staff choose from. The first is the choice for
 * a new announcement.
 */
function sxp_announcement_sends() {
	return array(
		'both'     => 'Learners and parents',
		'learners' => 'Learners only',
		'parents'  => 'Parents only',
	);
}

/**
 * Who an announcement is sent to: 'both', 'learners' or 'parents'. One saved before Send To existed is 'learners'.
 */
function sxp_announcement_to( $id ) {
	$to = (string) get_post_meta( $id, '_sxp_to', true );
	return isset( sxp_announcement_sends()[ $to ] ) ? $to : 'learners';
}

/**
 * The most files one announcement carries (Proposed: the mock's has one).
 */
function sxp_announcement_files_most() {
	return 3;
}

/**
 * The keys of the announcements a person reads: the ones for everyone, for each grade they have a course in,
 * and for each of their courses.
 */
function sxp_announcement_keys_for( $user_id ) {
	$keys  = array( 'all' );
	$known = sxp_courses_expected();
	foreach ( sxp_learner_course_ids( $user_id ) as $id ) {
		$key = (string) get_post_meta( $id, '_sxp_course_key', true );
		if ( isset( $known[ $key ] ) ) {
			$keys[] = 'set:' . $known[ $key ]['curric'] . '-' . (int) $known[ $key ]['grade'];
			$keys[] = 'course:' . $key;
		}
	}
	return array_values( array_unique( $keys ) );
}

/**
 * The most announcements a page holds: the newest ones. Older ones stay in WP Admin.
 */
function sxp_announcements_most() {
	return 60;
}

/**
 * A learner's announcements, newest first: the ones sent to learners, or, with $reader 'parent', the ones sent to
 * the learner's parents. A member of the team ('team') reads both kinds, for the courses they work with.
 *
 * @param int    $user_id The learner's account number.
 * @param string $reader  'learner', 'parent' or 'team'.
 * @return array[] Each as sxp_announcement() gives it.
 */
function sxp_announcements_for( $user_id, $reader = 'learner' ) {
	$posts = get_posts(
		array(
			'post_type'      => 'sxp_announcement',
			'post_status'    => 'publish',
			'posts_per_page' => sxp_announcements_most(),
			'orderby'        => 'date',
			'order'          => 'DESC',
			'meta_query'     => array(
				array(
					'key'     => '_sxp_for',
					'value'   => sxp_announcement_keys_for( $user_id ),
					'compare' => 'IN',
				),
			),
		)
	);
	$sent = 'parent' === $reader ? array( 'both', 'parents' ) : array( 'both', 'learners' );
	if ( 'team' === $reader ) {
		$sent = array( 'both', 'learners', 'parents' );
	}
	return array_values(
		array_filter(
			array_map( 'sxp_announcement', $posts ),
			function ( $one ) use ( $sent ) {
				return $one && in_array( $one['to'], $sent, true );
			}
		)
	);
}

/**
 * How many of a person's announcements are new: posted since they last opened the Announcements page, or,
 * for someone who never has, since their account was made.
 *
 * @param array[]|null $list The person's announcements when they have been read already, to save asking again.
 */
function sxp_announcements_new( $user_id, $list = null ) {
	$since = (int) get_user_meta( $user_id, 'sxp_announcements_seen', true );
	if ( ! $since ) {
		$user  = get_userdata( $user_id );
		$since = ( $user && ! empty( $user->user_registered ) ) ? (int) strtotime( $user->user_registered . ' UTC' ) : 0;
	}
	$new = 0;
	foreach ( null === $list ? sxp_announcements_for( $user_id ) : $list as $one ) {
		if ( $one['at']->getTimestamp() > $since ) {
			$new++;
		}
	}
	return $new;
}

/**
 * Notes that a person has opened the Announcements page now: nothing posted up to now counts as new for them.
 */
function sxp_announcements_seen( $user_id ) {
	update_user_meta( $user_id, 'sxp_announcements_seen', sxp_now()->getTimestamp() );
}

// ---------- What staff see in WP Admin ----------

add_filter(
	'enter_title_here',
	function ( $words, $post = null ) {
		return ( $post && 'sxp_announcement' === $post->post_type ) ? 'The title of the announcement' : $words;
	},
	10,
	2
);

add_filter(
	'manage_sxp_announcement_posts_columns',
	function ( $columns ) {
		return array(
			'cb'      => $columns['cb'] ?? '',
			'title'   => 'Title',
			'sxp_for' => 'For',
			'date'    => 'Posted',
		);
	}
);

add_action(
	'manage_sxp_announcement_posts_custom_column',
	function ( $column, $id ) {
		if ( 'sxp_for' !== $column ) {
			return;
		}
		$for = (string) get_post_meta( $id, '_sxp_for', true );
		echo esc_html( sxp_announcement_audiences()[ $for ] ?? 'Nobody yet' );
		if ( '1' === (string) get_post_meta( $id, '_sxp_important', true ) ) {
			echo '<br><strong>Important</strong>';
		}
	},
	10,
	2
);

// The words WordPress shows after a save, in place of "Post published".
add_filter(
	'post_updated_messages',
	function ( $messages ) {
		$messages['sxp_announcement'] = array(
			1  => 'Announcement saved.',
			4  => 'Announcement saved.',
			6  => 'Announcement posted. It is on the dashboard now. With the Email tick on, it leaves by email in five minutes.',
			7  => 'Announcement saved.',
			8  => 'Announcement saved.',
			9  => 'Announcement saved. It will be posted at the time you set.',
			10 => 'Draft saved. Learners do not see it until you press Publish.',
		);
		return $messages;
	}
);

add_action(
	'add_meta_boxes_sxp_announcement',
	function () {
		add_meta_box( 'sxp-announcement', 'Announcement', 'sxp_announcement_box', 'sxp_announcement', 'normal', 'high' );
	}
);

/**
 * The box on an announcement's own screen: the text, who it is for, Important, the files and the button.
 */
function sxp_announcement_box( $post ) {
	$id      = (int) $post->ID;
	$for     = (string) get_post_meta( $id, '_sxp_for', true );
	$button  = (string) get_post_meta( $id, '_sxp_button', true );
	$buttons = array(
		''       => 'No button',
		'course' => 'Open Course (for an announcement to one course)',
		'link'   => 'A button of your own',
	);
	wp_nonce_field( 'sxp_announcement_' . $id, 'sxp_announcement_nonce' );
	echo '<table class="form-table" role="presentation">';
	echo '<tr><th scope="row"><label for="sxp-ann-text">Text</label></th><td><textarea id="sxp-ann-text" name="sxp_ann_text" rows="8" class="large-text">' . esc_textarea( (string) get_post_meta( $id, '_sxp_text', true ) ) . '</textarea><p class="description">Plain text. Each new line starts a new paragraph.</p></td></tr>';
	echo '<tr><th scope="row"><label for="sxp-ann-for">Who Is It For</label></th><td><select id="sxp-ann-for" name="sxp_ann_for">';
	foreach ( sxp_announcement_audiences() as $key => $words ) {
		echo '<option value="' . esc_attr( $key ) . '"' . selected( '' === $for ? 'all' : $for, $key, false ) . '>' . esc_html( $words ) . '</option>';
	}
	echo '</select><p class="description">A learner sees the announcements for everyone, for their grade and for their own subjects.</p></td></tr>';
	$to = (string) get_post_meta( $id, '_sxp_to', true );
	$to = '' === $to && '' === $for ? 'both' : sxp_announcement_to( $id );
	echo '<tr><th scope="row">Send To</th><td><fieldset><legend class="screen-reader-text">Send To</legend>';
	foreach ( sxp_announcement_sends() as $key => $words ) {
		echo '<label><input type="radio" name="sxp_ann_to" value="' . esc_attr( $key ) . '"' . checked( $to, $key, false ) . '> ' . esc_html( $words ) . '</label><br>';
	}
	echo '</fieldset><p class="description">A parent sees the ones sent to parents, for their learner\'s grade and subjects.</p></td></tr>';
	// Email (22 Dec, Proposed; inc/announce-mail.php): on for a new announcement, and never changed once it was sent.
	$mail    = sxp_announce_mail_state( $id );
	$mail_on = $mail['on'] || ( '' === $for && ! $mail['done'] );
	echo '<tr><th scope="row">Email</th><td><label><input type="checkbox" name="sxp_ann_email" value="1"' . checked( $mail_on, true, false ) . ( $mail['done'] ? ' disabled' : '' ) . '> Also send it by email</label><p class="description">' . esc_html( sxp_announce_mail_line( $id ) ) . '</p></td></tr>';
	echo '<tr><th scope="row">Important</th><td><label><input type="checkbox" name="sxp_ann_important" value="1"' . checked( '1', (string) get_post_meta( $id, '_sxp_important', true ), false ) . '> Show the Important label on it</label></td></tr>';
	$files   = array_slice( array_values( array_map( 'intval', (array) get_post_meta( $id, '_sxp_files', true ) ) ), 0, sxp_announcement_files_most() );
	$choices = sxp_media_choices( $files );
	echo '<tr><th scope="row"><label for="sxp-ann-file-1">Files</label></th><td>';
	for ( $n = 1; $n <= sxp_announcement_files_most(); $n++ ) {
		echo '<p>';
		sxp_media_select( 'sxp-ann-file-' . $n, 'sxp_ann_file_' . $n, $files[ $n - 1 ] ?? 0, $choices, 'No file' );
		echo '</p>';
	}
	echo '<p class="description">Up to three files from the Media Library. Learners open them inside the dashboard. The name they see is the file\'s Title in the Media Library. Anyone who has a file\'s address can open it, so put nothing private here.</p></td></tr>';
	echo '<tr><th scope="row"><label for="sxp-ann-button">Button</label></th><td><select id="sxp-ann-button" name="sxp_ann_button">';
	foreach ( $buttons as $key => $words ) {
		echo '<option value="' . esc_attr( $key ) . '"' . selected( $button, $key, false ) . '>' . esc_html( $words ) . '</option>';
	}
	echo '</select><p class="description">Open Course takes each learner to where they are in that course.</p>';
	echo '<p><label for="sxp-ann-words">The words on your own button</label><br><input type="text" id="sxp-ann-words" name="sxp_ann_button_words" class="regular-text" maxlength="' . (int) sxp_announcement_button_length() . '" value="' . esc_attr( (string) get_post_meta( $id, '_sxp_button_words', true ) ) . '"></p>';
	echo '<p><label for="sxp-ann-address">Where it leads</label><br><input type="text" id="sxp-ann-address" name="sxp_ann_button_address" class="large-text" value="' . esc_attr( (string) get_post_meta( $id, '_sxp_button_address', true ) ) . '"><span class="description">A full address that starts with https://, or a page of this site such as /timetable/.</span></p>';
	echo '</td></tr></table>';
	echo '<p class="description">Press Publish to post it now. To post it later, set a date beside "Publish" first. Learners see only published announcements.</p>';
	sxp_media_script();
}

add_action(
	'save_post_sxp_announcement',
	function ( $id ) {
		if ( ! isset( $_POST['sxp_announcement_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['sxp_announcement_nonce'] ) ), 'sxp_announcement_' . $id ) ) {
			return;
		}
		if ( ! current_user_can( 'sxp_office' ) || ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) ) {
			return;
		}
		update_post_meta( $id, '_sxp_text', sxp_posted( 'sxp_ann_text', 'message' ) );
		// Someone it cannot be for is not saved: the announcement keeps who it was for, or nobody.
		$for = sxp_posted( 'sxp_ann_for' );
		if ( isset( sxp_announcement_audiences()[ $for ] ) ) {
			update_post_meta( $id, '_sxp_for', $for );
		}
		update_post_meta( $id, '_sxp_important', '1' === sxp_posted( 'sxp_ann_important' ) ? '1' : '' );
		// Send To: a choice that cannot be keeps what was saved before.
		$to = sxp_posted( 'sxp_ann_to' );
		if ( isset( sxp_announcement_sends()[ $to ] ) ) {
			update_post_meta( $id, '_sxp_to', $to );
		}
		// The files: each list's choice when it is a file of the Media Library, in order, none twice. "No file", or a
		// choice that cannot be, leaves that place empty.
		$files = array();
		for ( $n = 1; $n <= sxp_announcement_files_most(); $n++ ) {
			$file = sxp_media_posted( sxp_posted( 'sxp_ann_file_' . $n ) );
			if ( $file && ! in_array( $file, $files, true ) ) {
				$files[] = $file;
			}
		}
		update_post_meta( $id, '_sxp_files', $files );
		$button  = sxp_posted( 'sxp_ann_button' );
		$words   = function_exists( 'mb_substr' ) ? mb_substr( sxp_posted( 'sxp_ann_button_words' ), 0, sxp_announcement_button_length() ) : substr( sxp_posted( 'sxp_ann_button_words' ), 0, sxp_announcement_button_length() );
		$address = sxp_announcement_address( sxp_posted( 'sxp_ann_button_address' ) );
		// Open Course needs one course to open; a button of your own needs its words and a usable address.
		if ( 'course' === $button && 0 !== strpos( $for, 'course:' ) ) {
			$button = '';
		}
		if ( 'link' === $button && ( '' === $words || '' === $address ) ) {
			$button = '';
		}
		update_post_meta( $id, '_sxp_button', in_array( $button, array( 'course', 'link' ), true ) ? $button : '' );
		update_post_meta( $id, '_sxp_button_words', $words );
		update_post_meta( $id, '_sxp_button_address', $address );
		// Email: the tick is kept until the email has gone, and a posted announcement's first batch is booked.
		if ( ! sxp_announce_mail_state( $id )['done'] ) {
			update_post_meta( $id, '_sxp_email', '1' === sxp_posted( 'sxp_ann_email' ) ? '1' : '' );
			sxp_announce_mail_start( $id );
		}
	}
);
