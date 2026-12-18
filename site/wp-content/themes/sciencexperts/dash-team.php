<?php
/**
 * Home for the team, at /dashboard/: a tutor, a Subject Advisor, an administrator and a director (owner, 18 Dec:
 * the site is the team's one portal). The mock: mock/templates/team.html, and the tutor's part of tutor.html.
 *
 * What waits for them comes first (the demo videos to review or decide on, from the plugin's inc/portal.php), then
 * their courses, each with Open Course (the course as its learners see it) and Edit In Tutor LMS, then the
 * shortcuts into Tutor LMS and WP Admin. Those screens use the same log in, so they open at once.
 * Class plans and the tutor's own live lessons are in the mock only, so far.
 */

defined( 'ABSPATH' ) || exit;

$sxp_me      = get_current_user_id();
$sxp_hour    = sxp_dash_hour();
$sxp_greet   = $sxp_hour < 12 ? 'Good morning' : ( $sxp_hour < 18 ? 'Good afternoon' : 'Good evening' );
$sxp_first   = sxp_dash_first_name();
$sxp_waiting = sxp_team_waiting( $sxp_me );
$sxp_courses = sxp_team_courses( $sxp_me );
$sxp_links   = sxp_team_shortcuts();

// One row of something that waits: the subject's square, who and what, and the button into Demo Reviews.
$sxp_row = function ( $row ) {
	$look = sxp_subject_look( $row['subject'] );
	echo '      <li class="as-row"><div class="ic" style="background:' . esc_attr( $look['grad'] ) . '">' . esc_html( $look['letter'] ) . '</div><div><h3>' . esc_html( $row['name'] ) . '</h3><p>' . esc_html( $row['line'] ) . '</p></div>' . "\n";
	echo '        <div class="act">' . ( '' !== $row['button'] ? '<a class="btn' . ( $row['ghost'] ? ' btn-ghost' : '' ) . '" href="' . esc_url( $row['link'] ) . '">' . esc_html( $row['button'] ) . '</a>' : '' ) . '</div></li>' . "\n";
};

get_header( 'dash' );
sxp_dash_topbar( $sxp_greet . ( '' !== $sxp_first ? ', ' . $sxp_first : '' ), sxp_team_title( $sxp_me ) );
?>
  <div class="narrow" id="home">
<?php if ( $sxp_waiting ) : ?>
    <section class="sec"><div class="sec-head"><h2><?php echo esc_html( $sxp_waiting['title'] ); ?></h2><a href="<?php echo esc_url( $sxp_waiting['all'] ); ?>">View All</a></div>
	<?php if ( $sxp_waiting['rows'] ) : ?>
      <ul class="card as-rows">
		<?php array_map( $sxp_row, $sxp_waiting['rows'] ); ?>
      </ul>
	<?php else : ?>
      <div class="card ann-none"><?php echo esc_html( $sxp_waiting['none'] ); ?></div>
	<?php endif; ?>
    </section>
	<?php if ( $sxp_waiting['late'] ) : ?>
    <section class="sec"><div class="sec-head"><h2>Reviews Running Late</h2></div>
      <ul class="card as-rows">
		<?php array_map( $sxp_row, $sxp_waiting['late'] ); ?>
      </ul>
    </section>
	<?php endif; ?>
<?php endif; ?>
    <section class="sec"><div class="sec-head"><h2>My Courses</h2><?php echo $sxp_courses ? '<a href="' . esc_url( sxp_url( 'courses' ) ) . '">View All</a>' : ''; ?></div>
<?php if ( ! $sxp_courses ) : ?>
      <div class="card ann-none"><?php echo esc_html( sxp_dash_no_courses() ); ?></div>
<?php else : ?>
      <ul class="card as-rows">
	<?php
	foreach ( $sxp_courses as $sxp_course ) :
		$sxp_look = sxp_subject_look( $sxp_course['subject'] );
		if ( ! $sxp_course['published'] ) {
			$sxp_line = 'Not published yet. Learners cannot see it.';
		} else {
			$sxp_line = $sxp_course['steps'] ? $sxp_course['steps'] . ( 1 === $sxp_course['steps'] ? ' lesson' : ' lessons' ) . ' for learners.' : 'No lessons yet.';
		}
		?>
      <li class="as-row"><div class="ic" style="background:<?php echo esc_attr( $sxp_look['grad'] ); ?>"><?php echo esc_html( $sxp_look['letter'] ); ?></div><div><h3><?php echo esc_html( $sxp_course['title'] ); ?></h3><p><?php echo esc_html( $sxp_line ); ?></p></div>
        <div class="act two"><?php echo '' !== $sxp_course['edit'] ? '<a class="edit-link" href="' . esc_url( $sxp_course['edit'] ) . '">Edit In Tutor LMS</a>' : ''; ?><a class="btn" <?php echo '' !== $sxp_course['open'] ? 'href="' . esc_url( $sxp_course['open'] ) . '"' : 'aria-disabled="true"'; ?>>Open Course</a></div></li>
	<?php endforeach; ?>
      </ul>
<?php endif; ?>
    </section>
<?php if ( $sxp_links ) : ?>
    <section class="sec"><div class="sec-head"><h2>Shortcuts</h2></div>
      <div class="card shortcuts">
	<?php foreach ( $sxp_links as $sxp_link ) : ?>
        <a class="btn btn-ghost" href="<?php echo esc_url( $sxp_link[1] ); ?>"><?php echo esc_html( $sxp_link[0] ); ?></a>
	<?php endforeach; ?>
      </div>
    </section>
<?php endif; ?>
  </div>
<?php
get_footer( 'dash' );
