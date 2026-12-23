<?php
/**
 * One quiz or one assignment, at /assessment/?id=…: the page where it is done. A course step is only its
 * preview (dash-course.php) and leads here; so does its row on Assessments, which adds from=assessments so that
 * Back goes there. The mock: mock/templates/assessment.html.
 *
 * A quiz: its questions, each with one answer to pick, then Submit Quiz. Tutor LMS marks it at once, and the page
 * then shows the mark and, for each question, the learner's answer, the correct one and the tutor's line about it.
 * An assignment: what to do, when it is due, the question paper, and the learner's files: photos of each page, a
 * PDF or a Word document. Once it is marked, the mark and the tutor's feedback come first.
 * A parent sees their learner's quiz or assignment the same way, and cannot do or hand in anything.
 *
 * What is sent is checked and saved by the plugin (inc/assess-do.php) before the page is drawn. The forms work
 * with JavaScript off; assets/js/assessment.js checks a quiz before it is sent, and for an assignment keeps the
 * list of files chosen, makes big photos smaller before they are sent and shows how far the sending is.
 * Who gets this page is settled in inc/dash.php before it is drawn.
 */

defined( 'ABSPATH' ) || exit;

$sxp_as = function_exists( 'sxp_assess_view' ) ? sxp_assess_view( (int) sxp_asked( 'id' ), sxp_dash_learner_id() ) : null;
if ( ! $sxp_as ) {
	wp_safe_redirect( sxp_url( 'assessments' ) );
	exit;
}
$sxp_state  = sxp_assess_state();
$sxp_parent = sxp_dash_is_parent();
$sxp_first  = sxp_dash_child_first();
$sxp_quiz   = 'quiz' === $sxp_as['kind'];
// Back goes to where this page was opened from: the Assessments page, or the step in the course.
$sxp_from   = 'assessments' === sxp_asked( 'from' ) ? 'assessments' : '';
$sxp_back   = $sxp_from ? sxp_url( 'assessments' ) : $sxp_as['step'];
$sxp_back_w = $sxp_from ? 'Back To Assessments' : 'Back To Course';
$sxp_tick   = '<svg class="tick" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
$sxp_about  = '' !== $sxp_as['about'] ? '<div class="prose">' . $sxp_as['about'] . '</div>' : '';
$sxp_form   = false; // true once the page has something to send
// A quiz the tutor gave more tries: what the learner is told, and whether this visit is another try (Try Again).
$sxp_tries  = ( $sxp_quiz && ! $sxp_parent && $sxp_as['sent'] ) ? (array) ( $sxp_as['tries'] ?? array() ) : array();
$sxp_again  = ! empty( $sxp_tries['again'] ) && '1' === sxp_asked( 'again' );
$sxp_here   = sxp_assess_url( $sxp_as['id'], $sxp_from );

get_header( 'dash' );
?>
  <a class="back-link" id="as-back" href="<?php echo esc_url( $sxp_back ); ?>"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg><?php echo esc_html( $sxp_back_w ); ?></a>
<?php sxp_dash_topbar( $sxp_as['title'], trim( $sxp_as['course'] . ', ' . $sxp_as['topic'], ', ' ) ); ?>
  <div class="narrow">
    <div class="as-list" id="as-box">
<?php
// phpcs:disable WordPress.Security.EscapeOutput.OutputNotEscaped -- $sxp_about is the tutor's own text, made ready by the plugin's sxp_lesson_text(); $sxp_tick is written above; every other part is escaped where it is printed.
if ( $sxp_quiz ) :
	$sxp_n = count( $sxp_as['questions'] );
	if ( $sxp_as['sent'] && ! $sxp_again ) :
		// Handed in: the mark, then each question with the learner's answer and the correct one.
		$sxp_tries_line = sxp_assess_tries_line( $sxp_tries );
		?>
      <div class="card as-card as-result"><div><h2><?php echo esc_html( '' !== $sxp_as['mark'] ? sxp_assess_got( $sxp_as['mark'], true ) : 'Submitted' ); ?></h2><p class="m"><?php echo esc_html( 'Submitted ' . sxp_assess_stamp( $sxp_as['sent'] ) . '.' . ( '' !== $sxp_tries_line ? ' ' . $sxp_tries_line : '' ) ); ?></p></div><?php if ( ! empty( $sxp_tries['again'] ) ) : ?><div class="as-acts"><a class="btn btn-ghost" id="as-again" href="<?php echo esc_url( add_query_arg( 'again', '1', $sxp_here ) ); ?>">Try Again</a><a class="btn" href="<?php echo esc_url( $sxp_back ); ?>"><?php echo esc_html( $sxp_back_w ); ?></a></div><?php else : ?><a class="btn" href="<?php echo esc_url( $sxp_back ); ?>"><?php echo esc_html( $sxp_back_w ); ?></a><?php endif; ?></div>
		<?php
		foreach ( $sxp_as['questions'] as $sxp_at => $sxp_q ) :
			$sxp_mine = (int) ( $sxp_as['picks'][ $sxp_q['id'] ] ?? 0 );
			?>
      <div class="card as-card as-q"><p class="q-t"><span class="q-n"><?php echo (int) $sxp_at + 1; ?></span><?php echo esc_html( $sxp_q['text'] ); ?></p><?php echo '' !== $sxp_q['more'] ? '<div class="prose q-more">' . $sxp_q['more'] . '</div>' : ''; ?><div class="as-ans">
			<?php
			foreach ( $sxp_q['options'] as $sxp_o ) :
				$sxp_is_mine = $sxp_o['id'] === $sxp_mine;
				$sxp_class   = $sxp_o['right'] ? ' right' : ( $sxp_is_mine ? ' wrong' : '' );
				$sxp_small   = $sxp_is_mine ? sxp_assess_whose() . ' answer' : ( $sxp_o['right'] ? 'Correct answer' : '' );
				?>
        <div class="row<?php echo esc_attr( $sxp_class ); ?>"><span class="mark"><?php echo $sxp_o['right'] ? $sxp_tick : ''; ?></span><?php echo esc_html( $sxp_o['text'] ); ?><?php echo '' !== $sxp_small ? '<small>' . esc_html( $sxp_small ) . '</small>' : ''; ?></div>
			<?php endforeach; ?>
      </div><?php echo '' !== $sxp_q['why'] ? '<p class="why">' . sxp_assess_inline( $sxp_q['why'] ) . '</p>' : ''; ?></div>
		<?php endforeach; ?>
	<?php elseif ( $sxp_parent ) : ?>
      <div class="card as-card"><?php echo $sxp_about; ?><p class="m"><?php echo esc_html( sxp_assess_questions( $sxp_n ) . '. ' . $sxp_first . ' has not started this quiz yet.' ); ?></p></div>
		<?php
	else :
		$sxp_form = true;
		?>
      <div class="card as-card"><?php echo $sxp_about; ?><p class="m"><?php echo esc_html( sxp_assess_questions( $sxp_n ) . '. Your mark shows as soon as you submit.' . ( $sxp_again ? ' This is try ' . ( (int) $sxp_tries['done'] + 1 ) . ( (int) $sxp_tries['allowed'] ? ' of ' . (int) $sxp_tries['allowed'] : '' ) . '.' : '' ) ); ?></p></div>
		<?php
		foreach ( $sxp_as['questions'] as $sxp_at => $sxp_q ) :
			$sxp_mine = (int) ( $sxp_state['picks'][ $sxp_q['id'] ] ?? 0 );
			?>
      <div class="card as-card as-q<?php echo $sxp_state['open'] === $sxp_at ? ' miss' : ''; ?>" id="q<?php echo (int) $sxp_at; ?>" role="group" aria-labelledby="q<?php echo (int) $sxp_at; ?>-t"><p class="q-t" id="q<?php echo (int) $sxp_at; ?>-t"><span class="q-n"><?php echo (int) $sxp_at + 1; ?></span><?php echo esc_html( $sxp_q['text'] ); ?></p><?php echo '' !== $sxp_q['more'] ? '<div class="prose q-more">' . $sxp_q['more'] . '</div>' : ''; ?><div class="as-ans">
			<?php foreach ( $sxp_q['options'] as $sxp_o ) : ?>
        <label><input type="radio" name="sxp_q[<?php echo (int) $sxp_q['id']; ?>]" value="<?php echo (int) $sxp_o['id']; ?>" form="as-form"<?php checked( $sxp_o['id'], $sxp_mine ); ?>><?php echo esc_html( $sxp_o['text'] ); ?></label>
			<?php endforeach; ?>
      </div></div>
		<?php endforeach; ?>
      <div class="as-foot"><p class="say" id="as-say" role="status"><?php echo esc_html( $sxp_state['error'] ); ?></p><button class="btn" type="submit" form="as-form" id="as-submit">Submit Quiz</button></div>
		<?php
	endif;
else :
	// An assignment. Marked: the mark comes first, then what the tutor wrote.
	$sxp_marked = $sxp_as['sent'] && '' !== $sxp_as['mark'];
	$sxp_due    = $sxp_as['due'] ? ( $sxp_marked ? 'It was due ' : 'Due ' ) . preg_replace( '/^on /', '', sxp_assess_stamp( $sxp_as['due'] ) ) . '.' : '';
	$sxp_facts  = trim( $sxp_due . ' ' . sxp_assess_marks( $sxp_as['marks'] ) );
	if ( $sxp_marked ) :
		?>
      <div class="card as-card as-result"><div><h2><?php echo esc_html( sxp_assess_got( $sxp_as['mark'], true ) ); ?></h2><?php echo $sxp_as['marked'] ? '<p class="m">' . esc_html( 'Marked ' . sxp_assess_stamp( $sxp_as['marked'] ) . '.' ) . '</p>' : ''; ?></div><a class="btn" href="<?php echo esc_url( $sxp_back ); ?>"><?php echo esc_html( $sxp_back_w ); ?></a></div>
		<?php if ( '' !== $sxp_as['feedback'] ) : ?>
      <div class="card as-card"><h2><?php echo esc_html( 'Feedback From ' . sxp_assess_whose() . ' Tutor' ); ?></h2><div class="prose fb"><?php echo $sxp_as['feedback']; // the tutor's own words, cleaned by the plugin's sxp_assignment_work(). ?></div></div>
		<?php endif; ?>
		<?php
		// The script as the tutor marked it, when one was returned with the mark (the plugin's inc/marking.php).
		$sxp_back_files = function_exists( 'sxp_marking_returned_files' ) ? sxp_marking_returned_files( (int) sxp_asked( 'id' ), sxp_dash_learner_id() ) : array();
		if ( $sxp_back_files ) :
			?>
      <div class="card as-card"><h2><?php echo esc_html( sxp_assess_whose() . ' Marked Script' ); ?></h2><p class="m"><?php echo esc_html( 'As ' . sxp_dash_whose( 'your', "{first}'s" ) . ' tutor marked it.' ); ?></p><?php sxp_assess_files( $sxp_back_files ); ?></div>
		<?php endif; ?>
	<?php endif; ?>
	<?php if ( '' !== $sxp_about || '' !== $sxp_facts || $sxp_as['paper'] ) : // an assignment with nothing set yet has no such card. ?>
      <div class="card as-card"><?php echo $sxp_about; ?><?php echo '' !== $sxp_facts ? '<p class="m">' . esc_html( $sxp_facts ) . '</p>' : ''; ?>
		<?php if ( $sxp_as['paper'] ) : ?>
        <ul class="resources">
			<?php foreach ( $sxp_as['paper'] as $sxp_file ) : ?>
          <?php echo sxp_dash_file( $sxp_file ) . "\n"; // sxp_dash_file() escapes what it gives. ?>
			<?php endforeach; ?>
        </ul>
		<?php endif; ?>
      </div>
	<?php endif; ?>
      <div class="card as-card"><h2><?php echo esc_html( sxp_dash_whose( 'Your Work', "{first}'s Work" ) ); ?></h2>
	<?php if ( $sxp_marked ) : ?>
        <p class="m"><?php echo esc_html( 'Submitted ' . sxp_assess_stamp( $sxp_as['sent'] ) . '.' ); ?></p><?php sxp_assess_files( $sxp_as['files'] ); ?>
	<?php elseif ( $sxp_as['sent'] ) : ?>
        <p class="m"><?php echo esc_html( 'Submitted ' . sxp_assess_stamp( $sxp_as['sent'] ) . '. ' . sxp_assess_whose() . ' tutor will mark it and return it here.' ); ?></p><?php sxp_assess_files( $sxp_as['files'] ); ?>
	<?php elseif ( $sxp_parent ) : ?>
        <p class="m"><?php echo esc_html( $sxp_first . ' has not handed it in yet.' ); ?></p>
		<?php
	else :
		$sxp_form = true;
		?>
        <p class="m">Add clear photos of each page, or one PDF or Word document.</p>
        <input type="file" id="as-pick" name="sxp_work[]" accept="image/*,.pdf,.docx" multiple form="as-form" data-max="<?php echo (int) sxp_work_max_files(); ?>" hidden>
        <p class="say" id="as-say" role="status"><?php echo esc_html( $sxp_state['error'] ); ?></p>
        <div class="as-work-foot"><button class="btn btn-ghost" type="button" id="as-add">Add Files</button><button class="btn" type="submit" form="as-form" id="as-submit">Submit Assignment</button></div>
        <noscript><style>#as-add{display:none}#as-pick{display:block;box-sizing:border-box;width:100%;margin-top:18px;font:inherit;font-size:16px}</style></noscript>
	<?php endif; ?>
      </div>
	<?php
endif;
// phpcs:enable
?>
    </div>
<?php if ( $sxp_form ) : ?>
    <form id="as-form" method="post" action="<?php echo esc_url( $sxp_again ? add_query_arg( 'again', '1', $sxp_here ) : $sxp_here ); ?>"<?php echo $sxp_quiz ? '' : ' enctype="multipart/form-data"'; ?> hidden><?php wp_nonce_field( 'sxp_assess_' . $sxp_as['id'] . '_' . get_current_user_id(), 'sxp_assess_nonce', false ); ?></form>
<?php endif; ?>
  </div>
<?php if ( '' !== $sxp_state['said'] && $sxp_as['sent'] ) : ?>
<div class="toast show" id="toast" role="status"><?php echo esc_html( $sxp_state['said'] ); ?></div>
<?php endif; ?>
<?php
get_footer( 'dash' );
