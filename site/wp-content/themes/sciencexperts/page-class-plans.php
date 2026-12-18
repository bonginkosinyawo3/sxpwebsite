<?php
/**
 * Class Plans, at /class-plans/ (owner, 18 Dec: "add class plans to the site"): a tutor's live lessons of the next
 * seven days, day by day, each with its class plan. The mock: mock/templates/class-plans.html.
 * An administrator sees every course's lessons and may post for any of them (Proposed).
 *
 * A lesson's form opens over the page when the address names the lesson (?plan=), so it opens without JavaScript
 * and comes back, with what was typed, when something in it was not right. The plugin saves it (inc/class-plans.php)
 * and assets/js/plans.js looks after the list of files. Who gets this page is decided in inc/dash.php.
 */

defined( 'ABSPATH' ) || exit;

$sxp_me      = get_current_user_id();
$sxp_lessons = sxp_plan_lessons( $sxp_me, 7 );
$sxp_try     = sxp_plan_try();
$sxp_here    = sxp_url( 'plans' );
$sxp_asked   = sxp_asked( 'plan' );
$sxp_open    = null;
$sxp_days    = array();
foreach ( $sxp_lessons as $sxp_lesson ) {
	$sxp_days[ $sxp_lesson['start']->format( 'Y-m-d' ) ][] = $sxp_lesson;
	if ( '' !== $sxp_asked && sxp_plan_key( $sxp_lesson ) === $sxp_asked ) {
		$sxp_open = $sxp_lesson;
	}
}
// The line after a save, and the one for a form that could not be matched to a lesson.
$sxp_lines = array(
	'saved' => 'Class plan saved.',
	'some'  => 'Class plan saved, but a file did not upload. Open the plan and add it again.',
);
$sxp_said  = $sxp_lines[ sxp_asked( 'did' ) ] ?? '';
if ( ! $sxp_open && ! empty( $sxp_try['errors'] ) ) {
	$sxp_said = (string) reset( $sxp_try['errors'] );
}

get_header( 'dash' );
sxp_dash_topbar( 'Class Plans', 'Learners see the plan in Class Details before the lesson.' );
?>
  <div id="days"<?php echo '' !== $sxp_said ? ' data-said="' . esc_attr( $sxp_said ) . '"' : ''; ?>>
<?php
if ( ! $sxp_days ) {
	echo '<div class="card empty">No Live Lessons In The Next 7 Days</div>';
}
foreach ( $sxp_days as $sxp_list ) :
	$sxp_date = $sxp_list[0]['start'];
	$sxp_day  = sxp_live_day( $sxp_date );
	?>
    <section class="sec"><div class="sec-head"><h2><?php echo esc_html( in_array( $sxp_day, array( 'Today', 'Tomorrow' ), true ) ? $sxp_day : $sxp_date->format( 'l' ) ); ?></h2><span class="date"><?php echo esc_html( $sxp_date->format( 'l j F' ) ); ?></span></div><div class="card lessons">
<?php sxp_plan_rows( $sxp_list, 'page' ); ?>
    </div></section>
<?php endforeach; ?>
  </div>
<noscript><div class="toast show" role="status"<?php echo '' !== $sxp_said ? '' : ' hidden'; ?>><?php echo esc_html( $sxp_said ); ?></div></noscript>
<?php
ob_start();
if ( $sxp_open ) :
	$sxp_key    = sxp_plan_key( $sxp_open );
	$sxp_plan   = sxp_plan_for( $sxp_open );
	$sxp_look   = sxp_subject_look( $sxp_open['subject'] );
	$sxp_limits = sxp_plan_limits();
	$sxp_errors = (array) $sxp_try['errors'];
	// What the boxes hold: what was just typed when the form came back, else the saved plan.
	$sxp_values = is_array( $sxp_try['values'] ) ? $sxp_try['values'] : array(
		'topic'   => $sxp_plan ? $sxp_plan['topic'] : '',
		'about'   => $sxp_plan ? $sxp_plan['about'] : '',
		'outline' => $sxp_plan ? implode( "\n", $sxp_plan['outline'] ) : '',
		'prep'    => $sxp_plan ? $sxp_plan['prep'] : '',
		'keep'    => $sxp_plan ? array_column( $sxp_plan['files'], 'id' ) : array(),
	);
	$sxp_files  = array();
	foreach ( $sxp_plan ? $sxp_plan['files'] : array() as $sxp_file ) {
		if ( in_array( (int) $sxp_file['id'], array_map( 'intval', (array) $sxp_values['keep'] ), true ) ) {
			$sxp_files[] = $sxp_file;
		}
	}
	$sxp_cross = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
	$sxp_err   = function ( $box ) use ( $sxp_errors ) {
		return '<small class="f-err"' . ( empty( $sxp_errors[ $box ] ) ? ' hidden' : ' role="alert"' ) . '>' . esc_html( (string) ( $sxp_errors[ $box ] ?? '' ) ) . '</small>';
	};
	$sxp_bad   = function ( $box ) use ( $sxp_errors ) {
		return empty( $sxp_errors[ $box ] ) ? '' : ' bad';
	};
	$sxp_ends  = array();
	foreach ( array_keys( sxp_plan_file_kinds() ) as $sxp_kind ) {
		$sxp_ends = array_merge( $sxp_ends, explode( '|', $sxp_kind ) );
	}
	?>
<div class="sheet-bg" id="team-bg"></div>
<div class="sheet team-sheet" id="plan-sheet" role="dialog" aria-modal="true" aria-labelledby="team-title"
  data-back="<?php echo esc_url( $sxp_here ); ?>" data-kinds="<?php echo esc_attr( implode( ',', $sxp_ends ) ); ?>" data-max="<?php echo (int) min( $sxp_limits['file'], wp_max_upload_size() ); ?>" data-most="<?php echo (int) $sxp_limits['files']; ?>"
  data-topic-line="<?php echo esc_attr( sxp_plan_words( 'topic' ) ); ?>" data-kind-line="<?php echo esc_attr( sxp_plan_words( 'kind' ) ); ?>" data-big-line="<?php echo esc_attr( sxp_plan_words( 'big' ) ); ?>" data-many-line="<?php echo esc_attr( sxp_plan_words( 'many' ) ); ?>">
  <a class="sheet-close" href="<?php echo esc_url( $sxp_here ); ?>" data-close aria-label="Close"><?php echo $sxp_cross; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- written above. ?></a>
  <div class="sheet-body">
    <div class="sheet-head"><div class="ic" style="background:<?php echo esc_attr( $sxp_look['grad'] ); ?>"><?php echo esc_html( $sxp_look['letter'] ); ?></div><div><h2 id="team-title">Class Plan</h2><p class="when"><?php echo esc_html( $sxp_open['title'] . ', ' . $sxp_open['start']->format( 'l j F, H:i' ) . ' to ' . $sxp_open['end']->format( 'H:i' ) ); ?></p></div></div>
      <form class="sheet-form" id="plan-form" method="post" enctype="multipart/form-data" action="<?php echo esc_url( add_query_arg( 'plan', $sxp_key, $sxp_here ) ); ?>" novalidate>
        <input type="hidden" name="sxp_plan" value="save"><input type="hidden" name="code" value="<?php echo esc_attr( sxp_plan_code( $sxp_me, $sxp_key ) ); ?>">
<?php if ( ! empty( $sxp_errors['form'] ) ) : ?>
        <small class="f-err" role="alert"><?php echo esc_html( $sxp_errors['form'] ); ?></small>
<?php endif; ?>
        <div class="field<?php echo $sxp_bad( 'topic' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- written above. ?>" data-f="topic"><label for="p-topic">Topic</label><input id="p-topic" name="topic" maxlength="<?php echo (int) $sxp_limits['topic']; ?>" value="<?php echo esc_attr( (string) $sxp_values['topic'] ); ?>"><?php echo $sxp_err( 'topic' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped above. ?></div>
        <div class="field<?php echo $sxp_bad( 'about' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>"><label for="p-about">About This Class</label><textarea id="p-about" name="about" rows="3" maxlength="<?php echo (int) $sxp_limits['about']; ?>"><?php echo esc_textarea( (string) $sxp_values['about'] ); ?></textarea><?php echo $sxp_err( 'about' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div>
        <div class="field<?php echo $sxp_bad( 'outline' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>"><label for="p-outline">In This Class</label><textarea id="p-outline" name="outline" rows="4"><?php echo esc_textarea( (string) $sxp_values['outline'] ); ?></textarea><p class="f-hint">One point on each line.</p><?php echo $sxp_err( 'outline' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div>
        <div class="field<?php echo $sxp_bad( 'prep' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>"><label for="p-prep">Before Class</label><textarea id="p-prep" name="prep" rows="2" maxlength="<?php echo (int) $sxp_limits['prep']; ?>"><?php echo esc_textarea( (string) $sxp_values['prep'] ); ?></textarea><p class="f-hint">What learners should do or bring.</p><?php echo $sxp_err( 'prep' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div>
        <div class="field" data-f="files"><label for="p-add">Materials</label><ul class="as-files" id="p-files"<?php echo $sxp_files ? '' : ' hidden'; ?>>
<?php foreach ( $sxp_files as $sxp_file ) : ?>
          <li><span><?php echo esc_html( $sxp_file['word'] ); ?></span><b><?php echo esc_html( $sxp_file['name'] ); ?></b><input type="hidden" name="keep[]" value="<?php echo (int) $sxp_file['id']; ?>"><button class="quiet warn" type="button" data-drop>Remove</button></li>
<?php endforeach; ?>
        </ul><input type="file" id="p-pick" name="materials[]" multiple hidden accept="<?php echo esc_attr( '.' . implode( ',.', $sxp_ends ) ); ?>"><button class="btn btn-ghost" type="button" id="p-add">Add Files</button><?php echo $sxp_err( 'files' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div>
        <div class="sheet-foot"><a class="btn btn-ghost" href="<?php echo esc_url( $sxp_here ); ?>" data-close>Close</a><button class="btn btn-blue" type="submit" id="p-save">Save Class Plan</button></div>
      </form>
  </div>
</div>
<noscript><style>#p-pick{display:block;margin-top:12px}#p-add,.as-files [data-drop]{display:none}</style></noscript>
	<?php
endif;
get_footer( 'dash', array( 'after' => ob_get_clean() ) );
