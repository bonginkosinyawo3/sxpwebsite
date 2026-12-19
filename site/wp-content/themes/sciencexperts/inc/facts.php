<?php
/**
 * The figures and contact details the public pages show, in one place.
 *
 * They mirror the project notes: prices and the class catalogue in context/offer.md,
 * contact details in context/business.md. Change a figure here and every page follows.
 * Later these come from Tutor LMS and the site's settings.
 */

defined( 'ABSPATH' ) || exit;

/**
 * One fact by name, for example sxp_fact( 'fee' ).
 */
function sxp_fact( $key ) {
	static $facts = null;
	if ( null === $facts ) {
		$facts = array(
			'year'          => '2027',
			'fee'           => 'R125',
			'sale_starts'   => '2026-12-15',
			'phone'         => '063 881 8244',
			'phone_link'    => 'tel:+27638818244',
			'whatsapp_link' => 'https://wa.me/27638818244',
			'email'         => 'sciencexpertstutoring@gmail.com',
			'location'      => 'Observatory, Cape Town',
			// The company an invoice is made out to, as on the owner's invoice sheets (the Task Log's PDF).
			'company'       => 'ScienceXperts (Pty) Ltd',
			'company_no'    => '2026/599294/07',
			'address'       => '129 Main Rd, Observatory, Cape Town, 7925',
			'instagram'     => 'https://www.instagram.com/sciencexperts/',
			'youtube'       => 'https://www.youtube.com/@ScienceXperts',
			'tiktok'        => 'https://www.tiktok.com/@sciencexperts',
		);
		// The sale date as the pages write it: "15 Dec 2026".
		$facts['sale_date'] = gmdate( 'j M Y', strtotime( $facts['sale_starts'] . ' 00:00:00 UTC' ) );
	}
	return isset( $facts[ $key ] ) ? $facts[ $key ] : '';
}

/**
 * Today's date in South Africa, written like 2026-12-15.
 */
function sxp_today() {
	$now = new DateTimeImmutable( 'now', new DateTimeZone( 'Africa/Johannesburg' ) );
	return apply_filters( 'sxp_today', $now->format( 'Y-m-d' ) );
}

/**
 * How a subject shows on the dashboard: the letter in its square, the square's colour, and its colour in the timetable.
 * The colours are the owner's (context/brand.md, "Subject colours"); the mock holds the same in mock/data.js.
 */
function sxp_subject_look( $subject ) {
	$colours = array(
		'Mathematics'       => array( '#3f86dc', '#4e90df' ),
		'Physical Sciences' => array( '#8a63d2', '#936fd6' ),
		'Life Sciences'     => array( '#3d9f70', '#4da77b' ),
		'Accounting'        => array( '#d85a5a', '#db6767' ),
		'Geography'         => array( '#b98a2e', '#bf933f' ),
		'Economics'         => array( '#d9619e', '#dc6ea6' ),
	);
	// A subject with no colour of its own yet takes the main blue.
	$pair = isset( $colours[ $subject ] ) ? $colours[ $subject ] : array( '#19578f', '#2a72b2' );
	return array(
		'letter' => strtoupper( substr( (string) $subject, 0, 1 ) ),
		'grad'   => 'linear-gradient(150deg,' . $pair[0] . ',' . $pair[1] . ')',
		'colour' => $pair[0], // the small square beside the subject in the timetable
	);
}

/**
 * Are the packages on sale yet? True from the sale date onwards.
 * Lines that announce the sale date are left out from that day (owner, 10 Dec 2026).
 */
function sxp_on_sale() {
	return sxp_today() >= sxp_fact( 'sale_starts' );
}

/**
 * The monthly group packages, per curriculum. A price of null means "not confirmed yet".
 * Each subject brings 3 live lessons a week, 12 a month.
 */
function sxp_plans() {
	return array(
		'caps' => array(
			array( 'key' => 'caps-1', 'subjects' => 1, 'price' => 300 ),
			array( 'key' => 'caps-2', 'subjects' => 2, 'price' => 500 ),
			array( 'key' => 'caps-3', 'subjects' => 3, 'price' => 700 ),
			array( 'key' => 'caps-4', 'subjects' => 4, 'price' => 850 ),
		),
		'ieb'  => array(
			array( 'key' => 'ieb-1', 'subjects' => 1, 'price' => 500 ),
			array( 'key' => 'ieb-2', 'subjects' => 2, 'price' => 900 ),
			array( 'key' => 'ieb-3', 'subjects' => 3, 'price' => 1250 ),
		),
	);
}

/**
 * One package by its key, for example sxp_plan( 'caps-2' ), with its curriculum added as 'curric'.
 * Null when there is no such package.
 */
function sxp_plan( $key ) {
	foreach ( sxp_plans() as $curric => $plans ) {
		foreach ( $plans as $plan ) {
			if ( $plan['key'] === $key ) {
				return $plan + array( 'curric' => $curric );
			}
		}
	}
	return null;
}

/**
 * Live lessons a week for each subject in a package.
 */
function sxp_lessons_per_week() {
	return 3;
}

/**
 * The lowest confirmed monthly price for a curriculum, for example "R300".
 */
function sxp_from_price( $curric ) {
	$plans  = sxp_plans();
	$prices = array();
	foreach ( isset( $plans[ $curric ] ) ? $plans[ $curric ] : array() as $plan ) {
		if ( null !== $plan['price'] ) {
			$prices[] = $plan['price'];
		}
	}
	return $prices ? 'R' . min( $prices ) : '';
}

/**
 * The name of a curriculum as it is written on the pages, for example "CAPS".
 */
function sxp_curric_label( $curric ) {
	$catalogue = sxp_catalogue();
	return isset( $catalogue[ $curric ] ) ? $catalogue[ $curric ]['label'] : '';
}

/**
 * The subjects offered in each grade, per curriculum.
 */
function sxp_catalogue() {
	return array(
		'caps' => array(
			'label'  => 'CAPS',
			'grades' => array(
				10 => array( 'Mathematics', 'Physical Sciences', 'Life Sciences', 'Accounting' ),
				11 => array( 'Mathematics', 'Physical Sciences', 'Life Sciences', 'Geography', 'Accounting' ),
				12 => array( 'Mathematics', 'Physical Sciences', 'Life Sciences', 'Geography', 'Accounting', 'Economics' ),
			),
		),
		'ieb'  => array(
			'label'  => 'IEB',
			'grades' => array(
				10 => array( 'Mathematics', 'Physical Sciences' ),
				11 => array( 'Mathematics', 'Physical Sciences' ),
				12 => array( 'Mathematics', 'Physical Sciences', 'Life Sciences' ), // Life Sciences, not Accounting (owner, 17 Dec)
			),
		),
	);
}
