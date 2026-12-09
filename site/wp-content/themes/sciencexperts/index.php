<?php
/**
 * The plain page. WordPress uses it for any page or post that has no template of its own yet:
 * it shows the title and the content between the site's header and footer.
 */

defined( 'ABSPATH' ) || exit;

get_header();
?>

<main>
<section class="plain">
  <div class="wrap">
<?php
if ( have_posts() ) :
	while ( have_posts() ) :
		the_post();
		?>
    <h1><?php the_title(); ?></h1>
    <div class="content">
		<?php the_content(); ?>
    </div>
		<?php
	endwhile;
else :
	?>
    <h1>Nothing Here Yet</h1>
    <p class="lead">This page has no content yet.</p>
	<?php
endif;
?>
  </div>
</section>
</main>

<?php
get_footer();
