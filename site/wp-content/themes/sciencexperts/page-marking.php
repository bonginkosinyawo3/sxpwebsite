<?php
/**
 * Marking, at /marking/ (owner, 5 Dec: "Marking: tutor views scripts, marks them, returns the marked script and
 * mark. Option to return all at once or individually."; 23 Dec: build it properly; Proposed in its details).
 * The mock: mock/templates/marking.html.
 *
 * The lists, with no assignment named in the address: the assignments of the person's courses that have scripts
 * handed in. To Mark holds the ones with a script still to mark or to return, the one waiting longest first;
 * Returned the ones with every script returned.
 *
 * One assignment (?id=): each learner's script, under To Mark, Marked, Not Returned, and Returned. Mark and Edit
 * open the script's form over the page (?script=): the learner's files, the mark, a comment and the marked script.
 * Save Mark keeps the mark without showing it to the learner; Return gives one script back, and Return All Marked
 * every script that is marked and waiting.
 *
 * The forms post to this page and the plugin saves them before it is drawn (inc/marking.php,
 * sxp_marking_handle()); they work with JavaScript off. assets/js/marking.js checks the mark before it is sent.
 * Who gets this page is decided in inc/dash.php.
 */

defined( 'ABSPATH' ) || exit;

$sxp_me    = get_current_user_id();
$sxp_known = sxp_courses_expected();
$sxp_here  = sxp_marking_page_url();
$sxp_id    = (int) sxp_asked( 'id' );
$sxp_did   = sxp_asked( 'did' );
if ( $sxp_id && ! sxp_marking_may( $sxp_me, $sxp_id ) ) {
	wp_safe_redirect( $sxp_here );
	exit;
}
// The line after something was saved.
$sxp_n     = max( 1, (int) sxp_asked( 'n' ) );
$sxp_lines = array(
	'kept'     => 'Mark saved. It is not returned yet.',
	'returned' => 'The marked script was returned. The learner was emailed.',
	'changed'  => 'Changes saved.',
	'all'      => 1 === $sxp_n ? 'The marked script was returned. The learner was emailed.' : $sxp_n . ' marked scripts were returned. The learners were emailed.',
	'again'    => 'That did not save. Please try again.',
);
$sxp_said  = $sxp_lines[ $sxp_did ] ?? '';
// One list under its heading, or the words for an empty one. A list of what is finished is drawn quieter.
$sxp_section = function ( $title, $rows, $none, $quiet = false ) {
	echo '    <section class="sec"><div class="sec-head"><h2>' . esc_html( $title ) . '</h2></div>' . "\n";
	if ( $rows ) {
		echo '      <ul class="card as-rows' . ( $quiet ? ' done' : '' ) . '">' . "\n" . implode( '', $rows ) . '      </ul>' . "\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- each row is escaped where it is made.
	} else {
		echo '      <div class="card ann-none">' . esc_html( $none ) . '</div>' . "\n";
	}
	echo '    </section>' . "\n";
};

// ---------- The lists ----------
if ( ! $sxp_id ) :
	$sxp_open = array();
	$sxp_done = array();
	foreach ( sxp_marking_list( $sxp_me ) as $sxp_each ) {
		$sxp_waits = 0; // when the script waiting longest was handed in
		$sxp_last  = 0; // when the newest was returned
		foreach ( $sxp_each['scripts'] as $sxp_script ) {
			if ( 'back' !== $sxp_script['state'] ) {
				$sxp_waits = $sxp_waits ? min( $sxp_waits, $sxp_script['sent'] ) : $sxp_script['sent'];
			} else {
				$sxp_last = max( $sxp_last, $sxp_script['at'] );
			}
		}
		$sxp_busy = $sxp_each['count']['todo'] || $sxp_each['count']['held'];
		$sxp_look = sxp_subject_look( sxp_team_subject( (string) ( $sxp_known[ $sxp_each['course'] ]['subject'] ?? '' ) ) );
		$sxp_row  = '      <li class="as-row"><div class="ic" style="background:' . esc_attr( $sxp_look['grad'] ) . '">' . esc_html( $sxp_look['letter'] ) . '</div><div><h3>' . esc_html( $sxp_each['title'] ) . '</h3><p>' . esc_html( ( $sxp_known[ $sxp_each['course'] ]['title'] ?? '' ) . '. ' . sxp_marking_tally( $sxp_each['count'] ) ) . '</p></div>' . "\n"
			. '        <div class="act"><a class="btn' . ( $sxp_busy ? '' : ' btn-ghost' ) . '" href="' . esc_url( sxp_marking_page_url( array( 'id' => (string) $sxp_each['id'] ) ) ) . '">' . ( $sxp_busy ? 'Mark' : 'View' ) . '</a></div></li>' . "\n";
		if ( $sxp_busy ) {
			$sxp_open[] = array( $sxp_waits, $sxp_row );
		} else {
			$sxp_done[] = array( -$sxp_last, $sxp_row );
		}
	}
	// A steady order: the assignment waiting longest first; the returned ones newest first.
	$sxp_sorted = function ( $rows ) {
		usort(
			$rows,
			function ( $a, $b ) {
				return $a[0] <=> $b[0];
			}
		);
		return array_column( $rows, 1 );
	};
	get_header( 'dash' );
	sxp_dash_topbar( 'Marking', current_user_can( 'manage_options' ) ? 'The assignments learners handed in, in every course.' : 'The assignments your learners handed in.' );
	?>
  <div class="narrow" id="list"<?php echo '' !== $sxp_said ? ' data-said="' . esc_attr( $sxp_said ) . '"' : ''; ?>>
	<?php
	$sxp_section( 'To Mark', $sxp_sorted( $sxp_open ), 'You are all caught up.' );
	$sxp_section( 'Returned', $sxp_sorted( $sxp_done ), 'No marked scripts returned yet.', true );
	?>
  </div>
<noscript><div class="toast show" role="status"<?php echo '' !== $sxp_said ? '' : ' hidden'; ?>><?php echo esc_html( $sxp_said ); ?></div></noscript>
	<?php
	get_footer( 'dash' );
	return;
endif;

// ---------- One assignment ----------
$sxp_scripts = sxp_marking_scripts( $sxp_id );
$sxp_count   = sxp_marking_count( $sxp_scripts );
$sxp_total   = sxp_marking_total( $sxp_id );
$sxp_of      = sxp_marking_number( $sxp_total );
$sxp_key     = (string) get_post_meta( sxp_step_course_id( $sxp_id ), '_sxp_course_key', true );
$sxp_course  = (string) ( $sxp_known[ $sxp_key ]['title'] ?? '' );
$sxp_at      = sxp_marking_page_url( array( 'id' => (string) $sxp_id ) );
$sxp_try     = sxp_marking_try();
$sxp_errs    = (array) $sxp_try['errors'];
$sxp_one     = sxp_marking_get( $sxp_id, (int) sxp_asked( 'script' ) );
$sxp_got     = function ( $one ) use ( $sxp_of ) {
	return $one['mark'] . ' out of ' . $sxp_of . '.';
};
$sxp_forms   = ''; // the forms the rows' Return buttons send, kept out of the rows
$sxp_rows    = array(
	'todo' => array(),
	'held' => array(),
	'back' => array(),
);
$sxp_back    = array_values(
	array_filter(
		$sxp_scripts,
		function ( $one ) {
			return 'back' === $one['state'];
		}
	)
);
// The returned ones newest first; the rest stay as they come, the one waiting longest first.
usort(
	$sxp_back,
	function ( $a, $b ) {
		return array( $b['at'], $a['id'] ) <=> array( $a['at'], $b['id'] );
	}
);
foreach ( array_merge(
	array_values(
		array_filter(
			$sxp_scripts,
			function ( $one ) {
				return 'back' !== $one['state'];
			}
		)
	),
	$sxp_back
) as $sxp_each ) {
	$sxp_state = $sxp_each['state'];
	$sxp_open  = esc_url( sxp_marking_page_url( array( 'id' => (string) $sxp_id, 'script' => (string) $sxp_each['id'] ) ) );
	if ( 'todo' === $sxp_state ) {
		$sxp_line = 'Handed in ' . sxp_demo_stamp( $sxp_each['sent'] ) . '.' . ( $sxp_each['files'] ? ' ' . $sxp_each['files'] . ( 1 === $sxp_each['files'] ? ' file.' : ' files.' ) : '' );
		$sxp_acts = '<a class="btn" href="' . $sxp_open . '">Mark</a>';
	} elseif ( 'held' === $sxp_state ) {
		$sxp_line   = $sxp_got( $sxp_each ) . ' Not returned yet.';
		$sxp_acts   = '<a class="btn btn-ghost" href="' . $sxp_open . '">Edit</a><button class="btn" type="submit" form="mk-back-' . (int) $sxp_each['id'] . '">Return</button>';
		$sxp_forms .= '    <form id="mk-back-' . (int) $sxp_each['id'] . '" method="post" action="' . esc_url( $sxp_at ) . '" hidden><input type="hidden" name="sxp_marking" value="back"><input type="hidden" name="id" value="' . (int) $sxp_id . '"><input type="hidden" name="script" value="' . (int) $sxp_each['id'] . '"><input type="hidden" name="code" value="' . esc_attr( sxp_marking_code( 'back', $sxp_each['id'] ) ) . '"></form>' . "\n";
	} else {
		$sxp_line = $sxp_got( $sxp_each ) . ( $sxp_each['at'] ? ' Returned ' . sxp_demo_stamp( $sxp_each['at'] ) . '.' : ' Returned.' );
		$sxp_acts = '<a class="btn btn-ghost" href="' . $sxp_open . '">Edit</a>';
	}
	$sxp_rows[ $sxp_state ][] = '      <li class="as-row no-ic"><div><h3>' . esc_html( $sxp_each['name'] ) . '</h3><p>' . esc_html( $sxp_line ) . '</p></div><div class="act' . ( 'held' === $sxp_state ? ' mk-two' : '' ) . '">' . $sxp_acts . '</div></li>' . "\n";
}
if ( '' === $sxp_said && $sxp_errs && ! $sxp_one ) {
	$sxp_said = (string) reset( $sxp_errs );
}
get_header( 'dash' );
?>
  <a class="back-link" href="<?php echo esc_url( $sxp_here ); ?>"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>Back To Marking</a>
<?php
sxp_dash_topbar( (string) get_the_title( $sxp_id ), trim( ( '' !== $sxp_course ? $sxp_course . '. ' : '' ) . ( $sxp_total > 0 ? sxp_assess_marks( $sxp_of ) : 'No total marks set yet.' ) ) );
?>
  <div class="narrow" id="list"<?php echo '' !== $sxp_said ? ' data-said="' . esc_attr( $sxp_said ) . '"' : ''; ?>>
    <div class="pl-tools atp-tools"><div><p class="atp-said"><?php echo esc_html( $sxp_scripts ? sxp_marking_tally( $sxp_count, '. ' ) : 'Nothing has been handed in yet.' ); ?></p></div><div class="pl-acts"><button class="btn btn-blue" type="submit" id="mk-all" form="mk-all-form"<?php echo $sxp_count['held'] ? '' : ' disabled'; ?>>Return All Marked</button></div></div>
<?php
if ( $sxp_rows['todo'] ) {
	$sxp_section( 'To Mark', $sxp_rows['todo'], '' );
}
if ( $sxp_rows['held'] ) {
	$sxp_section( 'Marked, Not Returned', $sxp_rows['held'], '' );
}
if ( $sxp_rows['back'] ) {
	$sxp_section( 'Returned', $sxp_rows['back'], '', true );
}
if ( ! $sxp_scripts ) {
	echo '    <div class="card ann-none">No learner has handed this assignment in yet.</div>' . "\n";
}
?>
    <form id="mk-all-form" method="post" action="<?php echo esc_url( $sxp_at ); ?>" hidden><input type="hidden" name="sxp_marking" value="all"><input type="hidden" name="id" value="<?php echo (int) $sxp_id; ?>"><input type="hidden" name="code" value="<?php echo esc_attr( sxp_marking_code( 'all', $sxp_id ) ); ?>"></form>
<?php echo $sxp_forms; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- each part is escaped where the form is made. ?>
  </div>
<noscript><div class="toast show" role="status"<?php echo '' !== $sxp_said ? '' : ' hidden'; ?>><?php echo esc_html( $sxp_said ); ?></div></noscript>
<?php
ob_start();
if ( $sxp_one ) :
	$sxp_typed  = (array) $sxp_try['values'];
	$sxp_limits = sxp_marking_limits();
	$sxp_isback = 'back' === $sxp_one['state'];
	$sxp_mark   = array_key_exists( 'mark', $sxp_typed ) ? (string) $sxp_typed['mark'] : $sxp_one['mark'];
	$sxp_note   = array_key_exists( 'comment', $sxp_typed ) ? (string) $sxp_typed['comment'] : $sxp_one['comment'];
	$sxp_work   = sxp_assignment_work( $sxp_id, $sxp_one['learner'] );
	$sxp_ends   = array();
	foreach ( array_keys( sxp_marking_kinds() ) as $sxp_end ) {
		$sxp_ends = array_merge( $sxp_ends, explode( '|', $sxp_end ) );
	}
	// The marked script's files that are there already: each stays while the form still names it.
	$sxp_had = '';
	foreach ( $sxp_one['marked'] as $sxp_n => $sxp_file ) {
		if ( array_key_exists( 'keep', $sxp_typed ) && ! in_array( $sxp_file['file'], (array) $sxp_typed['keep'], true ) ) {
			continue;
		}
		$sxp_had .= '<li><span>' . esc_html( sxp_file_word( $sxp_file['ext'] ) ) . '</span><b><a href="' . esc_url( sxp_marking_file_url( $sxp_id, $sxp_one['learner'], $sxp_n + 1 ) ) . '" target="_blank" rel="noopener">' . esc_html( (string) ( $sxp_file['name'] ?? ( 'File ' . ( $sxp_n + 1 ) ) ) ) . '</a></b><input type="hidden" name="keep[]" value="' . esc_attr( $sxp_file['file'] ) . '"><button class="quiet warn" type="button" data-drop>Remove</button></li>';
	}
	$sxp_err = function ( $part ) use ( $sxp_errs ) {
		return empty( $sxp_errs[ $part ] ) ? '<small class="f-err" hidden></small>' : '<small class="f-err" role="alert">' . esc_html( $sxp_errs[ $part ] ) . '</small>';
	};
	$sxp_bad = function ( $part ) use ( $sxp_errs ) {
		return empty( $sxp_errs[ $part ] ) ? '' : ' bad';
	};
	?>
<div class="sheet-bg" id="team-bg"></div>
<div class="sheet team-sheet" id="mk-sheet" role="dialog" aria-modal="true" aria-labelledby="team-title" data-back="<?php echo esc_url( $sxp_at ); ?>">
  <a class="sheet-close" href="<?php echo esc_url( $sxp_at ); ?>" data-close aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></a>
  <div class="sheet-body">
    <div class="sheet-head"><div><h2 id="team-title"><?php echo 'todo' === $sxp_one['state'] ? 'Mark Script' : 'Edit Mark'; ?></h2><p class="when"><?php echo esc_html( $sxp_one['name'] ); ?></p></div></div>
    <dl class="pl-facts"><div><dt>Handed In</dt><dd><?php echo esc_html( preg_replace( '/^on /', '', sxp_demo_stamp( $sxp_one['sent'] ) ) ); ?></dd></div>
	<?php if ( $sxp_work['files'] ) : ?>
      <div><dt>Files</dt><dd><?php sxp_assess_files( $sxp_work['files'] ); ?></dd></div>
	<?php endif; ?>
    </dl>
    <form class="sheet-form" id="mk-form" method="post" enctype="multipart/form-data" action="<?php echo esc_url( sxp_marking_page_url( array( 'id' => (string) $sxp_id, 'script' => (string) $sxp_one['id'] ) ) ); ?>" novalidate data-of="<?php echo esc_attr( $sxp_of ); ?>">
      <input type="hidden" name="id" value="<?php echo (int) $sxp_id; ?>"><input type="hidden" name="script" value="<?php echo (int) $sxp_one['id']; ?>"><input type="hidden" name="code" value="<?php echo esc_attr( sxp_marking_code( 'save', $sxp_one['id'] ) ); ?>">
	<?php if ( ! empty( $sxp_errs['form'] ) ) : ?>
      <small class="f-err" role="alert"><?php echo esc_html( $sxp_errs['form'] ); ?></small>
	<?php endif; ?>
      <div class="field<?php echo esc_attr( $sxp_bad( 'mark' ) ); ?>" data-f="mark"><label for="mk-mark">Mark</label><input id="mk-mark" name="mark" inputmode="decimal" autocomplete="off" maxlength="8" value="<?php echo esc_attr( $sxp_mark ); ?>"><?php echo $sxp_err( 'mark' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped where it is made. ?><p class="f-hint"><?php echo esc_html( $sxp_total > 0 ? 'Out of ' . $sxp_of . '.' : 'This assignment has no total marks yet.' ); ?></p></div>
      <div class="field<?php echo esc_attr( $sxp_bad( 'comment' ) ); ?>" data-f="comment"><label for="mk-note">Comment For The Learner</label><textarea id="mk-note" name="comment" rows="4" maxlength="<?php echo (int) $sxp_limits['comment']; ?>"><?php echo esc_textarea( $sxp_note ); ?></textarea><?php echo empty( $sxp_errs['comment'] ) ? '' : $sxp_err( 'comment' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped where it is made. ?></div>
      <div class="field<?php echo esc_attr( $sxp_bad( 'files' ) ); ?>" data-f="files" data-kinds="<?php echo esc_attr( implode( ',', $sxp_ends ) ); ?>" data-max="<?php echo (int) ( 8 * MB_IN_BYTES ); ?>" data-most="<?php echo (int) $sxp_limits['files']; ?>" data-kind-line="Add photos (JPG or PNG) or a PDF." data-big-line="The file is too big. The limit is 8 MB for each file." data-many-line="<?php echo esc_attr( 'Add up to ' . $sxp_limits['files'] . ' files.' ); ?>"><label for="mk-add">Marked Script</label><ul class="as-files" id="mk-files"<?php echo '' !== $sxp_had ? '' : ' hidden'; ?>><?php echo $sxp_had; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped where each row is made. ?></ul><input type="file" id="mk-pick" name="marked[]" multiple hidden accept="<?php echo esc_attr( '.' . implode( ',.', $sxp_ends ) ); ?>"><button class="btn btn-ghost" type="button" id="mk-add" data-add>Add Files</button><p class="f-hint"><?php echo esc_html( 'The script with your marking on it: up to ' . $sxp_limits['files'] . ' files, each a PDF, JPG or PNG of 8 MB or less.' ); ?></p><?php echo $sxp_err( 'files' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped where it is made. ?></div>
      <div class="sheet-foot"><a class="btn btn-ghost" href="<?php echo esc_url( $sxp_at ); ?>" data-close>Close</a><?php if ( $sxp_isback ) : ?><button class="btn btn-blue" type="submit" name="sxp_marking" value="keep" data-busy="Saving">Save Changes</button><?php else : ?><button class="btn btn-ghost" type="submit" name="sxp_marking" value="keep" data-busy="Saving">Save Mark</button><button class="btn btn-blue" type="submit" name="sxp_marking" value="give" data-busy="Returning">Save And Return</button><?php endif; ?></div>
    </form>
  </div>
</div>
	<?php
endif;
get_footer( 'dash', array( 'after' => ob_get_clean() ) );
