<?php
/**
 * My Courses, at /my-courses/: every course the person is enrolled in, each with its picture and the way in.
 * The mock: mock/courses.html. Each card also says when the course's next live lesson is (inc/live.php).
 *
 * ?course=<a course's key> shows that course's topics in place of the cards (owner, 26 Dec; the mock's topics.html):
 * one card for each topic with what it holds and how far the learner is, leading to the course page at the first
 * step in the topic that is not done yet. A key that is not one of the person's courses gets the cards as always.
 *
 * For the team, ?class=<a course's key> shows that course's class list in place of the cards (22 Dec, Proposed;
 * the plugin's inc/class-list.php, the mock's class-list.html): each learner's name and how far they are. A key
 * that is not one of the person's courses, or anyone who is not on the team, gets the cards as always.
 */

defined( 'ABSPATH' ) || exit;

$sxp_courses = function_exists( 'sxp_learner_courses' ) ? sxp_learner_courses( sxp_dash_learner_id() ) : array();

// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- only says which of the person's own courses to list.
$sxp_class_key = isset( $_GET['class'] ) ? sanitize_key( wp_unslash( $_GET['class'] ) ) : '';
$sxp_class_id  = ( '' !== $sxp_class_key && function_exists( 'sxp_class_list_course' ) && sxp_dash_is_team() ) ? sxp_class_list_course( get_current_user_id(), $sxp_class_key ) : 0;

if ( $sxp_class_id ) :
	$sxp_rows = sxp_class_list( $sxp_class_id );
	get_header( 'dash' );
	sxp_dash_topbar( 'Class List', (string) get_the_title( $sxp_class_id ) );
	?>
  <div class="narrow" id="class-list">
    <a class="tl-back" href="<?php echo esc_url( sxp_url( 'courses' ) ); ?>"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>My Courses</a>
    <section class="sec"><div class="sec-head"><h2><?php echo esc_html( 1 === count( $sxp_rows ) ? '1 Learner' : count( $sxp_rows ) . ' Learners' ); ?></h2></div>
	<?php if ( ! $sxp_rows ) : ?>
      <div class="card ann-none">No learner is in this class yet.</div>
	<?php else : ?>
      <ul class="card as-rows">
		<?php foreach ( $sxp_rows as $sxp_row ) : ?>
        <li class="as-row"><div class="ic n"><?php echo esc_html( $sxp_row['initials'] ); ?></div><div><h3><?php echo esc_html( $sxp_row['name'] ); ?></h3><p><?php echo esc_html( trim( sxp_class_line( $sxp_row ) . ' ' . sxp_joined_line( $sxp_row['joined'], $sxp_row['lessons'] ) ) ); ?></p></div></li>
		<?php endforeach; ?>
      </ul>
	<?php endif; ?>
    </section>
  </div>
	<?php
	get_footer( 'dash' );
	return;
endif;

// One course's topics (owner, 26 Dec).
// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- only says which of the person's own courses to open.
$sxp_topic_key = isset( $_GET['course'] ) ? sanitize_key( wp_unslash( $_GET['course'] ) ) : '';
$sxp_course    = null;
foreach ( $sxp_courses as $sxp_one ) {
	if ( '' !== $sxp_topic_key && $sxp_one['key'] === $sxp_topic_key && $sxp_one['total'] ) {
		$sxp_course = $sxp_one;
	}
}
if ( $sxp_course ) :
	$sxp_team   = sxp_dash_is_team();
	$sxp_view   = sxp_course_view( $sxp_course['id'], sxp_dash_learner_id() );
	$sxp_look   = sxp_subject_look( $sxp_course['subject'] );
	$sxp_topics = array();
	foreach ( $sxp_view['steps'] as $sxp_step ) {
		$sxp_topics[ $sxp_step['topic_id'] ]['name']    = $sxp_step['topic'];
		$sxp_topics[ $sxp_step['topic_id'] ]['steps'][] = $sxp_step;
	}
	$sxp_many  = function ( $n, $one, $more ) {
		return '<b>' . (int) $n . '</b> ' . ( 1 === (int) $n ? $one : $more );
	};
	$sxp_count = count( $sxp_topics );
	$sxp_hid   = count( array_filter( array_column( $sxp_view['steps'], 'hidden' ) ) );
	// The team has no progress of their own: the line says how much the course holds.
	$sxp_sub   = $sxp_count . ( 1 === $sxp_count ? ' topic. ' : ' topics. ' ) . ( $sxp_team
		? $sxp_course['total'] . ( 1 === (int) $sxp_course['total'] ? ' lesson. ' : ' lessons. ' ) . ( $sxp_hid ? $sxp_hid . ' hidden from learners.' : 'None hidden.' )
		: $sxp_view['done'] . ' of ' . $sxp_course['total'] . ' lessons done.' );
	get_header( 'dash' );
	sxp_dash_topbar( (string) $sxp_course['title'] );
	?>
  <div class="topics-top"><a class="tl-back" href="<?php echo esc_url( sxp_url( 'courses' ) ); ?>"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg><span><?php echo esc_html( sxp_dash_whose( 'My Courses', '{first}\'s Courses' ) ); ?></span></a><p><?php echo esc_html( $sxp_sub ); ?></p></div>
  <div class="courses topics" id="topics">
	<?php
	$sxp_n = 0;
	foreach ( $sxp_topics as $sxp_topic ) :
		++$sxp_n;
		$sxp_done  = 0;
		$sxp_go    = 0;
		$sxp_kinds = array( 'lesson' => 0, 'tutor_quiz' => 0, 'tutor_assignments' => 0 );
		foreach ( $sxp_topic['steps'] as $sxp_step ) {
			$sxp_is = ! $sxp_team && ! empty( $sxp_step['done'] );
			$sxp_done += $sxp_is ? 1 : 0;
			if ( ! $sxp_is && ! $sxp_go ) {
				$sxp_go = (int) $sxp_step['id']; // the first step in the topic that is not done yet
			}
			$sxp_kinds[ isset( $sxp_kinds[ $sxp_step['kind'] ] ) ? $sxp_step['kind'] : 'lesson' ]++;
		}
		$sxp_all   = count( $sxp_topic['steps'] );
		$sxp_pct   = (int) round( $sxp_done / $sxp_all * 100 );
		$sxp_link  = (string) get_permalink( $sxp_go ? $sxp_go : (int) $sxp_topic['steps'][0]['id'] );
		$sxp_holds = implode(
			', ',
			array_filter(
				array(
					$sxp_kinds['lesson'] ? $sxp_many( $sxp_kinds['lesson'], 'lesson', 'lessons' ) : '',
					$sxp_kinds['tutor_quiz'] ? $sxp_many( $sxp_kinds['tutor_quiz'], 'quiz', 'quizzes' ) : '',
					$sxp_kinds['tutor_assignments'] ? $sxp_many( $sxp_kinds['tutor_assignments'], 'assignment', 'assignments' ) : '',
				)
			)
		);
		?>
    <article class="card course">
      <a class="head" href="<?php echo esc_url( $sxp_link ); ?>"><div class="ic" style="background:<?php echo esc_attr( $sxp_look['grad'] ); ?>"><?php echo (int) $sxp_n; ?></div><div><h3><?php echo esc_html( $sxp_topic['name'] ); ?></h3></div></a>
      <div class="facts"><div class="fact"><svg viewBox="0 0 24 24"><path d="M4 5a2 2 0 012-2h12a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2zM8 7h8M8 11h8M8 15h5"/></svg><span><?php echo $sxp_holds; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- numbers and fixed words, built above. ?></span></div></div>
		<?php if ( ! $sxp_team ) : ?>
      <div class="bar" aria-label="<?php echo esc_attr( $sxp_pct ); ?>% complete"><i style="width:<?php echo esc_attr( $sxp_pct ); ?>%"></i></div>
		<?php endif; ?>
      <div class="foot"><span><?php echo $sxp_team ? '' : esc_html( $sxp_done . ' of ' . $sxp_all . ' done' ); ?></span><a class="btn btn-blue" href="<?php echo esc_url( $sxp_link ); ?>">Open Topic</a></div>
    </article>
	<?php endforeach; ?>
  </div>
	<?php
	get_footer( 'dash' );
	return;
endif;

get_header( 'dash' );
sxp_dash_topbar( sxp_dash_whose( 'My Courses', '{first}\'s Courses' ) );
?>
  <div class="courses big">
<?php sxp_dash_course_cards( $sxp_courses, 'View Course', true ); ?>
  </div>
<?php
get_footer( 'dash' );
