<?php
/**
 * Home. From mock/templates/index.html. The wording is the owner's: change it there first, then here.
 */

defined( 'ABSPATH' ) || exit;

$sxp_year = sxp_fact( 'year' );

get_header();
?>

<main>

<section class="hero">
  <img class="bg" src="<?php sxp_img( 'hero.jpg' ); ?>" alt="" fetchpriority="high">
  <div class="wrap">
    <span class="welcome">Welcome To</span>
    <h1><span class="hl">ScienceXperts</span><br><span class="hl">eTutoring</span></h1>
    <p class="lead-in">We are an online tutoring program founded by Provincial Top Achievers across different provinces in South Africa who currently study MBChB (Medicine) at the University of Cape Town (UCT).</p>
    <p>We offer affordable online tutoring services to cater for all needs of the student.</p>
    <p>We tutor Grades 10 - 12 under both CAPS &amp; IEB.</p>
    <a class="btn btn-blue" href="<?php sxp_link( 'register' ); ?>">Register for <?php echo esc_html( $sxp_year ); ?></a>
  </div>
</section>

<section>
  <div class="wrap center">
    <h2 class="blue">Get Tutored By The Best</h2>
    <p class="lead" style="margin-top:16px">Experience interactive and engaging online tutoring sessions. Access our eTutoring platform from any digital device and enjoy personalized learning.</p>
    <div class="three">
      <div class="benefit">
        <div class="ph"><img src="<?php sxp_img( 'award-1.webp' ); ?>" alt="Tutors at an awards ceremony" loading="lazy" decoding="async"></div>
        <h3>Tutored by Top Achievers</h3>
        <p>Our tutors are mostly students who scored 90%'s and 100%'s in their Matric year. Our tutors are ready to teach you the skills and techniques to achieve excellent marks.</p>
      </div>
      <div class="benefit">
        <div class="ph"><img src="<?php sxp_img( 'tablet.webp' ); ?>" alt="A learner using a tablet" loading="lazy" decoding="async"></div>
        <h3>Tailored Learning for Every Student</h3>
        <p>We understand that every student is unique. That's why we offer personalized lesson plans and teaching styles to suit all levels of learners.</p>
      </div>
      <div class="benefit">
        <div class="ph"><img src="<?php sxp_img( 'award-2.jpg' ); ?>" alt="A tutor receiving an award" loading="lazy" decoding="async"></div>
        <h3>Flexible Tutoring Schedules</h3>
        <p>Our eTutoring platform offers flexible scheduling options, with classes running throughout the week so you can fit them around school.</p>
      </div>
    </div>
  </div>
</section>

<section class="tint members">
  <div class="wrap">
    <h2 class="deep">Members Only Exclusives</h2>
    <div class="split">
      <div>
        <h3>Free Access To Recorded Sessions &amp; many e-Resources</h3>
        <p>Get access to recorded sessions that you can watch any time.</p>
        <p>We also have many resources and textbooks you can use.</p>
      </div>
      <div class="media"><img src="<?php sxp_img( 'recording.webp' ); ?>" alt="A recorded maths lesson" loading="lazy" decoding="async"></div>
    </div>
    <div class="split flip community">
      <div class="txt">
        <h3>Be a Part of a Vibrant Community</h3>
        <p>We have a close-knit family of tutors eager to assist you.</p>
        <p>Join a community where you can share problem questions and everyone can lend a hand.</p>
        <a class="btn btn-blue" href="<?php sxp_link( 'register' ); ?>">Join Us</a>
      </div>
      <div class="media phone"><img src="<?php sxp_img( 'community.jpg' ); ?>" alt="The ScienceXperts community app" loading="lazy" decoding="async"></div>
    </div>
  </div>
</section>

<section>
  <div class="wrap center">
    <h2>How To Join Our Classes</h2>
    <div class="steps">
      <div class="step"><div class="n">1</div><h3>Register</h3><p>Register and pay a once-off registration fee of <?php echo esc_html( sxp_fact( 'fee' ) ); ?> to secure your spot for <?php echo esc_html( $sxp_year ); ?>.</p></div>
      <div class="step"><div class="n">2</div><h3>Then Choose Your Package</h3><p>Choose a package with the Subjects you want to get tutored for from <?php echo esc_html( sxp_fact( 'sale_date' ) ); ?>.</p></div>
      <div class="step"><div class="n">3<div class="tick"><svg viewBox="0 0 160 160" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#a3b6ff" stroke-width="4.2" opacity=".85"><path d="M68.6 26.2L66.4 15.9"/><path d="M86.7 25.4L88.0 15.0"/><path d="M104.1 30.6L108.7 21.1"/></g><path d="M106.0 51.0L118.0 62.0L138.0 36.0" stroke="#8ea6ff" stroke-width="7" opacity=".8"/></svg></div></div><h3>Gain Access &amp; Start Learning!</h3><p>After choosing your package, we'll add you to our learning community. You will gain access to all our existing material for <?php echo esc_html( $sxp_year ); ?>.</p></div>
    </div>
    <div class="steps-cta"><a class="btn btn-primary btn-wide" href="<?php sxp_link( 'register' ); ?>">Start</a></div>
  </div>
</section>

<section class="tint" id="packages">
  <div class="wrap center">
    <h2 class="blue">Choosing Your Package</h2>
    <p class="lead" style="margin-top:16px">We offer tutoring services for CAPS and the IEB Curriculum. Choose the option most suitable for you.</p>
    <div class="cards">
      <div class="card caps">
        <h3>CAPS</h3>
        <div class="from">from</div>
        <div class="price"><?php echo esc_html( sxp_from_price( 'caps' ) ); ?><small>per month</small></div>
        <a class="btn" href="<?php sxp_link( 'packages', array( 'curric' => 'CAPS' ) ); ?>">Learn more</a>
        <p class="fine">Cancel Anytime</p>
      </div>
      <div class="card ieb">
        <h3>IEB</h3>
        <div class="from">from</div>
        <div class="price"><?php echo esc_html( sxp_from_price( 'ieb' ) ); ?><small>per month</small></div>
        <a class="btn" href="<?php sxp_link( 'packages', array( 'curric' => 'IEB' ) ); ?>">Learn more</a>
        <p class="fine">Cancel Anytime</p>
      </div>
    </div>
    <p class="help"><strong>Not sure what to choose?</strong><br>WhatsApp Us at <a href="<?php echo esc_url( sxp_fact( 'whatsapp_link' ) ); ?>"><?php echo esc_html( sxp_fact( 'phone' ) ); ?></a> and we'll help you find a suitable package for you.</p>
  </div>
</section>

<section class="subjects">
  <div class="wrap center">
    <h2 class="deep">Subjects we offer</h2>
    <p class="lead" style="margin-top:16px">Live online classes for Grades 10 to 12. Pick the subjects you need when you choose your package.</p>
    <div class="toggle" role="tablist" aria-label="Curriculum">
<?php
$sxp_first = true;
foreach ( sxp_catalogue() as $sxp_key => $sxp_curric ) :
	?>
      <button type="button" role="tab" aria-pressed="<?php echo $sxp_first ? 'true' : 'false'; ?>" data-curric="<?php echo esc_attr( $sxp_key ); ?>"><?php echo esc_html( $sxp_curric['label'] ); ?></button>
	<?php
	$sxp_first = false;
endforeach;
?>
    </div>
<?php
$sxp_first = true;
foreach ( sxp_catalogue() as $sxp_key => $sxp_curric ) :
	?>
    <div class="grades" data-curric="<?php echo esc_attr( $sxp_key ); ?>"<?php echo $sxp_first ? '' : ' hidden'; ?>>
	<?php foreach ( $sxp_curric['grades'] as $sxp_grade => $sxp_subjects ) : ?>
      <div class="gcard">
        <div class="blob b<?php echo esc_attr( $sxp_grade ); ?>"><span><?php echo esc_html( $sxp_grade ); ?></span></div>
        <h3>Grade <?php echo esc_html( $sxp_grade ); ?></h3>
        <ul><?php foreach ( $sxp_subjects as $sxp_subject ) : ?><li><?php echo esc_html( $sxp_subject ); ?></li><?php endforeach; ?></ul>
      </div>
	<?php endforeach; ?>
    </div>
	<?php
	$sxp_first = false;
endforeach;
?>
  </div>
</section>

<section>
  <div class="wrap">
    <div class="commit">
      <div class="box">
        <div class="label">Our Commitment</div>
        <blockquote>We are dedicated to helping students achieve their academic goals and foster a passion for learning. Our approach, and experienced tutors ensure that every student receives the support they need to succeed.</blockquote>
        <cite>ScienceXperts eTutoring Team</cite>
        <a class="btn btn-secondary" href="<?php sxp_link( 'about' ); ?>">About Us</a>
      </div>
      <div class="ph"><img src="<?php sxp_img( 'commitment.jpg' ); ?>" alt="A parent and learner at a laptop" loading="lazy" decoding="async"></div>
    </div>
  </div>
</section>

<section class="cta-band">
  <div class="wrap">
    <div class="band">
      <div>
        <h2 class="deep">Secure your spot for <?php echo esc_html( $sxp_year ); ?>.</h2>
        <p class="lead">Register, choose your package and join your classes from <?php echo esc_html( sxp_fact( 'sale_date' ) ); ?>.</p>
      </div>
      <div class="band-cta">
        <a class="btn btn-blue" href="<?php sxp_link( 'register' ); ?>">Register for <?php echo esc_html( $sxp_year ); ?><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></a>
        <p>Or WhatsApp us: <a href="<?php echo esc_url( sxp_fact( 'whatsapp_link' ) ); ?>"><?php echo esc_html( sxp_fact( 'phone' ) ); ?></a></p>
      </div>
    </div>
  </div>
</section>

</main>

<?php
get_footer();
