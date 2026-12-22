<?php
/**
 * Join Our Team: the tutor positions that are open.
 *
 * The list is the one on the previous website's Join Our Team page (10 Dec 2026), except that IEB Grade 12 has
 * Life Sciences instead of Accounting since 17 Dec (owner: IEB Grade 12 has no Accounting).
 *
 * An administrator opens or closes a position under WP Admin, Registrations, Settings, Tutor Positions (22 Dec,
 * closing gap A7): the Join Our Team page, each position's page and the list in the application form all follow
 * it. A position that is not in the list at all is added to sxp_jobs_all() here.
 */

defined( 'ABSPATH' ) || exit;

/**
 * Every position we have, open or closed. Its key is what the address carries (?job=caps-12-maths); its title is
 * written the way the previous website wrote it: "Gr. 12 CAPS Maths Tutor".
 *
 * @return array[] key => array( key, curric, grade, subject, title ).
 */
function sxp_jobs_all() {
	static $jobs = null;
	if ( null !== $jobs ) {
		return $jobs;
	}
	// Curriculum => grades => subjects, in the order the positions are shown.
	$open = array(
		'caps' => array(
			'12'    => array( 'Maths', 'Life Sciences', 'Physical Sciences', 'Accounting', 'Economics' ),
			'10/11' => array( 'Maths', 'Physical Sciences', 'Accounting', 'Life Sciences' ),
			'11'    => array( 'Geography' ),
		),
		'ieb'  => array(
			'12'    => array( 'Life Sciences', 'Maths', 'Physical Sciences' ), // Life Sciences in Accounting's place (owner, 17 Dec)
			'10/11' => array( 'Maths', 'Physical Sciences' ),
		),
	);
	$jobs = array();
	foreach ( $open as $curric => $grades ) {
		foreach ( $grades as $grade => $subjects ) {
			foreach ( $subjects as $subject ) {
				$key          = strtolower( trim( preg_replace( '/[^A-Za-z0-9]+/', '-', $curric . ' ' . $grade . ' ' . $subject ), '-' ) );
				$jobs[ $key ] = array(
					'key'     => $key,
					'curric'  => $curric,
					'grade'   => (string) $grade,
					'subject' => $subject,
					'title'   => 'Gr. ' . $grade . ' ' . sxp_curric_label( $curric ) . ' ' . $subject . ' Tutor',
				);
			}
		}
	}
	return $jobs;
}

/**
 * The positions that are open: every position but the ones an administrator closed in Settings.
 *
 * @return array[] As sxp_jobs_all().
 */
function sxp_jobs() {
	$closed = get_option( 'sxp_jobs_closed', array() );
	return array_diff_key( sxp_jobs_all(), array_flip( array_filter( is_array( $closed ) ? $closed : array(), 'is_string' ) ) );
}

/**
 * One open position by its key, or null when there is no such position or it is closed.
 */
function sxp_job( $key ) {
	$jobs = sxp_jobs();
	return ( is_string( $key ) && isset( $jobs[ $key ] ) ) ? $jobs[ $key ] : null;
}

/**
 * The open positions of one curriculum.
 */
function sxp_jobs_for( $curric ) {
	return array_filter(
		sxp_jobs(),
		function ( $job ) use ( $curric ) {
			return $job['curric'] === $curric;
		}
	);
}

/**
 * "1 position" or "10 positions".
 */
function sxp_position_words( $count ) {
	return $count . ( 1 === (int) $count ? ' position' : ' positions' );
}

/**
 * The position named in the address of the Join Our Team page (?job=...), or null.
 */
function sxp_job_asked() {
	// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- a public page reading which position to show.
	return sxp_job( isset( $_GET['job'] ) && is_string( $_GET['job'] ) ? sanitize_key( wp_unslash( $_GET['job'] ) ) : '' );
}

// A position's page is named after the position in the browser's tab.
add_filter(
	'document_title_parts',
	function ( $parts ) {
		if ( is_page( 'join-our-team' ) ) {
			$job = sxp_job_asked();
			if ( $job ) {
				$parts['title'] = $job['title'];
			}
		}
		return $parts;
	}
);
