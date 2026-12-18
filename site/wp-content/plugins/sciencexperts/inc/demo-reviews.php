<?php
/**
 * Demo video reviews: the Subject Advisor's review of an applicant's demo lesson, and the final outcome.
 *
 * This is the screen Demo Reviews in WP Admin. It stands in for the team's own dashboard pages (the mock's
 * team.html, reviews.html and review.html) until those are built, the way Resources did for tutors.
 *  - A Subject Advisor sees the videos for their own subjects (ticked on their account under Users), watches one
 *    beside the owner's assessment form (assets/reference-docs/demo-video-assessment-form.md) and submits a review.
 *  - An administrator sees every application with a video, and each review.
 *  - A director records the final outcome (owner, 18 Dec: "One director can make the outcome"). A director is an
 *    administrator with Director ticked on their account; while nobody is ticked, every administrator counts as one.
 * The applicant is told the outcome only (inc/applicants.php).
 */

defined( 'ABSPATH' ) || exit;

/**
 * The subjects a Subject Advisor can be for: the subjects of the positions on Join Our Team.
 */
function sxp_demo_subjects() {
	return array( 'Maths', 'Physical Sciences', 'Life Sciences', 'Accounting', 'Economics', 'Geography' );
}

/**
 * The assessment form: five things rated from 5 down to 1, each level in the owner's own words, then the
 * recommendation. The same words as the mock's SXP.reviewForm.
 */
function sxp_demo_form() {
	return array(
		'criteria' => array(
			array(
				't'      => 'Teaching Methodology',
				'q'      => 'What device(s) does the tutor use to deliver the lesson?',
				'hint'   => 'Although not all subjects require a digital pen, having one allows more flexibility when tutoring.',
				'levels' => array( 'iPad with digital pen (very smooth, clear, and natural writing)', 'Laptop with writing pad and pen (smooth handwriting visible)', 'Laptop with writing pad, but writing quality is inconsistent', 'Laptop only, limited on-screen writing or interaction', 'Laptop only, no writing or visual explanation used' ),
			),
			array(
				't'      => 'Communication Skills',
				'q'      => "How clear, confident and appropriate is the tutor's communication?",
				'hint'   => '',
				'levels' => array( 'Very clear, confident, engaging, and well suited to the grade level', 'Clear, confident, and easy to follow throughout', 'Mostly clear and understandable with reasonable confidence', 'Inconsistent clarity; limited confidence; sometimes hard to understand', 'Very unclear communication; difficult to follow; low confidence' ),
			),
			array(
				't'      => 'Subject Knowledge',
				'q'      => 'How accurate and appropriate is the subject content?',
				'hint'   => '',
				'levels' => array( 'Fully accurate, clearly explained, and shows strong subject knowledge', 'Accurate, clear, and well aligned with the curriculum', 'Content is mostly correct and suitable for the grade', 'Some inaccuracies or unclear explanations', 'Major errors or incorrect explanations of key concepts' ),
			),
			array(
				't'      => 'Learner-Centred Approach',
				'q'      => 'How well does the tutor support learner understanding?',
				'hint'   => '',
				'levels' => array( 'Strong learner focus; anticipates misunderstandings and explains difficult ideas clearly', 'Clear focus on learner understanding; addresses common difficulties', 'Some effort to explain concepts in a learner-friendly way', 'Limited effort to check or support learner understanding', 'Teaching is teacher-centred with little attention to learner understanding' ),
			),
			array(
				't'      => 'Overall Professional Judgement',
				'q'      => 'Based on your subject expertise, how suitable is this tutor for the programme?',
				'hint'   => '',
				'levels' => array( 'Highly suitable and would strengthen the programme', 'Suitable and meets programme expectations', 'Suitable with support or further training', 'Significant concerns about suitability', 'Not suitable for the programme' ),
			),
		),
		'recs'     => array( 'Recommend candidate', 'Recommend with support or conditions', 'Do not recommend' ),
		'outcomes' => array(
			'approved'     => 'Approved',
			'not_approved' => 'Not Approved',
			'resubmit'     => 'Resubmit Video',
		),
	);
}

/**
 * The subjects a Subject Advisor reviews demo videos for.
 */
function sxp_advisor_subjects( $user_id ) {
	$kept = get_user_meta( (int) $user_id, 'sxp_advisor_subjects', true );
	return array_values( array_intersect( sxp_demo_subjects(), is_array( $kept ) ? $kept : array() ) );
}

/**
 * The administrators who are ticked as a director, as account numbers.
 */
function sxp_directors() {
	$ids = get_users(
		array(
			'role'       => 'administrator',
			'fields'     => 'ID',
			'meta_key'   => 'sxp_director', // phpcs:ignore WordPress.DB.SlowDBQuery -- a handful of administrators.
			'meta_value' => '1', // phpcs:ignore WordPress.DB.SlowDBQuery
		)
	);
	return array_map( 'intval', (array) $ids );
}

/**
 * May this person record a final outcome? A director may. While no administrator is ticked as a director, every
 * administrator may, so nothing waits on a tick nobody knew about.
 *
 * @param int|WP_User $user An account, or its number.
 */
function sxp_is_director( $user ) {
	$user = is_object( $user ) ? $user : get_userdata( (int) $user );
	if ( ! $user || ! user_can( $user, 'manage_options' ) ) {
		return false;
	}
	$directors = sxp_directors();
	return ! $directors || in_array( (int) $user->ID, $directors, true );
}

/**
 * Where an application's demo video stands: waiting (no video yet), review (with the Subject Advisor),
 * reviewed (waiting for the outcome) or decided.
 */
function sxp_demo_state( $record ) {
	if ( ! sxp_demo_video_is_kept( sxp_application_part( $record, 'video' ) ) || 'resubmit' === $record['outcome'] ) {
		return 'waiting';
	}
	if ( '' !== $record['outcome'] ) {
		return 'decided';
	}
	return sxp_application_part( $record, 'review' ) ? 'reviewed' : 'review';
}

/**
 * The moment a review is due: so many calendar days after the video came in.
 */
function sxp_demo_due( $record ) {
	return (int) $record['video_at'] + sxp_demo_days() * DAY_IN_SECONDS;
}

/**
 * A moment in words, in South African time: Friday 12 February 2027 at 18:00.
 */
function sxp_demo_when( $seconds, $with_time = true ) {
	$at = ( new DateTimeImmutable( '@' . (int) $seconds ) )->setTimezone( new DateTimeZone( 'Africa/Johannesburg' ) );
	return $at->format( $with_time ? 'l j F Y \a\t H:i' : 'l j F Y' );
}

/**
 * May this person watch an application's demo video and read its review? Administrators, and a Subject Advisor
 * for the position's subject.
 */
function sxp_demo_may_see( $user_id, $record ) {
	if ( user_can( (int) $user_id, 'manage_options' ) ) {
		return true;
	}
	return sxp_is_advisor( (int) $user_id ) && in_array( sxp_application_subject( $record ), sxp_advisor_subjects( $user_id ), true );
}

/**
 * The Subject Advisors for a subject, as accounts.
 */
function sxp_demo_advisors( $subject ) {
	$found = array();
	foreach ( (array) get_users( array( 'role' => sxp_advisor_role() ) ) as $user ) {
		if ( in_array( $subject, sxp_advisor_subjects( $user->ID ), true ) ) {
			$found[] = $user;
		}
	}
	return $found;
}

/**
 * The applications with a demo video that this person may see, newest video first.
 */
function sxp_demo_list( $user_id ) {
	$ids  = get_posts(
		array(
			'post_type'      => 'sxp_application',
			'post_status'    => 'private',
			'posts_per_page' => 300,
			'fields'         => 'ids',
			'meta_key'       => '_sxp_status', // phpcs:ignore WordPress.DB.SlowDBQuery -- staff's own screen.
			'meta_value'     => 'shortlisted', // phpcs:ignore WordPress.DB.SlowDBQuery
		)
	);
	$list = array();
	foreach ( (array) $ids as $id ) {
		$record = sxp_application_get( (int) $id );
		if ( $record && (int) $record['video_at'] && sxp_demo_may_see( $user_id, $record ) ) {
			$list[] = $record;
		}
	}
	usort(
		$list,
		function ( $a, $b ) {
			return (int) $b['video_at'] <=> (int) $a['video_at'];
		}
	);
	return $list;
}

/**
 * A review's result: the five ratings added up.
 */
function sxp_demo_total( $review ) {
	return array_sum( array_map( 'intval', (array) ( $review['ratings'] ?? array() ) ) );
}

/**
 * The address of the Demo Reviews screen, or of one application on it.
 */
function sxp_demo_url( $id = 0, $more = array() ) {
	return add_query_arg( array( 'page' => 'sxp-demo-reviews' ) + ( $id ? array( 'id' => (int) $id ) : array() ) + $more, admin_url( 'admin.php' ) );
}

/**
 * The address an application's video plays from. It works only for someone who may see the review.
 */
function sxp_demo_video_url( $id, $download = false ) {
	return wp_nonce_url( admin_url( 'admin-post.php?action=sxp_demo_video&id=' . (int) $id . ( $download ? '&download=1' : '' ) ), 'sxp_demo_video_' . (int) $id );
}

add_action(
	'admin_menu',
	function () {
		if ( current_user_can( 'manage_options' ) || sxp_is_advisor( get_current_user_id() ) ) {
			add_menu_page( 'Demo Reviews', 'Demo Reviews', 'read', 'sxp-demo-reviews', 'sxp_demo_reviews_page', 'dashicons-video-alt3', 27 );
		}
	}
);

// The video itself: WordPress runs this for signed-in people only.
add_action(
	'admin_post_sxp_demo_video',
	function () {
		// phpcs:disable WordPress.Security.NonceVerification.Recommended -- checked by check_admin_referer() below.
		$id       = isset( $_GET['id'] ) ? (int) $_GET['id'] : 0;
		$download = ! empty( $_GET['download'] );
		// phpcs:enable
		$record = sxp_application_get( $id );
		if ( ! $record || ! sxp_demo_may_see( get_current_user_id(), $record ) ) {
			wp_die( 'You are not allowed to open this video.', '', array( 'response' => 403 ) );
		}
		check_admin_referer( 'sxp_demo_video_' . $id );
		sxp_demo_video_send( sxp_application_part( $record, 'video' ), 'demo-video-application-' . $id, $download );
	}
);

/**
 * What a review form holds as it was sent: ratings and notes for the five criteria, the recommendation (-1 when
 * none is chosen) and the final comment.
 */
function sxp_demo_review_posted() {
	$review = array(
		'ratings' => array(),
		'notes'   => array(),
		'rec'     => '' === sxp_posted( 'rec' ) ? -1 : (int) sxp_posted( 'rec' ),
		'comment' => sxp_posted( 'comment', 'textarea' ),
	);
	foreach ( array_keys( sxp_demo_form()['criteria'] ) as $at ) {
		$rating              = (int) sxp_posted( 'rating_' . $at );
		$review['ratings'][] = ( $rating >= 1 && $rating <= 5 ) ? $rating : 0;
		$review['notes'][]   = sxp_posted( 'note_' . $at, 'textarea' );
	}
	return $review;
}

/**
 * Is every part of a review filled in?
 */
function sxp_demo_review_whole( $review ) {
	foreach ( array_keys( sxp_demo_form()['criteria'] ) as $at ) {
		if ( empty( $review['ratings'][ $at ] ) || '' === trim( (string) ( $review['notes'][ $at ] ?? '' ) ) ) {
			return false;
		}
	}
	return isset( sxp_demo_form()['recs'][ $review['rec'] ] ) && '' !== trim( (string) $review['comment'] );
}

// A review is saved as a draft, or submitted.
add_action(
	'admin_post_sxp_demo_review',
	function () {
		$id     = (int) sxp_posted( 'id' );
		$record = sxp_application_get( $id );
		$me     = get_current_user_id();
		if ( ! $record || ! sxp_demo_may_see( $me, $record ) ) {
			wp_die( 'You are not allowed to review this video.', '', array( 'response' => 403 ) );
		}
		check_admin_referer( 'sxp_demo_review_' . $id );
		if ( 'review' !== sxp_demo_state( $record ) ) {
			wp_safe_redirect( sxp_demo_url( $id ) );
			exit;
		}
		$review = sxp_demo_review_posted();
		if ( '' !== sxp_posted( 'submit_review' ) && sxp_demo_review_whole( $review ) ) {
			$user          = get_userdata( $me );
			$review['by']  = $me;
			$review['name'] = $user ? (string) $user->display_name : '';
			$review['at']  = sxp_now()->getTimestamp();
			sxp_application_set(
				$id,
				array(
					'review'       => $review,
					'review_draft' => '',
				)
			);
			sxp_demo_mail_reviewed( sxp_application_get( $id ) );
			wp_safe_redirect( sxp_demo_url( $id, array( 'sxp_did' => 'reviewed' ) ) );
			exit;
		}
		sxp_application_set( $id, array( 'review_draft' => $review ) );
		wp_safe_redirect( sxp_demo_url( $id, array( 'sxp_did' => '' !== sxp_posted( 'submit_review' ) ? 'missing' : 'draft' ) ) );
		exit;
	}
);

// A director records the final outcome.
add_action(
	'admin_post_sxp_demo_outcome',
	function () {
		$id     = (int) sxp_posted( 'id' );
		$record = sxp_application_get( $id );
		if ( ! $record || ! sxp_is_director( get_current_user_id() ) ) {
			wp_die( 'Only a director records the final outcome.', '', array( 'response' => 403 ) );
		}
		check_admin_referer( 'sxp_demo_outcome_' . $id );
		$outcome = sxp_posted( 'outcome' );
		if ( 'reviewed' !== sxp_demo_state( $record ) || ! isset( sxp_demo_form()['outcomes'][ $outcome ] ) ) {
			wp_safe_redirect( sxp_demo_url( $id, array( 'sxp_did' => 'reviewed' === sxp_demo_state( $record ) ? 'choose' : '' ) ) );
			exit;
		}
		sxp_application_set(
			$id,
			array(
				'outcome'    => $outcome,
				'outcome_at' => (string) sxp_now()->getTimestamp(),
				'outcome_by' => (string) get_current_user_id(),
			)
		);
		sxp_applicant_mail_outcome( sxp_application_get( $id ) );
		wp_safe_redirect( sxp_demo_url( $id, array( 'sxp_did' => 'outcome' ) ) );
		exit;
	}
);

// Staff open the tutor's dashboard once the agreement is signed: the account becomes a tutor's.
add_action(
	'admin_post_sxp_demo_tutor',
	function () {
		$id     = (int) sxp_posted( 'id' );
		$record = sxp_application_get( $id );
		if ( ! $record || ! current_user_can( 'manage_options' ) ) {
			wp_die( 'You are not allowed to do this.', '', array( 'response' => 403 ) );
		}
		check_admin_referer( 'sxp_demo_tutor_' . $id );
		$user = get_userdata( (int) $record['user'] );
		if ( ! $user || ! (int) $record['signed_at'] || (int) $record['tutor_at'] || ! sxp_is_applicant( $user ) || ! function_exists( 'tutor' ) ) {
			wp_safe_redirect( sxp_demo_url( $id, array( 'sxp_did' => function_exists( 'tutor' ) ? '' : 'notutor' ) ) );
			exit;
		}
		// What Tutor LMS itself notes when it approves an instructor (its Instructors_List::add_instructor_role()).
		$now = time();
		update_user_meta( $user->ID, '_is_tutor_instructor', $now );
		update_user_meta( $user->ID, '_tutor_instructor_status', 'approved' );
		update_user_meta( $user->ID, '_tutor_instructor_approved', $now );
		wp_update_user(
			wp_slash(
				array(
					'ID'   => $user->ID,
					'role' => (string) tutor()->instructor_role,
				)
			)
		);
		sxp_application_set( $id, array( 'tutor_at' => (string) sxp_now()->getTimestamp() ) );
		sxp_applicant_mail_tutor( $record );
		wp_safe_redirect( sxp_demo_url( $id, array( 'sxp_did' => 'tutor' ) ) );
		exit;
	}
);

/**
 * The Demo Reviews screen: the lists, or one application when its number is in the address.
 */
function sxp_demo_reviews_page() {
	$me = get_current_user_id();
	if ( ! current_user_can( 'manage_options' ) && ! sxp_is_advisor( $me ) ) {
		wp_die( 'You are not allowed to open this screen.', '', array( 'response' => 403 ) );
	}
	// phpcs:disable WordPress.Security.NonceVerification.Recommended -- which application to show, and a word about what was just done.
	$id  = isset( $_GET['id'] ) ? (int) $_GET['id'] : 0;
	$did = isset( $_GET['sxp_did'] ) && is_string( $_GET['sxp_did'] ) ? sanitize_key( wp_unslash( $_GET['sxp_did'] ) ) : '';
	// phpcs:enable
	echo '<div class="wrap">';
	if ( $id ) {
		$record = sxp_application_get( $id );
		if ( ! $record || ! (int) $record['video_at'] || ! sxp_demo_may_see( $me, $record ) ) {
			echo '<h1>Demo Reviews</h1><p>This demo video is not one of yours to review.</p><p><a href="' . esc_url( sxp_demo_url() ) . '">Back to Demo Reviews</a></p></div>';
			return;
		}
		sxp_demo_review_screen( $record, $did );
		echo '</div>';
		return;
	}
	echo '<h1>Demo Reviews</h1>';
	$admin = current_user_can( 'manage_options' );
	$lists = array(
		'reviewed' => array(),
		'review'   => array(),
		'decided'  => array(),
	);
	foreach ( sxp_demo_list( $me ) as $record ) {
		$state = sxp_demo_state( $record );
		if ( isset( $lists[ $state ] ) ) {
			$lists[ $state ][] = $record;
		}
	}
	if ( ! $admin && ! sxp_advisor_subjects( $me ) ) {
		echo '<p>No subject is set on your account yet, so no demo videos come to you. Ask an administrator to tick your subjects under Users.</p>';
	}
	if ( $admin ) {
		sxp_demo_table( sxp_is_director( $me ) ? 'To Decide' : 'Waiting For A Director', $lists['reviewed'], 'reviewed', 'No reviews are waiting for an outcome.' );
		sxp_demo_table( 'With The Subject Advisor', $lists['review'], 'review', 'No demo videos are waiting for a review.' );
		sxp_demo_table( 'Decided', $lists['decided'], 'decided', 'No outcomes yet.' );
	} else {
		sxp_demo_table( 'To Review', $lists['review'], 'review', 'No demo videos are waiting for your review.' );
		sxp_demo_table( 'Submitted', array_merge( $lists['reviewed'], $lists['decided'] ), 'reviewed', 'No reviews submitted yet.' );
	}
	echo '</div>';
}

/**
 * One list on the Demo Reviews screen.
 */
function sxp_demo_table( $title, $records, $kind, $none ) {
	echo '<h2>' . esc_html( $title ) . '</h2>';
	if ( ! $records ) {
		echo '<p>' . esc_html( $none ) . '</p>';
		return;
	}
	$now = sxp_now()->getTimestamp();
	echo '<table class="widefat striped" style="max-width:1100px"><thead><tr><th>Applicant</th><th>Position</th><th>Where It Stands</th><th></th></tr></thead><tbody>';
	foreach ( $records as $record ) {
		$review = sxp_application_part( $record, 'review' );
		if ( 'review' === $kind ) {
			$due   = sxp_demo_due( $record );
			$words = 'Video came in on ' . sxp_demo_when( $record['video_at'] ) . '. ' . ( $due < $now ? 'The review was due ' : 'Review due ' ) . sxp_demo_when( $due, false ) . '.';
			$words = $due < $now ? '<strong>Late.</strong> ' . esc_html( $words ) : esc_html( $words );
		} elseif ( '' !== $record['outcome'] ) {
			$by    = get_userdata( (int) $record['outcome_by'] );
			$words = esc_html( sxp_demo_form()['outcomes'][ $record['outcome'] ] . ' on ' . sxp_demo_when( $record['outcome_at'] ) . ( $by ? ', by ' . $by->display_name : '' ) . '.' );
		} else {
			$words = esc_html( 'Reviewed on ' . sxp_demo_when( (int) ( $review['at'] ?? 0 ) ) . ': ' . sxp_demo_total( $review ) . ' out of 25.' );
		}
		echo '<tr><td><strong>' . esc_html( $record['full_name'] ) . '</strong><br>Application ' . (int) $record['id'] . '</td><td>' . esc_html( $record['job_title'] ) . '</td><td>' . $words . '</td>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped above.
		echo '<td><a class="button" href="' . esc_url( sxp_demo_url( $record['id'] ) ) . '">' . ( 'review' === $kind && ! current_user_can( 'manage_options' ) ? 'Review Video' : 'View Review' ) . '</a></td></tr>';
	}
	echo '</tbody></table>';
}

/**
 * One application on the Demo Reviews screen: the video, then the review form, the submitted review, the final
 * outcome and what follows it.
 */
function sxp_demo_review_screen( $record, $did ) {
	$me      = get_current_user_id();
	$admin   = current_user_can( 'manage_options' );
	$form    = sxp_demo_form();
	$state   = sxp_demo_state( $record );
	$review  = sxp_application_part( $record, 'review' );
	$notices = array(
		'draft'    => array( 'success', 'Draft saved.' ),
		'missing'  => array( 'error', 'Fill in every part before you submit: a rating and observations for each of the five, the recommendation and the final comment. What you typed is saved as a draft.' ),
		'reviewed' => array( 'success', 'Your review was submitted.' ),
		'outcome'  => array( 'success', 'The outcome is recorded, and the applicant has been emailed.' ),
		'choose'   => array( 'error', 'Choose an outcome.' ),
		'tutor'    => array( 'success', 'The tutor dashboard is open, and the tutor has been emailed.' ),
		'notutor'  => array( 'error', 'Tutor LMS is switched off, so the account could not be made a tutor.' ),
	);
	echo '<h1>' . esc_html( $record['full_name'] ) . ', application ' . (int) $record['id'] . '</h1>';
	if ( isset( $notices[ $did ] ) ) {
		echo '<div class="notice notice-' . esc_attr( $notices[ $did ][0] ) . '"><p>' . esc_html( $notices[ $did ][1] ) . '</p></div>';
	}
	echo '<p><a href="' . esc_url( sxp_demo_url() ) . '">Back to Demo Reviews</a></p>';
	echo '<p>' . esc_html( $record['job_title'] ) . '. Video came in on ' . esc_html( sxp_demo_when( $record['video_at'] ) ) . '.';
	if ( 'review' === $state ) {
		echo ' Review due ' . esc_html( sxp_demo_when( sxp_demo_due( $record ), false ) ) . '.';
	}
	echo '</p>';
	if ( 'waiting' === $state ) {
		echo '<p>A new demo video was asked for on ' . esc_html( sxp_demo_when( $record['outcome_at'] ) ) . '. The review opens again when it comes in.</p>';
		return;
	}
	echo '<video controls preload="metadata" style="width:100%;max-width:860px;background:#000;border-radius:8px" src="' . esc_url( sxp_demo_video_url( $record['id'] ) ) . '"></video>';
	echo '<p><a href="' . esc_url( sxp_demo_video_url( $record['id'], true ) ) . '">Download the video</a> if it does not play here.</p>';

	if ( 'review' === $state ) {
		$draft = sxp_application_part( $record, 'review_draft' );
		echo '<h2>Demo Video Assessment</h2>';
		echo '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '" style="max-width:860px">';
		echo '<input type="hidden" name="action" value="sxp_demo_review"><input type="hidden" name="id" value="' . (int) $record['id'] . '">';
		wp_nonce_field( 'sxp_demo_review_' . (int) $record['id'] );
		foreach ( $form['criteria'] as $at => $one ) {
			echo '<h3>' . esc_html( ( $at + 1 ) . '. ' . $one['t'] ) . '</h3><p><strong>' . esc_html( $one['q'] ) . '</strong>' . ( '' !== $one['hint'] ? '<br>' . esc_html( $one['hint'] ) : '' ) . '</p><fieldset>';
			foreach ( $one['levels'] as $n => $level ) {
				$rating = 5 - $n;
				echo '<p><label><input type="radio" name="rating_' . (int) $at . '" value="' . (int) $rating . '"' . checked( (int) ( $draft['ratings'][ $at ] ?? 0 ), $rating, false ) . '> ' . (int) $rating . '. ' . esc_html( $level ) . '</label></p>';
			}
			echo '</fieldset><p><label for="sxp-note-' . (int) $at . '">Observations</label><br><textarea class="large-text" rows="3" id="sxp-note-' . (int) $at . '" name="note_' . (int) $at . '">' . esc_textarea( (string) ( $draft['notes'][ $at ] ?? '' ) ) . '</textarea></p>';
		}
		echo '<h3>Final Recommendation</h3><fieldset>';
		foreach ( $form['recs'] as $n => $rec ) {
			echo '<p><label><input type="radio" name="rec" value="' . (int) $n . '"' . checked( isset( $draft['rec'] ) ? (int) $draft['rec'] : -1, $n, false ) . '> ' . esc_html( $rec ) . '</label></p>';
		}
		echo '</fieldset><p><label for="sxp-comment">Final Comment</label><br><textarea class="large-text" rows="4" id="sxp-comment" name="comment">' . esc_textarea( (string) ( $draft['comment'] ?? '' ) ) . '</textarea></p>';
		echo '<p class="description">The applicant is told the final outcome only, never the ratings or the comments.</p>';
		echo '<p><button class="button" type="submit" name="save_draft" value="1">Save Draft</button> <button class="button button-primary" type="submit" name="submit_review" value="1">Submit Review</button></p></form>';
		return;
	}

	echo '<h2>' . (int) sxp_demo_total( $review ) . ' Out Of 25</h2>';
	echo '<p>Reviewed by ' . esc_html( (string) ( $review['name'] ?? '' ) ) . ' on ' . esc_html( sxp_demo_when( (int) ( $review['at'] ?? 0 ) ) ) . '.</p>';
	echo '<table class="widefat striped" style="max-width:860px"><tbody>';
	foreach ( $form['criteria'] as $at => $one ) {
		$rating = (int) ( $review['ratings'][ $at ] ?? 0 );
		echo '<tr><th scope="row" style="width:220px">' . esc_html( $one['t'] ) . '</th><td><strong>' . (int) $rating . ' out of 5.</strong> ' . esc_html( (string) ( $one['levels'][ 5 - $rating ] ?? '' ) ) . '<br>' . nl2br( esc_html( (string) ( $review['notes'][ $at ] ?? '' ) ) ) . '</td></tr>';
	}
	echo '<tr><th scope="row">Final Recommendation</th><td><strong>' . esc_html( (string) ( $form['recs'][ (int) ( $review['rec'] ?? -1 ) ] ?? '' ) ) . '.</strong><br>' . nl2br( esc_html( (string) ( $review['comment'] ?? '' ) ) ) . '</td></tr>';
	echo '</tbody></table>';

	echo '<h2>Final Outcome</h2>';
	if ( 'decided' === $state ) {
		$by = get_userdata( (int) $record['outcome_by'] );
		echo '<p><strong>' . esc_html( $form['outcomes'][ $record['outcome'] ] ?? '' ) . '</strong> on ' . esc_html( sxp_demo_when( $record['outcome_at'] ) ) . ( $by ? ', by ' . esc_html( $by->display_name ) : '' ) . '. The applicant was emailed the outcome only.</p>';
	} elseif ( ! $admin ) {
		echo '<p>A director records the final outcome.</p>';
	} elseif ( ! sxp_is_director( $me ) ) {
		echo '<p>A director records the final outcome. ' . esc_html( $record['full_name'] ) . ' is then told the outcome only, not the ratings or the comments.</p>';
	} else {
		echo '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '">';
		echo '<input type="hidden" name="action" value="sxp_demo_outcome"><input type="hidden" name="id" value="' . (int) $record['id'] . '">';
		wp_nonce_field( 'sxp_demo_outcome_' . (int) $record['id'] );
		foreach ( $form['outcomes'] as $key => $label ) {
			echo '<p><label><input type="radio" name="outcome" value="' . esc_attr( $key ) . '"> ' . esc_html( $label ) . '</label></p>';
		}
		echo '<p class="description">' . esc_html( $record['full_name'] ) . ' is emailed the outcome only, not the ratings or the comments.' . ( '' === sxp_agreement_url() ? ' No tutor agreement is saved yet (Registrations, Settings): an approved applicant cannot sign until one is.' : '' ) . '</p>';
		echo '<p><button class="button button-primary" type="submit">Record Outcome</button></p></form>';
	}

	if ( $admin && 'approved' === $record['outcome'] ) {
		echo '<h2>Tutor Agreement</h2>';
		if ( ! (int) $record['signed_at'] ) {
			echo '<p>' . ( '' === sxp_agreement_url() ? 'No tutor agreement is saved yet. Choose the PDF under Registrations, Settings; the applicant can sign once it is there.' : 'Waiting for the applicant to sign.' ) . '</p>';
		} else {
			echo '<p>Signed as ' . esc_html( $record['signed_name'] ) . ' on ' . esc_html( sxp_demo_when( $record['signed_at'] ) ) . '.</p>';
			if ( (int) $record['tutor_at'] ) {
				echo '<p>The tutor dashboard was opened on ' . esc_html( sxp_demo_when( $record['tutor_at'] ) ) . '. Add the tutor to their courses in Tutor LMS.</p>';
			} else {
				echo '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '"><input type="hidden" name="action" value="sxp_demo_tutor"><input type="hidden" name="id" value="' . (int) $record['id'] . '">';
				wp_nonce_field( 'sxp_demo_tutor_' . (int) $record['id'] );
				echo '<p class="description">This makes the account a tutor (an instructor in Tutor LMS) and emails them. Then add the tutor to their courses in Tutor LMS.</p>';
				echo '<p><button class="button button-primary" type="submit">Open The Tutor Dashboard</button></p></form>';
			}
		}
	}
}

// ---------- Who reviews what: the boxes on an account's screen under Users ----------

/**
 * On an account's screen: the subjects a Subject Advisor reviews, and the Director tick for an administrator.
 * Only administrators see and change them.
 */
function sxp_demo_profile_box( $user ) {
	if ( ! is_object( $user ) || ! current_user_can( 'manage_options' ) ) {
		return;
	}
	$advisor = sxp_is_advisor( $user );
	$admin   = user_can( $user, 'manage_options' );
	if ( ! $advisor && ! $admin ) {
		return;
	}
	wp_nonce_field( 'sxp_demo_profile_' . (int) $user->ID, 'sxp_demo_profile_nonce' );
	echo '<h2>Demo Video Reviews</h2><table class="form-table" role="presentation">';
	if ( $advisor ) {
		$has = sxp_advisor_subjects( $user->ID );
		echo '<tr><th scope="row">Subject Advisor For</th><td><fieldset>';
		foreach ( sxp_demo_subjects() as $subject ) {
			echo '<label style="display:block;margin:0 0 6px"><input type="checkbox" name="sxp_advisor_subjects[]" value="' . esc_attr( $subject ) . '"' . checked( in_array( $subject, $has, true ), true, false ) . '> ' . esc_html( $subject ) . '</label>';
		}
		echo '</fieldset><p class="description">A demo video for one of these subjects comes to this Subject Advisor to review.</p></td></tr>';
	}
	if ( $admin ) {
		echo '<tr><th scope="row">Director</th><td><label><input type="checkbox" name="sxp_director" value="1"' . checked( '1', (string) get_user_meta( $user->ID, 'sxp_director', true ), false ) . '> This person is a director</label>';
		echo '<p class="description">Only a director records the final outcome of a tutor application. While nobody is ticked, every administrator can.</p></td></tr>';
	}
	echo '</table>';
}
add_action( 'show_user_profile', 'sxp_demo_profile_box' );
add_action( 'edit_user_profile', 'sxp_demo_profile_box' );

function sxp_demo_profile_save( $user_id ) {
	$user_id = (int) $user_id;
	if ( ! current_user_can( 'manage_options' ) || ! isset( $_POST['sxp_demo_profile_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['sxp_demo_profile_nonce'] ) ), 'sxp_demo_profile_' . $user_id ) ) {
		return;
	}
	if ( sxp_is_advisor( $user_id ) ) {
		update_user_meta( $user_id, 'sxp_advisor_subjects', array_values( array_intersect( sxp_demo_subjects(), sxp_posted_list( 'sxp_advisor_subjects' ) ) ) );
	}
	if ( user_can( $user_id, 'manage_options' ) ) {
		if ( '' !== sxp_posted( 'sxp_director' ) ) {
			update_user_meta( $user_id, 'sxp_director', '1' );
		} else {
			delete_user_meta( $user_id, 'sxp_director' );
		}
	}
}
add_action( 'personal_options_update', 'sxp_demo_profile_save' );
add_action( 'edit_user_profile_update', 'sxp_demo_profile_save' );

// ---------- Emails to the team ----------

/**
 * A demo video came in: the subject's Subject Advisors are told, or staff when the subject has none.
 */
function sxp_demo_mail_video( $record ) {
	$subject  = sxp_application_subject( $record );
	$advisors = sxp_demo_advisors( $subject );
	$lines    = array(
		'A demo video has come in for the position of ' . $record['job_title'] . '.',
		'',
		'Applicant: ' . $record['full_name'] . ', application ' . (int) $record['id'],
		'Review due: ' . sxp_demo_when( sxp_demo_due( $record ), false ),
		'',
		'Watch the video and fill in the assessment here:',
		sxp_demo_url( $record['id'] ),
	);
	$to       = array();
	foreach ( $advisors as $advisor ) {
		$to[] = $advisor->user_email;
	}
	if ( ! $to ) {
		$to      = array( sxp_setting( 'notify_email' ) );
		$lines[] = '';
		$lines[] = 'No Subject Advisor is set for ' . $subject . ', so this came to you. To set one: Users, the Subject Advisor\'s account, Subject Advisor For.';
	}
	wp_mail( $to, 'Demo video to review: ' . $record['full_name'] . ', ' . $record['job_title'], implode( "\n", $lines ) );
}

/**
 * A review was submitted: staff are told, so a director can record the outcome.
 */
function sxp_demo_mail_reviewed( $record ) {
	$review = sxp_application_part( $record, 'review' );
	$lines  = array(
		'The demo video of ' . $record['full_name'] . ' (application ' . (int) $record['id'] . ', ' . $record['job_title'] . ') has been reviewed.',
		'',
		'Result: ' . sxp_demo_total( $review ) . ' out of 25',
		'Recommendation: ' . (string) ( sxp_demo_form()['recs'][ (int) ( $review['rec'] ?? -1 ) ] ?? '' ),
		'Reviewed by: ' . (string) ( $review['name'] ?? '' ),
		'',
		'A director records the final outcome here:',
		sxp_demo_url( $record['id'] ),
	);
	wp_mail( sxp_setting( 'notify_email' ), 'Demo video reviewed: ' . $record['full_name'] . ', ' . sxp_demo_total( $review ) . ' out of 25', implode( "\n", $lines ) );
}

/**
 * The applicant signed the tutor agreement: staff are told, so they can open the tutor's dashboard.
 */
function sxp_demo_mail_signed( $record ) {
	$lines = array(
		$record['full_name'] . ' (application ' . (int) $record['id'] . ', ' . $record['job_title'] . ') signed the tutor agreement on ' . sxp_demo_when( $record['signed_at'] ) . '.',
		'',
		'Open the tutor dashboard for them here:',
		sxp_demo_url( $record['id'] ),
	);
	wp_mail( sxp_setting( 'notify_email' ), 'Tutor agreement signed: ' . $record['full_name'], implode( "\n", $lines ) );
}
