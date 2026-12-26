<?php
/**
 * The site's icon (owner, 26 Dec): the logo's cap and pages inside a blue outline with slightly curved corners, in
 * place of WordPress's own icon. It is what a browser tab, a bookmark and a phone's home screen show for the site.
 *
 * WordPress asks for the icon by size wherever it prints one: on every page of the site, on its own log in screen,
 * in WP Admin and when a browser asks for /favicon.ico. With no icon chosen in WP Admin (Settings, General, Site
 * Icon) each of those gets ours. An icon chosen there still comes first, so the directors can change it themselves.
 * (That setting shows ours as the icon in use, since it asks the same question; Remove Site Icon there changes nothing.)
 *
 * The pictures are drawn from the logo by assets/site-icon.js and kept in assets/img/icons.
 */

defined( 'ABSPATH' ) || exit;

/**
 * Our icon for the size asked for, unless an icon was chosen in WP Admin.
 *
 * @param string $url  The chosen icon's address, or what WordPress falls back on (nothing, or its own logo).
 * @param int    $size The side asked for, in pixels: 32 for a tab, 180 for an iPhone or iPad, 192, 270 and 512.
 * @return string
 */
function sxp_site_icon_url( $url, $size = 512 ) {
	$chosen = (int) get_option( 'site_icon' );
	if ( $chosen && wp_get_attachment_image_url( $chosen, 'full' ) ) {
		return $url;
	}
	$size = (int) $size;
	if ( 180 === $size ) {
		$file = 'icon-180.png'; // white to the edge: an iPhone or iPad paints anything clear black
	} elseif ( $size <= 32 ) {
		$file = 'icon-32.png';
	} elseif ( $size <= 192 ) {
		$file = 'icon-192.png';
	} else {
		$file = 'icon-512.png';
	}
	return get_theme_file_uri( 'assets/img/icons/' . $file );
}
add_filter( 'get_site_icon_url', 'sxp_site_icon_url', 10, 2 );
