<?php
/**
 * Shown for an address with no page behind it. While the site is being built,
 * that includes the pages that are still to come.
 */

defined( 'ABSPATH' ) || exit;

get_header();
?>

<main>
<section class="plain">
  <div class="wrap center">
    <h1>Page Not Found</h1>
    <p class="lead">This page does not exist, or it is still being built.</p>
    <a class="btn btn-blue" href="<?php sxp_link( 'home' ); ?>">Back to Home</a>
  </div>
</section>
</main>

<?php
get_footer();
