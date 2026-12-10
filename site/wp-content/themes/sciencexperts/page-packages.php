<?php
/**
 * 2027 Packages. From mock/templates/plans.html. The wording is the owner's: change it there first, then here.
 * The prices and the lessons per week come from inc/facts.php.
 * The line with the sale date is left out from that day on: here by the server's date, and by site.js
 * (data-hide-from) for a copy of the page that was saved before midnight.
 */

defined( 'ABSPATH' ) || exit;

$sxp_plans = sxp_plans();

// Which curriculum to show first: ?curric=IEB opens the IEB packages, anything else the first in the list.
// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- a public page reading a display choice.
$sxp_want = isset( $_GET['curric'] ) ? sanitize_key( wp_unslash( $_GET['curric'] ) ) : '';
if ( ! isset( $sxp_plans[ $sxp_want ] ) ) {
	$sxp_want = array_key_first( $sxp_plans );
}

get_header();
?>

<main>
<section class="plans-page">
  <div class="wrap">
    <a class="back" href="<?php sxp_link( 'register' ); ?>">Back to start</a>
    <div class="center">
      <h1 class="plans-title">Choose Your Pricing Plan</h1>
      <p class="lead" style="margin-top:12px">Find one that works for you. Available for CAPS and IEB.</p>
      <div class="toggle" role="tablist" aria-label="Curriculum">
<?php foreach ( $sxp_plans as $sxp_curric => $sxp_list ) : ?>
        <button type="button" role="tab" aria-pressed="<?php echo $sxp_curric === $sxp_want ? 'true' : 'false'; ?>" data-curric="<?php echo esc_attr( $sxp_curric ); ?>"><?php echo esc_html( sxp_curric_label( $sxp_curric ) ); ?></button>
<?php endforeach; ?>
      </div>
    </div>
<?php
foreach ( $sxp_plans as $sxp_curric => $sxp_list ) :
	$sxp_label = sxp_curric_label( $sxp_curric );
	?>
    <div class="plans-grid<?php echo 3 === count( $sxp_list ) ? ' three' : ''; ?>" data-curric="<?php echo esc_attr( $sxp_curric ); ?>"<?php echo $sxp_curric === $sxp_want ? '' : ' hidden'; ?>>
	<?php
	foreach ( $sxp_list as $sxp_plan ) :
		$sxp_n     = $sxp_plan['subjects'];
		$sxp_week  = sxp_lessons_per_week() * $sxp_n;
		$sxp_month = $sxp_week * 4;
		?>
      <div class="plan">
        <div class="plan-head <?php echo esc_attr( $sxp_curric ); ?>" style="background-image:url('<?php sxp_img( 'plan-' . $sxp_plan['key'] . '.jpg' ); ?>')"><b><?php echo esc_html( $sxp_n ); ?></b><span><?php echo 1 === $sxp_n ? 'subject' : 'subjects'; ?></span></div>
        <div class="body">
          <h3><?php echo 'caps' === $sxp_curric ? '' : esc_html( $sxp_label ) . ' '; ?>Group Sessions: <?php echo esc_html( $sxp_n ); ?> <?php echo 1 === $sxp_n ? 'Subject' : 'Subjects'; ?></h3>
		<?php if ( null === $sxp_plan['price'] ) : ?>
          <div class="tbd">Price to be confirmed</div>
		<?php else : ?>
          <div class="price"><sup>R</sup><?php echo esc_html( $sxp_plan['price'] ); ?></div>
		<?php endif; ?>
          <p class="unit">Per month</p>
          <p class="per">1h30 classes, running through the week.</p>
          <a class="btn" href="<?php sxp_link( 'plan_form', array( 'plan' => $sxp_plan['key'] ) ); ?>">Select</a>
          <ul>
            <li>Get <?php echo esc_html( $sxp_month ); ?>x Online Tutoring Lessons Every Month</li>
            <li><?php echo esc_html( $sxp_month ); ?> Live lessons (<?php echo esc_html( $sxp_week ); ?> per week)</li>
            <li>Includes additional access to Recorded Video Lessons</li>
          </ul>
        </div>
      </div>
	<?php endforeach; ?>
    </div>
<?php endforeach; ?>
    <p class="help"><strong>Not sure what to choose?</strong><br>WhatsApp Us at <a href="<?php echo esc_url( sxp_fact( 'whatsapp_link' ) ); ?>"><?php echo esc_html( sxp_fact( 'phone' ) ); ?></a> and we'll help you find a suitable package for you.</p>
    <p class="note center"><?php if ( ! sxp_on_sale() ) : ?><span data-hide-from="<?php echo esc_attr( sxp_fact( 'sale_starts' ) ); ?>">Packages go on sale on <?php echo esc_html( sxp_fact( 'sale_date' ) ); ?>. </span><?php endif; ?>Cancel anytime.</p>
  </div>
</section>
</main>

<?php
get_footer();
