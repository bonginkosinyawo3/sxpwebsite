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
			'sale_date'     => '15 Dec 2026',
			'caps_from'     => 'R300',
			'ieb_from'      => 'R500',
			'phone'         => '063 881 8244',
			'phone_link'    => 'tel:+27638818244',
			'whatsapp_link' => 'https://wa.me/27638818244',
			'youtube'       => 'https://www.youtube.com/@ScienceXperts',
			'tiktok'        => 'https://www.tiktok.com/@sciencexperts',
		);
	}
	return isset( $facts[ $key ] ) ? $facts[ $key ] : '';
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
				12 => array( 'Mathematics', 'Physical Sciences', 'Accounting' ),
			),
		),
	);
}
