<?php
/**
 * Assessments, at /assessments/: every quiz and assignment in the learner's courses, in one place. What is still
 * to do comes first, the soonest due at the top and those with no due date last; then what was handed in, the
 * latest first, with the marks. The mock: mock/templates/assessments.html.
 *
 * Six of those handed in show; the rest wait behind Show Earlier Assessments, which assets/js/assessments.js
 * opens in place. With JavaScript off the button asks for the page again with all of them showing.
 * Each one opens on Tutor LMS's own page for now (the mock's own page for doing one, assessment.html, is not
 * built yet).
 */

defined( 'ABSPATH' ) || exit;

$sxp_list  = function_exists( 'sxp_assessments' ) && is_user_logged_in() ? sxp_assessments( sxp_dash_learner_id() ) : array();
$sxp_todo  = array_values(
	array_filter(
		$sxp_list,
		function ( $item ) {
			return ! $item['sent'];
		}
	)
);
$sxp_done  = array_values(
	array_filter(
		$sxp_list,
		function ( $item ) {
			return (bool) $item['sent'];
		}
	)
);
usort(
	$sxp_todo,
	function ( $a, $b ) {
		return ( $a['due'] ? $a['due'] : PHP_INT_MAX ) <=> ( $b['due'] ? $b['due'] : PHP_INT_MAX );
	}
);
usort(
	$sxp_done,
	function ( $a, $b ) {
		return $b['sent'] <=> $a['sent'];
	}
);
$sxp_first = 6;
// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- only says how much of the person's own list to show.
$sxp_all   = isset( $_GET['earlier'] );
$sxp_more  = ! $sxp_all && count( $sxp_done ) > $sxp_first;

get_header( 'dash' );
sxp_dash_topbar( sxp_dash_whose( 'Assessments', '{first}\'s Assessments' ) );
?>
  <div class="narrow" id="asl">
<?php if ( ! $sxp_list ) : ?>
    <div class="card ann-none">No quizzes or assignments yet.</div>
<?php else : ?>
    <section class="sec"><div class="sec-head"><h2>To Do</h2></div>
	<?php if ( $sxp_todo ) : ?>
      <ul class="card as-rows">
		<?php
		foreach ( $sxp_todo as $sxp_item ) {
			sxp_assess_row( $sxp_item );
		}
		?>
      </ul>
	<?php else : ?>
      <div class="card ann-none"><?php echo esc_html( sxp_dash_whose( 'Nothing to do right now.', '{first} has nothing to do right now.' ) ); ?></div>
	<?php endif; ?>
    </section>
    <section class="sec"><div class="sec-head"><h2>Submitted</h2></div>
	<?php if ( $sxp_done ) : ?>
      <ul class="card as-rows done">
		<?php
		foreach ( $sxp_done as $sxp_at => $sxp_item ) {
			sxp_assess_row( $sxp_item, $sxp_more && $sxp_at >= $sxp_first, $sxp_more && $sxp_at === $sxp_first );
		}
		?>
      </ul>
	<?php else : ?>
      <div class="card ann-none">Nothing submitted yet.</div>
	<?php endif; ?>
	<?php if ( $sxp_more ) : ?>
      <div class="ann-more"><button class="quiet" type="submit" form="as-earlier" id="as-more">Show Earlier Assessments</button></div>
	<?php endif; ?>
    </section>
<?php endif; ?>
<?php if ( $sxp_more ) : ?>
    <form id="as-earlier" method="get" action="<?php echo esc_url( sxp_url( 'assessments' ) . '#earlier' ); ?>" hidden><input type="hidden" name="earlier" value="1"></form>
<?php endif; ?>
  </div>
<?php
get_footer( 'dash' );
