<?php
/**
 * Announcements on the dashboard: the latest two on Home, all of them on the Announcements page, and the number
 * of new ones beside Announcements in the menu.
 *
 * The announcements are the ones staff post under Registrations, Announcements (the plugin's
 * inc/announcements.php, which also says who reads which). The look and wording are the mock's
 * (mock/partials/dash-ann.html, mock/templates/announcements.html and dashboard.html).
 * Nothing on a page marks an announcement as read or not: the number in the menu is the only sign (owner, 9 Dec).
 */

defined( 'ABSPATH' ) || exit;

/**
 * The logged-in person's announcements, newest first. Each as the plugin's sxp_announcement() gives it.
 */
function sxp_news_list() {
	static $list = null;
	if ( null === $list ) {
		// A parent reads the ones sent to parents, for their learner's grade and courses. The team reads both kinds.
		$list = function_exists( 'sxp_announcements_for' ) && is_user_logged_in() ? sxp_announcements_for( sxp_dash_learner_id(), sxp_dash_is_team() ? 'team' : ( sxp_dash_is_parent() ? 'parent' : 'learner' ) ) : array();
	}
	return $list;
}

/**
 * How many of them are new, for the menu.
 */
function sxp_news_new() {
	return function_exists( 'sxp_announcements_new' ) && is_user_logged_in() ? sxp_announcements_new( get_current_user_id(), sxp_news_list() ) : 0;
}

/**
 * When an announcement was posted, in words: "today at 11:40", "yesterday", then the date ("Sunday 7 February";
 * short, for phones: "Sun 7 Feb"). A date in another year says which.
 */
function sxp_news_when( $at, $short = false ) {
	$now = sxp_live_now();
	$ago = (int) round( ( strtotime( $now->format( 'Y-m-d' ) . ' UTC' ) - strtotime( $at->format( 'Y-m-d' ) . ' UTC' ) ) / DAY_IN_SECONDS );
	if ( $ago <= 0 ) {
		return 'today at ' . $at->format( 'H:i' );
	}
	if ( 1 === $ago ) {
		return 'yesterday';
	}
	$year = $at->format( 'Y' ) === $now->format( 'Y' ) ? '' : ' Y';
	return $at->format( ( $short ? 'D j M' : 'l j F' ) . $year );
}

/**
 * Where an announcement's button leads and whether that is another website, or null when it has nowhere to go.
 *
 * @return array|null address, outside (true for another website: it opens in a new tab).
 */
function sxp_news_button( $one ) {
	if ( ! $one['button'] ) {
		return null;
	}
	if ( 'course' === $one['button']['kind'] ) {
		// Open Course: where this learner is in the course.
		static $places = null;
		if ( null === $places ) {
			$places = array();
			foreach ( function_exists( 'sxp_learner_courses' ) ? sxp_learner_courses( sxp_dash_learner_id() ) : array() as $course ) {
				$places[ $course['key'] ] = $course['link'];
			}
		}
		return isset( $places[ $one['course'] ] ) ? array( 'address' => $places[ $one['course'] ], 'outside' => false ) : null;
	}
	$address = $one['button']['address'];
	if ( '/' === substr( $address, 0, 1 ) ) {
		return array( 'address' => home_url( $address ), 'outside' => false );
	}
	return array( 'address' => $address, 'outside' => wp_parse_url( $address, PHP_URL_HOST ) !== wp_parse_url( home_url(), PHP_URL_HOST ) );
}

/**
 * Prints announcements in full: who it is from, the title, when, the whole text, its files (which open in the
 * file viewer, as a lesson's do) and its one button.
 *
 * @param array[] $list      From sxp_news_list().
 * @param int     $hide_from The first one to print hidden (the Announcements page shows six, then the rest
 *                           behind Show Earlier Announcements). 0 hides none.
 */
function sxp_news_posts( $list, $hide_from = 0 ) {
	$team = '<svg viewBox="0 0 24 24"><path d="M3 11l18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 11-5.8-1.6"/></svg>';
	$pin  = '<svg viewBox="0 0 24 24"><path d="M12 17v5M9 3h6l-1 6 3 4H7l3-4z"/></svg>';
	foreach ( array_values( $list ) as $i => $one ) {
		// The square that says who it is about: the course's own square, or the megaphone for the ScienceXperts team.
		if ( '' !== $one['subject'] ) {
			$look = sxp_subject_look( $one['subject'] );
			$tile = '<span class="ic" style="background:' . esc_attr( $look['grad'] ) . '">' . esc_html( $look['letter'] ) . '</span>';
		} else {
			$tile = '<span class="ic team">' . $team . '</span>';
		}
		$wide   = sxp_news_when( $one['at'] );
		$tight  = sxp_news_when( $one['at'], true );
		$when   = $wide === $tight ? esc_html( $wide ) : '<span class="wide">' . esc_html( $wide ) . '</span><span class="tight">' . esc_html( $tight ) . '</span>';
		$button = sxp_news_button( $one );
		echo '<article class="card post" id="a' . (int) $one['id'] . '"' . ( $hide_from && $i >= $hide_from ? ' hidden' : '' ) . '>' . "\n";
		echo '      <div class="post-head">' . $tile . '<div><h3>' . esc_html( $one['title'] ) . '</h3>' . ( $one['important'] ? '<span class="ann-imp">' . $pin . 'Important</span>' : '' ) . '<p class="m">The ScienceXperts team, ' . $when . '</p></div>' . sxp_portal_edit( 'announcement', $one['id'] ) . '</div>' . "\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- each part is escaped above.
		if ( $one['text'] ) {
			echo '      <div class="post-text">';
			foreach ( $one['text'] as $paragraph ) {
				echo '<p>' . esc_html( $paragraph ) . '</p>';
			}
			echo '</div>' . "\n";
		}
		if ( ! empty( $one['files'] ) ) {
			echo '      <ul class="resources">';
			foreach ( $one['files'] as $file ) {
				echo sxp_dash_file( $file ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- sxp_dash_file() escapes what it gives.
			}
			echo '</ul>' . "\n";
		}
		if ( $button ) {
			echo '      <div class="post-foot"><a class="btn btn-ghost small" href="' . esc_url( $button['address'] ) . '"' . ( $button['outside'] ? ' target="_blank" rel="noopener noreferrer"' : '' ) . '>' . esc_html( $one['button']['words'] ) . '</a></div>' . "\n";
		}
		echo '    </article>' . "\n";
	}
}
