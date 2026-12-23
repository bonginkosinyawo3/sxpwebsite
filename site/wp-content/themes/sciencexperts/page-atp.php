<?php
/**
 * ATPs, at /atp/ (owner, 5 Dec: a Subject Advisor creates the ATPs, and a tutor views the ATP and requests
 * amendments; 23 Dec: "build these too - properly"). The annual teaching plan of one course at a time, week by
 * week. The mock: mock/templates/atp.html.
 *
 * The Subject Advisor of the course's subject and a director write the plan (Add A Week, Edit, Share With Tutors)
 * and answer what tutors ask. A tutor of the course reads it and asks for a change to a week. A VA reads the
 * shared plans. The address names the course (?course=) and the form that is open over the page (?week=<number> or
 * new, ?change=<a week's number>, ?ask=<a request's number>), so each opens without JavaScript and comes back,
 * with what was typed, when something in it was not right. The plugin decides and saves everything (inc/atp.php);
 * who gets this page is decided in inc/dash.php.
 */

defined( 'ABSPATH' ) || exit;

$sxp_me   = get_current_user_id();
$sxp_view = sxp_atp_view( $sxp_me, sxp_asked( 'course' ) );
$sxp_key  = $sxp_view['key'];
$sxp_plan = $sxp_view['plan'];
$sxp_try  = sxp_atp_try();
$sxp_to   = function ( $more = array() ) use ( $sxp_key ) {
	return sxp_atp_page_url( array( 'course' => $sxp_key ) + $more );
};
$sxp_here = '' !== $sxp_key ? $sxp_to() : sxp_atp_page_url();
$sxp_acts = $sxp_view['write'] || $sxp_view['ask'];

// The form open over the page: a week (to add or edit), a tutor's request, or the answer to one.
$sxp_open = '';
$sxp_week = null;
$sxp_ask  = null;
if ( $sxp_view['write'] && '' !== sxp_asked( 'week' ) ) {
	$sxp_week = 'new' === sxp_asked( 'week' ) ? null : sxp_atp_week( $sxp_plan, (int) sxp_asked( 'week' ) );
	$sxp_open = ( $sxp_week || 'new' === sxp_asked( 'week' ) ) ? 'week' : '';
} elseif ( $sxp_view['ask'] && '' !== sxp_asked( 'change' ) ) {
	$sxp_week = sxp_atp_week( $sxp_plan, (int) sxp_asked( 'change' ) );
	$sxp_open = $sxp_week ? 'ask' : '';
} elseif ( $sxp_view['write'] && '' !== sxp_asked( 'ask' ) ) {
	foreach ( $sxp_view['asks'] as $sxp_one ) {
		if ( (int) sxp_asked( 'ask' ) === $sxp_one['id'] && 'asked' === $sxp_one['state'] ) {
			$sxp_ask  = $sxp_one;
			$sxp_open = 'answer';
		}
	}
}

// The line after a save, and the one for a form that has no place of its own to say what went wrong.
$sxp_lines = array(
	'added'       => 'Week added.',
	'saved'       => 'Week saved.',
	'removed'     => 'Week removed.',
	'shared'      => 'The plan was shared. The course\'s tutors were emailed.',
	'shared-none' => 'The plan was shared. No tutor is on this course yet.',
	'asked'       => 'Your request was sent to the Subject Advisor.',
	'asked-us'    => 'Your request was sent to the directors.',
	'answered'    => 'Your answer was sent to the tutor.',
);
$sxp_said  = $sxp_lines[ sxp_asked( 'did' ) ] ?? '';
$sxp_errs  = (array) $sxp_try['errors'];
if ( '' === $sxp_open && $sxp_errs ) {
	$sxp_said = (string) reset( $sxp_errs );
}
$sxp_states = sxp_atp_ask_states();

get_header( 'dash' );
sxp_dash_topbar( 'ATPs', 'The annual teaching plan of each course, week by week.' );
?>
  <div id="atp"<?php echo '' !== $sxp_said ? ' data-said="' . esc_attr( $sxp_said ) . '"' : ''; ?>>
<?php if ( '' === $sxp_key ) : ?>
    <div class="card empty">No ATP has been shared for your course yet.</div>
<?php else : ?>
	<?php if ( count( $sxp_view['courses'] ) > 1 ) : ?>
    <form class="field pay-find" id="atp-pick" method="get" action="<?php echo esc_url( sxp_atp_page_url() ); ?>"><label for="atp-course">Course</label><select id="atp-course" name="course">
		<?php
		foreach ( $sxp_view['courses'] as $sxp_one => $sxp_title ) {
			echo '<option value="' . esc_attr( $sxp_one ) . '"' . selected( $sxp_one, $sxp_key, false ) . '>' . esc_html( $sxp_title ) . '</option>';
		}
		?>
    </select><noscript><button class="btn btn-ghost" type="submit">Show</button></noscript></form>
	<?php endif; ?>
    <div class="pl-tools atp-tools"><div><h2><?php echo esc_html( $sxp_view['title'] ); ?></h2><?php echo '' !== sxp_atp_says( $sxp_plan ) ? '<p class="atp-said">' . esc_html( sxp_atp_says( $sxp_plan ) ) . '</p>' : ''; ?></div>
	<?php if ( $sxp_view['write'] ) : ?>
      <div class="pl-acts">
		<?php if ( $sxp_plan && $sxp_view['weeks'] && ! $sxp_plan['shared'] ) : ?>
        <form method="post" action="<?php echo esc_url( $sxp_here ); ?>"><input type="hidden" name="sxp_atp" value="share"><input type="hidden" name="course" value="<?php echo esc_attr( $sxp_key ); ?>"><input type="hidden" name="code" value="<?php echo esc_attr( sxp_atp_code( 'share', $sxp_key ) ); ?>"><button class="btn btn-ghost" type="submit" id="atp-share">Share With Tutors</button></form>
		<?php endif; ?>
        <a class="btn btn-blue" href="<?php echo esc_url( $sxp_to( array( 'week' => 'new' ) ) ); ?>">Add A Week</a>
      </div>
	<?php endif; ?>
    </div>
	<?php
	if ( $sxp_view['now'] ) :
		$sxp_now = $sxp_view['now'];
		?>
    <section class="next atp-now"><div><h2><?php echo esc_html( $sxp_now['topic'] ); ?></h2><p><?php echo esc_html( 'This week, ' . sxp_atp_week_name( $sxp_now ) ); ?><br><?php echo esc_html( $sxp_now['covers'] ); ?><?php echo '' !== $sxp_now['assess'] ? '<br>' . esc_html( 'Assessment: ' . $sxp_now['assess'] ) : ''; ?></p></div></section>
	<?php endif; ?>
	<?php if ( $sxp_view['asks'] ) : ?>
    <section class="sec"><div class="sec-head"><h2><?php echo $sxp_view['ask'] ? 'Your Requests' : 'Changes Asked For'; ?></h2></div><ul class="card as-rows">
		<?php
		foreach ( $sxp_view['asks'] as $sxp_one ) :
			$sxp_about = sxp_atp_week( $sxp_plan, $sxp_one['week'] );
			$sxp_state = $sxp_states[ $sxp_one['state'] ];
			$sxp_reply = sxp_pay_name( $sxp_one['reply_by'] );
			?>
      <li class="as-row no-ic"><div><h3><?php echo esc_html( $sxp_about ? sxp_atp_week_name( $sxp_about ) . ', ' . $sxp_about['topic'] : 'A week no longer in the plan' ); ?></h3><p><?php echo esc_html( ( $sxp_view['ask'] ? 'You' : sxp_pay_name( $sxp_one['by'] ) ) . ' asked ' . sxp_demo_stamp( $sxp_one['at'] ) . ': ' . $sxp_one['text'] ); ?></p><?php echo 'asked' !== $sxp_one['state'] ? '<p>' . esc_html( ( '' !== $sxp_reply ? $sxp_reply : 'The Subject Advisor' ) . ' answered ' . sxp_demo_stamp( $sxp_one['reply_at'] ) . ': ' . $sxp_one['reply'] ) . '</p>' : ''; ?></div>
        <div class="act"><?php echo ( $sxp_view['write'] && 'asked' === $sxp_one['state'] ) ? '<a class="btn" href="' . esc_url( $sxp_to( array( 'ask' => (string) $sxp_one['id'] ) ) ) . '">Answer</a>' : '<span class="state ' . esc_attr( $sxp_state[0] ) . '">' . esc_html( $sxp_state[1] ) . '</span>'; ?></div></li>
		<?php endforeach; ?>
    </ul></section>
	<?php endif; ?>
	<?php
	$sxp_terms = array();
	foreach ( $sxp_view['weeks'] as $sxp_one ) {
		$sxp_terms[ $sxp_one['term'] ][] = $sxp_one;
	}
	foreach ( $sxp_terms as $sxp_term => $sxp_list ) :
		?>
    <section class="sec"><div class="sec-head"><h2><?php echo esc_html( 'Term ' . (int) $sxp_term ); ?></h2><span class="date"><?php echo esc_html( sxp_atp_day( $sxp_list[0]['from'] )->format( 'j F' ) . ' to ' . sxp_atp_day( $sxp_list[ count( $sxp_list ) - 1 ]['from'], 6 )->format( 'j F' ) ); ?></span></div><ul class="card as-rows">
		<?php foreach ( $sxp_list as $sxp_one ) : ?>
      <li class="as-row<?php echo $sxp_acts ? '' : ' atp-read'; ?>"><div class="ic n"><?php echo (int) $sxp_one['n']; ?></div><div><h3><?php echo esc_html( $sxp_one['topic'] ); ?></h3><p><?php echo esc_html( trim( 'Week of ' . sxp_atp_day( $sxp_one['from'] )->format( 'l j F' ) . '. ' . $sxp_one['covers'] ) ); ?></p><?php echo '' !== $sxp_one['assess'] ? '<p class="atp-as">' . esc_html( 'Assessment: ' . $sxp_one['assess'] ) . '</p>' : ''; ?></div>
			<?php if ( $sxp_view['write'] ) : ?>
        <div class="act"><a class="btn btn-ghost" href="<?php echo esc_url( $sxp_to( array( 'week' => (string) $sxp_one['id'] ) ) ); ?>">Edit</a></div>
			<?php elseif ( $sxp_view['ask'] ) : ?>
        <div class="act"><a class="btn btn-ghost" href="<?php echo esc_url( $sxp_to( array( 'change' => (string) $sxp_one['id'] ) ) ); ?>">Ask For A Change</a></div>
			<?php endif; ?>
      </li>
		<?php endforeach; ?>
    </ul></section>
	<?php endforeach; ?>
	<?php if ( ! $sxp_view['weeks'] ) : ?>
    <div class="card empty"><?php echo $sxp_view['write'] ? 'No weeks yet. Choose Add A Week to start the plan.' : 'No ATP has been shared for this course yet.'; ?></div>
	<?php endif; ?>
<?php endif; ?>
  </div>
<noscript><div class="toast show" role="status"<?php echo '' !== $sxp_said ? '' : ' hidden'; ?>><?php echo esc_html( $sxp_said ); ?></div></noscript>
<?php
ob_start();
if ( '' !== $sxp_open ) :
	$sxp_cross  = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
	$sxp_limits = sxp_atp_limits();
	$sxp_mine   = $sxp_try['form'] === $sxp_open ? $sxp_errs : array();
	$sxp_typed  = $sxp_try['form'] === $sxp_open ? (array) $sxp_try['values'] : array();
	$sxp_err    = function ( $box ) use ( $sxp_mine ) {
		return '<small class="f-err"' . ( empty( $sxp_mine[ $box ] ) ? ' hidden' : ' role="alert"' ) . '>' . esc_html( (string) ( $sxp_mine[ $box ] ?? '' ) ) . '</small>';
	};
	$sxp_bad    = function ( $box ) use ( $sxp_mine ) {
		return empty( $sxp_mine[ $box ] ) ? '' : ' bad';
	};
	// A line about the whole form, or about a box that has no line of its own.
	$sxp_whole  = (string) ( $sxp_mine['form'] ?? ( $sxp_mine['covers'] ?? ( $sxp_mine['assess'] ?? '' ) ) );
	$sxp_close  = '<a class="btn btn-ghost" href="' . esc_url( $sxp_here ) . '" data-close>Close</a>';
	// phpcs:disable WordPress.Security.EscapeOutput.OutputNotEscaped -- each piece is escaped where it is put together.
	?>
<div class="sheet-bg" id="team-bg"></div>
<div class="sheet team-sheet" id="atp-sheet" role="dialog" aria-modal="true" aria-labelledby="team-title" data-back="<?php echo esc_url( $sxp_here ); ?>">
  <a class="sheet-close" href="<?php echo esc_url( $sxp_here ); ?>" data-close aria-label="Close"><?php echo $sxp_cross; ?></a>
  <div class="sheet-body">
	<?php
	if ( 'week' === $sxp_open ) :
		$sxp_last = $sxp_view['weeks'] ? $sxp_view['weeks'][ count( $sxp_view['weeks'] ) - 1 ] : null;
		$sxp_vals = $sxp_typed + ( $sxp_week ? $sxp_week : array(
			'term'   => $sxp_last ? $sxp_last['term'] : 1,
			'from'   => $sxp_last ? sxp_atp_day( $sxp_last['from'], 7 )->format( 'Y-m-d' ) : '',
			'topic'  => '',
			'covers' => '',
			'assess' => '',
		) );
		$sxp_id   = $sxp_week ? (int) $sxp_week['id'] : 0;
		$sxp_at   = $sxp_to( array( 'week' => $sxp_week ? (string) $sxp_id : 'new' ) );
		$sxp_sure = $sxp_week && '1' === sxp_asked( 'sure' );
		?>
    <div class="sheet-head"><div><h2 id="team-title"><?php echo $sxp_week ? 'Edit Week' : 'Add A Week'; ?></h2><p class="when"><?php echo esc_html( $sxp_view['title'] . ( $sxp_week ? ', ' . sxp_atp_week_name( $sxp_week ) : '' ) ); ?></p></div></div>
    <form class="sheet-form" id="atp-form" method="post" action="<?php echo esc_url( $sxp_at ); ?>" novalidate>
      <input type="hidden" name="sxp_atp" value="week"><input type="hidden" name="course" value="<?php echo esc_attr( $sxp_key ); ?>"><input type="hidden" name="id" value="<?php echo (int) $sxp_id; ?>"><input type="hidden" name="code" value="<?php echo esc_attr( sxp_atp_code( 'week', $sxp_key, $sxp_id ) ); ?>">
		<?php if ( '' !== $sxp_whole ) : ?>
      <small class="f-err" role="alert"><?php echo esc_html( $sxp_whole ); ?></small>
		<?php endif; ?>
      <div class="field"><label for="w-term">Term</label><select id="w-term" name="term"><?php
		foreach ( array( 1, 2, 3, 4 ) as $sxp_one ) {
			echo '<option' . selected( $sxp_one, (int) $sxp_vals['term'], false ) . '>' . (int) $sxp_one . '</option>';
		}
		?></select></div>
      <div class="field<?php echo $sxp_bad( 'from' ); ?>" data-f="from"><label for="w-from">Week Starts</label><input id="w-from" name="from" type="date" value="<?php echo esc_attr( (string) $sxp_vals['from'] ); ?>"><?php echo $sxp_err( 'from' ); ?><p class="f-hint">Any day of the week. The plan keeps its Monday.</p></div>
      <div class="field<?php echo $sxp_bad( 'topic' ); ?>" data-f="topic"><label for="w-topic">Topic</label><input id="w-topic" name="topic" maxlength="<?php echo (int) $sxp_limits['topic']; ?>" value="<?php echo esc_attr( (string) $sxp_vals['topic'] ); ?>"><?php echo $sxp_err( 'topic' ); ?></div>
      <div class="field"><label for="w-covers">What Is Covered</label><textarea id="w-covers" name="covers" rows="3" maxlength="<?php echo (int) $sxp_limits['covers']; ?>"><?php echo esc_textarea( (string) $sxp_vals['covers'] ); ?></textarea></div>
      <div class="field"><label for="w-assess">Assessment</label><input id="w-assess" name="assess" maxlength="<?php echo (int) $sxp_limits['assess']; ?>" value="<?php echo esc_attr( (string) $sxp_vals['assess'] ); ?>"><p class="f-hint">Leave it empty when the week has none.</p></div>
      <div class="sheet-foot"><?php
		if ( $sxp_week ) {
			echo '<button class="quiet warn" type="submit" id="w-drop" form="' . ( $sxp_sure ? 'atp-drop' : 'atp-sure' ) . '">' . ( $sxp_sure ? 'Remove It For Good' : 'Remove Week' ) . '</button>';
		}
		echo $sxp_close;
		?><button class="btn btn-blue" type="submit" id="atp-save" data-busy="Saving">Save Week</button></div>
    </form>
		<?php if ( $sxp_week ) : ?>
    <form id="atp-sure" method="get" action="<?php echo esc_url( sxp_atp_page_url() ); ?>" hidden><input type="hidden" name="course" value="<?php echo esc_attr( $sxp_key ); ?>"><input type="hidden" name="week" value="<?php echo (int) $sxp_id; ?>"><input type="hidden" name="sure" value="1"></form>
    <form id="atp-drop" method="post" action="<?php echo esc_url( $sxp_at ); ?>" hidden><input type="hidden" name="sxp_atp" value="remove"><input type="hidden" name="course" value="<?php echo esc_attr( $sxp_key ); ?>"><input type="hidden" name="id" value="<?php echo (int) $sxp_id; ?>"><input type="hidden" name="code" value="<?php echo esc_attr( sxp_atp_code( 'remove', $sxp_key, $sxp_id ) ); ?>"></form>
		<?php endif; ?>
	<?php elseif ( 'ask' === $sxp_open ) : ?>
    <div class="sheet-head"><div><h2 id="team-title">Ask For A Change</h2><p class="when"><?php echo esc_html( sxp_atp_week_name( $sxp_week ) . ', ' . $sxp_week['topic'] ); ?></p></div></div>
    <form class="sheet-form" id="atp-form" method="post" action="<?php echo esc_url( $sxp_to( array( 'change' => (string) $sxp_week['id'] ) ) ); ?>" novalidate>
      <input type="hidden" name="sxp_atp" value="ask"><input type="hidden" name="course" value="<?php echo esc_attr( $sxp_key ); ?>"><input type="hidden" name="id" value="<?php echo (int) $sxp_week['id']; ?>"><input type="hidden" name="code" value="<?php echo esc_attr( sxp_atp_code( 'ask', $sxp_key, $sxp_week['id'] ) ); ?>">
		<?php if ( '' !== $sxp_whole ) : ?>
      <small class="f-err" role="alert"><?php echo esc_html( $sxp_whole ); ?></small>
		<?php endif; ?>
      <div class="field<?php echo $sxp_bad( 'text' ); ?>" data-f="text"><label for="c-text">What Should Change, And Why</label><textarea id="c-text" name="text" rows="5" maxlength="<?php echo (int) $sxp_limits['text']; ?>"><?php echo esc_textarea( (string) ( $sxp_typed['text'] ?? '' ) ); ?></textarea><?php echo $sxp_err( 'text' ); ?><p class="f-hint"><?php echo esc_html( 'It goes to ' . $sxp_view['to'] . ', who ' . ( 'the directors' === $sxp_view['to'] ? 'answer' : 'answers' ) . ' here and by email.' ); ?></p></div>
      <div class="sheet-foot"><?php echo $sxp_close; ?><button class="btn btn-blue" type="submit" id="atp-save" data-busy="Sending">Send Request</button></div>
    </form>
	<?php else : ?>
		<?php $sxp_about = sxp_atp_week( $sxp_plan, $sxp_ask['week'] ); ?>
    <div class="sheet-head"><div><h2 id="team-title">Answer The Request</h2><p class="when"><?php echo esc_html( sxp_pay_name( $sxp_ask['by'] ) . ', ' . ( $sxp_about ? sxp_atp_week_name( $sxp_about ) : 'a week no longer in the plan' ) ); ?></p></div></div>
    <dl class="pl-facts"><div><dt>Asked</dt><dd><?php echo esc_html( $sxp_ask['text'] ); ?></dd></div></dl>
    <form class="sheet-form" id="atp-form" method="post" action="<?php echo esc_url( $sxp_to( array( 'ask' => (string) $sxp_ask['id'] ) ) ); ?>" novalidate>
      <input type="hidden" name="sxp_atp" value="answer"><input type="hidden" name="course" value="<?php echo esc_attr( $sxp_key ); ?>"><input type="hidden" name="id" value="<?php echo (int) $sxp_ask['id']; ?>"><input type="hidden" name="code" value="<?php echo esc_attr( sxp_atp_code( 'answer', $sxp_key, $sxp_ask['id'] ) ); ?>">
		<?php if ( '' !== $sxp_whole ) : ?>
      <small class="f-err" role="alert"><?php echo esc_html( $sxp_whole ); ?></small>
		<?php endif; ?>
      <div class="field<?php echo $sxp_bad( 'what' ); ?>" data-f="what"><label>Your Answer</label><div class="as-ans"><label><input type="radio" name="what" value="changed"<?php checked( 'changed', (string) ( $sxp_typed['what'] ?? '' ) ); ?>>I Changed The Plan</label><label><input type="radio" name="what" value="kept"<?php checked( 'kept', (string) ( $sxp_typed['what'] ?? '' ) ); ?>>The Plan Stays As It Is</label></div><?php echo $sxp_err( 'what' ); ?><p class="f-hint">To change the plan, close this, edit the week, then answer.</p></div>
      <div class="field<?php echo $sxp_bad( 'reply' ); ?>" data-f="reply"><label for="a-reply">Reply To The Tutor</label><textarea id="a-reply" name="reply" rows="4" maxlength="<?php echo (int) $sxp_limits['text']; ?>"><?php echo esc_textarea( (string) ( $sxp_typed['reply'] ?? '' ) ); ?></textarea><?php echo $sxp_err( 'reply' ); ?></div>
      <div class="sheet-foot"><?php echo $sxp_close; ?><button class="btn btn-blue" type="submit" id="atp-save" data-busy="Sending">Send Answer</button></div>
    </form>
	<?php endif; ?>
  </div>
</div>
	<?php
	// phpcs:enable
endif;
get_footer( 'dash', array( 'after' => ob_get_clean() ) );
