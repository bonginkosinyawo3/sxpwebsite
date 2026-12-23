<?php
/**
 * The settings a director fills in, under Registrations, Settings in WP Admin:
 * the prices (the registration fee, each package, the late payment fee) and the contact details the website
 * shows (owner, 23 Dec: "give directors/administrators functionalities to make changes on the website such as
 * being able to change prices of packages"), the banking details shown for an EFT, the address that hears about
 * new registrations and messages, the Paystack Secret key, and two things about package payments: whether
 * Checkout takes them, and the first day of lessons.
 *
 * What a change of price does (Proposed, see site/README.md, "What a director can change"): it shows on the
 * website at once and holds for what is bought from then on. A family already paying keeps the price they
 * started on while the number of subjects stays the same (sxp_sub_price_for()), and a registration keeps the
 * fee it was made at (sxp_registration_fee_rand()).
 *
 * The key is typed here by the owner and kept in the site's own settings. It is never shown again
 * once saved, never written to a file in this plugin, and never sent anywhere but Paystack.
 */

defined( 'ABSPATH' ) || exit;

/**
 * One setting by name: bank, account_name, account_number, branch_code, notify_email, packages_on ('1' when
 * Checkout takes package payments) or first_day (the first day of lessons, as 2027-01-18, or ''). The tutor
 * agreement is not a setting: its file is kept locked (inc/agreement.php).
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
		),
		is_array( $saved ) ? $saved : array()
	);
	if ( 'notify_email' === $key && '' === $settings['notify_email'] ) {
		return (string) get_option( 'admin_email' );
	}
	return isset( $settings[ $key ] ) ? (string) $settings[ $key ] : '';
}

/**
 * One thing a director has changed about the website, or '' when it was never changed: fee, late_fee (whole
 * rand), phone, whatsapp (ten digits), email, location, instagram, youtube, tiktok, or price:<package> (whole
 * rand), as in sxp_site_setting( 'price:caps-2' ). The theme's inc/facts.php reads the same saved list.
 */
function sxp_site_setting( $key ) {
	$saved = get_option( 'sxp_site', array() );
	$saved = is_array( $saved ) ? $saved : array();
	if ( 0 === strpos( $key, 'price:' ) ) {
		$prices = isset( $saved['prices'] ) && is_array( $saved['prices'] ) ? $saved['prices'] : array();
		$name   = substr( $key, 6 );
		return isset( $prices[ $name ] ) ? (string) (int) $prices[ $name ] : '';
	}
	return isset( $saved[ $key ] ) && is_scalar( $saved[ $key ] ) ? (string) $saved[ $key ] : '';
}

/**
 * The most a director can set each amount to, in rand. The least is R1. They are here to catch a slip of the
 * finger, such as a nought too many.
 */
function sxp_site_limits() {
	return array(
		'fee'      => 5000,
		'price'    => 50000,
		'late_fee' => 1000,
	);
}

/**
 * A package as the settings name it: "CAPS, 2 Subjects".
 */
function sxp_site_package_label( $plan, $curric ) {
	return strtoupper( $curric ) . ', ' . (int) $plan['subjects'] . ( 1 === (int) $plan['subjects'] ? ' Subject' : ' Subjects' );
}

/**
 * A typed amount as whole rand, or 0 when it is not a whole number from 1 to the most allowed.
 * "550", "R550" and "550.00" are 550. "549.50" is not a whole number of rand.
 */
function sxp_site_rand( $typed, $most ) {
	$typed = preg_replace( '/^R\s*/i', '', trim( (string) $typed ) );
	$typed = preg_replace( '/[.,]00$/', '', str_replace( ' ', '', (string) $typed ) );
	if ( 1 !== preg_match( '/^[0-9]{1,6}$/', (string) $typed ) ) {
		return 0;
	}
	$rand = (int) $typed;
	return ( $rand >= 1 && $rand <= (int) $most ) ? $rand : 0;
}

/**
 * Saves what the director typed about the website: prices and contact details. A box left empty changes nothing.
 * A value that cannot be right changes nothing either and is named in what comes back. Each change of an amount
 * is kept as a line of Activity, so the other director can see who changed it and from what.
 *
 * @return string[] The names of the boxes that were not changed because of what was typed.
 */
function sxp_site_save() {
	$before = get_option( 'sxp_site', array() );
	$site   = is_array( $before ) ? $before : array();
	$limits = sxp_site_limits();
	$bad    = array();
	$lines  = array();

	// The registration fee and the late payment fee.
	$amounts = array(
		'fee'      => array( 'Registration Fee', (int) sxp_fee_rand(), 'the registration fee' ),
		'late_fee' => array( 'Late Payment Fee', (int) sxp_late_fee_rand(), 'the late payment fee' ),
	);
	foreach ( $amounts as $name => $about ) {
		$typed = sxp_posted( $name );
		if ( '' === $typed ) {
			continue;
		}
		$rand = sxp_site_rand( $typed, $limits[ $name ] );
		if ( ! $rand ) {
			$bad[] = $about[0];
		} elseif ( $rand !== $about[1] ) {
			$site[ $name ] = $rand;
			$lines[]       = 'Changed ' . $about[2] . ' from R' . $about[1] . ' to R' . $rand . '.';
		}
	}

	// Each package's monthly price. (The form's code was checked by the caller.)
	$typed_prices = isset( $_POST['price'] ) && is_array( $_POST['price'] ) ? wp_unslash( $_POST['price'] ) : array(); // phpcs:ignore WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput -- each value is read as a whole number below.
	$prices       = isset( $site['prices'] ) && is_array( $site['prices'] ) ? $site['prices'] : array();
	foreach ( ( function_exists( 'sxp_plans' ) ? sxp_plans() : array() ) as $curric => $plans ) {
		foreach ( $plans as $plan ) {
			$typed = isset( $typed_prices[ $plan['key'] ] ) && is_string( $typed_prices[ $plan['key'] ] ) ? trim( sanitize_text_field( $typed_prices[ $plan['key'] ] ) ) : '';
			if ( '' === $typed ) {
				continue;
			}
			$label = sxp_site_package_label( $plan, $curric );
			$rand  = sxp_site_rand( $typed, $limits['price'] );
			if ( ! $rand ) {
				$bad[] = $label;
			} elseif ( $rand !== (int) $plan['price'] ) {
				$prices[ $plan['key'] ] = $rand;
				$lines[]                = 'Changed the price of ' . $label . ' from R' . (int) $plan['price'] . ' to R' . $rand . ' a month.';
			}
		}
	}
	if ( $prices ) {
		$site['prices'] = $prices;
	}

	// The contact details. Only a detail that differs from what the website shows now is kept, so one that was
	// never changed goes on following the theme. The phone numbers are kept as their ten digits.
	$fact  = function ( $name ) {
		return function_exists( 'sxp_fact' ) ? (string) sxp_fact( $name ) : '';
	};
	$phone = sxp_posted( 'phone' );
	if ( '' !== $phone ) {
		$digits = function_exists( 'sxp_phone_digits' ) ? sxp_phone_digits( $phone ) : '';
		if ( '' === $digits ) {
			$bad[] = 'Phone Number';
		} elseif ( sxp_phone_digits( $fact( 'phone' ) ) !== $digits ) {
			$site['phone'] = $digits;
		}
	}
	// WhatsApp on a number of its own. Left empty, WhatsApp follows the phone number.
	$chat = sxp_posted( 'whatsapp' );
	if ( '' === $chat ) {
		unset( $site['whatsapp'] );
	} else {
		$digits = function_exists( 'sxp_phone_digits' ) ? sxp_phone_digits( $chat ) : '';
		if ( '' === $digits ) {
			$bad[] = 'WhatsApp Number';
		} else {
			$site['whatsapp'] = $digits;
		}
	}
	$email = sxp_posted( 'site_email' );
	if ( '' !== $email ) {
		if ( ! is_email( $email ) ) {
			$bad[] = 'Email Address';
		} elseif ( sanitize_email( $email ) !== $fact( 'email' ) ) {
			$site['email'] = sanitize_email( $email );
		}
	}
	$location = sxp_posted( 'location' );
	$location = function_exists( 'mb_substr' ) ? mb_substr( $location, 0, 80 ) : substr( $location, 0, 80 );
	if ( '' !== $location && $location !== $fact( 'location' ) ) {
		$site['location'] = $location;
	}
	foreach ( array( 'instagram' => 'Instagram', 'youtube' => 'YouTube', 'tiktok' => 'TikTok' ) as $name => $label ) {
		$typed = sxp_posted( $name );
		if ( '' === $typed ) {
			continue;
		}
		$link = esc_url_raw( $typed, array( 'https' ) );
		if ( '' === $link || 0 !== strpos( $link, 'https://' ) || strlen( $link ) > 200 ) {
			$bad[] = $label;
		} elseif ( $link !== $fact( $name ) ) {
			$site[ $name ] = $link;
		}
	}

	// Loaded with every page: the public pages show these. Nothing is written when nothing changed.
	if ( $site !== ( is_array( $before ) ? $before : array() ) ) {
		update_option( 'sxp_site', $site, true );
	}
	if ( function_exists( 'sxp_did' ) ) {
		foreach ( $lines as $line ) {
			sxp_did( 'Payments', $line );
		}
	}
	return $bad;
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
		add_submenu_page( 'edit.php?post_type=sxp_registration', 'Website Settings', 'Settings', 'manage_options', 'sxp-settings', 'sxp_settings_page' );
	}
);

/**
 * The settings screen.
 */
function sxp_settings_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	$mode   = sxp_paystack_mode();
	$saved  = sxp_asked( 'sxp_saved' );
	$limits = sxp_site_limits();
	// The boxes that were not changed at the last save, as their names. Only names this page knows are shown.
	$known = array( 'Registration Fee', 'Late Payment Fee', 'Phone Number', 'WhatsApp Number', 'Email Address', 'Instagram', 'YouTube', 'TikTok' );
	foreach ( ( function_exists( 'sxp_plans' ) ? sxp_plans() : array() ) as $sxp_curric => $sxp_list ) {
		foreach ( $sxp_list as $sxp_plan ) {
			$known[] = sxp_site_package_label( $sxp_plan, $sxp_curric );
		}
	}
	$kept = array_values( array_intersect( $known, array_map( 'trim', explode( '|', sxp_asked( 'sxp_kept' ) ) ) ) );
	// The tutor agreement and the policies that go with it, and what the last save could not take of them.
	$agreement = function_exists( 'sxp_agreement_now' ) ? sxp_agreement_now() : null;
	$policies  = function_exists( 'sxp_agreement_policies' ) ? sxp_agreement_policies() : null;
	$files     = get_transient( 'sxp_settings_said_' . (int) get_current_user_id() );
	$files     = is_array( $files ) ? array_filter( $files, 'is_string' ) : array();
	delete_transient( 'sxp_settings_said_' . (int) get_current_user_id() );
	?>
	<div class="wrap">
		<h1>Website Settings</h1>
		<?php if ( '' !== $saved && $kept ) : ?>
			<div class="notice notice-warning"><p><strong>Not changed: <?php echo esc_html( implode( ', ', $kept ) ); ?>.</strong> An amount is a whole number of rand, such as 550. A phone number is a South African number of ten digits, such as 063 881 8244. A link starts with https://. Everything else was saved.</p></div>
		<?php endif; ?>
		<?php foreach ( $files as $sxp_line ) : ?>
			<div class="notice notice-error"><p><?php echo esc_html( $sxp_line ); ?></p></div>
		<?php endforeach; ?>
		<?php if ( 'yes' === $saved ) : ?>
			<div class="notice notice-success"><p>Settings saved.</p></div>
		<?php elseif ( 'badkey' === $saved ) : ?>
			<div class="notice notice-error"><p>That does not look like a Paystack Secret key. It starts with sk_test_ or sk_live_. The other settings were saved; the key was not changed.</p></div>
		<?php endif; ?>
		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" autocomplete="off" enctype="multipart/form-data">
			<input type="hidden" name="action" value="sxp_save_settings">
			<?php wp_nonce_field( 'sxp_save_settings' ); ?>

			<?php if ( function_exists( 'sxp_plans' ) ) : ?>
			<input type="hidden" name="site_listed" value="1">
			<h2>Prices</h2>
			<p>In whole rand. A new price shows on the website as soon as you save, and holds for what is bought from then on. Each change is kept under Overview, Activity, with who made it.</p>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row"><label for="sxp-fee">Registration Fee</label></th>
					<td>
						R <input class="small-text" id="sxp-fee" name="fee" type="number" min="1" max="<?php echo (int) $limits['fee']; ?>" step="1" value="<?php echo (int) sxp_fee_rand(); ?>">
						<p class="description">Paid once by each new registration. A registration already made keeps the fee it was made at, paid or not.</p>
					</td>
				</tr>
				<?php foreach ( sxp_plans() as $sxp_curric => $sxp_list ) : ?>
					<?php foreach ( $sxp_list as $sxp_plan ) : ?>
				<tr>
					<th scope="row"><label for="sxp-price-<?php echo esc_attr( $sxp_plan['key'] ); ?>"><?php echo esc_html( sxp_site_package_label( $sxp_plan, $sxp_curric ) ); ?></label></th>
					<td>R <input class="small-text" id="sxp-price-<?php echo esc_attr( $sxp_plan['key'] ); ?>" name="price[<?php echo esc_attr( $sxp_plan['key'] ); ?>]" type="number" min="1" max="<?php echo (int) $limits['price']; ?>" step="1" value="<?php echo (int) $sxp_plan['price']; ?>"> a month</td>
				</tr>
					<?php endforeach; ?>
				<?php endforeach; ?>
				<tr>
					<th scope="row">What A New Package Price Does</th>
					<td><p class="description">A family already paying keeps the price they started on while they keep the same number of subjects. A change to more or fewer subjects is priced at the new price. A package chosen but not paid for yet keeps the price it was chosen at.</p></td>
				</tr>
				<tr>
					<th scope="row"><label for="sxp-late-fee">Late Payment Fee</label></th>
					<td>
						R <input class="small-text" id="sxp-late-fee" name="late_fee" type="number" min="1" max="<?php echo (int) $limits['late_fee']; ?>" step="1" value="<?php echo (int) sxp_late_fee_rand(); ?>">
						<p class="description">Added once to a monthly payment that is still unpaid when its day is over. A payment that already carries the fee keeps it. The Terms and Conditions and the Refund Policy name this fee and follow it.</p>
					</td>
				</tr>
			</table>

			<h2>Contact Details On The Website</h2>
			<p>Shown on the public pages, in the footer, on the dashboard's Help page, in our emails and in the policies. Leave a box as it is to keep it.</p>
			<table class="form-table" role="presentation">
				<tr><th scope="row"><label for="sxp-phone">Phone Number</label></th><td><input class="regular-text" id="sxp-phone" name="phone" type="text" inputmode="tel" value="<?php echo esc_attr( sxp_fact( 'phone' ) ); ?>"></td></tr>
				<tr><th scope="row"><label for="sxp-whatsapp">WhatsApp Number</label></th><td><input class="regular-text" id="sxp-whatsapp" name="whatsapp" type="text" inputmode="tel" value="<?php echo esc_attr( '' !== sxp_site_setting( 'whatsapp' ) && function_exists( 'sxp_phone_digits' ) ? sxp_phone_digits( sxp_site_setting( 'whatsapp' ) ) : '' ); ?>"><p class="description">Only when WhatsApp is on a different number. Left empty, WhatsApp links use the phone number.</p></td></tr>
				<tr><th scope="row"><label for="sxp-site-email">Email Address</label></th><td><input class="regular-text" id="sxp-site-email" name="site_email" type="email" value="<?php echo esc_attr( sxp_fact( 'email' ) ); ?>"><p class="description">The address visitors see and write to. A reply to one of our emails goes to it too. Where new registrations are sent is set under Emails to Us, below.</p></td></tr>
				<tr><th scope="row"><label for="sxp-location">Location</label></th><td><input class="regular-text" id="sxp-location" name="location" type="text" maxlength="80" value="<?php echo esc_attr( sxp_fact( 'location' ) ); ?>"></td></tr>
				<tr><th scope="row"><label for="sxp-instagram">Instagram</label></th><td><input class="regular-text" id="sxp-instagram" name="instagram" type="url" value="<?php echo esc_attr( sxp_fact( 'instagram' ) ); ?>"></td></tr>
				<tr><th scope="row"><label for="sxp-youtube">YouTube</label></th><td><input class="regular-text" id="sxp-youtube" name="youtube" type="url" value="<?php echo esc_attr( sxp_fact( 'youtube' ) ); ?>"></td></tr>
				<tr><th scope="row"><label for="sxp-tiktok">TikTok</label></th><td><input class="regular-text" id="sxp-tiktok" name="tiktok" type="url" value="<?php echo esc_attr( sxp_fact( 'tiktok' ) ); ?>"></td></tr>
			</table>
			<?php endif; ?>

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
			</table>
			<h2>Tutor Agreement</h2>
			<p>An approved tutor applicant reads the agreement on their page, fills in their details and signs it, with a witness. The signed copy is a PDF with the details filled in, each signature in its place and the initials at the bottom of every page.</p>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row"><label for="sxp-agreement-file">Tutor Agreement</label></th>
					<td>
						<?php if ( $agreement ) : ?>
						<p><strong><?php echo esc_html( $agreement['name'] ); ?></strong>, uploaded on <?php echo esc_html( wp_date( 'j F Y', $agreement['at'] ) ); ?>.</p>
						<p>The site found where to fill in: <?php echo esc_html( implode( ', ', sxp_agreement_found_words( $agreement['found'] ) ) ); ?>.</p>
						<?php else : ?>
						<p>None yet. An approved applicant is told the agreement is on its way and cannot sign yet.</p>
						<?php endif; ?>
						<p><input id="sxp-agreement-file" name="agreement_file" type="file" accept=".docx"></p>
						<p class="description">A Word file (.docx). The site reads the agreement's words from it and lays them out itself, so the page and the PDF do not look exactly like the Word page. It fills in a line of underscores after Full Name, after ID No. and in Signed at … on this … day of … 20…, puts each signature on the line of underscores above Tutor, Witness and For and on behalf of, and fills in the empty cells of a table. The file is kept locked and is never in the Media Library. A new file is for people who sign from then on: an agreement that is already signed keeps its words.</p>
					</td>
				</tr>
				<tr>
					<th scope="row"><label for="sxp-policies-file">Important Policies For Tutors</label></th>
					<td>
						<?php if ( $policies ) : ?>
						<p><strong><?php echo esc_html( $policies['name'] ); ?></strong>, uploaded on <?php echo esc_html( wp_date( 'j F Y', $policies['at'] ) ); ?>.</p>
						<?php else : ?>
						<p>None yet.</p>
						<?php endif; ?>
						<p><input id="sxp-policies-file" name="policies_file" type="file" accept="application/pdf,.pdf"></p>
						<p class="description">A PDF. It is offered beside the agreement to read before signing, and on a tutor's Help page afterwards. Kept locked: only the team and approved applicants open it. A new file takes the place of the old one.</p>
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
			),
			false
		);

		// The tutor positions that are closed: every position whose tick was taken off (the theme's inc/jobs.php).
		if ( '1' === sxp_posted( 'jobs_listed' ) && function_exists( 'sxp_jobs_all' ) ) {
			// Every tick is read, however many positions there are (the form's code was checked above).
			$open = isset( $_POST['jobs_open'] ) && is_array( $_POST['jobs_open'] ) ? array_map( 'sanitize_key', array_filter( wp_unslash( $_POST['jobs_open'] ), 'is_string' ) ) : array(); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput -- each value is cleaned by sanitize_key().
			update_option( 'sxp_jobs_closed', array_values( array_diff( array_keys( sxp_jobs_all() ), $open ) ), false );
		}

		// The tutor agreement and its policies: a file that was sent is read, locked and kept (inc/agreement.php).
		// What could not be taken is said on the page once, to the director who sent it.
		$said = function_exists( 'sxp_agreement_take' ) ? sxp_agreement_take() : array();
		if ( $said ) {
			set_transient( 'sxp_settings_said_' . (int) get_current_user_id(), $said, 5 * MINUTE_IN_SECONDS );
		}

		// The prices and the contact details: only when the form that was sent holds them.
		$kept = '1' === sxp_posted( 'site_listed' ) ? sxp_site_save() : array();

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
		wp_safe_redirect( admin_url( 'edit.php?post_type=sxp_registration&page=sxp-settings&sxp_saved=' . $result . ( $kept ? '&sxp_kept=' . rawurlencode( implode( '|', $kept ) ) : '' ) ) );
		exit;
	}
);
