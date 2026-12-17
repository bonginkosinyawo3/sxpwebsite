<?php
/**
 * Choosing a file from the Media Library in a box in WP Admin (a resource's files, an announcement's files).
 * Such a file is the Media Library's own: anyone who has its address can open it, so nothing private goes there.
 * The files people send (a Proof of Payment, an applicant's documents) are not chosen this way: see inc/files.php.
 *
 * @package ScienceXperts
 */

defined( 'ABSPATH' ) || exit;

/**
 * How many of the Media Library's files a list offers, the newest first. A file already chosen is always among them.
 */
function sxp_media_most() {
	return 300;
}

/**
 * The Media Library's files to choose from: the newest sxp_media_most(), with the chosen ones added in front when
 * they are older than that.
 *
 * @param int[] $chosen The files already chosen.
 * @param int   $by     Only the files this person put there (their account number), or 0 for everyone's.
 * @return int[]
 */
function sxp_media_choices( $chosen = array(), $by = 0 ) {
	$ask = array(
		'post_type'      => 'attachment',
		'post_status'    => 'inherit',
		'posts_per_page' => sxp_media_most(),
		'orderby'        => 'date',
		'order'          => 'DESC',
		'fields'         => 'ids',
		'no_found_rows'  => true,
	);
	if ( $by ) {
		$ask['author'] = (int) $by;
	}
	$media = array_map( 'intval', get_posts( $ask ) );
	foreach ( array_reverse( array_map( 'intval', $chosen ) ) as $file ) {
		if ( $file && wp_get_attachment_url( $file ) && ! in_array( $file, $media, true ) ) {
			array_unshift( $media, $file );
		}
	}
	return $media;
}

/**
 * Prints a list to choose one file from, with Choose From Media Library beside it: WordPress's own window, which
 * also takes a new upload. The button shows once sxp_media_script() has run; without JavaScript the list works alone.
 *
 * @param string $id      The list's id.
 * @param string $name    The name it is sent under.
 * @param int    $chosen  The file chosen, or 0.
 * @param int[]  $choices From sxp_media_choices().
 * @param string $none    The words of the first choice, which is no file.
 */
function sxp_media_select( $id, $name, $chosen, $choices, $none ) {
	echo '<select id="' . esc_attr( $id ) . '" name="' . esc_attr( $name ) . '">';
	echo '<option value="">' . esc_html( $none ) . '</option>';
	foreach ( $choices as $one ) {
		$url = wp_get_attachment_url( (int) $one );
		if ( ! $url ) {
			continue;
		}
		$item = get_post( (int) $one );
		$base = wp_basename( (string) wp_parse_url( (string) $url, PHP_URL_PATH ) );
		echo '<option value="' . (int) $one . '"' . selected( (int) $chosen, (int) $one, false ) . '>' . esc_html( ( $item && '' !== trim( (string) $item->post_title ) ? $item->post_title . ', ' : '' ) . $base ) . '</option>';
	}
	echo '</select> <button type="button" class="button sxp-media-pick" data-for="' . esc_attr( $id ) . '" hidden>Choose From Media Library</button>';
}

/**
 * Prints the script behind every Choose From Media Library button in the box. The file picked in WordPress's
 * window becomes the list's choice (added to the list when it is not there yet).
 */
function sxp_media_script() {
	echo '<script>(function(){if(!window.wp||!wp.media)return;[].forEach.call(document.querySelectorAll(".sxp-media-pick"),function(b){var s=document.getElementById(b.getAttribute("data-for"));if(!s)return;b.hidden=false;var f;b.addEventListener("click",function(){if(!f){f=wp.media({title:"Choose A File",button:{text:"Use This File"},multiple:false});f.on("select",function(){var a=f.state().get("selection").first().toJSON(),id=String(a.id),o=[].find.call(s.options,function(x){return x.value===id;});if(!o){o=document.createElement("option");o.value=id;o.textContent=(a.title?a.title+", ":"")+(a.filename||"");s.insertBefore(o,s.options[1]||null);}s.value=id;});}f.open();});});})();</script>';
}

/**
 * A file sent from such a list, when it is one: the number of a file in the Media Library that has an address.
 *
 * @return int The file, or 0.
 */
function sxp_media_posted( $typed ) {
	$typed = (string) $typed;
	return ( preg_match( '/^[1-9][0-9]{0,18}$/', $typed ) && 'attachment' === get_post_type( (int) $typed ) && wp_get_attachment_url( (int) $typed ) ) ? (int) $typed : 0;
}

/**
 * Files of the Media Library as a page shows them: name (the file's title in the Media Library, or its file name),
 * address and the short word for its kind. A file deleted since it was chosen is left out.
 *
 * @param int[] $ids
 * @return array[] Each with name, url and word, as sxp_lesson_files() gives them.
 */
function sxp_media_files( $ids ) {
	$files = array();
	foreach ( is_array( $ids ) ? $ids : array() as $id ) {
		$url = is_scalar( $id ) ? wp_get_attachment_url( (int) $id ) : false;
		if ( ! $url ) {
			continue;
		}
		$path    = (string) wp_parse_url( (string) $url, PHP_URL_PATH );
		$item    = get_post( (int) $id );
		$name    = $item ? trim( (string) $item->post_title ) : '';
		$files[] = array(
			'name' => '' !== $name ? $name : wp_basename( $path ),
			'url'  => (string) $url,
			'word' => sxp_file_word( pathinfo( $path, PATHINFO_EXTENSION ) ),
		);
	}
	return $files;
}
