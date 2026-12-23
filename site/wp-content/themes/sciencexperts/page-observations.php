<?php
/**
 * Observations, at /observations/ (owner, 23 Dec: build "the observation form", properly; Proposed): what a Subject
 * Advisor saw in a tutor's live lesson. The mock: mock/templates/observations.html and observation.html.
 *
 * The lists, with no observation named in the address. A Subject Advisor and a director: Observe A Lesson, their
 * own drafts, then the submitted observations they may read (a director's start with the ones that ask for a
 * follow-up). A tutor: the observations of their own lessons, the unread ones marked New.
 *
 * One observation (?id=): its writer fills it in while it is a draft; once it is submitted everyone who may read it
 * sees the total, each rating with its level and its note, what went well and what to work on.
 *
 * The forms post to this page and the plugin saves them before it is drawn (inc/observe.php, sxp_observe_handle());
 * they work with JavaScript off: Observe A Lesson opens from the address (?new=1), and Remove Draft asks once more
 * (?sure=1). assets/js/observe.js checks the form before it is sent and saves a draft without leaving the page.
 * Who gets this page is decided in inc/dash.php.
 */

defined( 'ABSPATH' ) || exit;

$sxp_me       = get_current_user_id();
$sxp_director = current_user_can( 'manage_options' );
$sxp_writer   = $sxp_director || sxp_is_advisor( $sxp_me );
$sxp_form     = sxp_observe_form();
$sxp_known    = sxp_courses_expected();
$sxp_here     = sxp_observe_page_url();
$sxp_id       = (int) sxp_asked( 'id' );
$sxp_did      = sxp_asked( 'did' );
$sxp_one      = $sxp_id ? sxp_observe_get( $sxp_id ) : null;
if ( $sxp_id && ! sxp_observe_may_read( $sxp_me, $sxp_one ) ) {
	wp_safe_redirect( $sxp_here );
	exit;
}
// The line after something was saved. A part of the form that is still empty is named beside the buttons instead.
$sxp_lines = array(
	'draft' => 'Draft saved.',
	'sent'  => 'Your observation was submitted.',
	'again' => 'That did not save. Please try again.',
);
$sxp_said  = $sxp_lines[ $sxp_did ] ?? '';
$sxp_tick  = '<svg class="tick" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
$sxp_title = function ( $one ) use ( $sxp_known ) {
	return (string) ( $sxp_known[ $one['course'] ]['title'] ?? '' );
};

// ---------- The lists ----------
if ( ! $sxp_one ) :
	$sxp_list  = sxp_observe_list( $sxp_me );
	$sxp_pairs = $sxp_writer ? sxp_observe_pairs( $sxp_me ) : array();
	$sxp_try   = sxp_observe_try();
	$sxp_errs  = (array) $sxp_try['errors'];
	$sxp_open  = $sxp_pairs && ( '1' === sxp_asked( 'new' ) || $sxp_errs );
	$sxp_about = array(); // the ones about this person's own lessons
	$sxp_seen  = array(); // the ones about other people's
	foreach ( $sxp_list['sent'] as $sxp_each ) {
		if ( $sxp_each['tutor'] === (int) $sxp_me ) {
			$sxp_about[] = $sxp_each;
		} else {
			$sxp_seen[] = $sxp_each;
		}
	}
	// "Lesson of Thursday 4 February. 20 out of 25. Meets the standard."
	$sxp_sent = function ( $one, $course ) use ( $sxp_form, $sxp_title ) {
		return ( $course ? $sxp_title( $one ) . '. ' : '' ) . 'Lesson of ' . sxp_observe_day( $one['lesson'] ) . '. ' . sxp_observe_total( $one ) . ' out of 25. ' . (string) ( $sxp_form['outcomes'][ $one['outcome'] ] ?? '' ) . '.';
	};
	// One row: the subject's square, who or what, a line, and the way to the observation.
	$sxp_row = function ( $one, $name, $line, $button, $ghost, $flag = '' ) use ( $sxp_known ) {
		$look = sxp_subject_look( sxp_team_subject( (string) ( $sxp_known[ $one['course'] ]['subject'] ?? '' ) ) );
		return '      <li class="as-row"><div class="ic" style="background:' . esc_attr( $look['grad'] ) . '">' . esc_html( $look['letter'] ) . '</div><div><h3>' . esc_html( $name ) . '</h3><p>' . esc_html( $line ) . '</p></div>' . "\n"
			. '        <div class="act">' . ( '' !== $flag ? '<span class="state wait">' . esc_html( $flag ) . '</span>' : '' ) . '<a class="btn' . ( $ghost ? ' btn-ghost' : '' ) . '" href="' . esc_url( sxp_observe_page_url( array( 'id' => (string) $one['id'] ) ) ) . '">' . esc_html( $button ) . '</a></div></li>' . "\n";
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
	$sxp_own = function ( $rows ) use ( $sxp_row, $sxp_sent, $sxp_title ) {
		$made = array();
		foreach ( $rows as $one ) {
			$by     = sxp_pay_name( $one['by'] );
			$made[] = $sxp_row( $one, $sxp_title( $one ), $sxp_sent( $one, false ) . ( '' !== $by ? ' Observed by ' . $by . '.' : '' ), 'View', (bool) $one['read'], $one['read'] ? '' : 'New' );
		}
		return $made;
	};
	if ( '' === $sxp_said && $sxp_errs && ! $sxp_open ) {
		$sxp_said = (string) reset( $sxp_errs );
	}
	get_header( 'dash' );
	sxp_dash_topbar( 'Observations', ! $sxp_writer ? 'What your Subject Advisor saw in your live lessons.' : ( $sxp_director ? 'What the Subject Advisors saw in each tutor\'s live lessons.' : 'What you saw in the live lessons of your subject.' ) );
	?>
  <div class="narrow" id="list"<?php echo '' !== $sxp_said ? ' data-said="' . esc_attr( $sxp_said ) . '"' : ''; ?>>
	<?php
	if ( ! $sxp_writer ) {
		$sxp_section( 'Your Observations', $sxp_own( $sxp_about ), 'No lesson of yours has been observed yet.', true );
	} else {
		if ( $sxp_pairs ) {
			echo '    <div class="pl-tools atp-tools"><div></div><div class="pl-acts"><a class="btn btn-blue" id="ob-new" href="' . esc_url( sxp_observe_page_url( array( 'new' => '1' ) ) ) . '">Observe A Lesson</a></div></div>' . "\n";
		}
		if ( $sxp_list['drafts'] ) {
			$sxp_rows = array();
			foreach ( $sxp_list['drafts'] as $sxp_each ) {
				$sxp_rows[] = $sxp_row( $sxp_each, sxp_pay_name( $sxp_each['tutor'] ), $sxp_title( $sxp_each ) . '. Lesson of ' . sxp_observe_day( $sxp_each['lesson'] ) . '. Not submitted yet.', 'Continue', false );
			}
			$sxp_section( 'Drafts', $sxp_rows, '' );
		}
		if ( $sxp_director ) {
			$sxp_rows = array();
			foreach ( sxp_observe_follow_ups( $sxp_seen ) as $sxp_each ) {
				$sxp_rows[] = $sxp_row( $sxp_each, sxp_pay_name( $sxp_each['tutor'] ), $sxp_sent( $sxp_each, true ) . ' Observed by ' . sxp_pay_name( $sxp_each['by'] ) . '.', 'View', false );
			}
			if ( $sxp_rows ) {
				$sxp_section( 'Follow-Up Needed', $sxp_rows, '' );
			}
		}
		$sxp_rows = array();
		foreach ( $sxp_seen as $sxp_each ) {
			$sxp_rows[] = $sxp_row(
				$sxp_each,
				sxp_pay_name( $sxp_each['tutor'] ),
				$sxp_sent( $sxp_each, true ) . ' ' . ( $sxp_director ? 'Observed by ' . sxp_pay_name( $sxp_each['by'] ) . '.' : ( $sxp_each['read'] ? 'Read by the tutor ' . sxp_demo_stamp( $sxp_each['read'] ) . '.' : 'Not read by the tutor yet.' ) ),
				'View',
				true
			);
		}
		// With nobody to observe yet, the page says why instead of offering the button.
		$sxp_none = 'No observations submitted yet.';
		if ( ! $sxp_pairs && ! $sxp_director ) {
			$sxp_none = sxp_advisor_subjects( $sxp_me ) ? 'No tutor is on a course of your subjects yet, so there is no lesson to observe.' : 'No subject is set on your account yet, so there is no lesson for you to observe. Please ask a director to set your subjects.';
		} elseif ( ! $sxp_pairs ) {
			$sxp_none = 'No tutor is on a course yet, so there is no lesson to observe.';
		}
		$sxp_section( 'Submitted', $sxp_rows, $sxp_none, true );
		// A Subject Advisor who also tutors has their own lessons observed too.
		if ( $sxp_about ) {
			$sxp_section( 'Your Observations', $sxp_own( $sxp_about ), '', true );
		}
	}
	?>
  </div>
<noscript><div class="toast show" role="status"<?php echo '' !== $sxp_said ? '' : ' hidden'; ?>><?php echo esc_html( $sxp_said ); ?></div></noscript>
	<?php
	ob_start();
	if ( $sxp_open ) :
		$sxp_typed = (array) $sxp_try['values'];
		$sxp_today = sxp_now()->format( 'Y-m-d' );
		$sxp_pair  = (string) ( $sxp_typed['pair'] ?? '' );
		$sxp_day   = array_key_exists( 'lesson', $sxp_typed ) ? (string) $sxp_typed['lesson'] : $sxp_today;
		$sxp_whole = (string) ( $sxp_errs['form'] ?? ( $sxp_errs['pair'] ?? '' ) );
		?>
<div class="sheet-bg" id="team-bg"></div>
<div class="sheet team-sheet" id="ob-sheet" role="dialog" aria-modal="true" aria-labelledby="team-title" data-back="<?php echo esc_url( $sxp_here ); ?>">
  <a class="sheet-close" href="<?php echo esc_url( $sxp_here ); ?>" data-close aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></a>
  <div class="sheet-body">
    <div class="sheet-head"><div><h2 id="team-title">Observe A Lesson</h2></div></div>
    <form class="sheet-form" id="ob-start" method="post" action="<?php echo esc_url( sxp_observe_page_url( array( 'new' => '1' ) ) ); ?>" novalidate>
      <input type="hidden" name="sxp_observe" value="start"><input type="hidden" name="code" value="<?php echo esc_attr( sxp_observe_code( 'start' ) ); ?>">
		<?php if ( '' !== $sxp_whole ) : ?>
      <small class="f-err" role="alert"><?php echo esc_html( $sxp_whole ); ?></small>
		<?php endif; ?>
      <div class="field"><label for="o-tutor">Tutor And Course</label><select id="o-tutor" name="pair">
		<?php
		foreach ( $sxp_pairs as $sxp_each ) {
			echo '<option value="' . esc_attr( $sxp_each['value'] ) . '"' . selected( $sxp_each['value'], $sxp_pair, false ) . '>' . esc_html( $sxp_each['name'] . ', ' . $sxp_each['title'] ) . '</option>';
		}
		?>
      </select></div>
      <div class="field<?php echo empty( $sxp_errs['lesson'] ) ? '' : ' bad'; ?>" data-f="lesson"><label for="o-lesson">Day Of The Lesson</label><input id="o-lesson" name="lesson" type="date" value="<?php echo esc_attr( $sxp_day ); ?>" max="<?php echo esc_attr( $sxp_today ); ?>"><small class="f-err"<?php echo empty( $sxp_errs['lesson'] ) ? ' hidden' : ' role="alert"'; ?>><?php echo esc_html( (string) ( $sxp_errs['lesson'] ?? '' ) ); ?></small></div>
      <div class="sheet-foot"><a class="btn btn-ghost" href="<?php echo esc_url( $sxp_here ); ?>" data-close>Close</a><button class="btn btn-blue" type="submit" id="ob-go" data-busy="Starting">Start Observation</button></div>
    </form>
  </div>
</div>
		<?php
	endif;
	get_footer( 'dash', array( 'after' => ob_get_clean() ) );
	return;
endif;

// ---------- One observation ----------
// The tutor has opened it: the page keeps when, the first time.
sxp_observe_opened( $sxp_one, $sxp_me );
$sxp_about  = $sxp_one['tutor'] === (int) $sxp_me;
$sxp_tutor  = sxp_pay_name( $sxp_one['tutor'] );
$sxp_course = $sxp_title( $sxp_one );
$sxp_fills  = 'draft' === $sxp_one['state'] && $sxp_one['by'] === (int) $sxp_me;
$sxp_action = sxp_observe_page_url( array( 'id' => (string) $sxp_id ) );
$sxp_count  = count( $sxp_form['criteria'] );
// Submit Observation came back with a part still empty: the first one is named, beside the buttons.
$sxp_miss   = ( $sxp_fills && 'missing' === $sxp_did ) ? sxp_observe_missing( $sxp_one ) : null;
$sxp_sure   = $sxp_fills && '1' === sxp_asked( 'sure' );
$sxp_card   = function ( $at ) use ( $sxp_miss ) {
	return ( $sxp_miss && $sxp_miss[0] === $at ) ? ' miss' : '';
};
get_header( 'dash' );
?>
  <a class="back-link" href="<?php echo esc_url( $sxp_here ); ?>"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>Back To Observations</a>
<?php
sxp_dash_topbar( $sxp_about ? $sxp_course : $sxp_tutor, ( $sxp_about ? '' : $sxp_course . '. ' ) . 'Lesson of ' . sxp_observe_day( $sxp_one['lesson'] ) . '.' );
?>
  <div class="rv ob narrow" id="ob"<?php echo '' !== $sxp_said ? ' data-said="' . esc_attr( $sxp_said ) . '"' : ''; ?>>
<?php if ( $sxp_fills ) : ?>
    <form class="as-list rv-form" id="ob-form" method="post" action="<?php echo esc_url( $sxp_action ); ?>" novalidate>
      <input type="hidden" name="id" value="<?php echo (int) $sxp_id; ?>"><input type="hidden" name="code" value="<?php echo esc_attr( sxp_observe_code( 'save', $sxp_id ) ); ?>">
      <div class="card as-card"><p class="m"><?php echo esc_html( 'Fill this in after the lesson. ' . $sxp_tutor . ' is emailed when you submit it, and reads all of it.' ); ?></p></div>
	<?php
	foreach ( $sxp_form['criteria'] as $sxp_at => $sxp_each ) :
		$sxp_rated = (int) $sxp_one['ratings'][ $sxp_at ];
		?>
      <div class="card as-card as-q<?php echo esc_attr( $sxp_card( $sxp_at ) ); ?>" id="c<?php echo (int) $sxp_at; ?>" data-t="<?php echo esc_attr( $sxp_each['t'] ); ?>"><h2><?php echo esc_html( $sxp_each['t'] ); ?></h2><p class="m"><?php echo esc_html( $sxp_each['q'] ); ?></p>
        <div class="as-ans">
		<?php foreach ( $sxp_each['levels'] as $sxp_n => $sxp_level ) : ?>
          <label><input type="radio" name="rating_<?php echo (int) $sxp_at; ?>" value="<?php echo (int) ( 5 - $sxp_n ); ?>"<?php checked( $sxp_rated, 5 - $sxp_n ); ?>><b class="lv"><?php echo (int) ( 5 - $sxp_n ); ?></b><?php echo esc_html( $sxp_level ); ?></label>
		<?php endforeach; ?>
        </div>
        <div class="field"><label for="n<?php echo (int) $sxp_at; ?>">Observations</label><textarea id="n<?php echo (int) $sxp_at; ?>" name="note_<?php echo (int) $sxp_at; ?>" rows="2" maxlength="<?php echo (int) sxp_observe_limits()['note']; ?>"><?php echo esc_textarea( $sxp_one['notes'][ $sxp_at ] ); ?></textarea></div></div>
	<?php endforeach; ?>
      <div class="card as-card as-q<?php echo esc_attr( $sxp_card( $sxp_count ) ); ?>" id="c<?php echo (int) $sxp_count; ?>"><h2>What Went Well</h2><div class="field"><textarea id="n<?php echo (int) $sxp_count; ?>" name="well" rows="3" maxlength="<?php echo (int) sxp_observe_limits()['text']; ?>" aria-label="What Went Well"><?php echo esc_textarea( $sxp_one['well'] ); ?></textarea></div></div>
      <div class="card as-card as-q<?php echo esc_attr( $sxp_card( $sxp_count + 1 ) ); ?>" id="c<?php echo (int) ( $sxp_count + 1 ); ?>"><h2>What To Work On</h2><div class="field"><textarea id="n<?php echo (int) ( $sxp_count + 1 ); ?>" name="work" rows="3" maxlength="<?php echo (int) sxp_observe_limits()['text']; ?>" aria-label="What To Work On"><?php echo esc_textarea( $sxp_one['work'] ); ?></textarea></div></div>
      <div class="card as-card as-q<?php echo esc_attr( $sxp_card( $sxp_count + 2 ) ); ?>" id="c<?php echo (int) ( $sxp_count + 2 ); ?>"><h2>Outcome</h2>
        <div class="as-ans">
	<?php foreach ( $sxp_form['outcomes'] as $sxp_n => $sxp_out ) : ?>
          <label><input type="radio" name="outcome" value="<?php echo (int) $sxp_n; ?>"<?php checked( $sxp_one['outcome'], $sxp_n ); ?>><?php echo esc_html( $sxp_out ); ?></label>
	<?php endforeach; ?>
        </div></div>
      <div class="as-foot rv-foot"><button class="quiet warn" type="submit" id="ob-drop" form="<?php echo $sxp_sure ? 'ob-gone' : 'ob-sure'; ?>"><?php echo $sxp_sure ? 'Remove It For Good' : 'Remove Draft'; ?></button><p class="say" id="ob-say" role="status"><?php echo esc_html( $sxp_miss ? $sxp_miss[1] : '' ); ?></p><button class="btn btn-ghost" type="submit" name="sxp_observe" value="draft" id="ob-draft">Save Draft</button><button class="btn" type="submit" name="sxp_observe" value="send" id="ob-send">Submit Observation</button></div>
    </form>
    <form id="ob-sure" method="get" action="<?php echo esc_url( $sxp_here ); ?>" hidden><input type="hidden" name="id" value="<?php echo (int) $sxp_id; ?>"><input type="hidden" name="sure" value="1"></form>
    <form id="ob-gone" method="post" action="<?php echo esc_url( $sxp_action ); ?>" hidden><input type="hidden" name="sxp_observe" value="remove"><input type="hidden" name="id" value="<?php echo (int) $sxp_id; ?>"><input type="hidden" name="code" value="<?php echo esc_attr( sxp_observe_code( 'remove', $sxp_id ) ); ?>"></form>
<?php else : ?>
    <div class="as-list rv-form">
	<?php
	$sxp_by = sxp_pay_name( $sxp_one['by'] );
	?>
      <div class="card as-card as-result"><div><h2><?php echo (int) sxp_observe_total( $sxp_one ); ?> Out Of 25</h2><p class="m"><?php echo esc_html( (string) ( $sxp_form['outcomes'][ $sxp_one['outcome'] ] ?? '' ) . '. Observed by ' . $sxp_by . ' ' . sxp_demo_stamp( $sxp_one['at'] ) . '.' ); ?></p><?php
	if ( ! $sxp_about ) {
		// When the tutor first opened it. The tutor is not told this about themselves.
		$sxp_now_one = sxp_observe_get( $sxp_id );
		echo '<p class="m ob-read">' . esc_html( $sxp_now_one && $sxp_now_one['read'] ? 'Read by ' . $sxp_tutor . ' ' . sxp_demo_stamp( $sxp_now_one['read'] ) . '.' : 'Not read by the tutor yet.' ) . '</p>';
	}
	?></div></div>
	<?php
	foreach ( $sxp_form['criteria'] as $sxp_at => $sxp_each ) :
		$sxp_rated = (int) $sxp_one['ratings'][ $sxp_at ];
		?>
      <div class="card as-card as-q"><h2><?php echo esc_html( $sxp_each['t'] ); ?></h2><p class="m"><?php echo esc_html( $sxp_each['q'] ); ?></p>
        <div class="as-ans"><div class="row right"><span class="mark"><?php echo $sxp_tick; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- written above. ?></span><?php echo esc_html( (string) ( $sxp_each['levels'][ 5 - $sxp_rated ] ?? '' ) ); ?><small><?php echo (int) $sxp_rated; ?> out of 5</small></div></div>
		<?php if ( '' !== $sxp_one['notes'][ $sxp_at ] ) : ?>
        <p class="why"><?php echo nl2br( esc_html( $sxp_one['notes'][ $sxp_at ] ) ); ?></p>
		<?php endif; ?></div>
	<?php endforeach; ?>
      <div class="card as-card as-q"><h2>What Went Well</h2><p class="why"><?php echo nl2br( esc_html( $sxp_one['well'] ) ); ?></p></div>
      <div class="card as-card as-q"><h2>What To Work On</h2><p class="why"><?php echo nl2br( esc_html( $sxp_one['work'] ) ); ?></p></div>
    </div>
<?php endif; ?>
  </div>
<noscript><div class="toast show" role="status"<?php echo '' !== $sxp_said ? '' : ' hidden'; ?>><?php echo esc_html( $sxp_said ); ?></div></noscript>
<?php
get_footer( 'dash' );
