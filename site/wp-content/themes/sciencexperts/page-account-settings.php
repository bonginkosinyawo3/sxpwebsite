<?php
/**
 * Account Settings, at /account-settings/: a person's own profile picture, details and password. Reached from the
 * profile circle.
 * The mock: mock/templates/account.html. The words are the mock's.
 * Its second tab, Subscription, shows the package, the card and the payments (inc/sub.php). A parent has a page
 * of their own for that (page-subscription.php), so a parent's Account Settings has no tabs.
 *
 * Each card shows the details and has one button; the button opens the card's form over the page (a "sheet").
 * The forms are on the page from the start, hidden, and assets/js/account.js opens and checks them. With
 * JavaScript off the button asks for the page again with the form open (?edit=details), and Close asks for
 * the page without it. What is typed is checked and saved by the plugin (inc/profile.php) before the page is drawn.
 * The boxes and the top of a sheet are printed by inc/account.php.
 *
 * The profile picture is printed into the page itself (a data: address), as it has no address of its own.
 * The tabs are a small form, so that with JavaScript off each one asks for the page again (?tab=subscription);
 * assets/js/sub.js swaps them in place.
 */

defined( 'ABSPATH' ) || exit;

$sxp_user  = wp_get_current_user();
$sxp_id    = (int) $sxp_user->ID;
$sxp_state = function_exists( 'sxp_profile_state' ) ? sxp_profile_state() : array(
	'open'   => '',
	'values' => array(),
	'errors' => array(),
	'saved'  => '',
);
$sxp_phone = function_exists( 'sxp_profile_phone' ) ? sxp_profile_phone( $sxp_id ) : '';
$sxp_day   = function_exists( 'sxp_profile_password_day' ) ? sxp_profile_password_day( $sxp_id ) : null;
$sxp_here  = sxp_url( 'account' );
$sxp_pic   = sxp_dash_picture( 'big' );
// The one-time code each form carries. Printed by hand, not with wp_nonce_field(), whose id would appear twice.
$sxp_code  = wp_create_nonce( 'sxp_account_' . $sxp_id );
// The Subscription tab: for everyone but a parent, whose Subscription page is in the menu.
// Nor for the team, who have no package: their Account Settings is the profile alone (22 Dec).
$sxp_tabs  = ! sxp_dash_is_parent() && ! sxp_dash_is_team() && function_exists( 'sxp_sub_view' );
$sxp_view  = $sxp_tabs ? sxp_sub_current() : null;
$sxp_tab   = ( $sxp_tabs && 'subscription' === sxp_asked( 'tab' ) && '' === $sxp_state['open'] ) ? 'subscription' : 'profile';

// What each box of Edit Personal Details starts with: what was typed when the form came back with a problem, else what is kept.
$sxp_fill = $sxp_state['values'] + array(
	'name'  => (string) $sxp_user->display_name,
	'phone' => $sxp_phone,
	'email' => (string) $sxp_user->user_email,
);

get_header( 'dash' );
?>
  <a class="backlink" href="<?php echo esc_url( sxp_dash_home_url() ); ?>"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>Back to Dashboard</a>
<?php sxp_dash_topbar( 'Account Settings' ); ?>

  <div class="narrow">
<?php if ( $sxp_tabs ) : ?>
    <form class="seg" id="tabs" role="tablist" data-on="<?php echo esc_attr( $sxp_tab ); ?>" method="get" action="<?php echo esc_url( $sxp_here ); ?>">
      <button type="submit" role="tab" data-tab="profile" aria-selected="<?php echo 'profile' === $sxp_tab ? 'true' : 'false'; ?>">Profile</button>
      <button type="submit" name="tab" value="subscription" role="tab" data-tab="subscription" aria-selected="<?php echo 'subscription' === $sxp_tab ? 'true' : 'false'; ?>">Subscription</button>
    </form>

<?php endif; ?>
    <div data-panel="profile" id="profile"<?php echo 'profile' === $sxp_tab ? '' : ' hidden'; ?>>
      <section class="sec">
        <div class="sec-head"><h2>Profile Picture</h2></div>
        <div class="card info">
          <div class="pic-row"><?php sxp_account_circle( $sxp_pic ); ?><p><?php echo esc_html( '' !== $sxp_pic ? 'This picture shows in the top corner of your dashboard.' : 'No picture yet. Your initial shows in the top corner of your dashboard.' ); ?></p></div>
          <div class="info-foot"><button class="btn btn-ghost" type="submit" form="acct-open" name="edit" value="picture" data-edit="picture"><?php echo esc_html( '' !== $sxp_pic ? 'Change Profile Picture' : 'Add Profile Picture' ); ?></button></div>
        </div>
      </section>
      <section class="sec">
        <div class="sec-head"><h2>Personal Details</h2></div>
        <div class="card info">
          <dl class="info-list"><div><dt>Full Name</dt><dd><?php echo esc_html( (string) $sxp_user->display_name ); ?></dd></div><div><dt>WhatsApp Number</dt><dd><?php echo esc_html( '' !== $sxp_phone ? $sxp_phone : 'Not added yet' ); ?></dd></div><div><dt>Email</dt><dd><?php echo esc_html( (string) $sxp_user->user_email ); ?></dd></div></dl>
          <div class="info-foot"><button class="btn btn-ghost" type="submit" form="acct-open" name="edit" value="details" data-edit="details">Edit Personal Details</button></div>
        </div>
      </section>
      <section class="sec">
        <div class="sec-head"><h2>Password</h2></div>
        <div class="card info">
          <dl class="info-list"><div><dt>Password</dt><dd class="dots">••••••••••</dd></div><?php if ( $sxp_day ) : ?><div><dt>Last Changed</dt><dd><?php echo esc_html( $sxp_day->format( 'j F Y' ) ); ?></dd></div><?php endif; ?></dl>
          <div class="info-foot"><button class="btn btn-ghost" type="submit" form="acct-open" name="edit" value="password" data-edit="password">Change Password</button></div>
        </div>
      </section>
    </div>
<?php if ( $sxp_tabs ) : ?>

    <div data-panel="subscription"<?php echo 'subscription' === $sxp_tab ? '' : ' hidden'; ?>>
      <div id="sub">
	<?php
	if ( $sxp_view ) {
		sxp_sub_section( $sxp_view );
	} else {
		sxp_sub_empty();
	}
	?>
      </div>
    </div>
<?php endif; ?>
  </div>

  <form id="acct-open" method="get" action="<?php echo esc_url( $sxp_here ); ?>" hidden></form>
  <form id="acct-shut" method="get" action="<?php echo esc_url( $sxp_here ); ?>" hidden></form>
<?php
// The sheets and the line after a save are printed after the phone's tab bar, outside the page, as the mock's are.
ob_start();
?>
<div class="sheet-bg" id="acct-bg"<?php echo '' !== $sxp_state['open'] ? '' : ' hidden'; ?>></div>
<?php
$sxp_errors = 'details' === $sxp_state['open'] ? $sxp_state['errors'] : array();
sxp_account_sheet_top( 'details', 'Edit Personal Details', 'details' === $sxp_state['open'] );
?>
      <form class="sheet-form" method="post" action="<?php echo esc_url( $sxp_here ); ?>" data-kept="<?php echo esc_attr( (string) $sxp_user->user_email ); ?>" novalidate>
        <input type="hidden" name="sxp_form" value="details"><input type="hidden" name="sxp_account_nonce" value="<?php echo esc_attr( $sxp_code ); ?>">

        <small class="f-err" data-form-err<?php echo isset( $sxp_errors['form'] ) ? '' : ' hidden'; ?>><?php echo esc_html( (string) ( $sxp_errors['form'] ?? '' ) ); ?></small>
<?php
sxp_account_field( 'name', 'Full Name', 'type="text" autocomplete="name" maxlength="100"', $sxp_fill['name'], $sxp_errors );
sxp_account_field( 'phone', 'WhatsApp Number', 'type="tel" inputmode="tel" autocomplete="tel" maxlength="24"', $sxp_fill['phone'], $sxp_errors );
sxp_account_field( 'email', 'Email', 'type="email" autocomplete="email" maxlength="100"', $sxp_fill['email'], $sxp_errors );
// Changing the email asks for the password (owner, 11 Dec). Its box shows once the email typed is not the one kept
// (assets/js/account.js); as the page is drawn, when the form came back with a new email; and always with JavaScript off.
$sxp_same = strtolower( trim( $sxp_fill['email'] ) ) === strtolower( (string) $sxp_user->user_email ) && ! isset( $sxp_errors['pw'] );
sxp_account_field( 'pw', 'Current Password', 'type="password" autocomplete="current-password"', null, $sxp_errors, 'Only needed when you change your email.', $sxp_same );
?>
        <noscript><style>#sheet-details .field[data-f="pw"]{display:block}</style></noscript>
        <div class="sheet-foot"><button class="btn btn-ghost" type="submit" form="acct-shut" data-close>Close</button><button class="btn btn-blue" type="submit">Save Changes</button></div>
      </form>
    </div>
  </div>
<?php
$sxp_errors = 'password' === $sxp_state['open'] ? $sxp_state['errors'] : array();
sxp_account_sheet_top( 'password', 'Change Password', 'password' === $sxp_state['open'] );
?>
      <form class="sheet-form" method="post" action="<?php echo esc_url( $sxp_here ); ?>" novalidate>
        <input type="hidden" name="sxp_form" value="password"><input type="hidden" name="sxp_account_nonce" value="<?php echo esc_attr( $sxp_code ); ?>">

        <input type="email" autocomplete="username" value="<?php echo esc_attr( (string) $sxp_user->user_email ); ?>" hidden>
        <small class="f-err" data-form-err<?php echo isset( $sxp_errors['form'] ) ? '' : ' hidden'; ?>><?php echo esc_html( (string) ( $sxp_errors['form'] ?? '' ) ); ?></small>
<?php
sxp_account_field( 'old', 'Current Password', 'type="password" autocomplete="current-password"', null, $sxp_errors );
sxp_account_field( 'new', 'New Password', 'type="password" autocomplete="new-password"', null, $sxp_errors, 'At least 8 characters.' );
?>
        <div class="sheet-foot"><button class="btn btn-ghost" type="submit" form="acct-shut" data-close>Close</button><button class="btn btn-blue" type="submit">Change Password</button></div>
      </form>
    </div>
  </div>
<?php
$sxp_errors = 'picture' === $sxp_state['open'] ? $sxp_state['errors'] : array();
sxp_account_sheet_top( 'picture', 'Profile Picture', 'picture' === $sxp_state['open'] );
?>
      <form class="pic-form" method="post" action="<?php echo esc_url( $sxp_here ); ?>" enctype="multipart/form-data" novalidate>
        <input type="hidden" name="sxp_form" value="picture"><input type="hidden" name="sxp_account_nonce" value="<?php echo esc_attr( $sxp_code ); ?>">

        <small class="f-err" data-form-err<?php echo isset( $sxp_errors['form'] ) ? '' : ' hidden'; ?>><?php echo esc_html( (string) ( $sxp_errors['form'] ?? '' ) ); ?></small>
        <div class="pic-edit"><?php sxp_account_circle( $sxp_pic, true ); ?>
          <div><button class="btn btn-ghost" type="button" id="pic-choose"><?php echo esc_html( '' !== $sxp_pic ? 'Choose Another Picture' : 'Choose A Picture' ); ?></button>
          <p class="f-hint">A clear photo of your face works best. It is cut to a square from the middle.</p>
<?php if ( '' !== $sxp_pic ) : ?>
          <button class="quiet warn" type="submit" name="sxp_remove" value="1" id="pic-remove">Remove Picture</button>
<?php endif; ?>
          </div>
        </div>
        <input type="file" id="pic-file" name="sxp_picture" accept="image/*" hidden>
        <div class="sheet-foot"><button class="btn btn-ghost" type="submit" form="acct-shut" data-close>Close</button><button class="btn btn-blue" type="submit" id="pic-save">Save Picture</button></div>
      </form>
      <noscript><style>#pic-choose{display:none}#pic-file{display:block;margin-top:22px;font:inherit;font-size:16px}</style></noscript>
    </div>
  </div>
<?php if ( '' !== $sxp_state['saved'] ) : ?>
<div class="toast show" id="toast" role="status"><?php echo esc_html( $sxp_state['saved'] ); ?></div>
<?php endif; ?>
<?php
if ( $sxp_view ) {
	sxp_sub_forms();
	sxp_sub_sheets( $sxp_view );
}
?>
<?php
get_footer( 'dash', array( 'after' => ob_get_clean() ) );
