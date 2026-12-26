<?php
/**
 * The course page: one lesson, with the course's topics beside it. Shown at the lesson's own address in
 * Tutor LMS, to a learner enrolled in the course (see inc/dash.php for who gets this page).
 * The look (owner, 26 Dec): the lesson is one calm column and the topic list sits back. On a laptop the button in
 * the list's top corner folds the list away and brings it back; on a phone the list is a drawer that the Topics
 * button slides in from the right, and the bottom bar steps aside. All Topics leads back to the course's topics.
 * The mock: mock/course.html. There one page holds the whole course and changes the step in place; here
 * every step has an address of its own, so the topic list, Previous and Next are links.
 *
 * A lesson shows what the tutor gave it in Tutor LMS, in this order: the recording, the text, the files.
 * A lesson that is only one file shows that file on the page, in the file viewer, as the mock's file step does.
 * A quiz or an assignment is only previewed here, as in the mock: what it is, where the learner is with it, and a
 * button to its own page (page-assessment.php), where it is done. A quiz that page cannot show keeps Tutor LMS's
 * own page (inc/dash.php). Under a recording the page says when the course's next live lesson is, with its Join
 * button (inc/live.php), as the mock does.
 * A parent sees their learner's course page the same way, without Mark As Complete, Completed or Join.
 * The team sees a course of theirs as its learners do, with no progress, no Mark As Complete and no Join, and with
 * the ways into Tutor LMS (owner, 18 Dec): Add Step in the topic list and Edit Step under the step. Both open the
 * course's Curriculum in Tutor LMS's course builder, which has no address for one step (the plugin's inc/portal.php).
 * A quiz or an assignment is only described for them, as in the mock's tutor view.
 * The team sees every step, the ones hidden from learners too (owner, 9 Dec): a hidden step is grey in the topic
 * list and says so under its name. Whoever may change the course (its tutor, an administrator) has the eye beside
 * each step and in the corner of the step's page: it hides the step from learners and parents, or shows it again.
 * The eyes are the buttons of one small form the plugin answers (its inc/portal.php); assets/js/dash.js sends it
 * in the background so the page stays where it is.
 */

defined( 'ABSPATH' ) || exit;

$sxp_lesson = get_queried_object();
$sxp_view   = sxp_course_view( sxp_step_course_id( $sxp_lesson->ID ), sxp_dash_learner_id() );
$sxp_steps  = $sxp_view['steps'];
$sxp_cur    = 0;
foreach ( $sxp_steps as $sxp_at => $sxp_step ) {
	if ( $sxp_step['id'] === (int) $sxp_lesson->ID ) {
		$sxp_cur = $sxp_at;
	}
}
$sxp_team = sxp_dash_is_team();
$sxp_edit = $sxp_team ? sxp_team_edit_url( $sxp_view['id'], 'curriculum' ) : '';
if ( $sxp_team ) {
	// The team has no progress of their own: nothing is ticked.
	foreach ( $sxp_steps as $sxp_at => $sxp_step ) {
		$sxp_steps[ $sxp_at ]['done'] = false;
	}
}
$sxp_now   = $sxp_steps[ $sxp_cur ];
$sxp_total = count( $sxp_steps );
// The eye, for whoever may change the course; what was just done with it comes back as a word in the address.
$sxp_eyes  = $sxp_team && function_exists( 'sxp_eye_may' ) && sxp_eye_may( get_current_user_id(), $sxp_view['id'] );
$sxp_hid   = count( array_filter( array_column( $sxp_steps, 'hidden' ) ) );
$sxp_said  = ( $sxp_eyes && function_exists( 'sxp_eye_said' ) ) ? sxp_eye_said( sxp_asked( 'did' ) ) : '';
$sxp_eye   = function ( $step, $class ) {
	$open = '<svg class="eye-ic" viewBox="0 0 24 24"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/></svg>';
	return '<button class="' . esc_attr( $class ) . '" type="submit" form="eye-form" name="sxp_eye" value="' . esc_attr( ( $step['hidden'] ? 'show:' : 'hide:' ) . (int) $step['id'] ) . '" aria-pressed="' . ( $step['hidden'] ? 'true' : 'false' ) . '" aria-label="' . esc_attr( 'Hide ' . $step['title'] . ' from learners' ) . '" title="' . ( $step['hidden'] ? 'Hidden from learners. Show it again.' : 'Hide from learners' ) . '">' . ( $step['hidden'] ? sxp_dash_eye_off() : $open ) . '</button>';
};
// A quiz or an assignment: the step is its preview. What it asks comes first, as a lesson's text does.
$sxp_as    = ( 'lesson' !== $sxp_now['kind'] && function_exists( 'sxp_assess_view' ) ) ? sxp_assess_view( $sxp_lesson->ID, sxp_dash_learner_id() ) : null;
$sxp_video = $sxp_as ? null : sxp_lesson_video( $sxp_lesson->ID );
$sxp_files = $sxp_as ? array() : sxp_lesson_files( $sxp_lesson->ID );
$sxp_text  = $sxp_as ? $sxp_as['about'] : sxp_lesson_text( $sxp_lesson );
$sxp_doc   = $sxp_as ? '' : sxp_dash_doc( $sxp_now, $sxp_files );
// Which live lesson this lesson is the recording of, and, for someone who may change the course, the live lessons
// to choose from (owner, 22 Dec: close the gaps; the plugin's inc/recordings.php).
$sxp_rec      = ( $sxp_video && function_exists( 'sxp_recording_of' ) ) ? sxp_recording_of( $sxp_lesson->ID ) : null;
$sxp_rec_list = ( $sxp_video && $sxp_eyes && function_exists( 'sxp_recording_choices' ) ) ? sxp_recording_choices( $sxp_view['id'], $sxp_lesson->ID ) : array();
$sxp_where = $sxp_as ? ( 'quiz' === $sxp_as['kind'] ? 'Quiz' : 'Assignment' ) . ' in ' . $sxp_now['topic'] : 'Lesson ' . $sxp_now['n'] . ' in ' . $sxp_now['topic'];
$sxp_live  = $sxp_video ? sxp_live_next_in( (string) get_post_meta( $sxp_view['id'], '_sxp_course_key', true ) ) : null;

// The small sign beside each step in the topic list says what kind of step it is. A blue tick takes its place once the step is done.
$sxp_tick  = '<svg class="tick" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
$sxp_signs = array(
	'video'      => '<svg class="kind" viewBox="0 0 24 24"><path d="M8.5 6v12l9.5-6z"/></svg>',
	'text'       => '<svg class="kind" viewBox="0 0 24 24"><path d="M5 7h14M5 12h14M5 17h9"/></svg>',
	'file'       => '<svg class="kind" viewBox="0 0 24 24"><path d="M7 3.5h7l4 4V20.5H7z"/><path d="M14 3.5v4h4"/></svg>',
	'quiz'       => '<svg class="kind" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M9.7 9.7a2.4 2.4 0 114 1.8c-.9.7-1.7 1.1-1.7 2.2M12 16.6v.1"/></svg>',
	'assignment' => '<svg class="kind" viewBox="0 0 24 24"><path d="M4.5 19.5l1-4L16.7 4.3a2 2 0 012.9 2.9L8.5 18.5l-4 1z"/></svg>',
);
$sxp_full  = '<svg viewBox="0 0 24 24"><path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"/></svg><span>Full Screen</span>';

// The steps by topic, in the tutor's order. A topic with no step to show is left out.
$sxp_topics = array();
foreach ( $sxp_steps as $sxp_at => $sxp_step ) {
	$sxp_topics[ $sxp_step['topic_id'] ]['name']             = $sxp_step['topic'];
	$sxp_topics[ $sxp_step['topic_id'] ]['steps'][ $sxp_at ] = $sxp_step;
}

// The course's colour and letter at the head of the topic list, and the way back to its topics (owner, 26 Dec).
$sxp_ckey = (string) get_post_meta( $sxp_view['id'], '_sxp_course_key', true );
$sxp_look = sxp_subject_look( function_exists( 'sxp_courses_expected' ) && isset( sxp_courses_expected()[ $sxp_ckey ] ) ? sxp_courses_expected()[ $sxp_ckey ]['subject'] : '' );
$sxp_back = '' !== $sxp_ckey ? sxp_dash_topics_url( $sxp_ckey ) : sxp_url( 'courses' );

get_header( 'dash', array( 'course' => true ) );
?>
<aside class="rail" id="topics" aria-label="Topics">
  <div class="rail-top"><a class="back" href="<?php echo esc_url( $sxp_back ); ?>"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>All Topics</a><button class="menu-btn" type="button" id="menu-btn" aria-label="Open the dashboard menu" title="Menu"><svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button><button class="menu-btn rail-btn" type="button" id="rail-btn" aria-expanded="true" aria-controls="topic-list" aria-label="Hide the topic list" title="Hide Topics"><svg viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M9.5 4.5v15"/><path class="arrow" d="M15.5 9.5L13 12l2.5 2.5"/></svg></button></div>
  <div class="rail-head"><span class="sq" style="background:<?php echo esc_attr( $sxp_look['grad'] ); ?>"><?php echo esc_html( $sxp_look['letter'] ); ?></span><h1 class="ctitle"><?php echo esc_html( $sxp_view['title'] ); ?></h1><button class="rail-x" type="button" id="rail-x" aria-label="Close the topic list"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
  <div id="topic-list">
<?php if ( $sxp_team ) : ?>
    <div class="prog team"><span><?php echo esc_html( $sxp_total . ( 1 === $sxp_total ? ' lesson. ' : ' lessons. ' ) . ( $sxp_hid ? $sxp_hid . ' hidden from learners.' : 'None hidden.' ) ); ?></span><?php echo '' !== $sxp_edit ? '<a class="edit-link" href="' . esc_url( $sxp_edit ) . '">Add Step</a>' : ''; ?></div>
<?php else : ?>
    <div class="prog"><span><?php echo esc_html( $sxp_view['done'] . ' of ' . $sxp_total . ' lessons done' ); ?></span><div class="bar"><i style="width:<?php echo (int) round( $sxp_view['done'] / $sxp_total * 100 ); ?>%"></i></div></div>
<?php endif; ?>
<?php
$sxp_n = 0;
foreach ( $sxp_topics as $sxp_topic ) :
	++$sxp_n;
	$sxp_all_done = true;
	foreach ( $sxp_topic['steps'] as $sxp_step ) {
		$sxp_all_done = $sxp_all_done && $sxp_step['done'];
	}
	?>
    <div class="topic<?php echo isset( $sxp_topic['steps'][ $sxp_cur ] ) ? ' open' : ''; ?>"><button type="button"><span class="n<?php echo $sxp_all_done ? ' done' : ''; ?>"><?php echo $sxp_all_done ? $sxp_tick : (int) $sxp_n; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- written above. ?></span><?php echo esc_html( $sxp_topic['name'] ); ?><svg class="chev" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></button><ul>
	<?php
	foreach ( $sxp_topic['steps'] as $sxp_at => $sxp_step ) :
		$sxp_class = trim( ( $sxp_at === $sxp_cur ? 'current' : '' ) . ( $sxp_step['done'] ? ' done' : '' ) );
		?>
      <li<?php echo ! empty( $sxp_step['hidden'] ) ? ' class="off"' : ''; ?>><a href="<?php echo esc_url( get_permalink( $sxp_step['id'] ) ); ?>"<?php echo '' !== $sxp_class ? ' class="' . esc_attr( $sxp_class ) . '"' : ''; ?><?php echo $sxp_at === $sxp_cur ? ' aria-current="page"' : ''; ?>><?php echo ( $sxp_step['done'] && $sxp_at !== $sxp_cur ) ? $sxp_tick : $sxp_signs[ $sxp_step['icon'] ]; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- written above. ?><?php echo esc_html( $sxp_step['title'] ); ?></a><?php echo $sxp_eyes ? $sxp_eye( $sxp_step, 'eye' ) : ''; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped where it is made, above. ?></li>
	<?php endforeach; ?>
    </ul></div>
<?php endforeach; ?>
  </div>
</aside>
<div class="rail-bg" id="rail-bg"></div>
<main class="content">
  <div class="course-top">
    <a class="cbar-back" href="<?php echo esc_url( $sxp_back ); ?>" aria-label="All Topics"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></a>
    <div>
      <h1 class="ctitle"><?php echo esc_html( $sxp_view['title'] ); ?></h1>
    </div>
    <div class="tools">
      <button class="icon-btn topics-btn" type="button" id="topics-btn" aria-expanded="false" aria-controls="topics"><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10"/></svg>Topics</button>
      <button class="icon-btn focus-btn" type="button"><?php echo $sxp_full; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- written above. ?></button>
    </div>
  </div>
  <section class="card lesson-main">
    <button class="icon-btn focus-btn desk" type="button"><?php echo $sxp_full; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- written above. ?></button>
    <div id="main"<?php echo '' !== $sxp_said ? ' data-said="' . esc_attr( $sxp_said ) . '"' : ''; ?>>
      <div class="lesson-head"><div><h2><?php echo esc_html( $sxp_now['title'] ); ?></h2><p class="where"><?php echo esc_html( $sxp_where ); ?></p><?php echo $sxp_rec ? '<p class="where rec">' . esc_html( 'Recording of the live lesson on ' . $sxp_rec['words'] ) . '</p>' : ''; ?><?php echo ( $sxp_team && ! empty( $sxp_now['hidden'] ) ) ? '<p class="hid"><span class="state off">' . sxp_dash_eye_off() . 'Hidden From Learners</span></p>' : ''; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- written in this theme. ?></div><?php echo $sxp_eyes ? $sxp_eye( $sxp_now, 'icon-btn eye-btn' ) : ''; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped where it is made, above. ?></div>
<?php if ( $sxp_rec_list ) : ?>
      <form class="rec-of" method="post" action="<?php echo esc_url( get_permalink( $sxp_lesson->ID ) ); ?>"><input type="hidden" name="code" value="<?php echo esc_attr( sxp_recording_code( get_current_user_id(), $sxp_view['id'] ) ); ?>"><input type="hidden" name="sxp_rec_step" value="<?php echo (int) $sxp_lesson->ID; ?>"><label for="rec-of">Recording Of</label><select id="rec-of" name="sxp_rec" data-submit><option value="">No live lesson</option><?php foreach ( $sxp_rec_list as $sxp_key => $sxp_words ) : ?><option value="<?php echo esc_attr( $sxp_key ); ?>"<?php selected( $sxp_rec ? $sxp_rec['key'] : '', $sxp_key ); ?>><?php echo esc_html( $sxp_words ); ?></option><?php endforeach; ?></select><noscript><button class="btn btn-ghost" type="submit">Save</button></noscript></form>
<?php endif; ?>
<?php if ( $sxp_video && 'frame' === $sxp_video['kind'] ) : ?>
      <div class="player"><iframe src="<?php echo esc_url( $sxp_video['src'] ); ?>" title="Lesson recording" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div>
<?php elseif ( $sxp_video ) : ?>
      <div class="player"><video src="<?php echo esc_url( $sxp_video['src'] ); ?>"<?php echo '' !== $sxp_video['poster'] ? ' poster="' . esc_url( $sxp_video['poster'] ) . '"' : ''; ?> controls preload="metadata" playsinline></video></div>
<?php endif; ?>
<?php
if ( $sxp_live ) :
	sxp_live_drawn( $sxp_live );
	list( $sxp_status, $sxp_count ) = sxp_live_status( $sxp_live );
	if ( sxp_dash_no_join( $sxp_live ) ) :
		// A parent sees when the next live lesson is, without the joining line or Join (Proposed: the mock shows them).
		// So does the team, but for the course's own tutor (owner, 18 Dec).
		?>
      <div class="live"><div><b><?php echo esc_html( 'Next Live Lesson: ' . sxp_live_day( $sxp_live['start'] ) . ' at ' . $sxp_live['start']->format( 'H:i' ) ); ?></b></div></div>
	<?php else : ?>
      <div class="live"><div><b><?php echo esc_html( 'Next Live Lesson: ' . sxp_live_day( $sxp_live['start'] ) . ' at ' . $sxp_live['start']->format( 'H:i' ) ); ?></b><span<?php echo $sxp_count; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- sxp_live_count() escapes what it prints. ?>><?php echo esc_html( $sxp_status ); ?></span></div><?php sxp_live_join( $sxp_live, 'btn', 'btn', 'Join' ); ?></div>
	<?php endif; ?>
<?php endif; ?>
<?php if ( '' !== $sxp_text ) : ?>
      <div class="prose"><?php echo $sxp_text; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- the lesson's own text, as WordPress saved it and made it ready (sxp_lesson_text()). ?></div>
<?php endif; ?>
<?php if ( '' !== $sxp_doc ) : ?>
      <?php echo $sxp_doc . "\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- sxp_dash_doc() escapes what it gives. ?>
<?php elseif ( $sxp_files ) : ?>
      <h3>Resources</h3><ul class="resources">
	<?php foreach ( $sxp_files as $sxp_file ) : ?>
        <?php echo sxp_dash_file( $sxp_file ) . "\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- sxp_dash_file() escapes what it gives. ?>

	<?php endforeach; ?>
      </ul>
<?php endif; ?>
<?php
if ( $sxp_as ) :
	$sxp_pre = sxp_assess_preview( $sxp_as );
	?>
      <div class="live assess"><div><b><?php echo esc_html( $sxp_pre['b'] ); ?></b><span><?php echo esc_html( $sxp_pre['s'] ); ?></span></div><?php if ( '' !== $sxp_pre['button'] ) : ?><a class="btn<?php echo $sxp_pre['ghost'] ? ' btn-ghost' : ''; ?>" href="<?php echo esc_url( sxp_assess_url( $sxp_as['id'] ) ); ?>"><?php echo esc_html( $sxp_pre['button'] ); ?></a><?php endif; ?></div>
<?php endif; ?>
      <div class="lesson-nav">
<?php if ( $sxp_cur > 0 ) : ?>
        <a class="btn btn-ghost" id="prev" href="<?php echo esc_url( get_permalink( $sxp_steps[ $sxp_cur - 1 ]['id'] ) ); ?>">‹ Previous</a>
<?php else : ?>
        <button class="btn btn-ghost" type="button" id="prev" disabled>‹ Previous</button>
<?php endif; ?>
        <div class="nav-right"><?php
		// A parent looks and the learner does: no Mark As Complete and no Completed for a parent, as in the mock.
		// Nor for a quiz or an assignment: it is done once it is handed in.
		// The team marks nothing done: in its place is the way to change this step in Tutor LMS.
		$sxp_marks_done = ! $sxp_as && ! sxp_dash_is_parent() && ! $sxp_team;
		if ( $sxp_team && '' !== $sxp_edit ) {
			echo '<a class="btn done-btn edit-step" href="' . esc_url( $sxp_edit ) . '">Edit Step</a>';
		}
		if ( $sxp_marks_done && $sxp_now['done'] ) {
			echo '<span class="btn done-btn is-done">' . $sxp_tick . 'Completed</span>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- written above.
		} elseif ( $sxp_marks_done ) {
			sxp_dash_done_form( $sxp_lesson->ID );
		}
		?>

<?php if ( $sxp_cur < $sxp_total - 1 ) : ?>
        <a class="btn btn-blue" id="nextl" href="<?php echo esc_url( get_permalink( $sxp_steps[ $sxp_cur + 1 ]['id'] ) ); ?>">Next ›</a></div>
<?php else : ?>
        <button class="btn btn-blue" type="button" id="nextl" disabled>Next ›</button></div>
<?php endif; ?>
      </div>
    </div>
  </section>
<?php if ( $sxp_eyes ) : ?>
  <form id="eye-form" method="post" action="<?php echo esc_url( get_permalink( $sxp_lesson->ID ) ); ?>" hidden><input type="hidden" name="code" value="<?php echo esc_attr( sxp_eye_code( get_current_user_id(), $sxp_view['id'] ) ); ?>"></form>
  <noscript><div class="toast show" role="status"<?php echo '' !== $sxp_said ? '' : ' hidden'; ?>><?php echo esc_html( $sxp_said ); ?></div></noscript>
<?php endif; ?>
<?php
get_footer( 'dash', array( 'course' => true ) );
