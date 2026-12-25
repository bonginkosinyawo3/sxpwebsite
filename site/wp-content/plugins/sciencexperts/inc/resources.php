<?php
/**
 * Resources (plan/requirements.md, 3d): the files of a course that do not belong to one lesson, such as past
 * papers, worksheets, notes and guides. Staff add one under WP Admin, Registrations, Resources, and learners find
 * it on the Resources page of their dashboard (the theme's page-resources.php), on their course's card, in its group.
 *
 * A resource is a record of its own kind: WordPress's title box (the name learners see), and one box of ours with
 * the course, the group and the file. The file is one from WordPress's Media Library, like a lesson's files: anyone
 * who has its address can open it, so nothing private belongs in Resources. WordPress's Publish box shows it now,
 * at a set time, or keeps it as a draft; only a published one is shown, and only to learners of its course.
 * Within a group, files show in the order they were added; the Order box moves one (lower numbers first).
 *
 * Who adds them (owner, 17 Dec: "all tutors SAs and admin can add"): administrators, tutors and Subject Advisors
 * (inc/staff.php says who those are). An administrator sees and changes every resource. A tutor or a Subject
 * Advisor sees and changes the ones they added, and chooses among the files they put in the Media Library
 * themselves. A tutor adds to the courses they tutor; a Subject Advisor to any course (**Proposed**, until an
 * advisor's subjects are kept). For them Resources is a menu of its own in WP Admin; their dashboards get a page
 * for it when those are built.
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'init',
	function () {
		// An administrator finds Resources under Registrations, with the other screens. A tutor or a Subject Advisor
		// cannot open Registrations, so for them it is a menu of its own.
		$under = current_user_can( 'sxp_office' ) ? 'edit.php?post_type=sxp_registration' : true;
		register_post_type(
			'sxp_resource',
			array(
				'labels'              => array(
					'name'               => 'Resources',
					'singular_name'      => 'Resource',
					'add_new'            => 'Add Resource',
					'add_new_item'       => 'New Resource',
					'edit_item'          => 'Edit Resource',
					'search_items'       => 'Search Resources',
					'not_found'          => 'No resources yet.',
					'not_found_in_trash' => 'No resources in the bin.',
					'all_items'          => 'Resources',
					'attributes'         => 'Order',
				),
				'public'              => false,
				'show_ui'             => true,
				'show_in_menu'        => $under,
				'menu_position'       => 26,
				'menu_icon'           => 'dashicons-portfolio',
				'show_in_rest'        => false,
				'exclude_from_search' => true,
				'publicly_queryable'  => false,
				'has_archive'         => false,
				'rewrite'             => false,
				'query_var'           => false,
				'supports'            => array( 'title', 'page-attributes' ),
				// Rights of its own (edit_sxp_resources and the rest), which WordPress works out for each resource:
				// one's own, or someone else's. No role holds them; sxp_resource_grant() gives them as they are asked.
				'capability_type'     => array( 'sxp_resource', 'sxp_resources' ),
				'map_meta_cap'        => true,
			)
		);
	}
);

/**
 * How far a person's hand reaches in Resources: 'all' (an administrator: every resource, every course), 'own'
 * (a tutor or a Subject Advisor: the resources they added) or '' (nobody else adds resources).
 *
 * @param int|WP_User $user An account, or its number.
 */
function sxp_resource_reach( $user ) {
	$user = is_object( $user ) ? $user : get_userdata( (int) $user );
	if ( ! $user || empty( $user->ID ) ) {
		return '';
	}
	if ( user_can( $user, 'sxp_office' ) ) {
		return 'all';
	}
	return ( sxp_is_tutor( $user ) || sxp_is_advisor( $user ) ) ? 'own' : '';
}

/**
 * WordPress's rights over resources that go with a reach: to add, publish, change and bin one's own; and for
 * 'all', the same over everyone's.
 *
 * @return string[]
 */
function sxp_resource_rights( $reach ) {
	$own = array( 'edit_sxp_resources', 'publish_sxp_resources', 'edit_published_sxp_resources', 'delete_sxp_resources', 'delete_published_sxp_resources' );
	if ( 'all' === $reach ) {
		return array_merge( $own, array( 'edit_others_sxp_resources', 'delete_others_sxp_resources', 'read_private_sxp_resources', 'edit_private_sxp_resources', 'delete_private_sxp_resources' ) );
	}
	return 'own' === $reach ? $own : array();
}

/**
 * Gives a person their rights over resources at the moment WordPress asks about one of them. It reads the rights
 * WordPress has already found (it may not ask WordPress again from here: the question would come straight back).
 *
 * @param bool[]   $has  The rights the person has.
 * @param string[] $asks The rights this question needs.
 * @param array    $args What was asked.
 * @param WP_User  $user The person.
 * @return bool[]
 */
function sxp_resource_grant( $has, $asks, $args = array(), $user = null ) {
	if ( ! array_intersect( (array) $asks, sxp_resource_rights( 'all' ) ) ) {
		return $has;
	}
	$reach = '';
	// A director, and a VA (inc/va.php): every resource.
	if ( ! empty( $has['manage_options'] ) || ( is_object( $user ) && in_array( sxp_va_role(), (array) ( $user->roles ?? array() ), true ) ) ) {
		$reach = 'all';
	} elseif ( ! empty( $has['edit_tutor_course'] ) || ( is_object( $user ) && array_intersect( sxp_advisor_roles(), (array) ( $user->roles ?? array() ) ) ) ) {
		$reach = 'own';
	}
	foreach ( sxp_resource_rights( $reach ) as $right ) {
		$has[ $right ] = true;
	}
	return $has;
}
add_filter( 'user_has_cap', 'sxp_resource_grant', 10, 4 );

/**
 * The courses a person may put a resource in, as their keys, in the order of the year's list: every course for an
 * administrator and for a Subject Advisor, a tutor's own courses for a tutor, none for anyone else.
 *
 * @param int|WP_User $user An account, or its number.
 * @return string[]
 */
function sxp_resource_course_keys( $user ) {
	$user  = is_object( $user ) ? $user : get_userdata( (int) $user );
	$reach = sxp_resource_reach( $user );
	if ( '' === $reach ) {
		return array();
	}
	if ( 'all' === $reach || sxp_is_advisor( $user ) ) {
		return array_keys( sxp_courses_expected() );
	}
	return sxp_tutor_course_keys( (int) $user->ID );
}

/**
 * May this person choose this file for a resource? An administrator may choose any file of the Media Library;
 * a tutor or a Subject Advisor one they put there themselves.
 *
 * @param int|WP_User $user An account, or its number.
 * @param int         $file The file's number in the Media Library.
 */
function sxp_resource_file_ok( $user, $file ) {
	$user  = is_object( $user ) ? $user : get_userdata( (int) $user );
	$reach = sxp_resource_reach( $user );
	$item  = $file ? get_post( (int) $file ) : null;
	if ( '' === $reach || ! $item || 'attachment' !== $item->post_type ) {
		return false;
	}
	return 'all' === $reach || (int) $item->post_author === (int) $user->ID;
}

/**
 * The groups of a course's resources, in the order the page shows them: the key that is saved => the group's name.
 * The three are the mock's (**Proposed**, plan/requirements.md, 3d).
 */
function sxp_resource_groups() {
	return array(
		'papers'     => 'Past Papers',
		'worksheets' => 'Worksheets',
		'notes'      => 'Notes And Guides',
	);
}

/**
 * The most resources one person's page reads, across their courses. Any more stay in WP Admin.
 */
function sxp_resources_most() {
	return 500;
}

/**
 * One resource as the page shows it, or null when the record is not a resource, or its course, group or file is
 * missing (a file deleted from the Media Library takes its resource off the page).
 *
 * @return array|null id, course (the course's key), group (the group's key), name, url, word (the short word for
 *                    the file's kind, as beside a lesson's files), order and at (when it was added, in seconds).
 */
function sxp_resource( $post ) {
	$post = is_object( $post ) ? $post : get_post( (int) $post );
	if ( ! $post || 'sxp_resource' !== $post->post_type ) {
		return null;
	}
	$course = (string) get_post_meta( $post->ID, '_sxp_course', true );
	$group  = (string) get_post_meta( $post->ID, '_sxp_group', true );
	$file   = (int) get_post_meta( $post->ID, '_sxp_file', true );
	$url    = $file ? wp_get_attachment_url( $file ) : false;
	if ( ! isset( sxp_courses_expected()[ $course ] ) || ! isset( sxp_resource_groups()[ $group ] ) || ! $url ) {
		return null;
	}
	// The name staff typed; with none, the file's own name in the Media Library.
	$name = trim( (string) $post->post_title );
	if ( '' === $name ) {
		$media = get_post( $file );
		$name  = $media ? trim( (string) $media->post_title ) : '';
	}
	return array(
		'id'     => (int) $post->ID,
		'course' => $course,
		'group'  => $group,
		'name'   => '' === $name ? 'File' : $name,
		'url'    => (string) $url,
		'word'   => sxp_file_word( pathinfo( (string) wp_parse_url( (string) $url, PHP_URL_PATH ), PATHINFO_EXTENSION ) ),
		'order'  => (int) $post->menu_order,
		'at'     => (int) get_post_timestamp( $post ),
	);
}

/**
 * A person's resources, course by course: each of the year's courses they are enrolled in, in the order of
 * My Courses, with the groups that hold files, in the order of sxp_resource_groups().
 *
 * @return array[] Each: id (the course's number), key, title (as My Courses shows it), subject, and groups: each
 *                 with key, name and files (each as sxp_resource() gives it). A course with no files has no groups.
 */
function sxp_resources_for( $user_id ) {
	$known   = sxp_courses_expected();
	$courses = array();
	foreach ( sxp_learner_course_ids( $user_id ) as $id ) {
		$key = (string) get_post_meta( $id, '_sxp_course_key', true );
		if ( isset( $known[ $key ] ) ) {
			$courses[ $key ] = array(
				'id'      => (int) $id,
				'key'     => $key,
				'title'   => get_the_title( (int) $id ),
				'subject' => $known[ $key ]['subject'],
				'groups'  => array(),
			);
		}
	}
	if ( ! $courses ) {
		return array();
	}
	$posts = get_posts(
		array(
			'post_type'        => 'sxp_resource',
			'post_status'      => 'publish',
			'posts_per_page'   => sxp_resources_most(),
			'orderby'          => 'date',
			'order'            => 'ASC',
			'no_found_rows'    => true,
			'suppress_filters' => true,
			'meta_query'       => array( // phpcs:ignore WordPress.DB.SlowDBQuery -- one short list of the person's own courses.
				array(
					'key'     => '_sxp_course',
					'value'   => array_keys( $courses ),
					'compare' => 'IN',
				),
			),
		)
	);
	$list = array_values( array_filter( array_map( 'sxp_resource', $posts ) ) );
	// The Order box first, then the order they were added.
	usort(
		$list,
		function ( $a, $b ) {
			return array( $a['order'], $a['at'], $a['id'] ) <=> array( $b['order'], $b['at'], $b['id'] );
		}
	);
	$by = array();
	foreach ( $list as $one ) {
		$by[ $one['course'] ][ $one['group'] ][] = $one;
	}
	foreach ( $courses as $key => $course ) {
		foreach ( sxp_resource_groups() as $group => $name ) {
			if ( ! empty( $by[ $key ][ $group ] ) ) {
				$courses[ $key ]['groups'][] = array(
					'key'   => $group,
					'name'  => $name,
					'files' => $by[ $key ][ $group ],
				);
			}
		}
	}
	return array_values( $courses );
}

// ---------- What staff see in WP Admin ----------

add_filter(
	'enter_title_here',
	function ( $words, $post = null ) {
		return ( $post && 'sxp_resource' === $post->post_type ) ? 'The name learners see, such as November 2025 Paper 1' : $words;
	},
	10,
	2
);

add_filter(
	'manage_sxp_resource_posts_columns',
	function ( $columns ) {
		return array(
			'cb'         => $columns['cb'] ?? '',
			'title'      => 'Name',
			'sxp_course' => 'Course',
			'sxp_group'  => 'Group',
			'sxp_file'   => 'File',
			'sxp_by'     => 'Added By',
			'date'       => 'Added',
		);
	}
);

// A tutor's or a Subject Advisor's list holds the resources they added, with no links to anyone else's.
add_action(
	'pre_get_posts',
	function ( $query ) {
		if ( ! is_admin() || ! $query->is_main_query() || 'sxp_resource' !== $query->get( 'post_type' ) ) {
			return;
		}
		if ( 'own' === sxp_resource_reach( get_current_user_id() ) ) {
			$query->set( 'author', get_current_user_id() );
		}
	}
);
add_filter(
	'views_edit-sxp_resource',
	function ( $views ) {
		// WordPress's links above the list count everyone's resources, so they are left out of a list of one's own.
		return 'own' === sxp_resource_reach( get_current_user_id() ) ? array() : $views;
	}
);

// What an administrator is told above the list while Tutor LMS keeps tutors out of WP Admin.
add_action(
	'admin_notices',
	function () {
		$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
		if ( ! $screen || 'sxp_resource' !== $screen->post_type || ! current_user_can( 'manage_options' ) || ! sxp_tutors_kept_out() ) {
			return;
		}
		echo '<div class="notice notice-warning"><p>' . esc_html( sxp_tutors_kept_out_words() ) . '</p></div>';
	}
);

/**
 * The words an administrator reads while Tutor LMS keeps tutors out of WP Admin.
 */
function sxp_tutors_kept_out_words() {
	return 'Tutors cannot reach this screen at the moment: Tutor LMS is set to hide the admin bar and keep tutors out of WP Admin. To let tutors add resources, switch that setting off under Tutor LMS, Settings, Advanced. Subject Advisors are not held back by it.';
}

add_action(
	'manage_sxp_resource_posts_custom_column',
	function ( $column, $id ) {
		if ( 'sxp_course' === $column ) {
			$course = (string) get_post_meta( $id, '_sxp_course', true );
			$known  = sxp_courses_expected();
			echo esc_html( isset( $known[ $course ] ) ? $known[ $course ]['title'] : 'Not chosen yet' );
		} elseif ( 'sxp_group' === $column ) {
			echo esc_html( sxp_resource_groups()[ (string) get_post_meta( $id, '_sxp_group', true ) ] ?? 'Not chosen yet' );
		} elseif ( 'sxp_file' === $column ) {
			$url = wp_get_attachment_url( (int) get_post_meta( $id, '_sxp_file', true ) );
			echo esc_html( $url ? wp_basename( (string) wp_parse_url( (string) $url, PHP_URL_PATH ) ) : 'Not chosen yet' );
		} elseif ( 'sxp_by' === $column ) {
			$by = get_userdata( (int) get_post_field( 'post_author', $id ) );
			echo esc_html( $by ? $by->display_name : '' );
		}
	},
	10,
	2
);

// The words WordPress shows after a save, in place of "Post published".
add_filter(
	'post_updated_messages',
	function ( $messages ) {
		$messages['sxp_resource'] = array(
			1  => 'Resource saved.',
			4  => 'Resource saved.',
			6  => 'Resource published. Learners of its course see it on their Resources page now.',
			7  => 'Resource saved.',
			8  => 'Resource saved.',
			9  => 'Resource saved. It will show at the time you set.',
			10 => 'Draft saved. Learners do not see it until you press Publish.',
		);
		return $messages;
	}
);

add_action(
	'add_meta_boxes_sxp_resource',
	function () {
		add_meta_box( 'sxp-resource', 'Resource', 'sxp_resource_box', 'sxp_resource', 'normal', 'high' );
	}
);

// The Media Library's own window, for Choose From Media Library in the box of a resource and of an announcement (inc/media.php).
add_action(
	'admin_enqueue_scripts',
	function () {
		$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
		if ( $screen && in_array( $screen->post_type, array( 'sxp_resource', 'sxp_announcement' ), true ) && function_exists( 'wp_enqueue_media' ) ) {
			// On a record's own screen the window is told which record it serves, so a new file is kept with it and
			// the window can list the right files (see ajax_query_attachments_args below).
			$post = 'post' === $screen->base ? get_post() : null;
			wp_enqueue_media( $post ? array( 'post' => $post ) : array() );
		}
	}
);

/**
 * The line a tutor reads in the box while Tutor LMS lists them on none of the year's courses.
 */
function sxp_resource_no_course_words() {
	return 'You are not listed as the tutor of a course yet, so there is no course to choose. Ask admin to add you to your course in Tutor LMS, then come back to this screen.';
}

/**
 * The box on a resource's own screen: the course, the group and the file.
 */
function sxp_resource_box( $post ) {
	$id     = (int) $post->ID;
	$course = (string) get_post_meta( $id, '_sxp_course', true );
	$group  = (string) get_post_meta( $id, '_sxp_group', true );
	$file   = (int) get_post_meta( $id, '_sxp_file', true );
	$me    = wp_get_current_user();
	$known = sxp_courses_expected();
	$mine  = sxp_resource_course_keys( $me );
	// The course a resource already has stays among the choices, even when it is no longer one of the person's.
	$offer = array_values( array_filter( array_keys( $known ), function ( $key ) use ( $mine, $course ) { return $key === $course || in_array( $key, $mine, true ); } ) );
	wp_nonce_field( 'sxp_resource_' . $id, 'sxp_resource_nonce' );
	echo '<table class="form-table" role="presentation">';
	echo '<tr><th scope="row"><label for="sxp-res-course">Course</label></th><td><select id="sxp-res-course" name="sxp_res_course">';
	echo '<option value="">Choose a course</option>';
	foreach ( $offer as $key ) {
		echo '<option value="' . esc_attr( $key ) . '"' . selected( $course, $key, false ) . '>' . esc_html( $known[ $key ]['title'] ) . '</option>';
	}
	echo '</select><p class="description">Learners of this course see it on their Resources page.</p>';
	if ( ! $mine ) {
		echo '<p class="description" id="sxp-res-none"><strong>' . esc_html( sxp_resource_no_course_words() ) . '</strong></p>';
	}
	echo '</td></tr>';
	echo '<tr><th scope="row"><label for="sxp-res-group">Group</label></th><td><select id="sxp-res-group" name="sxp_res_group">';
	echo '<option value="">Choose a group</option>';
	foreach ( sxp_resource_groups() as $key => $name ) {
		echo '<option value="' . esc_attr( $key ) . '"' . selected( $group, $key, false ) . '>' . esc_html( $name ) . '</option>';
	}
	echo '</select></td></tr>';
	echo '<tr><th scope="row"><label for="sxp-res-file">File</label></th><td>';
	$all = 'all' === sxp_resource_reach( $me );
	sxp_media_select( 'sxp-res-file', 'sxp_res_file', $file, sxp_media_choices( array( $file ), $all ? 0 : (int) $me->ID ), 'Choose a file' );
	echo '<p class="description">' . ( $all ? 'A file from the Media Library.' : 'A file you put in the Media Library.' ) . ' Choose From Media Library also takes a new file from your computer. Anyone who has a file\'s address can open it, so put nothing private here.</p></td></tr>';
	echo '</table>';
	echo '<p class="description">Press Publish to show it now. Within a group, files show in the order they were added; to move one, give it a number in the Order box (lower numbers show first).</p>';
	sxp_media_script();
}

add_action(
	'save_post_sxp_resource',
	function ( $id ) {
		if ( ! isset( $_POST['sxp_resource_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['sxp_resource_nonce'] ) ), 'sxp_resource_' . $id ) ) {
			return;
		}
		// WordPress works out whether this resource is the person's to change: any resource for an administrator,
		// their own for a tutor or a Subject Advisor.
		$me = wp_get_current_user();
		if ( '' === sxp_resource_reach( $me ) || ! current_user_can( 'edit_post', $id ) || ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) ) {
			return;
		}
		// A choice that cannot be is not saved: the resource keeps what it had. A course must be one of the
		// person's, and a file one they may choose (or the one the resource already has).
		$course = sxp_posted( 'sxp_res_course' );
		if ( isset( sxp_courses_expected()[ $course ] ) && ( in_array( $course, sxp_resource_course_keys( $me ), true ) || (string) get_post_meta( $id, '_sxp_course', true ) === $course ) ) {
			update_post_meta( $id, '_sxp_course', $course );
		}
		$group = sxp_posted( 'sxp_res_group' );
		if ( isset( sxp_resource_groups()[ $group ] ) ) {
			update_post_meta( $id, '_sxp_group', $group );
		}
		$file = sxp_media_posted( sxp_posted( 'sxp_res_file' ) );
		if ( $file && ( sxp_resource_file_ok( $me, $file ) || (int) get_post_meta( $id, '_sxp_file', true ) === $file ) ) {
			update_post_meta( $id, '_sxp_file', $file );
		}
	}
);

// The Media Library's window, opened from a resource's screen by a tutor or a Subject Advisor, lists the files they
// put there themselves: the ones they may choose. Elsewhere in WP Admin the window is left as it is.
add_filter(
	'ajax_query_attachments_args',
	function ( $query ) {
		$from = isset( $_REQUEST['post_id'] ) ? (int) $_REQUEST['post_id'] : 0; // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- only read to see which screen asks.
		if ( $from && 'sxp_resource' === get_post_type( $from ) && 'own' === sxp_resource_reach( get_current_user_id() ) ) {
			$query['author'] = get_current_user_id();
		}
		return $query;
	}
);
