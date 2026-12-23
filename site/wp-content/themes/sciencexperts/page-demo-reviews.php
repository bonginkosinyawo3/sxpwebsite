<?php
/**
 * Demo Reviews, at /demo-reviews/ (owner, 18 Dec: "add things from the mock you haven't yet"): the demo videos of
 * tutor applicants, each with its review. The mock: mock/templates/reviews.html and review.html.
 *
 * The lists, with no application named in the address. A Subject Advisor: the videos of their subjects still to
 * review (the soonest due first), then the reviews sent. An administrator and a director: the reviews that wait
 * for the final outcome, the videos still with a Subject Advisor, then the decided ones.
 *
 * One application (?id=): the video stays in view beside the form on a laptop and above it on a phone. A Subject
 * Advisor rates the five things the owner's form asks, each with observations, then gives a recommendation and a
 * comment; a draft can be saved. An administrator and a director read the finished review. A director records the
 * final outcome, alone (owner, 18 Dec); an administrator reads it. The applicant is told the outcome only.
 *
 * The forms post to this page and the plugin saves them before it is drawn (inc/demo-reviews.php,
 * sxp_demo_handle()); they work with JavaScript off. assets/js/review.js checks the review before it is sent and
 * saves a draft without leaving the page. Who gets this page is decided in inc/dash.php.
 */

defined( 'ABSPATH' ) || exit;

$sxp_me       = get_current_user_id();
$sxp_admin    = current_user_can( 'sxp_office' ); // a director or a VA (owner, 23 Dec): a VA reads, and decides nothing
$sxp_director = $sxp_admin && sxp_is_director( $sxp_me );
$sxp_form     = sxp_demo_form();
$sxp_here     = sxp_url( 'reviews' );
$sxp_id       = (int) sxp_asked( 'id' );
$sxp_did      = sxp_asked( 'did' );
$sxp_record   = $sxp_id ? sxp_application_get( $sxp_id ) : null;
if ( $sxp_id && ( ! $sxp_record || ! (int) $sxp_record['video_at'] || ! sxp_demo_may_see( $sxp_me, $sxp_record ) ) ) {
	wp_safe_redirect( $sxp_here );
	exit;
}
// The line after something was saved. The lines that belong to a part of the form are said beside it instead.
$sxp_lines = array(
	'draft'    => 'Draft saved.',
	'reviewed' => 'Your review was submitted.',
	'outcome'  => 'The outcome was recorded.',
	'tutor'    => 'The tutor dashboard is open, and the tutor has been emailed.',
	'notutor'  => 'Tutor LMS is switched off, so the account could not be made a tutor.',
	'cosigned' => 'The agreement is signed for ScienceXperts.',
	'nosign'   => 'The agreement was not signed. Open Sign For ScienceXperts and fill in each box.',
	'again'    => 'That did not save. Please try again.',
);
$sxp_said  = $sxp_lines[ $sxp_did ] ?? '';
$sxp_tick  = '<svg class="tick" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

// "Reviewed on Friday 5 February at 16:30: 21 out of 25. Recommend candidate."
$sxp_sent = function ( $review ) use ( $sxp_form ) {
	return 'Reviewed ' . sxp_demo_stamp( (int) ( $review['at'] ?? 0 ) ) . ': ' . sxp_demo_total( $review ) . ' out of 25. ' . (string) ( $sxp_form['recs'][ (int) ( $review['rec'] ?? -1 ) ] ?? '' ) . '.';
};

get_header( 'dash' );

// ---------- The lists ----------
if ( ! $sxp_record ) :
	$sxp_todo = array();
	$sxp_seen = array();
	$sxp_done = array();
	foreach ( sxp_demo_list( $sxp_me ) as $sxp_one ) {
		$sxp_state = sxp_demo_state( $sxp_one );
		if ( 'review' === $sxp_state ) {
			$sxp_todo[] = $sxp_one;
		} elseif ( 'reviewed' === $sxp_state ) {
			$sxp_seen[] = $sxp_one;
		} elseif ( '' !== $sxp_one['outcome'] && sxp_application_part( $sxp_one, 'review' ) ) {
			// Decided. A new video that was asked for stays here until it comes in.
			$sxp_done[] = $sxp_one;
		}
	}
	$sxp_reviewed = function ( $a, $b ) {
		return (int) ( sxp_application_part( $b, 'review' )['at'] ?? 0 ) <=> (int) ( sxp_application_part( $a, 'review' )['at'] ?? 0 );
	};
	usort(
		$sxp_todo,
		function ( $a, $b ) {
			return sxp_demo_due( $a ) <=> sxp_demo_due( $b );
		}
	);
	usort( $sxp_seen, $sxp_reviewed );
	usort(
		$sxp_done,
		function ( $a, $b ) {
			return (int) $b['outcome_at'] <=> (int) $a['outcome_at'];
		}
	);
	// One row: the subject's square, who and what, and the way to the review.
	$sxp_row = function ( $record, $line, $button, $ghost ) {
		$look = sxp_subject_look( sxp_team_subject( sxp_application_subject( $record ) ) );
		return '      <li class="as-row"><div class="ic" style="background:' . esc_attr( $look['grad'] ) . '">' . esc_html( $look['letter'] ) . '</div><div><h3>' . esc_html( $record['full_name'] . ', application ' . (int) $record['id'] ) . '</h3><p>' . esc_html( $record['job_title'] . '. ' . $line ) . '</p></div>' . "\n"
			. '        <div class="act"><a class="btn' . ( $ghost ? ' btn-ghost' : '' ) . '" href="' . esc_url( sxp_url( 'reviews', array( 'id' => (int) $record['id'] ) ) ) . '">' . esc_html( $button ) . '</a></div></li>' . "\n";
	};
	// One list under its heading, or the words for an empty one. A list of what is finished is drawn quieter.
	$sxp_section = function ( $title, $rows, $none, $quiet = false ) {
		echo '    <section class="sec"><div class="sec-head"><h2>' . esc_html( $title ) . '</h2></div>' . "\n";
		if ( $rows ) {
			echo '      <ul class="card as-rows' . ( $quiet ? ' done' : '' ) . '">' . "\n" . implode( '', $rows ) . '      </ul>' . "\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- each row is escaped by $sxp_row.
		} else {
			echo '      <div class="card ann-none">' . esc_html( $none ) . '</div>' . "\n";
		}
		echo '    </section>' . "\n";
	};
	sxp_dash_topbar( 'Demo Reviews' );
	?>
  <div class="narrow" id="list"<?php echo '' !== $sxp_said ? ' data-said="' . esc_attr( $sxp_said ) . '"' : ''; ?>>
	<?php
	if ( ! $sxp_admin ) {
		$sxp_rows = array();
		foreach ( $sxp_todo as $sxp_one ) {
			$sxp_draft  = (bool) sxp_application_part( $sxp_one, 'review_draft' );
			$sxp_rows[] = $sxp_row( $sxp_one, ( $sxp_draft ? 'Draft saved. ' : '' ) . sxp_demo_due_line( $sxp_one ), $sxp_draft ? 'Continue Review' : 'Start Review', false );
		}
		// A Subject Advisor with no subject set has nothing coming to them, and is told why.
		$sxp_section( 'To Review', $sxp_rows, sxp_advisor_subjects( $sxp_me ) ? 'You are all caught up.' : 'No subject is set on your account yet, so no demo videos come to you. Please ask a director to set your subjects.' );
		$sxp_sent_rows = array_merge( $sxp_seen, $sxp_done );
		usort( $sxp_sent_rows, $sxp_reviewed );
		$sxp_rows = array();
		foreach ( $sxp_sent_rows as $sxp_one ) {
			$sxp_rows[] = $sxp_row( $sxp_one, $sxp_sent( sxp_application_part( $sxp_one, 'review' ) ), 'View', true );
		}
		$sxp_section( 'Submitted', $sxp_rows, 'No reviews submitted yet.', true );
	} else {
		$sxp_rows = array();
		foreach ( $sxp_seen as $sxp_one ) {
			$sxp_rows[] = $sxp_row( $sxp_one, $sxp_sent( sxp_application_part( $sxp_one, 'review' ) ), 'View Review', ! $sxp_director );
		}
		$sxp_section( $sxp_director ? 'To Decide' : 'Waiting For A Director', $sxp_rows, $sxp_director ? 'You are all caught up.' : 'No reviews are waiting for an outcome.', ! $sxp_director );
		$sxp_rows = array();
		foreach ( $sxp_todo as $sxp_one ) {
			$sxp_due    = sxp_demo_due( $sxp_one );
			$sxp_rows[] = $sxp_row( $sxp_one, sxp_demo_late( $sxp_one ) ? 'The review was due ' . sxp_demo_day( $sxp_due ) . '.' : 'The review is due ' . sxp_demo_day( $sxp_due ) . ', in ' . sxp_demo_until( $sxp_due ) . '.', 'View', true );
		}
		$sxp_section( 'With The Subject Advisor', $sxp_rows, 'No videos are waiting for a review.', true );
		$sxp_rows = array();
		foreach ( $sxp_done as $sxp_one ) {
			$sxp_rows[] = $sxp_row( $sxp_one, sxp_demo_outcome_line( $sxp_one ), 'View', true );
		}
		$sxp_section( 'Decided', $sxp_rows, 'No outcomes yet.', true );
	}
	?>
  </div>
<noscript><div class="toast show" role="status"<?php echo '' !== $sxp_said ? '' : ' hidden'; ?>><?php echo esc_html( $sxp_said ); ?></div></noscript>
	<?php
	get_footer( 'dash' );
	return;
endif;

// ---------- One application ----------
$sxp_state   = sxp_demo_state( $sxp_record );
$sxp_review  = sxp_application_part( $sxp_record, 'review' );
$sxp_name    = (string) $sxp_record['full_name'];
$sxp_subject = sxp_application_subject( $sxp_record );
$sxp_code    = sxp_demo_code( $sxp_me, $sxp_id );
$sxp_action  = sxp_url( 'reviews', array( 'id' => $sxp_id ) );
// Who fills in the review here: the subject's Subject Advisor. An administrator does only while the subject has no
// Subject Advisor, so a video is never left with nobody to review it.
$sxp_fills   = 'review' === $sxp_state && ( ! $sxp_admin || ( current_user_can( 'manage_options' ) && ! sxp_demo_advisors( $sxp_subject ) ) );
$sxp_draft   = $sxp_fills ? sxp_application_part( $sxp_record, 'review_draft' ) : array();
// Submit Review came back with a part still empty: the first one is named, beside the buttons.
$sxp_miss    = ( $sxp_fills && 'missing' === $sxp_did ) ? sxp_demo_review_missing( $sxp_draft + array( 'rec' => -1 ) ) : null;
$sxp_video   = sxp_demo_video_is_kept( sxp_application_part( $sxp_record, 'video' ) );
?>
  <a class="back-link" href="<?php echo esc_url( $sxp_here ); ?>"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>Back To Demo Reviews</a>
<?php
sxp_dash_topbar(
	$sxp_name,
	'Application ' . $sxp_id . ', ' . $sxp_record['job_title'] . '. Video submitted ' . sxp_demo_stamp( $sxp_record['video_at'] ) . '.',
	// A video in a format the browser cannot play can still be watched once it is downloaded.
	$sxp_video ? array( 'link' => array( 'Download Video', sxp_demo_video_url( $sxp_id, true ), 'Download' ) ) : array()
);
?>
  <div class="rv" id="rv"<?php echo '' !== $sxp_said ? ' data-said="' . esc_attr( $sxp_said ) . '"' : ''; ?> data-back="<?php echo esc_url( $sxp_action ); ?>">
    <div class="rv-video"><div class="player"><?php if ( $sxp_video ) : ?><video src="<?php echo esc_url( sxp_demo_video_url( $sxp_id ) ); ?>" controls preload="metadata" playsinline></video><?php endif; ?></div></div>
<?php if ( $sxp_fills ) : ?>
    <form class="as-list rv-form" id="rv-form" method="post" action="<?php echo esc_url( $sxp_action ); ?>" novalidate>
      <input type="hidden" name="code" value="<?php echo esc_attr( $sxp_code ); ?>">
      <div class="card as-card"><p class="m">Watch the whole video first, then fill in the review. <?php echo esc_html( sxp_demo_due_line( $sxp_record ) ); ?></p></div>
	<?php
	foreach ( $sxp_form['criteria'] as $sxp_at => $sxp_one ) :
		$sxp_rated = (int) ( $sxp_draft['ratings'][ $sxp_at ] ?? 0 );
		?>
      <div class="card as-card as-q<?php echo ( $sxp_miss && $sxp_miss[0] === $sxp_at ) ? ' miss' : ''; ?>" id="c<?php echo (int) $sxp_at; ?>" data-t="<?php echo esc_attr( $sxp_one['t'] ); ?>"><h2><?php echo esc_html( $sxp_one['t'] ); ?></h2><p class="m"><?php echo esc_html( $sxp_one['q'] . ( '' !== $sxp_one['hint'] ? ' ' . $sxp_one['hint'] : '' ) ); ?></p>
        <div class="as-ans">
		<?php foreach ( $sxp_one['levels'] as $sxp_n => $sxp_level ) : ?>
          <label><input type="radio" name="rating_<?php echo (int) $sxp_at; ?>" value="<?php echo (int) ( 5 - $sxp_n ); ?>"<?php checked( $sxp_rated, 5 - $sxp_n ); ?>><b class="lv"><?php echo (int) ( 5 - $sxp_n ); ?></b><?php echo esc_html( $sxp_level ); ?></label>
		<?php endforeach; ?>
        </div>
        <div class="field"><label for="n<?php echo (int) $sxp_at; ?>">Observations</label><textarea id="n<?php echo (int) $sxp_at; ?>" name="note_<?php echo (int) $sxp_at; ?>" rows="3" maxlength="3000"><?php echo esc_textarea( (string) ( $sxp_draft['notes'][ $sxp_at ] ?? '' ) ); ?></textarea></div></div>
	<?php endforeach; ?>
      <div class="card as-card as-q<?php echo ( $sxp_miss && count( $sxp_form['criteria'] ) === $sxp_miss[0] ) ? ' miss' : ''; ?>" id="c<?php echo count( $sxp_form['criteria'] ); ?>"><h2>Final Recommendation</h2>
        <div class="as-ans">
	<?php foreach ( $sxp_form['recs'] as $sxp_n => $sxp_rec ) : ?>
          <label><input type="radio" name="rec" value="<?php echo (int) $sxp_n; ?>"<?php checked( isset( $sxp_draft['rec'] ) ? (int) $sxp_draft['rec'] : -1, $sxp_n ); ?>><?php echo esc_html( $sxp_rec ); ?></label>
	<?php endforeach; ?>
        </div>
        <div class="field"><label for="n5">What Do You Think About This Candidate?</label><textarea id="n5" name="comment" rows="4" maxlength="3000"><?php echo esc_textarea( (string) ( $sxp_draft['comment'] ?? '' ) ); ?></textarea><p class="f-hint">Brief comments: strengths, concerns, anything else.</p></div></div>
      <div class="as-foot rv-foot"><p class="say" id="rv-say" role="status"><?php echo esc_html( $sxp_miss ? $sxp_miss[1] : '' ); ?></p><button class="btn btn-ghost" type="submit" name="sxp_review" value="draft" id="rv-draft">Save Draft</button><button class="btn" type="submit" name="sxp_review" value="send" id="rv-send">Submit Review</button></div>
    </form>
<?php else : ?>
    <div class="as-list rv-form">
	<?php
	if ( $sxp_review ) :
		$sxp_rec = (string) ( $sxp_form['recs'][ (int) ( $sxp_review['rec'] ?? -1 ) ] ?? '' );
		?>
      <div class="card as-card as-result"><div><h2><?php echo (int) sxp_demo_total( $sxp_review ); ?> Out Of 25</h2><p class="m"><?php echo esc_html( $sxp_rec . '. Reviewed by ' . (string) ( $sxp_review['name'] ?? '' ) . ' ' . sxp_demo_stamp( (int) ( $sxp_review['at'] ?? 0 ) ) . '.' ); ?></p></div></div>
		<?php
		foreach ( $sxp_form['criteria'] as $sxp_at => $sxp_one ) :
			$sxp_rated = (int) ( $sxp_review['ratings'][ $sxp_at ] ?? 0 );
			?>
      <div class="card as-card as-q"><h2><?php echo esc_html( $sxp_one['t'] ); ?></h2><p class="m"><?php echo esc_html( $sxp_one['q'] ); ?></p>
        <div class="as-ans"><div class="row right"><span class="mark"><?php echo $sxp_tick; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- written above. ?></span><?php echo esc_html( (string) ( $sxp_one['levels'][ 5 - $sxp_rated ] ?? '' ) ); ?><small><?php echo (int) $sxp_rated; ?> out of 5</small></div></div>
        <p class="why"><?php echo nl2br( esc_html( (string) ( $sxp_review['notes'][ $sxp_at ] ?? '' ) ) ); ?></p></div>
		<?php endforeach; ?>
      <div class="card as-card"><h2>Final Recommendation</h2><p class="m"><?php echo esc_html( $sxp_rec ); ?>.</p><p class="why"><?php echo nl2br( esc_html( (string) ( $sxp_review['comment'] ?? '' ) ) ); ?></p></div>
		<?php
		// The final outcome on the application: a director records it, an administrator reads it. A Subject Advisor
		// sees their review only.
		if ( $sxp_admin ) :
			if ( '' !== $sxp_record['outcome'] ) :
				$sxp_by = get_userdata( (int) $sxp_record['outcome_by'] );
				?>
      <div class="card as-card"><h2>Final Outcome</h2><p class="m"><?php echo esc_html( rtrim( sxp_demo_outcome_line( $sxp_record ), '.' ) . ( $sxp_by ? ', by ' . $sxp_by->display_name : '' ) . '.' ); ?></p></div>
			<?php elseif ( ! $sxp_director ) : ?>
      <div class="card as-card"><h2>Final Outcome</h2><p class="m">A director records the final outcome. <?php echo esc_html( $sxp_name ); ?> is then told the outcome only, not the ratings or the comments.</p></div>
			<?php else : ?>
      <form class="card as-card" id="out" method="post" action="<?php echo esc_url( $sxp_action ); ?>" novalidate><h2>Final Outcome</h2><p class="m"><?php echo esc_html( $sxp_name ); ?> is told the outcome only, not the ratings or the comments.<?php echo ! sxp_agreement_now() ? ' No tutor agreement is uploaded yet, so an approved applicant cannot sign until one is.' : ''; ?></p>
        <input type="hidden" name="code" value="<?php echo esc_attr( $sxp_code ); ?>">
        <div class="as-ans rv-out">
				<?php foreach ( $sxp_form['outcomes'] as $sxp_key => $sxp_label ) : ?>
          <label><input type="radio" name="outcome" value="<?php echo esc_attr( $sxp_key ); ?>"><?php echo esc_html( $sxp_label ); ?></label>
				<?php endforeach; ?>
        </div>
        <div class="as-foot"><p class="say" id="out-say" role="status"><?php echo 'choose' === $sxp_did ? 'Please choose the outcome first.' : ''; ?></p><button class="btn" type="submit" name="sxp_review" value="outcome" id="out-send">Record Outcome</button></div></form>
				<?php
			endif;
			// After Approved: the agreement. Once it is signed the office opens the tutor's dashboard; a director downloads
			// the signed copy and signs it for the company (owner, 23 Dec; the company's side is Proposed).
			if ( 'approved' === $sxp_record['outcome'] ) :
				$sxp_note = function_exists( 'sxp_agreement_of' ) ? sxp_agreement_of( $sxp_record ) : array();
				$sxp_dir  = current_user_can( 'manage_options' );
				if ( ! (int) $sxp_record['signed_at'] ) {
					$sxp_line = ! sxp_agreement_now() ? 'No tutor agreement is uploaded yet. Upload it under Registrations, Settings in WP Admin; the applicant can sign once it is there.' : 'Waiting for ' . $sxp_name . ' to sign.';
				} else {
					$sxp_line = 'Signed as ' . $sxp_record['signed_name'] . ' ' . sxp_demo_stamp( $sxp_record['signed_at'] ) . '.';
					if ( ! empty( $sxp_note['company']['at'] ) ) {
						$sxp_line .= ' Signed for ScienceXperts by ' . $sxp_note['company']['name'] . ' ' . sxp_demo_stamp( $sxp_note['company']['at'] ) . '.';
					}
					if ( (int) $sxp_record['tutor_at'] ) {
						$sxp_line .= ' The tutor dashboard was opened ' . sxp_demo_stamp( $sxp_record['tutor_at'] ) . '. ' . sxp_office_tutor_line( (int) $sxp_record['user'] );
					}
					if ( $sxp_note && ! $sxp_dir ) {
						$sxp_line .= ' Only a director opens the signed agreement.';
					}
				}
				$sxp_opens  = (int) $sxp_record['signed_at'] && ! (int) $sxp_record['tutor_at'];
				$sxp_asks   = $sxp_note ? sxp_agreement_asks( $sxp_note['found'] ?? array() ) : array();
				$sxp_cosign = $sxp_dir && $sxp_note && empty( $sxp_note['company'] ) && ! empty( $sxp_asks['company'] );
				?>
      <div class="card as-card" id="agree"><h2>Tutor Agreement</h2><p class="m"><?php echo esc_html( $sxp_line . ( $sxp_opens ? ' ' . sxp_office_position_line( $sxp_record['job_title'] ) : '' ) ); ?></p>
				<?php if ( $sxp_opens || ( $sxp_dir && $sxp_note ) ) : ?>
        <div class="as-foot ag-done">
					<?php
					if ( $sxp_dir && $sxp_note ) {
						echo sxp_agreement_button( (int) $sxp_record['id'], 'btn btn-ghost' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- built and escaped in sxp_agreement_button().
					}
					if ( $sxp_cosign ) {
						echo '<button class="btn" type="button" data-ag-open>Sign For ScienceXperts</button>';
					}
					?>
					<?php if ( $sxp_opens ) : ?>
          <form method="post" action="<?php echo esc_url( $sxp_action ); ?>"><input type="hidden" name="code" value="<?php echo esc_attr( $sxp_code ); ?>"><button class="btn" type="submit" name="sxp_review" value="tutor">Open The Tutor Dashboard</button></form>
					<?php endif; ?>
        </div>
				<?php endif; ?>
      </div>
				<?php
			endif;
		endif;
	elseif ( 'review' !== $sxp_state ) :
		// A video that is no longer kept, with no review: there is nothing to show.
		?>
      <div class="card as-card"><h2>No Demo Video</h2><p class="m">This application has no demo video to review at the moment.</p></div>
		<?php
	else :
		// No review yet, and it is not this person's to fill in.
		$sxp_due = sxp_demo_due( $sxp_record );
		?>
      <div class="card as-card"><h2>With The Subject Advisor</h2><p class="m">The <?php echo esc_html( sxp_team_subject( $sxp_subject ) ); ?> Subject Advisor has not sent the review yet. <?php echo esc_html( sxp_demo_late( $sxp_record ) ? 'It was due ' . sxp_demo_day( $sxp_due ) . '.' : 'It is due ' . sxp_demo_day( $sxp_due ) . ', in ' . sxp_demo_until( $sxp_due ) . '.' ); ?></p></div>
	<?php endif; ?>
    </div>
<?php endif; ?>
  </div>
<noscript><div class="toast show" role="status"<?php echo '' !== $sxp_said ? '' : ' hidden'; ?>><?php echo esc_html( $sxp_said ); ?></div></noscript>
<?php
// Sign For ScienceXperts: the sheet a director signs the agreement in, after the mock's (mock/review.html).
ob_start();
if ( ! empty( $sxp_cosign ) ) :
	$sxp_t    = $sxp_note['tutor'];
	$sxp_mine = (string) wp_get_current_user()->display_name;
	$sxp_box  = function ( $f, $name, $label, $need, $line, $value = '', $attrs = '', $hint = '', $more = '' ) {
		return '<div class="field' . ( 'initials' === $f ? ' ag-short' : '' ) . '" data-f="' . esc_attr( $f ) . '" data-need="' . esc_attr( $need ) . '" data-line="' . esc_attr( sxp_agreement_words( $line ) ) . '"' . $more . '><label for="c-' . esc_attr( $f ) . '">' . esc_html( $label ) . '</label>'
			. '<input id="c-' . esc_attr( $f ) . '" name="' . esc_attr( $name ) . '" value="' . esc_attr( $value ) . '" ' . $attrs . '>' . ( '' !== $hint ? '<p class="f-hint">' . esc_html( $hint ) . '</p>' : '' ) . '<small class="f-err" hidden></small></div>';
	};
	$sxp_pad  = function ( $f, $name, $label, $line ) {
		return '<div class="field" data-f="' . esc_attr( $f ) . '" data-need="sig" data-line="' . esc_attr( sxp_agreement_words( $line ) ) . '"><div class="sign-pad" data-name="' . esc_attr( $name ) . '" data-label="' . esc_attr( $label ) . '"></div><small class="f-err" hidden></small></div>';
	};
	// SN for Sizwe Ndlovu: the director's initials, to change if they sign otherwise.
	$sxp_ini = '';
	foreach ( preg_split( '/[\s-]+/', trim( $sxp_mine ) ) as $sxp_word ) {
		$sxp_ini .= strtoupper( substr( $sxp_word, 0, 1 ) );
	}
	$sxp_ini = substr( preg_replace( '/[^A-Z]/', '', $sxp_ini ), 0, 5 );
	// phpcs:disable WordPress.Security.EscapeOutput.OutputNotEscaped -- each box is built and escaped by the two helpers above.
	?>
<div class="sheet-bg" id="ag-bg" hidden></div>
<div class="sheet team-sheet sheet-wide" id="company-sheet" role="dialog" aria-modal="true" aria-labelledby="company-title" hidden>
  <button class="sheet-close" type="button" data-close aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
  <div class="sheet-body">
    <div class="sheet-head"><div><h2 id="company-title">Sign For ScienceXperts</h2><p class="when">Tutor agreement, <?php echo esc_html( (string) ( $sxp_t['name'] ?? '' ) ); ?></p></div></div>
      <form class="sheet-form" id="company-form" method="post" action="<?php echo esc_url( $sxp_action ); ?>" novalidate data-ag-form>
        <input type="hidden" name="sxp_review" value="company"><input type="hidden" name="code" value="<?php echo esc_attr( $sxp_code ); ?>">
        <p class="about">Your signature and initials go beside the tutor's on the agreement. Check Annexure A first.</p>
	<?php if ( $sxp_asks['annex'] ) : ?>
        <h3 class="tl-sub">Annexure A</h3>
        <div class="pair"><?php echo $sxp_box( 'subjects', 'subjects', 'Agreed Subjects', 'text', 'subjects', (string) ( $sxp_t['subjects'] ?? '' ) ) . $sxp_box( 'grades', 'grades', 'Grades', 'text', 'grades', (string) ( $sxp_t['grades'] ?? '' ) ); ?></div>
	<?php endif; ?>
        <h3 class="tl-sub">Your Signature</h3>
	<?php if ( $sxp_asks['company_place'] ) : ?>
        <?php echo $sxp_box( 'place', 'place', 'Signed At', 'text', 'place', '', 'autocomplete="address-level2"', 'The town or city you are in.' ); ?>

	<?php endif; ?>
        <?php echo $sxp_pad( 'sig', 'sig_company', 'Your signature', 'sig' ); ?>

        <?php echo $sxp_box( 'initials', 'initials', 'Initials', 'letters', 'initials', $sxp_ini, 'maxlength="5" autocomplete="off" autocapitalize="characters"', 'They go at the bottom of every page.' ); ?>

	<?php if ( $sxp_asks['company_witness'] ) : ?>
        <h3 class="tl-sub">Witness</h3>
        <p class="tl-dec">Ask someone to witness your signature. They sign here, on your device.</p>
        <?php echo $sxp_box( 'wname', 'witness_name', 'Witness Full Name', 'two', 'wname', '', 'autocomplete="off"', '', ' data-unlike="=' . esc_attr( $sxp_mine ) . '" data-line2="' . esc_attr( sxp_agreement_words( 'wself' ) ) . '"' ); ?>

        <?php echo $sxp_pad( 'wsig', 'sig_company_witness', 'The signature of the witness', 'wsig' ); ?>

	<?php endif; ?>
        <div class="sheet-foot"><button class="btn btn-ghost" type="button" data-close>Close</button><button class="btn btn-blue" type="submit">Sign Agreement</button></div>
      </form>
  </div>
</div>
	<?php
	// phpcs:enable
endif;
get_footer( 'dash', array( 'after' => ob_get_clean() ) );
