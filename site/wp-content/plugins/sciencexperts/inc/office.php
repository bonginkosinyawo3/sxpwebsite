<?php
/**
 * What waits for the office, and what waits for a tutor, on Home.
 *
 * The owner asked on 22 Dec 2026 to close the gaps in each person's way through the site. Two of them were that
 * Home did not say what waited: an administrator heard of a proof to check, a new application, a task log to
 * approve or a failed payment by email only, and a tutor was not told about work to mark, a class plan not
 * posted or a task log that was due. A new tutor's Home also stayed empty until someone remembered to give them
 * a course, and nothing said that the set-up was unfinished.
 *
 * - sxp_office_waiting(): the work that waits for the office, each as a row with a count and the screen that
 *   deals with it. Since 23 Dec each row is the office's work or the money's (inc/va.php): a VA is given the
 *   first, a Payments VA and a director both, and each row says since when its oldest item has waited.
 * - sxp_office_setup(): what is not set up yet, each with the reason it matters.
 * - sxp_tutor_waiting(): what waits for a tutor or a Subject Advisor.
 * - A box on a tutor's profile in WP Admin, Courses This Tutor Teaches, and the same done by itself when an
 *   approved applicant's tutor dashboard is opened (sxp_office_give_courses()).
 *
 * The theme draws the rows (dash-team.php), as the mock's team.html and tutor.html do. All of it is Proposed.
 */

defined( 'ABSPATH' ) || exit;

/**
 * "1 Proof Of Payment To Check" or "3 Proofs Of Payment To Check".
 */
function sxp_office_count( $count, $one, $many ) {
	return (int) $count . ' ' . ( 1 === (int) $count ? $one : $many );
}

/**
 * Names in a line: "Sipho Mokoena", "Sipho Mokoena and Kagiso Molefe", "A, B, C and 2 more".
 */
function sxp_office_names( $names, $most = 3 ) {
	$names = array_values( $names );
	$more  = count( $names ) - $most;
	if ( $more > 0 ) {
		return implode( ', ', array_slice( $names, 0, $most ) ) . ' and ' . $more . ' more';
	}
	if ( count( $names ) < 2 ) {
		return (string) ( $names[0] ?? '' );
	}
	$last = array_pop( $names );
	return implode( ', ', $names ) . ' and ' . $last;
}

/**
 * The tutors who are not administrators, by name.
 *
 * @return WP_User[]
 */
function sxp_office_tutors() {
	$found = array();
	foreach ( (array) get_users( array( 'capability' => 'edit_tutor_course' ) ) as $user ) {
		if ( sxp_is_tutor( $user ) ) {
			$found[ (int) $user->ID ] = $user;
		}
	}
	uasort(
		$found,
		function ( $a, $b ) {
			return strcasecmp( $a->display_name, $b->display_name );
		}
	);
	return array_values( $found );
}

/**
 * The months with a task log that waits to be approved, oldest first: month => how many people's.
 */
function sxp_office_logs_waiting( $pay = false ) {
	if ( ! function_exists( 'sxp_log_list' ) ) {
		return array();
	}
	$span  = sxp_log_span();
	$month = $span[1];
	$found = array();
	// This month and the three before it: a month is due on the 3rd of the next one.
	for ( $back = 0; $back < 4 && $month >= $span[0]; $back++ ) {
		$count = 0;
		foreach ( sxp_log_list( $month ) as $row ) {
			if ( $pay ? ( 'approved' === $row['state'] && empty( $row['paid'] ) ) : 'wait' === $row['state'] ) {
				++$count;
			}
		}
		if ( $count ) {
			$found[ $month ] = $count;
		}
		$month = sxp_log_month_step( $month, -1 );
	}
	ksort( $found );
	return $found;
}

/**
 * The oldest of some records, as the moment it was made (0 for none).
 *
 * @param int[] $ids Record numbers.
 */
function sxp_office_oldest( $ids ) {
	$ids = array_filter( array_map( 'intval', (array) $ids ) );
	return $ids ? (int) get_post_time( 'U', true, min( $ids ) ) : 0;
}

/**
 * A day written as 2027-01-28, or a moment as 2027-01-28 14:05, as a moment in time (0 when it is neither).
 */
function sxp_office_moment( $written ) {
	$written = trim( (string) $written );
	$zone    = new DateTimeZone( 'Africa/Johannesburg' );
	$at      = DateTimeImmutable::createFromFormat( '!Y-m-d H:i', $written, $zone );
	$at      = $at ? $at : DateTimeImmutable::createFromFormat( '!Y-m-d', substr( $written, 0, 10 ), $zone );
	return $at ? $at->getTimestamp() : 0;
}

/**
 * How long something has waited, for a director's list: "New today.", "Waiting since yesterday." or
 * "Waiting for 3 days.", counted in days of the calendar. '' when nobody knows since when.
 *
 * @param int $at The moment the oldest item came in.
 */
function sxp_office_ago( $at ) {
	$at = (int) $at;
	if ( $at <= 0 ) {
		return '';
	}
	$now  = sxp_now();
	$then = $now->setTimestamp( $at );
	$days = (int) $then->setTime( 0, 0 )->diff( $now->setTime( 0, 0 ) )->format( '%r%a' );
	if ( $days <= 0 ) {
		return 'New today.';
	}
	return 1 === $days ? 'Waiting since yesterday.' : 'Waiting for ' . $days . ' days.';
}

/**
 * The work that waits for this person, most pressing first. Nothing when nothing waits. A VA is given the
 * office's rows, a Payments VA and a director the money's as well (owner, 23 Dec; inc/va.php).
 *
 * @param int|WP_User|null $user An account or its number; the person logged in when left out.
 * @return array[] Each row: count (how many), title, line, button, link, ghost (true for a row that is only
 *                 there to be known about), for ('office' or 'money') and at (since when its oldest item waits,
 *                 0 when that is not known).
 */
function sxp_office_waiting( $user = null ) {
	$user = null === $user ? wp_get_current_user() : ( is_object( $user ) ? $user : get_userdata( (int) $user ) );
	$may  = array(
		'office' => $user && ! empty( $user->ID ) && user_can( $user, 'sxp_office' ),
		'money'  => $user && ! empty( $user->ID ) && user_can( $user, 'sxp_payments' ),
	);
	return array_values(
		array_filter(
			sxp_office_rows(),
			function ( $row ) use ( $may ) {
				return ! empty( $may[ $row['for'] ] );
			}
		)
	);
}

/**
 * Everything that waits, whoever it is for.
 *
 * @return array[]
 */
function sxp_office_rows() {
	$rows = array();
	// The Payments page of the dashboard (inc/payments.php) deals with the money's rows.
	$pay  = function_exists( 'sxp_pay_page_url' );

	$found  = sxp_bill_record_find( 'sxp_registration', 'status', 'proof_uploaded' );
	$proofs = count( $found );
	if ( $proofs ) {
		$rows[] = array(
			'count'  => (int) $proofs,
			'title'  => 1 === (int) $proofs ? 'Proof Of Payment To Check' : 'Proofs Of Payment To Check',
			'line'   => 'Check ' . ( 1 === $proofs ? 'it' : 'each' ) . ' against the bank account, then choose ' . ( $pay ? 'Confirm Payment.' : 'Confirmed by Staff.' ),
			'button' => $pay ? 'Open Payments' : 'Open Registrations',
			'link'   => $pay ? sxp_pay_page_url() : admin_url( 'edit.php?post_type=sxp_registration&sxp_mark=to_check' ),
			'ghost'  => false,
			'for'    => 'money',
			'at'     => sxp_office_oldest( $found ),
		);
	}

	$found = sxp_bill_record_find( 'sxp_application', 'status', 'received' );
	$new   = count( $found );
	if ( $new ) {
		$rows[] = array(
			'count'  => (int) $new,
			'title'  => 1 === (int) $new ? 'New Tutor Application' : 'New Tutor Applications',
			'line'   => 'Read ' . ( 1 === $new ? 'it' : 'each one' ) . ', then choose Shortlisted or Not Shortlisted.',
			'button' => 'Open Applications',
			'link'   => admin_url( 'edit.php?post_type=sxp_application' ),
			'ghost'  => false,
			'for'    => 'office',
			'at'     => sxp_office_oldest( $found ),
		);
	}

	// Approved, signed, and the tutor dashboard is not open yet.
	$signed = array();
	$since  = array();
	foreach ( sxp_bill_record_find( 'sxp_application', 'outcome', 'approved' ) as $id ) {
		$record = sxp_application_get( $id );
		if ( $record && '' !== $record['signed_at'] && '' === $record['tutor_at'] ) {
			$signed[ (int) $id ] = $record['full_name'];
			$since[]             = (int) $record['signed_at'];
		}
	}
	if ( $signed ) {
		$one    = 1 === count( $signed );
		$rows[] = array(
			'count'  => (int) count( $signed ),
			'title'  => 1 === (int) count( $signed ) ? 'Tutor Dashboard To Open' : 'Tutor Dashboards To Open',
			'line'   => sxp_office_names( $signed ) . ( $one ? ' has' : ' have' ) . ' signed the tutor agreement.',
			'button' => 'Open Demo Reviews',
			'link'   => $one ? sxp_demo_page_url( (int) array_key_first( $signed ) ) : sxp_demo_page_url(),
			'ghost'  => false,
			'for'    => 'office',
			'at'     => (int) min( $since ),
		);
	}

	$logs = sxp_office_logs_waiting();
	if ( $logs ) {
		$count  = (int) array_sum( $logs );
		$rows[] = array(
			'count'  => (int) $count,
			'title'  => 1 === (int) $count ? 'Task Log To Approve' : 'Task Logs To Approve',
			'line'   => ( 1 === $count ? 'A submitted month waits' : 'Submitted months wait' ) . ' to be approved or rejected.',
			'button' => 'Open Task Log',
			'link'   => sxp_page_url( 'tasklog', array( 'month' => (string) array_key_first( $logs ) ) ),
			'ghost'  => false,
			'for'    => 'money',
			'at'     => 0,
		);
	}

	// Approved months that nobody has marked as paid yet.
	$logs = sxp_office_logs_waiting( true );
	if ( $logs ) {
		$count  = (int) array_sum( $logs );
		$rows[] = array(
			'count'  => (int) $count,
			'title'  => 1 === (int) $count ? 'Task Log To Pay' : 'Task Logs To Pay',
			'line'   => ( 1 === $count ? 'An approved month is' : 'Approved months are' ) . ' not marked as paid yet. Choose Mark As Paid once the payment is made.',
			'button' => 'Open Task Log',
			'link'   => sxp_page_url( 'tasklog', array( 'month' => (string) array_key_first( $logs ) ) ),
			'ghost'  => false,
			'for'    => 'money',
			'at'     => 0,
		);
	}

	// Refunds a director approved, which wait to be paid back (inc/payments.php).
	$back = $pay ? sxp_pay_back_row() : null;
	if ( $back ) {
		$rows[] = $back;
	}

	// A paid package whose accounts or classes could not be made. The hourly run keeps trying.
	$hour  = sxp_now()->modify( '-1 hour' )->format( 'Y-m-d H:i' );
	$stuck = 0;
	$since = array();
	foreach ( sxp_bill_record_find( 'sxp_payment', 'watch', '1' ) as $id ) {
		$payment = sxp_payment_get( $id );
		if ( $payment && 'paid' === $payment['status'] && '1' !== $payment['applied'] && '' !== $payment['paid_at'] && $payment['paid_at'] < $hour ) {
			++$stuck;
			$since[] = sxp_office_moment( $payment['paid_at'] );
		}
	}
	if ( $stuck ) {
		$rows[] = array(
			'count'  => (int) $stuck,
			'title'  => 1 === (int) $stuck ? 'Paid Package Not Set Up' : 'Paid Packages Not Set Up',
			'line'   => 'The money is in and the classes are not open. Open the payment to see whose it is.',
			'button' => 'Open Package Payments',
			'link'   => admin_url( 'edit.php?post_type=sxp_payment' ),
			'ghost'  => false,
			'for'    => 'money',
			'at'     => (int) min( $since ),
		);
	}

	// Subscriptions with a payment that failed and is still owed: the Payments page's Behind list when it is there.
	$failed = array();
	$since  = array();
	foreach ( $pay ? sxp_pay_behind() : array() as $row ) {
		$failed[ (int) $row['id'] ] = true;
		$since[]                    = sxp_office_moment( $row['due'] );
	}
	foreach ( $pay ? array() : sxp_bill_record_find( 'sxp_payment', 'status', 'failed' ) as $id ) {
		$payment = sxp_payment_get( $id );
		$sub     = $payment ? sxp_sub_get( (int) $payment['sub'] ) : null;
		if ( $sub && '' === $sub['ended'] ) {
			$failed[ (int) $sub['id'] ] = true;
			$since[]                    = sxp_office_moment( $payment['due'] );
		}
	}
	if ( $failed ) {
		$rows[] = array(
			'count'  => (int) count( $failed ),
			'title'  => 1 === (int) count( $failed ) ? 'Package Payment Failed' : 'Package Payments Failed',
			'line'   => 'The card is tried again by itself and the family has been emailed. Classes close when the days of grace end.',
			'button' => $pay ? 'Open Payments' : 'Open Subscriptions',
			'link'   => $pay ? sxp_pay_page_url( array( 'tab' => 'behind' ) ) : admin_url( 'edit.php?post_type=sxp_sub' ),
			'ghost'  => true,
			'for'    => 'money',
			'at'     => (int) min( $since ),
		);
	}

	// The timetable is the office's to keep (owner, 23 Dec): a lesson with no Teams link. (A timetable with no
	// lessons at all is in the directors' set-up list, sxp_office_setup().)
	$blank = 0;
	foreach ( function_exists( 'sxp_timetable' ) ? (array) sxp_timetable()['slots'] : array() as $slot ) {
		if ( '' === trim( (string) ( $slot['link'] ?? '' ) ) ) {
			++$blank;
		}
	}
	if ( $blank ) {
		$rows[] = array(
			'count'  => (int) $blank,
			'title'  => 1 === (int) $blank ? 'Live Lesson With No Teams Link' : 'Live Lessons With No Teams Link',
			'line'   => 'Learners and tutors see ' . ( 1 === $blank ? 'the lesson' : 'these lessons' ) . ' and cannot join.',
			'button' => 'Open Timetable',
			'link'   => admin_url( 'edit.php?post_type=sxp_registration&page=sxp-timetable' ),
			'ghost'  => false,
			'for'    => 'office',
			'at'     => 0,
		);
	}

	$found = function_exists( 'sxp_registrations_without_package' ) ? sxp_registrations_without_package() : array();
	$none  = count( $found );
	if ( $none ) {
		$rows[] = array(
			'count'  => (int) $none,
			'title'  => 'Registered With No Package',
			'line'   => ( 1 === $none ? 'The family is' : 'Each family is' ) . ' reminded twice by email. A call or a WhatsApp may help.',
			'button' => 'Open The List',
			'link'   => admin_url( 'edit.php?post_type=sxp_registration&sxp_mark=no_package' ),
			'ghost'  => true,
			'for'    => 'office',
			'at'     => sxp_office_oldest( $found ),
		);
	}
	return $rows;
}

/**
 * What is not set up yet, each with the reason it matters. Nothing when all of it is. A director's list: the
 * settings, the courses, who teaches them, and a timetable with nothing in it. (A lesson with no Teams link is
 * the office's, in sxp_office_rows().)
 *
 * @return array[] Each row: title, line, button, link.
 */
function sxp_office_setup() {
	$rows     = array();
	$settings = admin_url( 'edit.php?post_type=sxp_registration&page=sxp-settings' );
	$year     = function_exists( 'sxp_fact' ) ? (int) sxp_fact( 'year' ) : 0;
	$on_sale  = function_exists( 'sxp_on_sale' ) && sxp_on_sale();

	if ( $on_sale && function_exists( 'sxp_checkout_ready' ) && ! sxp_checkout_ready() ) {
		$rows[] = array(
			'title'  => 'Package Payments Are Switched Off',
			'line'   => 'Families can register and choose a package, and cannot pay for it on the website.',
			'button' => 'Open Settings',
			'link'   => $settings,
		);
	}
	// Until the end of January: after that, lessons have started.
	if ( $year && '' === (string) sxp_setting( 'first_day' ) && sxp_bill_today() <= $year . '-01-31' ) {
		$rows[] = array(
			'title'  => 'First Day Of Lessons Is Not Set',
			'line'   => 'A family that pays before lessons start is charged again a month after paying. With the date set, their first month starts on that day.',
			'button' => 'Open Settings',
			'link'   => $settings,
		);
	}
	if ( function_exists( 'sxp_agreement_url' ) && '' === sxp_agreement_url() ) {
		$rows[] = array(
			'title'  => 'The Tutor Agreement Is Not Uploaded',
			'line'   => 'An approved applicant cannot sign it, so their tutor dashboard stays closed.',
			'button' => 'Open Settings',
			'link'   => $settings,
		);
	}

	$known = sxp_courses_expected();
	// The year's courses that learners cannot see: not made in Tutor LMS, or not published.
	$hidden = array();
	$shown  = array();
	foreach ( $known as $key => $course ) {
		$id = (int) sxp_course_id( $key );
		if ( $id && 'publish' === get_post_status( $id ) ) {
			$shown[ $key ] = $course['title'];
		} else {
			$hidden[ $key ] = $course['title'];
		}
	}
	if ( $hidden && $known ) {
		$rows[] = array(
			'title'  => sxp_office_count( count( $hidden ), 'Course Is Not Published', 'Courses Are Not Published' ),
			'line'   => sxp_office_names( $hidden ) . '. A learner enrolled in ' . ( 1 === count( $hidden ) ? 'it' : 'one of them' ) . ' sees nothing.',
			'button' => 'Open Course Set-Up',
			'link'   => admin_url( 'edit.php?post_type=sxp_registration&page=sxp-courses' ),
		);
	}

	if ( function_exists( 'sxp_timetable' ) && ! sxp_timetable()['slots'] && $known ) {
		$rows[] = array(
			'title'  => 'The Timetable Is Empty',
			'line'   => 'No live lesson shows on anyone\'s dashboard until the week\'s lessons are saved.',
			'button' => 'Open Timetable',
			'link'   => admin_url( 'edit.php?post_type=sxp_registration&page=sxp-timetable' ),
		);
	}

	// Published courses nobody teaches, and tutors with no course.
	$tutors = sxp_office_tutors();
	$taught = array();
	$idle   = array();
	foreach ( $tutors as $tutor ) {
		$keys = sxp_tutor_course_keys( (int) $tutor->ID );
		if ( ! $keys ) {
			$idle[ (int) $tutor->ID ] = $tutor->display_name;
		}
		$taught += array_fill_keys( $keys, true );
	}
	$open = array_diff_key( $shown, $taught );
	if ( $open ) {
		$rows[] = array(
			'title'  => sxp_office_count( count( $open ), 'Course Has No Tutor', 'Courses Have No Tutor' ),
			'line'   => sxp_office_names( $open ) . '. Tick the course on the tutor\'s profile, under Courses This Tutor Teaches.',
			'button' => 'Open Users',
			'link'   => admin_url( 'users.php?role=tutor_instructor' ),
		);
	}
	if ( $idle ) {
		$rows[] = array(
			'title'  => sxp_office_count( count( $idle ), 'Tutor Has No Course', 'Tutors Have No Course' ),
			'line'   => sxp_office_names( $idle ) . '. Their Home stays empty until a course is ticked on their profile.',
			'button' => 1 === count( $idle ) ? 'Open Profile' : 'Open Users',
			'link'   => 1 === count( $idle ) ? admin_url( 'user-edit.php?user_id=' . (int) array_key_first( $idle ) ) : admin_url( 'users.php?role=tutor_instructor' ),
		);
	}

	$bare = array();
	foreach ( (array) get_users( array( 'role' => sxp_advisor_role() ) ) as $advisor ) {
		if ( ! sxp_advisor_subjects( $advisor->ID ) ) {
			$bare[ (int) $advisor->ID ] = $advisor->display_name;
		}
	}
	if ( $bare ) {
		$rows[] = array(
			'title'  => sxp_office_count( count( $bare ), 'Subject Advisor Has No Subject', 'Subject Advisors Have No Subject' ),
			'line'   => sxp_office_names( $bare ) . '. Without a subject ticked on their profile they get no demo videos to review and no Teams link.',
			'button' => 1 === count( $bare ) ? 'Open Profile' : 'Open Users',
			'link'   => 1 === count( $bare ) ? admin_url( 'user-edit.php?user_id=' . (int) array_key_first( $bare ) ) : admin_url( 'users.php?role=' . sxp_advisor_role() ),
		);
	}
	return $rows;
}

// ---------- What waits for a tutor and a Subject Advisor ----------

/**
 * What waits for a tutor or a Subject Advisor: the live lessons of the next seven days with no class plan (a
 * tutor's own), and the task log of a month that is due, late, or was sent back.
 *
 * @return array[] Each row: count, title, line, button, link, ghost.
 */
function sxp_tutor_waiting( $user_id ) {
	$user = get_userdata( (int) $user_id );
	$kind = $user && function_exists( 'sxp_log_kind' ) ? sxp_log_kind( $user ) : '';
	$rows = array();
	if ( ! $user ) {
		return $rows;
	}

	if ( sxp_is_tutor( $user ) && function_exists( 'sxp_plan_lessons' ) ) {
		$missing = 0;
		$first   = null;
		foreach ( sxp_plan_lessons( (int) $user_id, 7 ) as $lesson ) {
			$plan = sxp_plan_for( $lesson );
			if ( ! $plan || '' === trim( (string) $plan['topic'] ) ) {
				++$missing;
				$first = $first ? $first : $lesson;
			}
		}
		if ( $missing ) {
			$rows[] = array(
				'count'  => (int) $missing,
				'title'  => 1 === $missing ? 'Class Plan To Post' : 'Class Plans To Post',
				'line'   => 'For your live ' . ( 1 === $missing ? 'lesson' : 'lessons' ) . ' of the next seven days. The first is on ' . $first['start']->format( 'l j F' ) . ' at ' . $first['start']->format( 'H:i' ) . '.',
				'button' => 'Open Class Plans',
				'link'   => sxp_page_url( 'plans' ),
				'ghost'  => false,
			);
		}
	}

	if ( '' !== $kind && function_exists( 'sxp_log_read' ) ) {
		$details = sxp_log_details( (int) $user_id );
		$span    = sxp_log_span( (int) $user_id );
		$today   = sxp_now();
		$month   = $span[1];
		// Last month first: it is the one that falls due on the 3rd.
		foreach ( array( sxp_log_month_step( $month, -1 ), $month ) as $at ) {
			if ( $at < $span[0] ) {
				continue;
			}
			$sheet = sxp_log_read( (int) $user_id, $at );
			$state = sxp_log_state( $sheet, $details );
			$name  = sxp_log_month_name( $at );
			$link  = sxp_page_url( 'tasklog', array( 'month' => $at ) );
			if ( 'rejected' === $state ) {
				$rows[] = array(
					'count'  => 1,
					'title'  => 'Task Log Sent Back',
					'line'   => 'Your task log for ' . $name . ' was not approved. Read the comment, change it, and submit it again.',
					'button' => 'Open Task Log',
					'link'   => $link,
					'ghost'  => false,
				);
			} elseif ( 'open' === $state && $sheet['lines'] && $at < $month ) {
				$due    = sxp_log_due( $at )->setTime( 23, 59 );
				$rows[] = array(
					'count'  => 1,
					'title'  => 'Task Log To Submit',
					'line'   => $today > $due
						? 'Your task log for ' . $name . ' was due on ' . $due->format( 'l j F' ) . ' and is not submitted yet.'
						: 'Your task log for ' . $name . ' is due on ' . $due->format( 'l j F' ) . '.',
					'button' => 'Open Task Log',
					'link'   => $link,
					'ghost'  => false,
				);
			}
		}
	}
	return $rows;
}

// ---------- A tutor's courses, given from WP Admin ----------

/**
 * The year's courses a position teaches, as Tutor LMS's numbers: "Gr. 10/11 CAPS Life Sciences Tutor" is CAPS
 * Grade 10 Life Sciences and CAPS Grade 11 Life Sciences. Only the courses that are made.
 *
 * @return int[] Course key => the course's number.
 */
function sxp_office_position_courses( $job_title ) {
	if ( ! preg_match( '/^Gr\. (\S+) (CAPS|IEB) (.+) Tutor$/', (string) $job_title, $found ) ) {
		return array();
	}
	$courses = array();
	foreach ( explode( '/', $found[1] ) as $grade ) {
		$key = sxp_course_key( strtolower( $found[2] ), (int) $grade, sxp_team_subject( $found[3] ) );
		$id  = isset( sxp_courses_expected()[ $key ] ) ? (int) sxp_course_id( $key ) : 0;
		if ( $id ) {
			$courses[ $key ] = $id;
		}
	}
	return $courses;
}

/**
 * Lists a tutor on courses, the way Tutor LMS itself lists an instructor on a course: one saved detail of the
 * account for each course (_tutor_instructor_course_id). A course they are on already is left alone.
 *
 * @param int[] $course_ids The courses' numbers.
 * @return int How many were added.
 */
function sxp_office_give_courses( $user_id, $course_ids ) {
	$have  = array_map( 'intval', (array) get_user_meta( (int) $user_id, '_tutor_instructor_course_id', false ) );
	$added = 0;
	foreach ( array_unique( array_map( 'intval', (array) $course_ids ) ) as $id ) {
		if ( $id && ! in_array( $id, $have, true ) ) {
			add_user_meta( (int) $user_id, '_tutor_instructor_course_id', $id );
			++$added;
		}
	}
	return $added;
}

/**
 * What opening the tutor dashboard will do about courses, for the screen that offers the button: the courses
 * of the position that are made, or where to tick them.
 */
function sxp_office_position_line( $job_title ) {
	$titles = array();
	foreach ( array_keys( sxp_office_position_courses( $job_title ) ) as $key ) {
		$titles[] = sxp_courses_expected()[ $key ]['title'];
	}
	return $titles
		? 'Opening the tutor dashboard makes the account a tutor, adds them to ' . sxp_office_names( $titles ) . ', and emails them.'
		: 'Opening the tutor dashboard makes the account a tutor and emails them. The courses of this position are not made yet: tick the tutor\'s courses later on their profile in WP Admin, under Courses This Tutor Teaches.';
}

/**
 * The courses a tutor teaches, in a sentence, with where to change them.
 */
function sxp_office_tutor_line( $user_id ) {
	$known  = sxp_courses_expected();
	$titles = array();
	foreach ( sxp_tutor_course_keys( (int) $user_id ) as $key ) {
		if ( isset( $known[ $key ] ) ) {
			$titles[] = $known[ $key ]['title'];
		}
	}
	return $titles
		? 'The tutor teaches ' . sxp_office_names( $titles ) . '. Change this on their profile in WP Admin, under Courses This Tutor Teaches.'
		: 'The tutor has no course yet. Tick their courses on their profile in WP Admin, under Courses This Tutor Teaches.';
}

/**
 * The box on a tutor's profile in WP Admin: a tick for each of the year's courses that is made. Administrators
 * only, and only on an account that is a tutor.
 */
function sxp_office_profile_box( $user ) {
	if ( ! is_object( $user ) || ! current_user_can( 'manage_options' ) || ! sxp_is_tutor( $user ) ) {
		return;
	}
	$have = array_map( 'intval', (array) get_user_meta( (int) $user->ID, '_tutor_instructor_course_id', false ) );
	echo '<h2>Courses This Tutor Teaches</h2>';
	wp_nonce_field( 'sxp_office_profile_' . (int) $user->ID, 'sxp_office_profile_nonce' );
	echo '<table class="form-table" role="presentation"><tr><th scope="row">Courses</th><td><fieldset>';
	$any = false;
	foreach ( sxp_courses_expected() as $key => $course ) {
		$id = (int) sxp_course_id( $key );
		if ( ! $id ) {
			continue;
		}
		$any  = true;
		$mine = (int) get_post_field( 'post_author', $id ) === (int) $user->ID;
		echo '<label style="display:block;margin:0 0 6px"><input type="checkbox" name="sxp_office_courses[]" value="' . (int) $id . '"' . ( $mine || in_array( $id, $have, true ) ? ' checked' : '' ) . ( $mine ? ' disabled' : '' ) . '> ' . esc_html( $course['title'] ) . ( $mine ? ' (made by this tutor)' : '' ) . '</label>';
	}
	if ( ! $any ) {
		echo 'The year\'s courses are not made yet. Make them under Registrations, Course Set-Up.';
	}
	echo '</fieldset><p class="description">A ticked course shows on the tutor\'s Home, with its live lessons and Join On Teams, and the tutor can change it in Tutor LMS.</p></td></tr></table>';
}
add_action( 'show_user_profile', 'sxp_office_profile_box' );
add_action( 'edit_user_profile', 'sxp_office_profile_box' );

/**
 * Saves the box: the year's courses are ticked or unticked, and nothing else the tutor is listed on is touched.
 */
function sxp_office_profile_save( $user_id ) {
	$user_id = (int) $user_id;
	if ( ! current_user_can( 'manage_options' ) || ! isset( $_POST['sxp_office_profile_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['sxp_office_profile_nonce'] ) ), 'sxp_office_profile_' . $user_id ) ) {
		return;
	}
	$user = get_userdata( $user_id );
	if ( ! $user || ! sxp_is_tutor( $user ) ) {
		return;
	}
	$ticked = array_map( 'intval', (array) ( function_exists( 'sxp_posted_list' ) ? sxp_posted_list( 'sxp_office_courses' ) : array() ) );
	$have   = array_map( 'intval', (array) get_user_meta( $user_id, '_tutor_instructor_course_id', false ) );
	foreach ( array_keys( sxp_courses_expected() ) as $key ) {
		$id = (int) sxp_course_id( $key );
		if ( ! $id ) {
			continue;
		}
		if ( in_array( $id, $ticked, true ) && ! in_array( $id, $have, true ) ) {
			add_user_meta( $user_id, '_tutor_instructor_course_id', $id );
		} elseif ( ! in_array( $id, $ticked, true ) && in_array( $id, $have, true ) ) {
			delete_user_meta( $user_id, '_tutor_instructor_course_id', $id );
		}
	}
}
add_action( 'personal_options_update', 'sxp_office_profile_save' );
add_action( 'edit_user_profile_update', 'sxp_office_profile_save' );
