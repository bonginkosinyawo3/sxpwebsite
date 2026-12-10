<?php
/**
 * The people on the About Us page, in the order they are shown.
 *
 * The names and words are the ones on the previous website. 'photo' is a file in assets/img/team
 * (a square picture, 400px); a person without one is shown with the first letter of their name.
 */

defined( 'ABSPATH' ) || exit;

/**
 * Our Story, as the previous website tells it. About Us shows it, and so does each position's page
 * under Join Our Team ("A Bit About the Programme").
 */
function sxp_story() {
	return 'We are an online tutoring business in South Africa, founded by Provincial Top Achievers across different provinces in South Africa who currently study MBChB (Medicine) at the University of Cape Town (UCT). We offer affordable online tutoring services to cater for all needs of the student. We have a variety of packages, those in group tutoring and 1-on-1 private tutoring. We tutor grades 10, 11 and 12. We currently tutor on weekends but we can tutor on weekdays depending on the needs of the student. We are committed to providing quality and affordable tutoring services. The business was founded in 2023.';
}

/**
 * @param string $group 'executive' or 'tutors'.
 * @return array[] Each person: name, photo (or ''), role (or ''), about.
 */
function sxp_team( $group ) {
	$team = array(
		'executive' => array(
			array(
				'name'  => 'Bonginkosi Nyawo',
				'photo' => 'bonginkosi-nyawo.jpg',
				'role'  => 'Co-Founder, Director, Mathematics Subject Advisor & Tutor',
				'about' => 'Bonginkosi is a medical student at the University of Cape Town (UCT) and a former KwaZulu-Natal provincial top achiever. Passionate about education and academic excellence, he brings strong subject knowledge and a dedication to student success.',
			),
			array(
				'name'  => 'Lebogang Selepe',
				'photo' => 'lebogang-selepe.jpg',
				'role'  => 'Co-Founder, Director, Physical Sciences Subject Advisor & Tutor',
				'about' => 'Lebogang is a medical student at the University of Cape Town (UCT) and a former Gauteng & Kutlwanong provincial top achiever. He is committed to helping learners build confidence and excel in their studies.',
			),
		),
		'tutors'    => array(
			array(
				'name'  => 'Ndivhuwo Mukhaninga',
				'photo' => 'ndivhuwo-mukhaninga.jpg',
				'about' => "I am a Physical Sciences, Life Sciences, Geography and English FAL Tutor. I don't strive to pump content into learners but I rather strive to help them develop a method of understanding and application.",
			),
			array(
				'name'  => 'Ncha Anucha',
				'photo' => 'ncha-anucha.jpg',
				'about' => 'I am a Physical Sciences, Life Sciences and Accounting Tutor. I strive to make learning relatable by sharing relevant real-life experiences with my students, which I believe helps them retain information more effectively.',
			),
			array(
				'name'  => 'Kamogelo Mokale',
				'photo' => 'kamogelo-mokale.jpg',
				'about' => 'I am a Mathematics and Physical Sciences Tutor. I believe I have so much of a better understanding of the concepts covered in those subjects and really wish to help people with that.',
			),
			array(
				'name'  => 'Anele Buthelezi',
				'photo' => 'anele-buthelezi.jpg',
				'about' => 'I am a Mathematics, Physical Sciences, Accounting and Business Studies Tutor. One unique feature I bring into my tutoring sessions is my sense of humor. I believe learning should be challenging but also enjoyable, and humour helps create a relaxed environment where students feel comfortable asking questions and making mistakes.',
			),
			array(
				'name'  => 'Vincent Phangisa',
				'photo' => 'vincent-phangisa.jpg',
				'about' => 'I am a Mathematics and Physical Sciences Tutor. I am passionate about tutoring these subjects to empower young learners.',
			),
			array(
				'name'  => 'Yurisha Govender',
				'photo' => '',
				'about' => 'I am a Life Sciences and English FAL Tutor. Personalized approach to problem solving.',
			),
			array(
				'name'  => 'Arthur Lukhozi',
				'photo' => '',
				'about' => 'I am a Mathematics and Physical Sciences Tutor. In my tutoring sessions I always share books that my students can read in their spare time to keep themselves motivated all the time.',
			),
			array(
				// The previous website shows this picture and these words with this name. Both are to be confirmed (site/README.md).
				'name'  => 'Thabiso Masuku',
				'photo' => 'thabiso-masuku.jpg',
				'about' => 'I am a Mathematics and Physical Sciences Tutor. I believe I have so much of a better understanding of the concepts covered in those subjects and really wish to help people with that.',
			),
			array(
				'name'  => 'Ndumiso Mtambo',
				'photo' => '',
				'about' => 'I am a Mathematics and Physical Sciences Tutor. I have a passion for Science. I provide a personalised approach to problem solving.',
			),
		),
	);
	return $team[ $group ] ?? array();
}

/**
 * Prints one person's card.
 *
 * @param array $person One entry from sxp_team().
 */
function sxp_person( $person ) {
	?>
        <article class="person">
		<?php if ( $person['photo'] ) : ?>
          <img class="face" src="<?php sxp_img( 'team/' . $person['photo'] ); ?>" alt="<?php echo esc_attr( $person['name'] ); ?>" width="400" height="400" loading="lazy">
		<?php else : ?>
          <span class="face" aria-hidden="true"><?php echo esc_html( substr( $person['name'], 0, 1 ) ); ?></span>
		<?php endif; ?>
          <div>
            <h4><?php echo esc_html( $person['name'] ); ?></h4>
		<?php if ( ! empty( $person['role'] ) ) : ?>
            <p class="role"><?php echo esc_html( $person['role'] ); ?></p>
		<?php endif; ?>
            <p><?php echo esc_html( $person['about'] ); ?></p>
          </div>
        </article>
	<?php
}
