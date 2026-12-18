<?php
/**
 * The bottom of every page. From mock/partials/footer.html.
 */

defined( 'ABSPATH' ) || exit;

$sxp_arrow = '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>';
?>

<footer>
  <div class="wrap">
    <div class="foot">
      <div class="brand">
        <img class="logo" src="<?php sxp_img( 'logo.svg' ); ?>" alt="ScienceXperts eTutoring" loading="lazy">
        <p>Online tutoring for Grades 10 to 12, by Provincial Top Achievers studying medicine at UCT.</p>
        <a class="btn btn-blue" href="<?php sxp_link( 'register' ); ?>">Register for <?php echo esc_html( sxp_fact( 'year' ) ); ?><?php echo $sxp_arrow; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></a>
        <div class="social">
          <a href="<?php echo esc_url( sxp_fact( 'instagram' ) ); ?>" aria-label="Instagram"><svg viewBox="0 0 24 24" fill-rule="evenodd"><path d="M7 2h10a5 5 0 015 5v10a5 5 0 01-5 5H7a5 5 0 01-5-5V7a5 5 0 015-5zm0 2a3 3 0 00-3 3v10a3 3 0 003 3h10a3 3 0 003-3V7a3 3 0 00-3-3H7zm5 3.3a4.7 4.7 0 110 9.4 4.7 4.7 0 010-9.4zm0 2a2.7 2.7 0 100 5.4 2.7 2.7 0 000-5.4zm5.1-3.5a1.1 1.1 0 110 2.2 1.1 1.1 0 010-2.2z"/></svg></a>
          <a href="<?php echo esc_url( sxp_fact( 'youtube' ) ); ?>" aria-label="YouTube"><svg class="yt" viewBox="0 0 24 24"><path d="M22 8.2c-.2-1.4-.9-2.3-2.3-2.5C17.6 5.4 12 5.4 12 5.4s-5.6 0-7.7.3C2.9 5.9 2.2 6.8 2 8.2 1.8 9.6 1.8 12 1.8 12s0 2.4.2 3.8c.2 1.4.9 2.3 2.3 2.5 2.1.3 7.7.3 7.7.3s5.6 0 7.7-.3c1.4-.2 2.1-1.1 2.3-2.5.2-1.4.2-3.8.2-3.8s0-2.4-.2-3.8zM10 15V9l5.2 3L10 15z"/></svg></a>
          <a href="<?php echo esc_url( sxp_fact( 'tiktok' ) ); ?>" aria-label="TikTok"><svg viewBox="0 0 24 24"><path d="M16.5 3c.3 2.3 1.7 3.8 4 4v3.2c-1.5 0-2.9-.5-4-1.3v6.3a5.6 5.6 0 11-5.6-5.6c.3 0 .7 0 1 .1v3.3a2.4 2.4 0 102.4 2.4V3h2.2z"/></svg></a>
          <a href="<?php echo esc_url( sxp_fact( 'whatsapp_link' ) ); ?>" aria-label="WhatsApp"><svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm0 2a8 8 0 110 16 8 8 0 01-4.1-1.1l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 0112 4zm-3 4.5c-.2 0-.5 0-.7.3-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3 2.4 1 2.9.8 3.4.7.5 0 1.7-.7 1.9-1.4.2-.7.2-1.2.2-1.4l-.5-.3-1.9-.9c-.3-.1-.4-.2-.6.1l-.9 1.1c-.2.2-.3.2-.6.1-.3-.2-1.2-.5-2.3-1.5-.9-.8-1.5-1.7-1.6-2-.2-.3 0-.4.1-.6l.4-.5.3-.5v-.5l-.9-2.1c-.2-.5-.4-.4-.6-.4z"/></svg></a>
        </div>
        <a class="tel" href="<?php echo esc_url( sxp_fact( 'phone_link' ) ); ?>"><svg viewBox="0 0 24 24"><path d="M6.6 10.8a15 15 0 006.6 6.6l2.2-2.2a1 1 0 011-.25c1.1.37 2.3.57 3.6.57a1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.57a1 1 0 01-.25 1z"/></svg><?php echo esc_html( sxp_fact( 'phone' ) ); ?></a>
      </div>
      <div class="cols">
        <div>
          <h4>Tutoring</h4>
          <a href="<?php sxp_link( 'packages' ); ?>"><?php echo esc_html( sxp_fact( 'year' ) ); ?> Packages</a><a href="<?php sxp_link( 'packages', array( 'curric' => 'CAPS' ) ); ?>">CAPS</a><a href="<?php sxp_link( 'packages', array( 'curric' => 'IEB' ) ); ?>">IEB</a><a href="#">Groups</a><a href="<?php sxp_link( 'join' ); ?>">Become A Tutor</a>
        </div>
        <div>
          <h4>Company</h4>
          <a href="<?php sxp_link( 'home' ); ?>">Home</a><a href="<?php sxp_link( 'about' ); ?>">About Us</a><a href="<?php sxp_link( 'team' ); ?>">Our Team</a><a href="<?php sxp_link( 'contact' ); ?>">Contact Us</a>
        </div>
        <div>
          <h4>Sign in</h4>
          <a href="<?php sxp_link( 'login', array( 'as' => 'parent' ) ); ?>">Parent</a><a href="<?php sxp_link( 'login', array( 'as' => 'learner' ) ); ?>">Learner</a><a href="<?php sxp_link( 'login', array( 'as' => 'tutor' ) ); ?>">Tutor</a><a href="<?php echo esc_url( sxp_fact( 'whatsapp_link' ) ); ?>">WhatsApp us</a>
        </div>
      </div>
    </div>
    <div class="foot-list">
      <div>
        <h4>Subjects we tutor</h4>
        <p>Grades 10 to 12, CAPS and IEB.</p>
      </div>
      <div class="links">
        <a href="#">Mathematics</a><a href="#">Physical Sciences</a><a href="#">Life Sciences</a><a href="#">Geography</a><a href="#">Accounting</a><a href="#">Economics</a>
      </div>
    </div>
    <div class="copy">
      <span>© <?php echo esc_html( wp_date( 'Y' ) ); ?> ScienceXperts eTutoring. All rights reserved.</span>
      <span class="legal"><a href="<?php sxp_link( 'privacy' ); ?>">Privacy Policy</a><a href="<?php sxp_link( 'terms' ); ?>">Terms &amp; Conditions</a><a href="<?php sxp_link( 'cancellation' ); ?>">Cancellation Policy</a><a href="<?php sxp_link( 'refund' ); ?>">Refund Policy</a></span>
    </div>
  </div>
</footer>
<?php wp_footer(); ?>
</body>
</html>
