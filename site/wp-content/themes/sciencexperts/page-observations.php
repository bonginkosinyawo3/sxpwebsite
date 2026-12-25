<?php
/**
 * Observations, at /observations/: what a Subject Advisor saw in a tutor's live lesson, after the owner's Lesson
 * Observation form (23 Dec: "the report is mostly to us directors from the subject advisor"). The mock:
 * mock/templates/observations.html and observation.html.
 *
 * The lists, with no observation named in the address. A Subject Advisor and a director: Observe A Lesson, their
 * own drafts, then the submitted reports they may read (a director's start with the ones no director has opened).
 * A tutor: the reports a director shared with them, the unread ones marked New.
 *
 * One observation (?id=): its writer fills in the owner's form while it is a draft; once it is submitted everyone
 * who may read it sees how much is ticked, the lesson's details, each line ticked or not, and the comments. A
 * director has Share With The Tutor (Proposed), which asks once more (?share=1).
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
// Someone who is a Subject Advisor and a tutor (owner, 25 Dec): their reports, and the observations of their own lessons.
$sxp_both     = ! $sxp_director && sxp_is_both( $sxp_me );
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
	'sent'  => 'Your report was sent to the directors.',
	'again' => 'That did not save. Please try again.',
);
$sxp_said  = $sxp_lines[ $sxp_did ] ?? '';
$sxp_tick  = '<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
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
	// "Lesson of Thursday 4 February. 14 of 16 ticked."
	$sxp_sent = function ( $one, $course ) use ( $sxp_title ) {
		return ( $course ? $sxp_title( $one ) . '. ' : '' ) . 'Lesson of ' . sxp_observe_day( $one['lesson'] ) . '. ' . sxp_observe_count_line( $one ) . '.';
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
	sxp_dash_topbar( 'Observations', ! $sxp_writer ? 'The lesson observations the directors shared with you.' : ( $sxp_director ? 'The Subject Advisors\' reports on each tutor\'s live lessons.' : ( $sxp_both ? 'Your reports to the directors on the live lessons of your subject, and the observations of your own lessons.' : 'Your reports to the directors on the live lessons of your subject.' ) ) );
	?>
  <div class="narrow" id="list"<?php echo '' !== $sxp_said ? ' data-said="' . esc_attr( $sxp_said ) . '"' : ''; ?>>
	<?php
	if ( ! $sxp_writer ) {
		$sxp_section( 'Your Observations', $sxp_own( $sxp_about ), 'No observation has been shared with you yet.', true );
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
		// A director: the reports no director has opened come first.
		$sxp_new = $sxp_director ? sxp_observe_fresh( $sxp_seen ) : array();
		if ( $sxp_new ) {
			$sxp_rows = array();
			foreach ( $sxp_new as $sxp_each ) {
				$sxp_rows[] = $sxp_row( $sxp_each, sxp_pay_name( $sxp_each['tutor'] ), $sxp_sent( $sxp_each, true ) . ' Observed by ' . sxp_pay_name( $sxp_each['by'] ) . '.', 'Read Report', false );
			}
			$sxp_section( 'Reports To Read', $sxp_rows, '' );
		}
		$sxp_rows = array();
		foreach ( $sxp_seen as $sxp_each ) {
			if ( $sxp_director && ! $sxp_each['seen'] ) {
				continue;
			}
			$sxp_rows[] = $sxp_row(
				$sxp_each,
				sxp_pay_name( $sxp_each['tutor'] ),
				$sxp_sent( $sxp_each, true ) . ' ' . ( $sxp_director ? 'Observed by ' . sxp_pay_name( $sxp_each['by'] ) . '.' : ( $sxp_each['seen'] ? 'Read by a director ' . sxp_demo_stamp( $sxp_each['seen'] ) . '.' : 'Not read by a director yet.' ) ),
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
		if ( $sxp_rows || ! $sxp_new ) {
			$sxp_section( $sxp_director ? 'Reports' : 'Submitted', $sxp_rows, $sxp_none, true );
		}
		// A Subject Advisor who also tutors has their own lessons observed too.
		if ( $sxp_about || $sxp_both ) {
			$sxp_section( 'Your Observations', $sxp_own( $sxp_about ), 'No observation has been shared with you yet.', true );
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
// A director or the tutor has opened it: the page keeps when, the first time.
sxp_observe_opened( $sxp_one, $sxp_me );
$sxp_one    = sxp_observe_get( $sxp_id );
$sxp_about  = $sxp_one['tutor'] === (int) $sxp_me;
$sxp_tutor  = sxp_pay_name( $sxp_one['tutor'] );
$sxp_course = $sxp_title( $sxp_one );
$sxp_fills  = 'draft' === $sxp_one['state'] && $sxp_one['by'] === (int) $sxp_me;
$sxp_action = sxp_observe_page_url( array( 'id' => (string) $sxp_id ) );
$sxp_last   = count( $sxp_form['groups'] ) + 1;
// Submit Report came back with a part still empty: the first one is named, beside the buttons.
$sxp_miss   = ( $sxp_fills && 'missing' === $sxp_did ) ? sxp_observe_missing( $sxp_one ) : null;
$sxp_sure   = $sxp_fills && '1' === sxp_asked( 'sure' );
$sxp_card   = function ( $at ) use ( $sxp_miss ) {
	return ( $sxp_miss && $sxp_miss[0] === $at ) ? ' miss' : '';
};
if ( 'shared' === $sxp_did ) {
	$sxp_said = 'Shared with ' . $sxp_tutor . '.';
}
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
      <div class="card as-card"><p class="m">Fill this in as you watch the lesson, or straight after. Your report goes to the directors when you submit it.</p></div>
      <div class="card as-card as-q<?php echo esc_attr( $sxp_card( 0 ) ); ?>" id="c0"><h2>Lesson Details</h2>
        <div class="field"><label for="o-topic">Topic</label><input id="o-topic" name="topic" type="text" maxlength="<?php echo (int) sxp_observe_limits()['topic']; ?>" value="<?php echo esc_attr( $sxp_one['topic'] ); ?>"></div>
        <div class="ob-two"><div class="field"><label for="o-number">Lesson Number</label><input id="o-number" name="number" type="number" min="1" max="<?php echo (int) sxp_observe_limits()['number']; ?>" inputmode="numeric" value="<?php echo $sxp_one['number'] ? (int) $sxp_one['number'] : ''; ?>"></div>
          <div class="field"><label for="o-time">Time Of The Observation</label><input id="o-time" name="time" type="time" value="<?php echo esc_attr( $sxp_one['time'] ); ?>"></div></div>
        <p class="ob-lab" id="o-hours">Lesson Duration</p>
        <div class="as-ans ob-hours" role="radiogroup" aria-labelledby="o-hours">
	<?php foreach ( $sxp_form['hours'] as $sxp_n => $sxp_hours ) : ?>
          <label><input type="radio" name="hours" value="<?php echo (int) $sxp_n; ?>"<?php checked( $sxp_one['hours'], $sxp_n ); ?>><?php echo esc_html( $sxp_hours ); ?></label>
	<?php endforeach; ?>
        </div></div>
	<?php foreach ( $sxp_form['groups'] as $sxp_g => $sxp_group ) : ?>
      <div class="card as-card as-q" id="c<?php echo (int) ( $sxp_g + 1 ); ?>"><h2><?php echo esc_html( $sxp_group['t'] ); ?></h2><p class="m">Tick all that apply.</p>
        <div class="as-ans">
		<?php foreach ( $sxp_group['ticks'] as $sxp_at => $sxp_line ) : ?>
          <label><input type="checkbox" name="tick_<?php echo (int) $sxp_g . '_' . (int) $sxp_at; ?>" value="1"<?php checked( ! empty( $sxp_one['ticks'][ $sxp_g ][ $sxp_at ] ) ); ?>><?php echo esc_html( $sxp_line ); ?></label>
		<?php endforeach; ?>
        </div></div>
	<?php endforeach; ?>
      <div class="card as-card as-q<?php echo esc_attr( $sxp_card( $sxp_last ) ); ?>" id="c<?php echo (int) $sxp_last; ?>"><h2>Comments</h2><div class="field"><textarea id="o-comments" name="comments" rows="5" maxlength="<?php echo (int) sxp_observe_limits()['text']; ?>" aria-label="Comments"><?php echo esc_textarea( $sxp_one['comments'] ); ?></textarea></div>
        <p class="m ob-sign">Your name and the time are added as your signature when you submit.</p></div>
      <div class="as-foot rv-foot"><button class="quiet warn" type="submit" id="ob-drop" form="<?php echo $sxp_sure ? 'ob-gone' : 'ob-sure'; ?>"><?php echo $sxp_sure ? 'Remove It For Good' : 'Remove Draft'; ?></button><p class="say" id="ob-say" role="status"><?php echo esc_html( $sxp_miss ? $sxp_miss[1] : '' ); ?></p><button class="btn btn-ghost" type="submit" name="sxp_observe" value="draft" id="ob-draft">Save Draft</button><button class="btn" type="submit" name="sxp_observe" value="send" id="ob-send">Submit Report</button></div>
    </form>
    <form id="ob-sure" method="get" action="<?php echo esc_url( $sxp_here ); ?>" hidden><input type="hidden" name="id" value="<?php echo (int) $sxp_id; ?>"><input type="hidden" name="sure" value="1"></form>
    <form id="ob-gone" method="post" action="<?php echo esc_url( $sxp_action ); ?>" hidden><input type="hidden" name="sxp_observe" value="remove"><input type="hidden" name="id" value="<?php echo (int) $sxp_id; ?>"><input type="hidden" name="code" value="<?php echo esc_attr( sxp_observe_code( 'remove', $sxp_id ) ); ?>"></form>
<?php else : ?>
    <div class="as-list rv-form">
	<?php
	$sxp_by     = sxp_pay_name( $sxp_one['by'] );
	// Share With The Tutor is a director's, once, and asks once more.
	$sxp_share  = $sxp_director && ! $sxp_one['shared'];
	$sxp_asking = $sxp_share && '1' === sxp_asked( 'share' );
	$sxp_ask    = $sxp_tutor . ' is emailed, and reads all of it, the comments too.';
	$sxp_seen   = $sxp_one['seen'] ? 'Read by ' . sxp_pay_name( $sxp_one['seen_by'] ) . ' ' . sxp_demo_stamp( $sxp_one['seen'] ) . '.' : 'Not read by a director yet.';
	$sxp_shared = 'Not shared with the tutor.';
	if ( $sxp_one['shared'] ) {
		$sxp_shared = 'Shared with ' . $sxp_tutor . ' ' . sxp_demo_stamp( $sxp_one['shared'] ) . '. ' . ( $sxp_one['read'] ? 'Read ' . sxp_demo_stamp( $sxp_one['read'] ) . '.' : 'Not read by the tutor yet.' );
	} elseif ( $sxp_asking ) {
		$sxp_shared = $sxp_ask;
	}
	$sxp_facts = array(
		'Tutor'             => $sxp_tutor,
		'Subject And Grade' => $sxp_course,
		'Topic'             => $sxp_one['topic'],
		'Lesson Number'     => (string) $sxp_one['number'],
		'Lesson Duration'   => strtolower( (string) ( $sxp_form['hours'][ $sxp_one['hours'] ] ?? '' ) ),
		'Observed'          => sxp_observe_when( $sxp_one ),
	);
	?>
      <div class="card as-card as-result"><div><h2><?php echo esc_html( ucwords( sxp_observe_count_line( $sxp_one ) ) ); ?></h2><p class="m"><?php echo esc_html( 'Observed by ' . $sxp_by . '. Submitted ' . sxp_demo_stamp( $sxp_one['at'] ) . '.' ); ?></p><?php
	if ( ! $sxp_about ) {
		// Who has read it. The tutor is not told this about themselves.
		echo '<p class="m ob-read">' . esc_html( $sxp_seen ) . '</p><p class="m ob-read" id="ob-shared">' . esc_html( $sxp_shared ) . '</p>';
	}
	?></div><?php if ( $sxp_share ) : ?><div class="act"><button class="btn<?php echo $sxp_asking ? '' : ' btn-ghost'; ?>" type="submit" id="ob-share" form="<?php echo $sxp_asking ? 'ob-share-go' : 'ob-share-sure'; ?>" data-sure="<?php echo esc_attr( $sxp_ask ); ?>"><?php echo $sxp_asking ? 'Share It Now' : 'Share With The Tutor'; ?></button></div><?php endif; ?></div>
      <div class="card as-card as-q"><h2>Lesson Details</h2><dl class="pl-facts ob-facts">
	<?php foreach ( $sxp_facts as $sxp_label => $sxp_value ) : ?>
        <div><dt><?php echo esc_html( $sxp_label ); ?></dt><dd><?php echo esc_html( $sxp_value ); ?></dd></div>
	<?php endforeach; ?>
      </dl></div>
	<?php
	foreach ( $sxp_form['groups'] as $sxp_g => $sxp_group ) :
		$sxp_ticks = (array) ( $sxp_one['ticks'][ $sxp_g ] ?? array() );
		?>
      <div class="card as-card as-q"><h2><?php echo esc_html( $sxp_group['t'] ); ?></h2><p class="m"><?php echo (int) array_sum( $sxp_ticks ); ?> of <?php echo (int) count( $sxp_group['ticks'] ); ?> ticked.</p>
        <ul class="ob-ticks">
		<?php
		foreach ( $sxp_group['ticks'] as $sxp_at => $sxp_line ) :
			$sxp_on = ! empty( $sxp_ticks[ $sxp_at ] );
			?>
          <li<?php echo $sxp_on ? ' class="on"' : ''; ?>><span class="mark"><?php echo $sxp_on ? $sxp_tick : ''; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- written above. ?></span><span><span class="sr"><?php echo $sxp_on ? 'Ticked: ' : 'Not ticked: '; ?></span><?php echo esc_html( $sxp_line ); ?></span></li>
		<?php endforeach; ?>
        </ul></div>
	<?php endforeach; ?>
      <div class="card as-card as-q"><h2>Comments</h2><p class="why"><?php echo nl2br( esc_html( $sxp_one['comments'] ) ); ?></p><p class="m ob-sign"><?php echo esc_html( 'Signed by ' . $sxp_by . ' ' . sxp_demo_stamp( $sxp_one['at'] ) . '.' ); ?></p></div>
    </div>
	<?php if ( $sxp_share ) : ?>
    <form id="ob-share-sure" method="get" action="<?php echo esc_url( $sxp_here ); ?>" hidden><input type="hidden" name="id" value="<?php echo (int) $sxp_id; ?>"><input type="hidden" name="share" value="1"></form>
    <form id="ob-share-go" method="post" action="<?php echo esc_url( $sxp_action ); ?>" hidden><input type="hidden" name="sxp_observe" value="share"><input type="hidden" name="id" value="<?php echo (int) $sxp_id; ?>"><input type="hidden" name="code" value="<?php echo esc_attr( sxp_observe_code( 'share', $sxp_id ) ); ?>"></form>
	<?php endif; ?>
<?php endif; ?>
  </div>
<noscript><div class="toast show" role="status"<?php echo '' !== $sxp_said ? '' : ' hidden'; ?>><?php echo esc_html( $sxp_said ); ?></div></noscript>
<?php
get_footer( 'dash' );
