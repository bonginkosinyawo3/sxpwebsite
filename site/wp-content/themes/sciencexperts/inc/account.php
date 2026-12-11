<?php
/**
 * Account Settings (page-account-settings.php): the things its cards and forms are printed with.
 * The forms open over the page in a "sheet", as in the mock (mock/templates/account.html).
 */

defined( 'ABSPATH' ) || exit;

/**
 * Prints one box of a form in a sheet, as the mock's forms have them: the label, the box, a hint, and the line
 * that says what needs fixing (hidden until there is something to say).
 *
 * @param string $id     The box's short name: the mock's (name, phone, email, pw, old, new).
 * @param string $label  The label.
 * @param string $attrs  The input's attributes, written in the page's own file.
 * @param string|null $value What the box starts with; null for a password, which is never printed.
 * @param array  $errors The messages for the form's boxes.
 * @param string $hint   A line under the box.
 * @param bool   $hidden True for a box that shows only when needed (the password under a changed email).
 */
function sxp_account_field( $id, $label, $attrs, $value, $errors, $hint = '', $hidden = false ) {
	$error = (string) ( $errors[ $id ] ?? '' );
	echo '        <div class="field' . ( '' !== $error ? ' bad' : '' ) . '" data-f="' . esc_attr( $id ) . '"' . ( $hidden ? ' hidden' : '' ) . '><label for="e-' . esc_attr( $id ) . '">' . esc_html( $label ) . '</label>';
	// phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- $attrs is written in the page's own file.
	echo '<input id="e-' . esc_attr( $id ) . '" name="sxp_' . esc_attr( $id ) . '" ' . $attrs . ( null !== $value ? ' value="' . esc_attr( $value ) . '"' : '' ) . ( '' !== $error ? ' aria-invalid="true"' : '' ) . '>';
	if ( '' !== $hint ) {
		echo '<p class="f-hint">' . esc_html( $hint ) . '</p>';
	}
	echo '<small class="f-err"' . ( '' !== $error ? '' : ' hidden' ) . '>' . esc_html( $error ) . '</small></div>' . "\n";
}

/**
 * Prints the top of a sheet: the box, its cross and its title. The cross and Close are buttons of the little
 * form #acct-shut, so that with JavaScript off they ask for the page again without the sheet.
 *
 * @param string $key   picture, details or password.
 * @param string $title The sheet's title.
 * @param bool   $open  True when the sheet is open as the page is drawn.
 */
function sxp_account_sheet_top( $key, $title, $open ) {
	echo '  <div class="sheet sub-sheet" id="sheet-' . esc_attr( $key ) . '" data-sheet="' . esc_attr( $key ) . '" role="dialog" aria-modal="true" aria-labelledby="sheet-' . esc_attr( $key ) . '-title"' . ( $open ? '' : ' hidden' ) . '>' . "\n";
	echo '    <button class="sheet-close" type="submit" form="acct-shut" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' . "\n";
	echo '    <div><h2 id="sheet-' . esc_attr( $key ) . '-title">' . esc_html( $title ) . '</h2>' . "\n";
}

/**
 * Prints a round profile picture, as the mock draws it: the picture, or the first letter of the person's name.
 *
 * @param string $pic The picture from sxp_dash_picture(), or ''.
 * @param bool   $big True for the bigger circle in the Profile Picture sheet.
 */
function sxp_account_circle( $pic, $big = false ) {
	echo '<span class="pic' . ( $big ? ' big' : '' ) . '"' . ( '' !== $pic ? ' style="background-image:url(\'' . esc_attr( $pic ) . '\')"' : '' ) . ' role="img" aria-label="' . ( '' !== $pic ? 'Your profile picture' : 'No profile picture yet' ) . '">' . ( '' !== $pic ? '' : esc_html( sxp_dash_initial() ) ) . '</span>';
}
