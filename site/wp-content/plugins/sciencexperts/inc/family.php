<?php
/**
 * A family's accounts and the learner's classes, once a package is paid.
 *
 * With the first payment (inc/billing.php) the learner gets an account, and so does the parent when the parent
 * filled in the Choose Subjects form; the parent's account is linked to the learner's (inc/parents.php). Each
 * new account gets WordPress's email with a link to choose a password, in our words (the theme's inc/login.php).
 * When the learner filled in the form, the parent named on the registration gets an account as well, linked to
 * the learner (22 Dec, closing gap F7: we added it by hand before). The package stays the learner's.
 *
 * The learner's classes follow the subscription: sxp_family_sync() enrols the learner in the Tutor LMS courses
 * of the package's subjects while the classes are open, and closes those enrolments when the subjects change,
 * a payment stays unpaid past the days of grace, or the subscription ends. It touches only the enrolments it
 * made itself: one made by staff by hand is left as it is. Nothing a learner did is lost when an enrolment
 * closes; it opens again with everything in place.
 *
 * For now a parent's account sees one learner (Proposed). A parent with a second learner needs staff to set
 * that learner up, and Checkout says so before any money is taken.
 */

defined( 'ABSPATH' ) || exit;

/**
 * The line Checkout shows when a package cannot be set up online for the emails on an order.
 */
function sxp_family_help_line() {
	$phone = function_exists( 'sxp_fact' ) ? sxp_fact( 'phone' ) : '';
	return 'We could not set up this package online, because one of the emails on it already has an account with us. Please WhatsApp us' . ( '' !== $phone ? ' on ' . $phone : '' ) . ' and we will set it up for you.';
}

/**
 * Can the accounts for an order be made or found? Asked before any money is taken.
 *
 * @param array $order From sxp_order_get().
 * @return string '' when they can; 'has_package' when the learner already has a package that is running;
 *                'account' when one of the emails belongs to an account that cannot be used.
 */
function sxp_family_problem( $order ) {
	$learner = get_user_by( 'email', $order['learner_email'] );
	if ( $learner ) {
		if ( ! sxp_parent_learner_ok( $learner ) ) {
			return 'account';
		}
		$sub = sxp_sub_of_learner( (int) $learner->ID );
		if ( $sub && '' === $sub['ended'] && (int) $sub['order'] !== (int) $order['id'] ) {
			return 'has_package';
		}
	}
	if ( 'parent' === $order['who'] ) {
		$parent = get_user_by( 'email', $order['parent_email'] );
		if ( $parent ) {
			// The email must be a parent's account, and that parent's learner must be this one (or nobody yet).
			$child = sxp_is_parent( $parent ) ? (int) get_user_meta( (int) $parent->ID, 'sxp_parent_of', true ) : -1;
			if ( -1 === $child || ( $child && ( ! $learner || $child !== (int) $learner->ID ) ) ) {
				return 'account';
			}
		}
	}
	return '';
}

/**
 * Makes an account, or finds the one the email already has.
 *
 * @return array( int account number or 0, bool whether it was made now )
 */
function sxp_family_account( $email, $first, $last, $role ) {
	$user = get_user_by( 'email', $email );
	if ( $user ) {
		return array( (int) $user->ID, false );
	}
	// People log in with their email; the username WordPress wants is made from it.
	$login = sanitize_user( $email, true );
	if ( '' === $login || username_exists( $login ) ) {
		$login = 'sxp-' . substr( sxp_random_code(), 0, 12 );
	}
	$name = trim( $first . ' ' . $last );
	$id   = wp_insert_user(
		array(
			'user_login'   => $login,
			'user_email'   => $email,
			'user_pass'    => wp_generate_password( 32, true, true ),
			'first_name'   => $first,
			'last_name'    => $last,
			'display_name' => '' !== $name ? $name : $email,
			'role'         => $role,
		)
	);
	if ( ! $id || is_wp_error( $id ) ) {
		return array( 0, false );
	}
	return array( (int) $id, true );
}

/**
 * The accounts for a paid order: the learner's, and the parent's when the parent filled in the form.
 *
 * @return array|null learner, holder (account numbers) and made (the accounts made now). Null when the
 *                    learner's account could not be made.
 */
function sxp_family_accounts( $order ) {
	$made                       = array();
	list( $learner, $new )      = sxp_family_account( $order['learner_email'], $order['learner_first'], $order['learner_last'], 'subscriber' );
	if ( ! $learner ) {
		return null;
	}
	if ( $new ) {
		$made[] = $learner;
	}
	$holder = $learner;
	if ( 'parent' === $order['who'] && '' !== $order['parent_email'] ) {
		$parts                = preg_split( '/\s+/', trim( $order['parent_name'] ), 2 );
		list( $parent, $new ) = sxp_family_account( $order['parent_email'], (string) ( $parts[0] ?? '' ), (string) ( $parts[1] ?? '' ), sxp_parent_role() );
		if ( $parent ) {
			if ( $new ) {
				$made[] = $parent;
			}
			if ( sxp_is_parent( $parent ) && ! (int) get_user_meta( $parent, 'sxp_parent_of', true ) ) {
				update_user_meta( $parent, 'sxp_parent_of', $learner );
			}
			$holder = $parent;
		}
	} else {
		// The learner filled in the form: the parent named on the registration gets an account too.
		list( $parent, $new ) = sxp_family_registered_parent( $order, $learner );
		if ( $parent && $new ) {
			$made[] = $parent;
		}
	}
	return array(
		'learner' => $learner,
		'holder'  => $holder,
		'made'    => $made,
	);
}

/**
 * For an order the learner filled in: finds or makes the account of the parent named on the order's registration,
 * and links it to the learner. Nothing is done when the registration names no parent's email, when that email is
 * the learner's own, or when it belongs to an account that is not a parent's or is the parent of another learner
 * (staff sort those out, as before).
 *
 * @param array $order      From sxp_order_get().
 * @param int   $learner_id The learner's account.
 * @return array( int account number or 0, bool whether it was made now )
 */
function sxp_family_registered_parent( $order, $learner_id ) {
	$record = (int) ( $order['registration'] ?? 0 ) ? sxp_registration_get( (int) $order['registration'] ) : null;
	$email  = $record ? trim( (string) $record['parent_email'] ) : '';
	if ( '' === $email || ! is_email( $email ) || 0 === strcasecmp( $email, (string) $order['learner_email'] ) ) {
		return array( 0, false );
	}
	$have = get_user_by( 'email', $email );
	if ( $have ) {
		$child = sxp_is_parent( $have ) ? (int) get_user_meta( (int) $have->ID, 'sxp_parent_of', true ) : -1;
		if ( -1 === $child || ( $child && $child !== (int) $learner_id ) ) {
			return array( 0, false );
		}
	}
	$parts                = preg_split( '/\s+/', trim( (string) $record['parent_name'] ), 2 );
	list( $parent, $new ) = sxp_family_account( $email, (string) ( $parts[0] ?? '' ), (string) ( $parts[1] ?? '' ), sxp_parent_role() );
	if ( $parent && sxp_is_parent( $parent ) && ! (int) get_user_meta( $parent, 'sxp_parent_of', true ) ) {
		update_user_meta( $parent, 'sxp_parent_of', (int) $learner_id );
	}
	return array( (int) $parent, (bool) $new );
}

/**
 * Sends each new account its email with a link to choose a password.
 */
function sxp_family_welcome( $account_ids ) {
	foreach ( $account_ids as $id ) {
		wp_new_user_notification( (int) $id, null, 'user' );
	}
}

// ---------- The learner's classes ----------

/**
 * The year's courses of a subscription's subjects: subject => the course's number (0 when it is not made yet).
 */
function sxp_family_courses( $sub ) {
	$courses = array();
	foreach ( $sub['subject_list'] as $subject ) {
		$courses[ $subject ] = sxp_course_id( sxp_course_key( $sub['curric'], $sub['grade'], $subject ) );
	}
	return $courses;
}

/**
 * The enrolments this plugin made for a learner: enrolment number => array( course, status ).
 */
function sxp_family_enrolments( $learner_id ) {
	$found = get_posts(
		array(
			'post_type'        => 'tutor_enrolled',
			'post_status'      => array( 'completed', 'pending', 'cancel', 'canceled', 'cancelled' ),
			'author'           => (int) $learner_id,
			'meta_query'       => array( // phpcs:ignore WordPress.DB.SlowDBQuery -- one learner's handful of enrolments.
				array(
					'key'     => '_sxp_sub',
					'compare' => 'EXISTS',
				),
			),
			'posts_per_page'   => -1,
			'orderby'          => 'ID',
			'order'            => 'ASC',
			'fields'           => 'ids',
			'no_found_rows'    => true,
			'suppress_filters' => true,
		)
	);
	$ours  = array();
	foreach ( is_array( $found ) ? $found : array() as $id ) {
		$ours[ (int) $id ] = array( (int) wp_get_post_parent_id( (int) $id ), (string) get_post_status( (int) $id ) );
	}
	return $ours;
}

/**
 * Sets one of our enrolments to open ('completed', Tutor LMS's word for an enrolment that counts) or closed.
 */
function sxp_family_enrolment_set( $enrolment_id, $status ) {
	$tools = sxp_tutor_tools( 'course_enrol_status_change' );
	if ( $tools ) {
		$tools->course_enrol_status_change( (int) $enrolment_id, $status );
		clean_post_cache( (int) $enrolment_id );
		return;
	}
	wp_update_post(
		array(
			'ID'          => (int) $enrolment_id,
			'post_status' => $status,
		)
	);
}

/**
 * Enrols a learner in a course through Tutor LMS, and returns the enrolment's number (0 when it did not happen:
 * the course is not published yet, or Tutor LMS is switched off).
 */
function sxp_family_enrol( $course_id, $learner_id ) {
	$id = 0;
	sxp_enrolling( true );
	if ( class_exists( '\Tutor\Models\EnrollmentModel' ) && method_exists( '\Tutor\Models\EnrollmentModel', 'do_enroll' ) ) {
		$id = (int) \Tutor\Models\EnrollmentModel::do_enroll( (int) $course_id, 0, (int) $learner_id );
	} elseif ( function_exists( 'tutor_utils' ) && method_exists( tutor_utils(), 'do_enroll' ) ) {
		$id = (int) tutor_utils()->do_enroll( (int) $course_id, 0, (int) $learner_id );
	}
	sxp_enrolling( false );
	return $id;
}

/**
 * Makes the learner's Tutor LMS enrolments match the subscription.
 *
 * @param array $sub From sxp_sub_get().
 * @return array opened and closed (how many enrolments changed) and waiting (subjects whose course is not
 *               published yet, so the learner could not be enrolled).
 */
function sxp_family_sync( $sub ) {
	$report  = array(
		'opened'  => 0,
		'closed'  => 0,
		'waiting' => array(),
	);
	$learner = (int) $sub['learner'];
	$tools   = sxp_tutor_tools( 'get_enrolled_courses_ids_by_user' );
	if ( ! $learner || ! $tools ) {
		return $report;
	}
	$wanted = sxp_sub_is_open( $sub ) ? array_filter( sxp_family_courses( $sub ) ) : array();
	$ours   = sxp_family_enrolments( $learner );
	$kept   = array();
	foreach ( $ours as $enrolment => $one ) {
		list( $course, $status ) = $one;
		if ( in_array( $course, $wanted, true ) && ! isset( $kept[ $course ] ) ) {
			$kept[ $course ] = true;
			if ( 'completed' !== $status ) {
				sxp_family_enrolment_set( $enrolment, 'completed' );
				++$report['opened'];
			}
		} elseif ( 'completed' === $status || 'pending' === $status ) {
			sxp_family_enrolment_set( $enrolment, 'cancel' );
			++$report['closed'];
		}
	}
	$has = array_map( 'intval', (array) $tools->get_enrolled_courses_ids_by_user( $learner ) );
	foreach ( $wanted as $subject => $course ) {
		if ( isset( $kept[ $course ] ) || in_array( (int) $course, $has, true ) ) {
			continue;
		}
		$enrolment = sxp_family_enrol( $course, $learner );
		if ( ! $enrolment ) {
			$report['waiting'][] = $subject;
			continue;
		}
		update_post_meta( $enrolment, '_sxp_sub', (string) (int) $sub['id'] );
		if ( 'completed' !== get_post_status( $enrolment ) ) {
			sxp_family_enrolment_set( $enrolment, 'completed' );
		}
		++$report['opened'];
	}
	if ( sxp_sub_is_open( $sub ) ) {
		foreach ( sxp_family_courses( $sub ) as $subject => $course ) {
			if ( ! $course ) {
				$report['waiting'][] = $subject;
			}
		}
	}
	$report['waiting'] = array_values( array_unique( $report['waiting'] ) );
	return $report;
}
