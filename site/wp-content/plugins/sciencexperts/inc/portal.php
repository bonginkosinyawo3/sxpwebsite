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
 * (sxp_assess_is_open() in inc/assess-do.php), and they are not given the Microsoft Teams link (Proposed).
 * The pages themselves are the theme's (dash-team.php and inc/portal.php there).
 *
 * @package ScienceXperts
 */

defined( 'ABSPATH' ) || exit;

/**
 * Is this account one of the team's: an administrator, a tutor or a Subject Advisor?
 *
 * @param int|WP_User $user An account, or its number.
 */
function sxp_is_team( $user ) {
	$user = is_object( $user ) ? $user : get_userdata( (int) $user );
	if ( ! $user || empty( $user->ID ) ) {
		return false;
	}
	return user_can( $user, 'manage_options' ) || user_can( $user, 'edit_tutor_course' ) || sxp_is_advisor( $user );
}

/**
 * What a team member is, for the line under their greeting, as the mock's: Director, Administrator,
 * "Life Sciences Subject Advisor", or a tutor's one course ("CAPS Grade 11 Life Sciences"; "Tutor" with more or none).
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
	if ( sxp_is_advisor( $user ) ) {
		$subjects = sxp_advisor_subjects( $user->ID );
		return 1 === count( $subjects ) ? sxp_team_subject( $subjects[0] ) . ' Subject Advisor' : 'Subject Advisor';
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
 * ticked on their account (every course while none is ticked).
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
	if ( user_can( $user, 'manage_options' ) ) {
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
 * is set to keep its instructors out (sxp_tutors_kept_out()).
 */
function sxp_team_in_admin() {
	if ( ! is_user_logged_in() ) {
		return false;
	}
	if ( current_user_can( 'manage_options' ) || sxp_is_advisor( get_current_user_id() ) ) {
		return true;
	}
	return sxp_is_tutor( get_current_user_id() ) && ! sxp_tutors_kept_out();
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
	$admin = current_user_can( 'manage_options' );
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
		$may = current_user_can( 'manage_options' ) && 'sxp_announcement' === get_post_type( $id );
	} else {
		$may = 'sxp_resource' === get_post_type( $id ) && sxp_team_in_admin() && current_user_can( 'edit_post', $id );
	}
	return $may ? admin_url( 'post.php?post=' . $id . '&action=edit' ) : '';
}

/**
 * A team member's courses for their Home: every course of theirs, the ones not published yet too, since a tutor
 * builds a course before learners see it.
 *
 * @return array[] Each: id, key, title, subject, published, steps (how many learners can see), open (where the
 *                 learner's view of it starts, or '' when it has nothing to show yet) and edit (its course
 *                 builder, or '' for someone who may not change it).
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
		$steps     = $published ? sxp_course_steps( $id ) : array();
		$courses[] = array(
			'id'        => $id,
			'key'       => $key,
			'title'     => (string) get_the_title( $id ),
			'subject'   => $known[ $key ]['subject'],
			'published' => $published,
			'steps'     => count( $steps ),
			'open'      => $steps ? (string) get_permalink( $steps[0]['id'] ) : '',
			'edit'      => sxp_team_edit_url( $id ),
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
	$admin = current_user_can( 'manage_options' );
	$tutor = sxp_is_tutor( get_current_user_id() );
	$lms   = sxp_team_tutor_lms_url();
	if ( '' !== $lms ) {
		$links[] = array( 'Go To Tutor LMS', $lms );
	}
	$tools = sxp_tutor_tools( 'tutor_dashboard_url' );
	if ( $admin && function_exists( 'tutor_utils' ) ) {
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
	if ( current_user_can( 'manage_options' ) || sxp_is_advisor( get_current_user_id() ) ) {
		$links[] = array( 'Demo Reviews', sxp_demo_url() );
	}
	if ( $admin ) {
		$links[] = array( 'Registrations', admin_url( 'edit.php?post_type=sxp_registration' ) );
		$links[] = array( 'Tutor Applications', admin_url( 'edit.php?post_type=sxp_application' ) );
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
	$admin = $user && user_can( $user, 'manage_options' );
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
			'link'    => sxp_demo_url( $record['id'] ),
			'at'      => $due,
		);
		if ( 'review' === $state && ! $admin ) {
			$row['line']   = $record['job_title'] . '. Review the demo video. ' . ( $due < $now ? 'It was due ' . sxp_demo_when( $due, false ) . '.' : 'Due ' . sxp_demo_when( $due, false ) . '.' );
			$row['button'] = 'Start Review';
			$rows[]        = $row;
		} elseif ( 'reviewed' === $state && $admin ) {
			$review        = sxp_application_part( $record, 'review' );
			$row['at']     = (int) ( $review['at'] ?? 0 );
			$row['line']   = $record['job_title'] . '. Reviewed on ' . sxp_demo_when( $row['at'] ) . ': ' . sxp_demo_total( $review ) . ' out of 25. ' . ( $director ? 'Decide the final outcome.' : 'A director decides the final outcome.' );
			$row['button'] = 'View Review';
			$row['ghost']  = ! $director;
			$rows[]        = $row;
		} elseif ( 'review' === $state && $admin && $due < $now ) {
			$row['line'] = $record['job_title'] . '. The ' . sxp_application_subject( $record ) . ' Subject Advisor\'s review was due ' . sxp_demo_when( $due, false ) . '.';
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
		'all'   => sxp_demo_url(),
		'rows'  => $rows,
		'late'  => $late,
	);
}
