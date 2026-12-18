<?php
/**
 * Resources, at /resources/: the files of the learner's courses that do not belong to one lesson. One card per
 * course, in the order of My Courses; in it the groups that hold files (Past Papers, Worksheets, Notes And Guides),
 * each opening to show its files. A course with no files yet says so. The mock: mock/templates/resources.html.
 *
 * Staff add the files under WP Admin, Registrations, Resources (the plugin's inc/resources.php). A file opens in a
 * new tab, as a lesson's files do, until the file viewer is built. ?subject=Mathematics opens that course's first
 * group, as the mock's page does. The groups open and close by themselves (they are the browser's own), so the page
 * needs no script of its own.
 *
 * The team sees the resources of their courses. Whoever may add one gets Add Resource beside the profile circle,
 * and Edit beside each file they may change; both open WP Admin (inc/portal.php).
 */

defined( 'ABSPATH' ) || exit;

$sxp_courses = function_exists( 'sxp_resources_for' ) && is_user_logged_in() ? sxp_resources_for( sxp_dash_learner_id() ) : array();
// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- only says which group to open.
$sxp_open    = isset( $_GET['subject'] ) && is_string( $_GET['subject'] ) ? sanitize_text_field( wp_unslash( $_GET['subject'] ) ) : '';
$sxp_down    = '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

get_header( 'dash' );
sxp_dash_topbar( sxp_dash_whose( 'Resources', '{first}\'s Resources' ), '', sxp_portal_top( 'resources' ) );
?>
  <div class="narrow">
    <div id="res-box">
<?php if ( ! $sxp_courses ) : ?>
      <section class="sec res-sec"><div class="card ann-none">No resources yet.</div></section>
<?php endif; ?>
<?php
foreach ( $sxp_courses as $sxp_course ) :
	$sxp_look = sxp_subject_look( $sxp_course['subject'] );
	?>
      <section class="sec res-sec"><div class="res-head"><span class="ic" style="background:<?php echo esc_attr( $sxp_look['grad'] ); ?>" aria-hidden="true"><?php echo esc_html( $sxp_look['letter'] ); ?></span><h2><?php echo esc_html( $sxp_course['title'] ); ?></h2></div>
	<?php if ( ! $sxp_course['groups'] ) : ?>
        <div class="card ann-none">No resources yet.</div>
	<?php else : ?>
        <div class="card res-card">
		<?php
		foreach ( $sxp_course['groups'] as $sxp_i => $sxp_group ) :
			$sxp_n = count( $sxp_group['files'] );
			?>
          <details class="fold"<?php echo ( 0 === $sxp_i && $sxp_open === $sxp_course['subject'] ) ? ' open' : ''; ?>><summary><span><?php echo esc_html( $sxp_group['name'] ); ?></span><small><?php echo esc_html( $sxp_n . ( 1 === $sxp_n ? ' file' : ' files' ) ); ?></small><?php echo $sxp_down; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- a fixed drawing. ?></summary><ul class="resources">
			<?php foreach ( $sxp_group['files'] as $sxp_file ) : ?>
            <?php
			$sxp_edit = sxp_portal_edit( 'resource', $sxp_file['id'] );
			echo ( '' !== $sxp_edit ? str_replace( array( '<li>', '</li>' ), array( '<li class="has-edit">', $sxp_edit . '</li>' ), sxp_dash_file( $sxp_file ) ) : sxp_dash_file( $sxp_file ) ) . "\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- sxp_dash_file() and sxp_portal_edit() escape what they give.
			?>

			<?php endforeach; ?>
          </ul></details>
		<?php endforeach; ?>
        </div>
	<?php endif; ?>
      </section>
<?php endforeach; ?>
    </div>
    <p class="res-note" id="res-note">Looking for a file from a lesson? It is on the lesson's page in <a href="<?php echo esc_url( sxp_url( 'courses' ) ); ?>"><?php echo sxp_dash_is_parent() ? 'Courses' : 'My Courses'; ?></a>.</p>
  </div>
<?php
get_footer( 'dash' );
