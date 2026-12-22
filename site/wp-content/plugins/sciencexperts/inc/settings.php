<?php
/**
 * The settings staff fill in, under Registrations, Settings in WP Admin:
 * the banking details shown for an EFT, the address that hears about new registrations and messages,
 * the Paystack Secret key, and two things about package payments: whether Checkout takes them, and the
 * first day of lessons.
 *
 * The key is typed here by the owner and kept in the site's own settings. It is never shown again
 * once saved, never written to a file in this plugin, and never sent anywhere but Paystack.
 */

defined( 'ABSPATH' ) || exit;

/**
 * One setting by name: bank, account_name, account_number, branch_code, notify_email, packages_on ('1' when
 * Checkout takes package payments), first_day (the first day of lessons, as 2027-01-18, or '') or agreement (the
 * number of the tutor agreement's PDF in the Media Library, or '').
 */
function sxp_setting( $key ) {
	$saved    = get_option( 'sxp_settings', array() );
	$settings = array_merge(
		array(
			'bank'           => '',
			'account_name'   => 'ScienceXperts eTutoring',
			'account_number' => '',
			'branch_code'    => '',
			'notify_email'   => '',
			'packages_on'    => '',
			'first_day'      => '',
			'agreement'      => '',
		),
		is_array( $saved ) ? $saved : array()
	);
	if ( 'notify_email' === $key && '' === $settings['notify_email'] ) {
		return (string) get_option( 'admin_email' );
	}
	return isset( $settings[ $key ] ) ? (string) $settings[ $key ] : '';
}

/**
 * The PDFs in the Media Library, newest first, as their numbers, for choosing the tutor agreement.
 */
function sxp_settings_pdfs() {
	return (array) get_posts(
		array(
			'post_type'      => 'attachment',
			'post_status'    => 'inherit',
			'post_mime_type' => 'application/pdf',
			'posts_per_page' => 50,
			'orderby'        => 'date',
			'order'          => 'DESC',
			'fields'         => 'ids',
		)
	);
}

/**
 * The Paystack Secret key, or '' when none is saved.
 */
function sxp_paystack_secret() {
	$key = get_option( 'sxp_paystack_secret', '' );
	return is_string( $key ) ? trim( $key ) : '';
}

/**
 * Which kind of key is saved: 'test', 'live' or '' for none. Paystack's keys start with sk_test_ or sk_live_.
 */
function sxp_paystack_mode() {
	$key = sxp_paystack_secret();
	if ( 0 === strpos( $key, 'sk_live_' ) ) {
		return 'live';
	}
	return 0 === strpos( $key, 'sk_test_' ) ? 'test' : '';
}

add_action(
	'admin_menu',
	function () {
		add_submenu_page( 'edit.php?post_type=sxp_registration', 'Registration Settings', 'Settings', 'manage_options', 'sxp-settings', 'sxp_settings_page' );
	}
);

/**
 * The settings screen.
 */
function sxp_settings_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	$mode  = sxp_paystack_mode();
	$saved = sxp_asked( 'sxp_saved' );
	?>
	<div class="wrap">
		<h1>Registration Settings</h1>
		<?php if ( 'yes' === $saved ) : ?>
			<div class="notice notice-success"><p>Settings saved.</p></div>
		<?php elseif ( 'badkey' === $saved ) : ?>
			<div class="notice notice-error"><p>That does not look like a Paystack Secret key. It starts with sk_test_ or sk_live_. The other settings were saved; the key was not changed.</p></div>
		<?php endif; ?>
		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" autocomplete="off">
			<input type="hidden" name="action" value="sxp_save_settings">
			<?php wp_nonce_field( 'sxp_save_settings' ); ?>

			<h2>Banking Details for EFT</h2>
			<p>Shown on the registration page to someone who chooses to pay by EFT.</p>
			<table class="form-table" role="presentation">
				<tr><th scope="row"><label for="sxp-bank">Bank</label></th><td><input class="regular-text" id="sxp-bank" name="bank" type="text" value="<?php echo esc_attr( sxp_setting( 'bank' ) ); ?>"></td></tr>
				<tr><th scope="row"><label for="sxp-account-name">Account Name</label></th><td><input class="regular-text" id="sxp-account-name" name="account_name" type="text" value="<?php echo esc_attr( sxp_setting( 'account_name' ) ); ?>"></td></tr>
				<tr><th scope="row"><label for="sxp-account-number">Account Number</label></th><td><input class="regular-text" id="sxp-account-number" name="account_number" type="text" value="<?php echo esc_attr( sxp_setting( 'account_number' ) ); ?>"></td></tr>
				<tr><th scope="row"><label for="sxp-branch-code">Branch Code</label></th><td><input class="regular-text" id="sxp-branch-code" name="branch_code" type="text" value="<?php echo esc_attr( sxp_setting( 'branch_code' ) ); ?>"><p class="description">Optional. Left out of the page when empty.</p></td></tr>
			</table>

			<h2>Emails to Us</h2>
			<table class="form-table" role="presentation">
				<tr><th scope="row"><label for="sxp-notify">Send New Registrations and Messages To</label></th><td><input class="regular-text" id="sxp-notify" name="notify_email" type="email" value="<?php echo esc_attr( sxp_setting( 'notify_email' ) ); ?>"></td></tr>
			</table>

			<h2>Paystack</h2>
			<p>
				<?php if ( 'live' === $mode ) : ?>
					<strong>A live key is saved.</strong> Real payments are taken.
				<?php elseif ( 'test' === $mode ) : ?>
					<strong>A test key is saved.</strong> No real money is taken, and the payment page says so.
				<?php else : ?>
					<strong>No key is saved.</strong> "Pay Online" is switched off on the registration page until one is.
				<?php endif; ?>
			</p>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row"><label for="sxp-key">Secret Key</label></th>
					<td>
						<input class="regular-text" id="sxp-key" name="paystack_secret" type="password" value="" autocomplete="new-password" placeholder="<?php echo esc_attr( $mode ? 'Leave empty to keep the saved key' : 'sk_test_… or sk_live_…' ); ?>">
						<p class="description">From the Paystack dashboard: Settings, API Keys &amp; Webhooks. Use the Test key on the test copy of the site and the Live key on the real site only. A saved key is never shown again.</p>
						<?php if ( $mode ) : ?>
							<p><label><input type="checkbox" name="paystack_remove" value="1"> Remove the saved key</label></p>
						<?php endif; ?>
					</td>
				</tr>
			</table>

			<h2>Package Payments</h2>
			<p>A family pays the first month on Paystack's page from Checkout. After that the saved card is charged by itself on the same day of each month, until November. See site/README.md, "How package payments go".</p>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row">Checkout</th>
					<td>
						<label><input type="checkbox" name="packages_on" value="1"<?php checked( '1', sxp_setting( 'packages_on' ) ); ?>> Take package payments on the website</label>
						<p class="description">Leave this off until a test payment has gone through with a Test key. While it is off, or while no key is saved, Checkout shows the family's choice and says online payment is not switched on yet. Monthly payments of packages already bought carry on either way.</p>
					</td>
				</tr>
				<tr>
					<th scope="row"><label for="sxp-first-day">First Day of Lessons</label></th>
					<td>
						<input id="sxp-first-day" name="first_day" type="date" value="<?php echo esc_attr( sxp_setting( 'first_day' ) ); ?>">
						<p class="description">Optional. A family that pays before this day pays for the month that starts on it, and their next payment is a month after it. Left empty, the month starts on the day they pay.</p>
					</td>
				</tr>
				<tr>
					<th scope="row"><label for="sxp-agreement">Tutor Agreement</label></th>
					<td>
						<select id="sxp-agreement" name="agreement">
							<option value="">None yet</option>
							<?php foreach ( sxp_settings_pdfs() as $sxp_pdf ) : ?>
							<option value="<?php echo (int) $sxp_pdf; ?>"<?php selected( (int) sxp_setting( 'agreement' ), (int) $sxp_pdf ); ?>><?php echo esc_html( '' !== trim( (string) get_the_title( $sxp_pdf ) ) ? get_the_title( $sxp_pdf ) : basename( (string) wp_get_attachment_url( $sxp_pdf ) ) ); ?></option>
							<?php endforeach; ?>
						</select>
						<p class="description">The agreement an approved tutor applicant reads and signs. Add the PDF under Media first, then choose it here. While none is chosen, an approved applicant is told the agreement is on its way and cannot sign yet.</p>
					</td>
				</tr>
			</table>
			<?php if ( function_exists( 'sxp_jobs_all' ) ) : ?>
			<h2>Tutor Positions</h2>
			<p>The positions on the Join Our Team page. Take the tick off to close a position: it leaves the page and the application form, and nobody can apply for it. Applications already sent stay as they are.</p>
			<input type="hidden" name="jobs_listed" value="1">
			<fieldset>
				<legend class="screen-reader-text">Open positions</legend>
				<?php
				$sxp_open = sxp_jobs();
				foreach ( sxp_jobs_all() as $sxp_job ) :
					?>
				<label style="display:block;margin:6px 0"><input type="checkbox" name="jobs_open[]" value="<?php echo esc_attr( $sxp_job['key'] ); ?>"<?php checked( isset( $sxp_open[ $sxp_job['key'] ] ) ); ?>> <?php echo esc_html( $sxp_job['title'] ); ?></label>
				<?php endforeach; ?>
			</fieldset>
			<?php endif; ?>
			<?php submit_button( 'Save Settings' ); ?>
		</form>
	</div>
	<?php
}

add_action(
	'admin_post_sxp_save_settings',
	function () {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( 'You are not allowed to change these settings.' );
		}
		check_admin_referer( 'sxp_save_settings' );

		update_option(
			'sxp_settings',
			array(
				'bank'           => sxp_posted( 'bank' ),
				'account_name'   => sxp_posted( 'account_name' ),
				'account_number' => sxp_posted( 'account_number' ),
				'branch_code'    => sxp_posted( 'branch_code' ),
				'notify_email'   => sxp_posted( 'notify_email', 'email' ),
				'packages_on'    => '' !== sxp_posted( 'packages_on' ) ? '1' : '',
				'first_day'      => 1 === preg_match( '/^\d{4}-\d{2}-\d{2}$/', sxp_posted( 'first_day' ) ) ? sxp_posted( 'first_day' ) : '',
				'agreement'      => (int) sxp_posted( 'agreement' ) > 0 ? (string) (int) sxp_posted( 'agreement' ) : '',
			),
			false
		);

		// The tutor positions that are closed: every position whose tick was taken off (the theme's inc/jobs.php).
		if ( '1' === sxp_posted( 'jobs_listed' ) && function_exists( 'sxp_jobs_all' ) ) {
			// Every tick is read, however many positions there are (the form's code was checked above).
			$open = isset( $_POST['jobs_open'] ) && is_array( $_POST['jobs_open'] ) ? array_map( 'sanitize_key', array_filter( wp_unslash( $_POST['jobs_open'] ), 'is_string' ) ) : array(); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput -- each value is cleaned by sanitize_key().
			update_option( 'sxp_jobs_closed', array_values( array_diff( array_keys( sxp_jobs_all() ), $open ) ), false );
		}

		$result = 'yes';
		// phpcs:ignore WordPress.Security.ValidatedSanitizedInput -- a key, checked against its exact shape below and never printed.
		$key = isset( $_POST['paystack_secret'] ) && is_string( $_POST['paystack_secret'] ) ? trim( wp_unslash( $_POST['paystack_secret'] ) ) : '';
		if ( '' !== sxp_posted( 'paystack_remove' ) ) {
			delete_option( 'sxp_paystack_secret' );
		} elseif ( '' !== $key ) {
			if ( preg_match( '/^sk_(test|live)_[A-Za-z0-9]{10,}$/', $key ) ) {
				// Not loaded with every page: only read when a payment is started or checked.
				update_option( 'sxp_paystack_secret', $key, false );
			} else {
				$result = 'badkey';
			}
		}
		wp_safe_redirect( admin_url( 'edit.php?post_type=sxp_registration&page=sxp-settings&sxp_saved=' . $result ) );
		exit;
	}
);
