<?php
/**
 * Who gets an account on the site.
 *
 * An account is made by staff under WP Admin, Users, or by this plugin for a family that has registered
 * (plan/tech-stack.md, step 5). WordPress's setting "Anyone can register" would let anybody make one through
 * WordPress's own form or Tutor LMS's, past the Register page and its fee. It is held off here whatever
 * the setting says, so one click in WP Admin cannot open that door.
 */

defined( 'ABSPATH' ) || exit;

add_filter(
	'pre_option_users_can_register',
	function () {
		return '0'; // as WordPress keeps "off"
	}
);

// Tutor LMS asks staff on every screen of WP Admin to switch "Anyone can register" on. Its button would do
// nothing here, so the notice is left out.
add_action(
	'admin_head',
	function () {
		echo '<style>.tutor-user-registration-notice-wrapper{display:none}</style>' . "\n";
	}
);
