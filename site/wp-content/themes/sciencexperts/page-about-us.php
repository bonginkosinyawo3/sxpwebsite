<?php
/**
 * About Us: Our Story, Our Approach and the team. The words are the ones on the previous website.
 * The people are listed in inc/team.php.
 */

defined( 'ABSPATH' ) || exit;

get_header();
?>

<main class="about">
<section class="about-top">
  <div class="wrap">
    <div class="row">
      <h1>Our Story</h1>
      <p>We are an online tutoring business in South Africa, founded by Provincial Top Achievers across different provinces in South Africa who currently study MBChB (Medicine) at the University of Cape Town (UCT). We offer affordable online tutoring services to cater for all needs of the student. We have a variety of packages, those in group tutoring and 1-on-1 private tutoring. We tutor grades 10, 11 and 12. We currently tutor on weekends but we can tutor on weekdays depending on the needs of the student. We are committed to providing quality and affordable tutoring services. The business was founded in 2023.</p>
    </div>
    <div class="row">
      <h2>Our Approach</h2>
      <p>We are dedicated to providing personalized tutoring sessions tailored to the individual needs of each student. Our approach focuses on interactive learning, practical application of concepts, and continuous assessment to ensure the student's academic growth and success.</p>
    </div>
  </div>
</section>

<section class="tint team" id="team">
  <div class="wrap">
    <div class="center">
      <h2 class="blue">Meet Our Tutors</h2>
      <p class="lead">Our team of tutors comprises passionate and experienced individuals who are dedicated to making a positive impact on the academic journey of our students.</p>
    </div>

    <h3>Our Executive Team</h3>
    <div class="people executive">
<?php
foreach ( sxp_team( 'executive' ) as $sxp_person ) {
	sxp_person( $sxp_person );
}
?>
    </div>

    <h3>Our Tutors</h3>
    <div class="people">
<?php
foreach ( sxp_team( 'tutors' ) as $sxp_person ) {
	sxp_person( $sxp_person );
}
?>
    </div>
  </div>
</section>
</main>

<?php
get_footer();
