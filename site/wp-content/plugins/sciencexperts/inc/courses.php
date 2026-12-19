<?php
/**
 * The year's courses in Tutor LMS: one for each curriculum, grade and subject we tutor.
 *
 * The list comes from the theme's catalogue (inc/facts.php, which mirrors context/offer.md), so the
 * courses are the same subjects a family can choose on Choose Subjects. Each course carries a short
 * key, for example caps-11-mathematics, which is how a paid package finds the courses to open for a
 * learner (step 5) and how the dashboard knows a course's subject.
 *
 * Staff make the missing courses with one button under Registrations, Course Set-Up in WP Admin.
 * Every course is made as a draft: nothing shows to anyone until staff publish it in Tutor LMS, where
 * the topics, lessons, quizzes and assignments are added.
 *
 * Nobody enrols themselves in one of these courses: a learner gets in through a paid package, or staff
 * enrol them by hand. See sxp_allow_enrolment() below.
 */

defined( 'ABSPATH' ) || exit;

/**
 * Tutor LMS's name for a course record, or '' when Tutor LMS is not switched on.
 * Since Tutor LMS 3.7, tutor() hands back its settings through a magic __get() with no __isset(), so empty() and
 * isset() on them are always "not set": the value is read straight, never through empty() or isset() (17 Dec).
 */
function sxp_tutor_course_type() {
	if ( ! function_exists( 'tutor' ) ) {
		return '';
	}
	$tutor = tutor();
	$type  = is_object( $tutor ) ? $tutor->course_post_type : null;
	return ( is_string( $type ) && '' !== $type ) ? $type : '';
}

/**
 * The key of the course for a curriculum, grade and subject: caps-11-mathematics.
 */
function sxp_course_key( $curric, $grade, $subject ) {
	return sanitize_title( $curric . '-' . (int) $grade . '-' . $subject );
}

/**
 * Every course the year needs: key => curric (as the catalogue names it: caps), label (as people read it: CAPS),
 * grade, subject and title ("CAPS Grade 11 Mathematics").
 */
function sxp_courses_expected() {
	$courses = array();
	if ( ! function_exists( 'sxp_catalogue' ) ) {
		return $courses;
	}
	foreach ( sxp_catalogue() as $curric => $set ) {
		foreach ( $set['grades'] as $grade => $subjects ) {
			foreach ( $subjects as $subject ) {
				$courses[ sxp_course_key( $curric, $grade, $subject ) ] = array(
					'curric'  => $curric,
					'label'   => $set['label'],
					'grade'   => (int) $grade,
					'subject' => $subject,
					'title'   => $set['label'] . ' Grade ' . (int) $grade . ' ' . $subject,
				);
			}
		}
	}
	return $courses;
}

/**
 * The Tutor LMS course that carries this key, or 0. A course in the bin does not count.
 */
function sxp_course_id( $key ) {
	$type = sxp_tutor_course_type();
	if ( '' === $type || '' === (string) $key ) {
		return 0;
	}
	$found = get_posts(
		array(
			'post_type'        => $type,
			'post_status'      => array( 'publish', 'private', 'draft', 'pending', 'future' ),
			'meta_key'         => '_sxp_course_key', // phpcs:ignore WordPress.DB.SlowDBQuery -- a short list, looked up by one exact value.
			'meta_value'       => $key, // phpcs:ignore WordPress.DB.SlowDBQuery
			'posts_per_page'   => 1,
			'orderby'          => 'ID',
			'order'            => 'ASC',
			'fields'           => 'ids',
			'no_found_rows'    => true,
			'suppress_filters' => true,
		)
	);
	return $found ? (int) $found[0] : 0;
}

/**
 * Courses this screen made for a curriculum, grade and subject that is no longer in the year's list (for example
 * IEB Grade 12 Accounting, which became Life Sciences on 17 Dec). Nothing on the dashboard reads them; the screen
 * lists them so staff can move them to the bin. Each: id, title, status.
 *
 * @return array[]
 */
function sxp_courses_retired() {
	$type = sxp_tutor_course_type();
	if ( '' === $type ) {
		return array();
	}
	$expected = sxp_courses_expected();
	$found    = get_posts(
		array(
			'post_type'        => $type,
			'post_status'      => array( 'publish', 'private', 'draft', 'pending', 'future' ),
			'meta_query'       => array( array( 'key' => '_sxp_course_key', 'compare' => 'EXISTS' ) ), // phpcs:ignore WordPress.DB.SlowDBQuery -- a short list.
			'posts_per_page'   => -1,
			'orderby'          => 'ID',
			'order'            => 'ASC',
			'fields'           => 'ids',
			'no_found_rows'    => true,
			'suppress_filters' => true,
		)
	);
	$retired = array();
	foreach ( $found as $id ) {
		$key = (string) get_post_meta( $id, '_sxp_course_key', true );
		if ( '' !== $key && ! isset( $expected[ $key ] ) ) {
			$retired[] = array( (int) $id, get_the_title( $id ), get_post_status( $id ) );
		}
	}
	return $retired;
}

/**
 * Makes every course that is not there yet, as a draft. Safe to run again: a course that exists is left alone.
 *
 * @return int How many were made.
 */
function sxp_courses_create() {
	$type = sxp_tutor_course_type();
	if ( '' === $type ) {
		return 0;
	}
	$made = 0;
	foreach ( sxp_courses_expected() as $key => $course ) {
		if ( sxp_course_id( $key ) ) {
			continue;
		}
		$id = wp_insert_post(
			array(
				'post_type'   => $type,
				'post_status' => 'draft',
				'post_title'  => $course['title'],
				'post_name'   => $key,
			)
		);
		if ( ! $id || is_wp_error( $id ) ) {
			continue;
		}
		update_post_meta( $id, '_sxp_course_key', $key );
		update_post_meta( $id, '_sxp_curric', $course['curric'] );
		update_post_meta( $id, '_sxp_grade', (string) $course['grade'] );
		update_post_meta( $id, '_sxp_subject', $course['subject'] );
		// What Tutor LMS sets on a draft it makes itself. The price is the package's, not the course's.
		update_post_meta( $id, '_tutor_course_price_type', 'free' );
		++$made;
	}
	return $made;
}

/**
 * Who may be enrolled in one of our courses. Tutor LMS asks this before every enrolment.
 *
 * Our courses carry no price of their own, so Tutor LMS would let any member enrol with one click once a
 * course is published. A learner gets in only when this plugin enrols them after a package is paid
 * (sxp_enrolling() is on for that moment), or when staff enrol them from WP Admin.
 */
function sxp_allow_enrolment( $allowed, $course_id = 0 ) {
	if ( true !== $allowed || '' === (string) get_post_meta( (int) $course_id, '_sxp_course_key', true ) ) {
		return $allowed;
	}
	return sxp_enrolling() || current_user_can( 'manage_options' );
}
add_filter( 'tutor_allow_course_enrollment', 'sxp_allow_enrolment', 10, 2 );

/**
 * Is this plugin enrolling a learner right now? Pass true or false to switch it; call with nothing to ask.
 */
function sxp_enrolling( $now = null ) {
	static $on = false;
	if ( null !== $now ) {
		$on = (bool) $now;
	}
	return $on;
}

// ---------- The screen: Registrations, Course Set-Up ----------

add_action(
	'admin_menu',
	function () {
		add_submenu_page( 'edit.php?post_type=sxp_registration', 'Course Set-Up', 'Course Set-Up', 'manage_options', 'sxp-courses', 'sxp_courses_page' );
	}
);

/**
 * The words for where a course stands in Tutor LMS.
 */
function sxp_course_status_words( $status ) {
	$words = array(
		'publish' => 'Published',
		'private' => 'Published, private',
		'draft'   => 'Draft',
		'pending' => 'Waiting for review',
		'future'  => 'Scheduled',
	);
	return isset( $words[ $status ] ) ? $words[ $status ] : 'Draft';
}

/**
 * The screen.
 */
function sxp_courses_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	$type     = sxp_tutor_course_type();
	$expected = sxp_courses_expected();
	$made     = sxp_asked( 'sxp_made' );
	$missing  = 0;
	$rows     = array();
	foreach ( $expected as $key => $course ) {
		$id = sxp_course_id( $key );
		if ( ! $id ) {
			++$missing;
		}
		$rows[] = array( $course['title'], $id, $id ? get_post_status( $id ) : '' );
	}
	?>
	<div class="wrap">
		<h1>Course Set-Up</h1>
		<?php if ( '' !== $made && ctype_digit( $made ) ) : ?>
			<div class="notice notice-success"><p><?php echo esc_html( '0' === $made ? 'No course was missing.' : ( '1' === $made ? '1 course was made, as a draft.' : $made . ' courses were made, as drafts.' ) ); ?></p></div>
		<?php endif; ?>
		<p style="max-width:720px">One course in Tutor LMS for each curriculum, grade and subject we tutor in <?php echo esc_html( function_exists( 'sxp_fact' ) ? sxp_fact( 'year' ) : '' ); ?>. The button makes the missing ones as drafts. A draft shows to nobody: add its topics and lessons in Tutor LMS, then publish it there. A learner gets into a course through a paid package, never by enrolling themselves.</p>
		<?php if ( '' === $type ) : ?>
			<div class="notice notice-warning inline"><p>Tutor LMS is not switched on, so courses cannot be made yet. Switch it on under Plugins, then come back.</p></div>
		<?php elseif ( $missing ) : ?>
			<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
				<input type="hidden" name="action" value="sxp_create_courses">
				<?php wp_nonce_field( 'sxp_create_courses' ); ?>
				<p><button type="submit" class="button button-primary"><?php echo esc_html( 1 === $missing ? 'Create the 1 Missing Course' : 'Create the ' . $missing . ' Missing Courses' ); ?></button></p>
			</form>
		<?php else : ?>
			<p><strong>All <?php echo esc_html( count( $expected ) ); ?> courses are made.</strong></p>
		<?php endif; ?>
		<table class="widefat striped" style="max-width:720px;margin-top:12px">
			<thead><tr><th>Course</th><th>In Tutor LMS</th><th></th></tr></thead>
			<tbody>
			<?php foreach ( $rows as $row ) : ?>
				<tr>
					<td><?php echo esc_html( $row[0] ); ?></td>
					<td><?php echo esc_html( $row[1] ? sxp_course_status_words( $row[2] ) : 'Not made yet' ); ?></td>
					<td><?php if ( $row[1] ) : ?><a href="<?php echo esc_url( sxp_course_edit_link( $row[1] ) ); ?>">Open in Tutor LMS</a><?php endif; ?></td>
				</tr>
			<?php endforeach; ?>
			</tbody>
		</table>
		<?php $retired = sxp_courses_retired(); ?>
		<?php if ( $retired ) : ?>
			<h2 style="margin-top:28px">No Longer Offered</h2>
			<p style="max-width:720px">This screen made these courses for a subject we no longer tutor in that grade. Learners and parents never see them. Once you are sure nothing in one is needed, open it in Tutor LMS and move it to the Bin.</p>
			<table class="widefat striped" style="max-width:720px">
				<thead><tr><th>Course</th><th>In Tutor LMS</th><th></th></tr></thead>
				<tbody>
				<?php foreach ( $retired as $row ) : ?>
					<tr>
						<td><?php echo esc_html( $row[1] ); ?></td>
						<td><?php echo esc_html( sxp_course_status_words( $row[2] ) ); ?></td>
						<td><a href="<?php echo esc_url( sxp_course_edit_link( $row[0] ) ); ?>">Open in Tutor LMS</a></td>
					</tr>
				<?php endforeach; ?>
				</tbody>
			</table>
		<?php endif; ?>
		<?php
		if ( function_exists( 'sxp_example_section' ) ) {
			sxp_example_section();
		}
		?>
	</div>
	<?php
}

/**
 * Where staff edit a course: Tutor LMS's course builder.
 */
function sxp_course_edit_link( $id ) {
	if ( function_exists( 'tutor_utils' ) && is_callable( array( tutor_utils(), 'course_edit_link' ) ) ) {
		$link = tutor_utils()->course_edit_link( (int) $id, 'backend' );
		if ( is_string( $link ) && '' !== $link ) {
			return $link;
		}
	}
	return admin_url( 'post.php?post=' . (int) $id . '&action=edit' );
}

add_action(
	'admin_post_sxp_create_courses',
	function () {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( 'You are not allowed to make courses.' );
		}
		check_admin_referer( 'sxp_create_courses' );
		$made = sxp_courses_create();
		wp_safe_redirect( admin_url( 'edit.php?post_type=sxp_registration&page=sxp-courses&sxp_made=' . (int) $made ) );
		exit;
	}
);
