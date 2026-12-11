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
 * Only administrators add resources for now (**Proposed**: who adds them is the owner's to say). Tutors and Subject
 * Advisors get their own way in with their dashboards.
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'init',
	function () {
		$only_admins = array_fill_keys( array( 'edit_post', 'read_post', 'delete_post', 'edit_posts', 'edit_others_posts', 'publish_posts', 'read_private_posts', 'delete_posts', 'delete_private_posts', 'delete_published_posts', 'delete_others_posts', 'edit_private_posts', 'edit_published_posts', 'create_posts' ), 'manage_options' );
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
				'show_in_menu'        => 'edit.php?post_type=sxp_registration',
				'show_in_rest'        => false,
				'exclude_from_search' => true,
				'publicly_queryable'  => false,
				'has_archive'         => false,
				'rewrite'             => false,
				'query_var'           => false,
				'supports'            => array( 'title', 'page-attributes' ),
				'capabilities'        => $only_admins,
				'map_meta_cap'        => false,
			)
		);
	}
);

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
			'date'       => 'Added',
		);
	}
);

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

// The Media Library's own window, for Choose From Media Library in the box.
add_action(
	'admin_enqueue_scripts',
	function () {
		$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
		if ( $screen && 'sxp_resource' === $screen->post_type && function_exists( 'wp_enqueue_media' ) ) {
			wp_enqueue_media();
		}
	}
);

/**
 * The most files of the Media Library the box lists to choose from, the newest first. Choose From Media Library
 * reaches the rest.
 */
function sxp_resource_media_most() {
	return 300;
}

/**
 * The box on a resource's own screen: the course, the group and the file.
 */
function sxp_resource_box( $post ) {
	$id     = (int) $post->ID;
	$course = (string) get_post_meta( $id, '_sxp_course', true );
	$group  = (string) get_post_meta( $id, '_sxp_group', true );
	$file   = (int) get_post_meta( $id, '_sxp_file', true );
	$media  = get_posts(
		array(
			'post_type'      => 'attachment',
			'post_status'    => 'inherit',
			'posts_per_page' => sxp_resource_media_most(),
			'orderby'        => 'date',
			'order'          => 'DESC',
			'fields'         => 'ids',
			'no_found_rows'  => true,
		)
	);
	// The chosen file is always among the choices, however old it is.
	if ( $file && wp_get_attachment_url( $file ) && ! in_array( $file, array_map( 'intval', $media ), true ) ) {
		array_unshift( $media, $file );
	}
	wp_nonce_field( 'sxp_resource_' . $id, 'sxp_resource_nonce' );
	echo '<table class="form-table" role="presentation">';
	echo '<tr><th scope="row"><label for="sxp-res-course">Course</label></th><td><select id="sxp-res-course" name="sxp_res_course">';
	echo '<option value="">Choose a course</option>';
	foreach ( sxp_courses_expected() as $key => $one ) {
		echo '<option value="' . esc_attr( $key ) . '"' . selected( $course, $key, false ) . '>' . esc_html( $one['title'] ) . '</option>';
	}
	echo '</select><p class="description">Learners of this course see it on their Resources page.</p></td></tr>';
	echo '<tr><th scope="row"><label for="sxp-res-group">Group</label></th><td><select id="sxp-res-group" name="sxp_res_group">';
	echo '<option value="">Choose a group</option>';
	foreach ( sxp_resource_groups() as $key => $name ) {
		echo '<option value="' . esc_attr( $key ) . '"' . selected( $group, $key, false ) . '>' . esc_html( $name ) . '</option>';
	}
	echo '</select></td></tr>';
	echo '<tr><th scope="row"><label for="sxp-res-file">File</label></th><td><select id="sxp-res-file" name="sxp_res_file">';
	echo '<option value="">Choose a file</option>';
	foreach ( $media as $one ) {
		$url = wp_get_attachment_url( (int) $one );
		if ( ! $url ) {
			continue;
		}
		$item = get_post( (int) $one );
		$base = wp_basename( (string) wp_parse_url( (string) $url, PHP_URL_PATH ) );
		echo '<option value="' . (int) $one . '"' . selected( $file, (int) $one, false ) . '>' . esc_html( ( $item && '' !== trim( (string) $item->post_title ) ? $item->post_title . ', ' : '' ) . $base ) . '</option>';
	}
	echo '</select> <button type="button" class="button" id="sxp-res-pick" hidden>Choose From Media Library</button>';
	echo '<p class="description">A file from the Media Library. Choose From Media Library also takes a new file from your computer. Anyone who has a file\'s address can open it, so put nothing private here.</p></td></tr>';
	echo '</table>';
	echo '<p class="description">Press Publish to show it now. Within a group, files show in the order they were added; to move one, give it a number in the Order box (lower numbers show first).</p>';
	// Choose From Media Library: WordPress's own window, which can also take a new upload. The list above stays
	// as it is without JavaScript.
	echo '<script>(function(){var b=document.getElementById("sxp-res-pick"),s=document.getElementById("sxp-res-file");if(!b||!s||!window.wp||!wp.media)return;b.hidden=false;var f;b.addEventListener("click",function(){if(!f){f=wp.media({title:"Choose A File",button:{text:"Use This File"},multiple:false});f.on("select",function(){var a=f.state().get("selection").first().toJSON(),id=String(a.id),o=[].find.call(s.options,function(x){return x.value===id;});if(!o){o=document.createElement("option");o.value=id;o.textContent=(a.title?a.title+", ":"")+(a.filename||"");s.insertBefore(o,s.options[1]||null);}s.value=id;});}f.open();});})();</script>';
}

add_action(
	'save_post_sxp_resource',
	function ( $id ) {
		if ( ! isset( $_POST['sxp_resource_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['sxp_resource_nonce'] ) ), 'sxp_resource_' . $id ) ) {
			return;
		}
		if ( ! current_user_can( 'manage_options' ) || ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) ) {
			return;
		}
		// A choice that cannot be is not saved: the resource keeps what it had.
		$course = sxp_posted( 'sxp_res_course' );
		if ( isset( sxp_courses_expected()[ $course ] ) ) {
			update_post_meta( $id, '_sxp_course', $course );
		}
		$group = sxp_posted( 'sxp_res_group' );
		if ( isset( sxp_resource_groups()[ $group ] ) ) {
			update_post_meta( $id, '_sxp_group', $group );
		}
		$file = sxp_posted( 'sxp_res_file' );
		if ( preg_match( '/^[1-9][0-9]{0,18}$/', $file ) && 'attachment' === get_post_type( (int) $file ) && wp_get_attachment_url( (int) $file ) ) {
			update_post_meta( $id, '_sxp_file', (int) $file );
		}
	}
);
