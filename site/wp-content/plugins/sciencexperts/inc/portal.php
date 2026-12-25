<?php
/**
 * The team's portal: what the dashboard needs to know for a tutor, a Subject Advisor, an administrator and a
 * director (owner, 18 Dec: the site is the one place to teach, plan and manage from, with a button into Tutor LMS
 * wherever something on a page is changed there, and no second log in).
 *
 * Tutor LMS and WP Admin run on the same WordPress account as the dashboard, so their screens open already
 * logged in. Nothing here gives anyone a right they did not have: a button is only printed for someone the
 * screen behind it will let in.
 *
 * A team member sees the learner's pages for their own courses: sxp_learner_course_ids() (inc/learning.php)
 * hands out sxp_team_course_ids() for them. They cannot do a quiz or hand in an assignment as a learner
 * (sxp_assess_is_open() in inc/assess-do.php). A tutor is given the Microsoft Teams link for the live lessons of
 * their own courses, and a Subject Advisor for the courses of their subjects (sxp_team_may_join(); owner, 18 Dec);
 * an administrator is not.
 * The pages themselves are the theme's (dash-team.php and inc/portal.php there).
 *
 * @package ScienceXperts
 */

defined( 'ABSPATH' ) || exit;

/**
 * Is this account one of the team's: a director, a VA, a tutor or a Subject Advisor? (Who a VA is: inc/va.php.)
 *
 * @param int|WP_User $user An account, or its number.
 */
function sxp_is_team( $user ) {
	$user = is_object( $user ) ? $user : get_userdata( (int) $user );
	if ( ! $user || empty( $user->ID ) ) {
		return false;
	}
	return user_can( $user, 'manage_options' ) || user_can( $user, 'edit_tutor_course' ) || sxp_is_advisor( $user ) || sxp_is_va( $user );
}

/**
 * What a team member is, for the line under their greeting, as the mock's: Director, Virtual Assistant,
 * Payments Virtual Assistant,
 * "Life Sciences Subject Advisor", or a tutor's one course ("CAPS Grade 11 Life Sciences"; "Tutor" with more or none).
 * Someone who is both a Subject Advisor and a tutor (owner, 25 Dec): "Life Sciences Subject Advisor And Tutor".
 *
 * @param int|WP_User $user An account, or its number.
 */
function sxp_team_title( $user ) {
	$user = is_object( $user ) ? $user : get_userdata( (int) $user );
	if ( ! $user || ! sxp_is_team( $user ) ) {
		return '';
	}
	if ( user_can( $user, 'manage_options' ) ) {
		return in_array( (int) $user->ID, sxp_directors(), true ) ? 'Director' : 'Administrator';
	}
	if ( sxp_is_va( $user ) ) {
		return sxp_is_payments_va( $user ) ? 'Payments Virtual Assistant' : 'Virtual Assistant';
	}
	if ( sxp_is_advisor( $user ) ) {
		$subjects = sxp_advisor_subjects( $user->ID );
		$word     = sxp_is_both( $user ) ? 'Subject Advisor And Tutor' : 'Subject Advisor';
		return 1 === count( $subjects ) ? sxp_team_subject( $subjects[0] ) . ' ' . $word : $word;
	}
	$keys = sxp_tutor_course_keys( $user->ID );
	$id   = 1 === count( $keys ) ? (int) sxp_course_id( $keys[0] ) : 0;
	return $id ? (string) get_the_title( $id ) : 'Tutor';
}

/**
 * A Subject Advisor's subject as the courses name it: Join Our Team says "Maths", the courses "Mathematics".
 */
function sxp_team_subject( $subject ) {
	return 'Maths' === $subject ? 'Mathematics' : (string) $subject;
}

/**
 * The year's courses a team member works with, as their keys, in the order of the year's list: every course for
 * an administrator, a tutor's own courses for a tutor, and for a Subject Advisor the courses of the subjects
 * ticked on their account (every course while none is ticked). While the example content is loaded
 * (inc/examples.php), its two courses are added for everyone on the team.
 *
 * @param int|WP_User $user An account, or its number.
 * @return string[]
 */
function sxp_team_course_keys( $user ) {
	$user = is_object( $user ) ? $user : get_userdata( (int) $user );
	if ( ! $user || ! sxp_is_team( $user ) ) {
		return array();
	}
	$known = sxp_courses_expected();
	// A director and a VA: every course (owner, 23 Dec; the right is sxp_office, inc/va.php).
	if ( user_can( $user, 'sxp_office' ) ) {
		return array_keys( $known );
	}
	$mine = sxp_is_tutor( $user ) ? sxp_tutor_course_keys( (int) $user->ID ) : array();
	if ( sxp_is_advisor( $user ) ) {
		$subjects = array_map( 'sxp_team_subject', sxp_advisor_subjects( $user->ID ) );
		foreach ( $known as $key => $course ) {
			if ( ! $subjects || in_array( $course['subject'], $subjects, true ) ) {
				$mine[] = $key;
			}
		}
	}
	// While the example content is loaded, its two courses are every team member's to look at (owner, 19 Dec:
	// "so that it can be seen by the entire team"). Looking only: who may change a course or post its class plan
	// is decided as before (sxp_team_may_edit(), sxp_plan_may_edit()). Joining the example's two live lessons
	// is everyone's on the team (sxp_team_may_join()).
	if ( function_exists( 'sxp_example_shown_keys' ) ) {
		$mine = array_merge( $mine, sxp_example_shown_keys() );
	}
	return array_values( array_intersect( array_keys( $known ), $mine ) );
}

/**
 * The same courses as their numbers, the published ones only: what the learner's pages show a team member.
 *
 * @return int[]
 */
function sxp_team_course_ids( $user_id ) {
	$ids = array();
	foreach ( sxp_team_course_keys( (int) $user_id ) as $key ) {
		$id = (int) sxp_course_id( $key );
		if ( $id && 'publish' === get_post_status( $id ) ) {
			$ids[] = $id;
		}
	}
	return $ids;
}

/**
 * May this person change this course in Tutor LMS? An administrator may change any; a tutor the courses Tutor LMS
 * lists them on. A Subject Advisor has no way into Tutor LMS.
 *
 * @param int|WP_User $user      An account, or its number.
 * @param int         $course_id The course.
 */
function sxp_team_may_edit( $user, $course_id ) {
	$user = is_object( $user ) ? $user : get_userdata( (int) $user );
	if ( ! $user || empty( $user->ID ) || ! $course_id ) {
		return false;
	}
	if ( user_can( $user, 'manage_options' ) ) {
		return true;
	}
	return sxp_is_tutor( $user ) && in_array( (string) get_post_meta( (int) $course_id, '_sxp_course_key', true ), sxp_tutor_course_keys( (int) $user->ID ), true );
}

/**
 * Is this person a tutor of this course? A tutor is, for the courses Tutor LMS lists them on.
 *
 * @param int|WP_User $user       An account, or its number.
 * @param string      $course_key The course, as the year's list names it (caps-11-mathematics).
 */
function sxp_team_teaches( $user, $course_key ) {
	static $mine = array();
	$user = is_object( $user ) ? $user : get_userdata( (int) $user );
	if ( ! $user || empty( $user->ID ) || ! is_string( $course_key ) || '' === $course_key || ! sxp_is_tutor( $user ) ) {
		return false;
	}
	$id = (int) $user->ID;
	if ( ! isset( $mine[ $id ] ) ) {
		$mine[ $id ] = sxp_tutor_course_keys( $id );
	}
	return in_array( $course_key, $mine[ $id ], true );
}

/**
 * Is this a course of one of a Subject Advisor's subjects? Only the subjects ticked on their account count: an
 * advisor with none ticked looks at every course (sxp_team_course_keys()) and advises none.
 *
 * @param int|WP_User $user       An account, or its number.
 * @param string      $course_key The course, as the year's list names it (caps-11-mathematics).
 */
function sxp_team_advises( $user, $course_key ) {
	$user = is_object( $user ) ? $user : get_userdata( (int) $user );
	if ( ! $user || empty( $user->ID ) || ! is_string( $course_key ) || '' === $course_key || ! sxp_is_advisor( $user ) ) {
		return false;
	}
	$known = sxp_courses_expected();
	return isset( $known[ $course_key ] )
		&& in_array( $known[ $course_key ]['subject'], array_map( 'sxp_team_subject', sxp_advisor_subjects( $user->ID ) ), true );
}

/**
 * May this person join this live lesson on Microsoft Teams? A tutor may, for a lesson of a course of their own
 * (owner, 18 Dec: "Tutors should get join on teams"), and a Subject Advisor for a lesson of a course of one of
 * the subjects ticked on their account (owner, 18 Dec: "they should as well"). An administrator may join every
 * lesson, a director among them (owner, 19 Dec: administrators "see and access everything, so courses, meeting
 * links, timetables, everything"). Everyone on the team may join the example content's two lessons while it is
 * loaded (owner, 19 Dec: "The whole team should be able to join them too"). When the link shows is the same for everyone: from when joining opens until
 * the lesson ends (sxp_lesson_join_link() in inc/timetable.php).
 *
 * @param int|WP_User $user   An account, or its number.
 * @param array       $lesson From sxp_lesson_on().
 */
function sxp_team_may_join( $user, $lesson ) {
	if ( ! is_array( $lesson ) || empty( $lesson['course'] ) ) {
		return false;
	}
	$user = is_object( $user ) ? $user : get_userdata( (int) $user );
	// A VA as well (Proposed, 23 Dec): the office answers a family or a tutor who cannot get in.
	if ( $user && ! empty( $user->ID ) && user_can( $user, 'sxp_office' ) ) {
		return true;
	}
	// The example's two live lessons are the whole team's to join (owner, 19 Dec; inc/examples.php).
	if ( $user && sxp_is_team( $user ) && function_exists( 'sxp_example_lesson' ) && sxp_example_lesson( $lesson ) ) {
		return true;
	}
	return sxp_team_teaches( $user, (string) $lesson['course'] ) || sxp_team_advises( $user, (string) $lesson['course'] );
}

/**
 * Where the person logged in changes a course in Tutor LMS: its course builder, which Tutor LMS opens in WP Admin
 * or on its own dashboard as its settings say. '' for someone who may not change the course.
 *
 * Tutor LMS has no address for one lesson, quiz or assignment: the nearest is the course's Curriculum, where each
 * one is opened, added, moved or removed.
 *
 * @param int    $course_id The course.
 * @param string $part      '' for the course's first screen, or 'curriculum' for its topics and steps.
 */
function sxp_team_edit_url( $course_id, $part = '' ) {
	$course_id = (int) $course_id;
	$tools     = sxp_tutor_tools( 'course_edit_link' );
	if ( ! $tools || ! is_user_logged_in() || ! sxp_team_may_edit( get_current_user_id(), $course_id ) ) {
		return '';
	}
	$link = (string) $tools->course_edit_link( $course_id );
	if ( '' === $link ) {
		return '';
	}
	return $link . ( 'curriculum' === $part ? '#/curriculum' : '' );
}

// ---------- The eye: a step hidden from learners, or shown again (owner, 9 Dec) ----------

/**
 * May this person hide a step of this course from learners, or show it again? Whoever may change the course in
 * Tutor LMS: its own tutor, and an administrator. A Subject Advisor sees which steps are hidden, and changes none.
 *
 * @param int|WP_User $user      An account, or its number.
 * @param int         $course_id The course.
 */
function sxp_eye_may( $user, $course_id ) {
	return sxp_is_year_course( (int) $course_id ) && sxp_team_may_edit( $user, (int) $course_id );
}

/**
 * The one-time code the eye's form carries: one for each person and course.
 */
function sxp_eye_code( $user_id, $course_id ) {
	return wp_create_nonce( 'sxp_eye_' . (int) $user_id . '_' . (int) $course_id );
}

/**
 * Runs before a step's page is drawn: hides the step the eye was pressed for, or shows it again. The form is sent
 * to the page of the step that is open, and names the step and the wish (hide:123, show:123), so a page that was
 * open in two windows cannot turn a step the wrong way. Nothing is deleted: the step stays in Tutor LMS as it is.
 */
function sxp_eye_handle() {
	if ( ! sxp_is_post() || ! is_user_logged_in() || '' === sxp_posted( 'sxp_eye' ) || ! is_singular( sxp_step_kinds() ) ) {
		return;
	}
	$here   = (int) get_queried_object_id();
	$course = (int) sxp_step_course_id( $here );
	$me     = get_current_user_id();
	$wish   = explode( ':', sxp_posted( 'sxp_eye' ), 2 );
	$step   = (int) ( $wish[1] ?? 0 );
	$back   = (string) get_permalink( $here );
	$did    = 'eye';
	if ( $course && $step && in_array( $wish[0], array( 'hide', 'show' ), true ) && in_array( get_post_type( $step ), sxp_step_kinds(), true ) && (int) sxp_step_course_id( $step ) === $course
		&& sxp_eye_may( $me, $course ) && wp_verify_nonce( sxp_posted( 'code' ), 'sxp_eye_' . $me . '_' . $course ) ) {
		if ( 'hide' === $wish[0] ) {
			update_post_meta( $step, '_sxp_hidden', '1' );
		} else {
			delete_post_meta( $step, '_sxp_hidden' );
		}
		$did = 'hide' === $wish[0] ? 'hidden' : 'shown';
	}
	nocache_headers();
	wp_safe_redirect( add_query_arg( 'did', $did, $back ) );
	exit;
}
add_action( 'template_redirect', 'sxp_eye_handle', 5 );

/**
 * The line after the eye was pressed, as the mock says it; '' for any other word in the address.
 */
function sxp_eye_said( $did ) {
	$lines = array(
		'hidden' => 'This step is hidden from learners.',
		'shown'  => 'Learners can see this step again.',
		'eye'    => 'That did not save. Please try again.',
		// which live lesson a recording is of (inc/recordings.php)
		'tied'   => 'Learners now see which live lesson this is the recording of.',
		'untied' => 'This recording is no longer tied to a live lesson.',
	);
	return $lines[ $did ] ?? '';
}

/**
 * Where "Go To Tutor LMS" takes the person logged in: Tutor LMS's Courses in WP Admin for an administrator, and
 * Tutor LMS's own Courses page for a tutor. '' for anyone else.
 */
function sxp_team_tutor_lms_url() {
	if ( ! is_user_logged_in() || ! function_exists( 'tutor_utils' ) ) {
		return '';
	}
	if ( current_user_can( 'manage_options' ) ) {
		return admin_url( 'admin.php?page=tutor' );
	}
	$tools = sxp_tutor_tools( 'tutor_dashboard_url' );
	return ( $tools && sxp_is_tutor( get_current_user_id() ) ) ? (string) $tools->tutor_dashboard_url( 'my-courses' ) : '';
}

/**
 * May the person logged in open WP Admin? Administrators and Subject Advisors may. A tutor may unless Tutor LMS
 * is set to keep its instructors out (sxp_tutors_kept_out()). Tutor LMS goes by its instructor role, so someone
 * who is a Subject Advisor and a tutor is kept out with the tutors.
 */
function sxp_team_in_admin() {
	if ( ! is_user_logged_in() ) {
		return false;
	}
	if ( current_user_can( 'sxp_office' ) ) {
		return true;
	}
	if ( sxp_is_tutor( get_current_user_id() ) ) {
		return ! sxp_tutors_kept_out();
	}
	return sxp_is_advisor( get_current_user_id() );
}

/**
 * The screen behind a dashboard page, for the person logged in: where what the page shows is added or changed.
 * Null for someone who cannot open it.
 *
 * @param string $page 'announcements', 'resources' or 'timetable'.
 * @return array|null The link's words, its address, and the shorter words a phone's top bar has room for.
 */
function sxp_team_page_link( $page ) {
	if ( ! is_user_logged_in() || ! sxp_is_team( get_current_user_id() ) ) {
		return null;
	}
	$admin = current_user_can( 'sxp_office' ); // a director or a VA
	if ( 'announcements' === $page && $admin ) {
		return array( 'Post Announcement', admin_url( 'post-new.php?post_type=sxp_announcement' ), 'Post' );
	}
	if ( 'resources' === $page && current_user_can( 'edit_sxp_resources' ) && sxp_team_in_admin() ) {
		return array( 'Add Resource', admin_url( 'post-new.php?post_type=sxp_resource' ), 'Add' );
	}
	if ( 'timetable' === $page && $admin ) {
		return array( 'Edit Timetable', admin_url( 'edit.php?post_type=sxp_registration&page=sxp-timetable' ), 'Edit' );
	}
	return null;
}

/**
 * Where the person logged in changes one announcement or one resource, or '' when they may not.
 *
 * @param string $kind 'announcement' or 'resource'.
 * @param int    $id   Its number.
 */
function sxp_team_item_url( $kind, $id ) {
	$id = (int) $id;
	if ( ! $id || ! is_user_logged_in() || ! sxp_is_team( get_current_user_id() ) ) {
		return '';
	}
	if ( 'announcement' === $kind ) {
		$may = current_user_can( 'sxp_office' ) && 'sxp_announcement' === get_post_type( $id );
	} else {
		$may = 'sxp_resource' === get_post_type( $id ) && sxp_team_in_admin() && current_user_can( 'edit_post', $id );
	}
	return $may ? admin_url( 'post.php?post=' . $id . '&action=edit' ) : '';
}

/**
 * A team member's courses for their Home: every course of theirs, the ones not published yet too, since a tutor
 * builds a course before learners see it.
 *
 * @return array[] Each: id, key, title, subject, published, steps (how many it has, the hidden ones too), hidden
 *                 (how many of them its tutor has hidden from learners), open (where the team's view of it starts,
 *                 or '' when it has nothing to show yet), edit (its course builder, or '' for someone who may
 *                 not change it) and teaches (is the person a tutor of this course?).
 */
function sxp_team_courses( $user_id ) {
	$known   = sxp_courses_expected();
	$courses = array();
	foreach ( sxp_team_course_keys( (int) $user_id ) as $key ) {
		$id = (int) sxp_course_id( $key );
		if ( ! $id || in_array( get_post_status( $id ), array( 'trash', 'auto-draft', false ), true ) ) {
			continue;
		}
		$published = 'publish' === get_post_status( $id );
		$steps     = $published ? sxp_course_steps( $id, true ) : array();
		$courses[] = array(
			'id'        => $id,
			'key'       => $key,
			'title'     => (string) get_the_title( $id ),
			'subject'   => $known[ $key ]['subject'],
			'published' => $published,
			'steps'     => count( $steps ),
			'hidden'    => count( array_filter( array_column( $steps, 'hidden' ) ) ),
			'open'      => $steps ? (string) get_permalink( $steps[0]['id'] ) : '',
			'edit'      => sxp_team_edit_url( $id ),
			'teaches'   => sxp_team_teaches( (int) $user_id, $key ),
		);
	}
	return $courses;
}

/**
 * The shortcuts on a team member's Home, for the person logged in: the Tutor LMS and WP Admin screens they use
 * most, each only when they can open it.
 *
 * @return array[] Each: the words, and the address.
 */
function sxp_team_shortcuts() {
	$links = array();
	if ( ! is_user_logged_in() || ! sxp_is_team( get_current_user_id() ) ) {
		return $links;
	}
	$director = current_user_can( 'manage_options' );
	$office   = current_user_can( 'sxp_office' );
	$tutor    = sxp_is_tutor( get_current_user_id() );
	$lms      = sxp_team_tutor_lms_url();
	if ( '' !== $lms ) {
		$links[] = array( 'Go To Tutor LMS', $lms );
	}
	$tools = sxp_tutor_tools( 'tutor_dashboard_url' );
	if ( $director && function_exists( 'tutor_utils' ) ) {
		$links[] = array( 'Quiz Attempts', admin_url( 'admin.php?page=tutor_quiz_attempts' ) );
	} elseif ( $tutor && $tools ) {
		$links[] = array( 'Quiz Attempts', (string) $tools->tutor_dashboard_url( 'quiz-attempts' ) );
	}
	foreach ( array( 'announcements', 'resources', 'timetable' ) as $page ) {
		$link = sxp_team_page_link( $page );
		if ( $link ) {
			$links[] = $link;
		}
	}
	if ( $office || sxp_is_advisor( get_current_user_id() ) ) {
		$links[] = array( 'Demo Reviews', sxp_demo_page_url() );
	}
	// The money's pages: a Payments VA's and a director's (owner, 23 Dec).
	if ( current_user_can( 'sxp_payments' ) ) {
		if ( function_exists( 'sxp_pay_page_url' ) ) {
			$links[] = array( 'Payments', sxp_pay_page_url() );
		}
		if ( function_exists( 'sxp_log_kind' ) ) {
			$links[] = array( 'Task Logs', sxp_page_url( 'tasklog' ) );
		}
	}
	if ( $director && function_exists( 'sxp_oversight_page_url' ) ) {
		$links[] = array( 'Overview', sxp_oversight_page_url() );
	}
	if ( $office ) {
		$links[] = array( 'Registrations', admin_url( 'edit.php?post_type=sxp_registration' ) );
		$links[] = array( 'Tutor Applications', admin_url( 'edit.php?post_type=sxp_application' ) );
	}
	if ( $director ) {
		$links[] = array( 'Settings', admin_url( 'edit.php?post_type=sxp_registration&page=sxp-settings' ) );
		$links[] = array( 'WP Admin', admin_url() );
	}
	return $links;
}

/**
 * What waits for a team member, for their Home, as the mock's team.html: a Subject Advisor's demo videos to
 * review; a director's finished reviews to decide on; for an administrator the same reviews, as waiting for a
 * director. Administrators and directors also see which reviews are running late. A tutor has nothing here.
 *
 * @return array|null title, none (the words when nothing waits), all (the Demo Reviews screen), rows and late:
 *                    each row with subject, name (the applicant, with the application's number), line, button
 *                    (its words, or ''), ghost and link.
 */
function sxp_team_waiting( $user_id ) {
	$user  = get_userdata( (int) $user_id );
	// A VA reads the reviews as an administrator who is not a director does (owner, 23 Dec).
	$admin = $user && user_can( $user, 'sxp_office' );
	if ( ! $user || ( ! $admin && ! sxp_is_advisor( $user ) ) ) {
		return null;
	}
	$director = $admin && sxp_is_director( $user );
	$now      = sxp_now()->getTimestamp();
	$rows     = array();
	$late     = array();
	foreach ( sxp_demo_list( (int) $user_id ) as $record ) {
		$state = sxp_demo_state( $record );
		$due   = sxp_demo_due( $record );
		$row   = array(
			'subject' => sxp_team_subject( sxp_application_subject( $record ) ),
			'name'    => $record['full_name'] . ', application ' . (int) $record['id'],
			'line'    => '',
			'button'  => '',
			'ghost'   => false,
			'link'    => sxp_demo_page_url( $record['id'] ),
			'at'      => $due,
		);
		if ( 'review' === $state && ! $admin ) {
			$row['line']   = $record['job_title'] . '. Review the demo video. ' . sxp_demo_due_line( $record );
			$row['button'] = sxp_application_part( $record, 'review_draft' ) ? 'Continue Review' : 'Start Review';
			$rows[]        = $row;
		} elseif ( 'reviewed' === $state && $admin ) {
			$review        = sxp_application_part( $record, 'review' );
			$row['at']     = (int) ( $review['at'] ?? 0 );
			$row['line']   = $record['job_title'] . '. Reviewed ' . sxp_demo_stamp( $row['at'] ) . ': ' . sxp_demo_total( $review ) . ' out of 25. ' . ( $director ? 'Decide the final outcome.' : 'A director decides the final outcome.' );
			$row['button'] = 'View Review';
			$row['ghost']  = ! $director;
			$rows[]        = $row;
		} elseif ( 'review' === $state && $admin && $due < $now ) {
			$row['line'] = $record['job_title'] . '. The ' . sxp_application_subject( $record ) . ' Subject Advisor\'s review was due ' . sxp_demo_day( $due ) . '.';
			$late[]      = $row;
		}
	}
	$oldest = function ( $a, $b ) {
		return $a['at'] <=> $b['at'];
	};
	usort( $rows, $oldest );
	usort( $late, $oldest );
	return array(
		'title' => ( $admin && ! $director ) ? 'Waiting For A Director' : 'Awaiting Your Action',
		'none'  => ( $admin && ! $director ) ? 'No reviews are waiting for an outcome.' : 'You are all caught up.',
		'all'   => sxp_demo_page_url(),
		'rows'  => $rows,
		'late'  => $late,
	);
}
