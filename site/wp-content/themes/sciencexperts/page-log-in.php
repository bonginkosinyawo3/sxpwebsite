<?php
/**
 * Log In. From mock/templates/login.html. The wording is the owner's: change it there first, then here.
 * The working parts (logging in, sending the reset link) are in inc/login.php.
 *
 * The page stands alone: no site header, menu or footer. It holds three steps and shows one:
 * the log in form, "Forgot Your Password?" and "Check Your Email". assets/js/login.js moves between them
 * without loading the page again; without JavaScript the links load the same steps from the server.
 * A fourth, "Set Your Password", is only drawn for the link in an email to set a password (the mock has no such
 * step: its wording is ours, Proposed).
 */

defined( 'ABSPATH' ) || exit;

$sxp_state = sxp_login_state();
$sxp_roles = sxp_login_roles();
$sxp_here  = sxp_url( 'login' );
$sxp_as    = array( 'as' => $sxp_state['role'] );
// What the site's login protection adds to the form: read before anything is drawn (inc/login.php).
$sxp_guard = 'login' === $sxp_state['step'] ? sxp_login_guard() : array( 'hidden' => array(), 'sum' => '' );

// The small pictures on the Parent, Learner and Tutor switch (fixed drawings, not anyone's input).
$sxp_icons = array(
	'parent'  => '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
	'learner' => '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c0 2 3 3 6 3s6-1 6-3v-5"/>',
	'tutor'   => '<path d="M3 21h18M5 21V8l7-4 7 4v13M9 21v-6h6v6"/>',
);
$sxp_arrow = '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>';

get_header( 'auth' );
?>

<main class="auth-page">
    <a class="auth-back" href="<?php sxp_link( 'home' ); ?>"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>Back to Website</a>

    <div class="auth-box login">
      <!-- 1: log in -->
      <form class="fstep" data-step="login" method="post" action="<?php echo esc_url( $sxp_here ); ?>"<?php echo 'login' === $sxp_state['step'] ? '' : ' hidden'; ?>>
        <input type="hidden" name="sxp_form" value="login">
        <input type="hidden" name="as" value="<?php echo esc_attr( $sxp_state['role'] ); ?>">
<?php if ( $sxp_state['redirect_to'] ) : ?>
        <input type="hidden" name="redirect_to" value="<?php echo esc_url( $sxp_state['redirect_to'] ); ?>">
<?php endif; ?>
        <a class="auth-logo" href="<?php sxp_link( 'home' ); ?>" aria-label="ScienceXperts eTutoring home"><img src="<?php sxp_img( 'logo.svg' ); ?>" alt="ScienceXperts eTutoring"></a>
        <div class="auth-head">
          <h1 id="dash-name"><?php echo esc_html( $sxp_roles[ $sxp_state['role'] ] ); ?> Dashboard</h1>
          <p class="sub">Log in to your ScienceXperts eTutoring account.</p>
        </div>
        <div class="roles" role="tablist" aria-label="I am a">
<?php foreach ( $sxp_roles as $sxp_role => $sxp_label ) : ?>
          <button type="button" role="tab" data-role="<?php echo esc_attr( $sxp_role ); ?>" aria-selected="<?php echo $sxp_role === $sxp_state['role'] ? 'true' : 'false'; ?>"><svg viewBox="0 0 24 24"><?php echo $sxp_icons[ $sxp_role ]; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></svg><?php echo esc_html( $sxp_label ); ?></button>
<?php endforeach; ?>
        </div>
<?php $sxp_note = 'login' === $sxp_state['step'] ? ( '' !== $sxp_state['error'] ? $sxp_state['error'] : $sxp_state['notice'] ) : ''; ?>
        <p class="note<?php echo ( '' === $sxp_state['error'] && '' !== $sxp_note ) ? '' : ' bad'; ?>" id="note" role="alert"<?php echo '' !== $sxp_note ? '' : ' hidden'; ?>><?php echo esc_html( $sxp_note ); ?></p>
        <div class="field"><label for="email">Email</label><input id="email" name="log" type="email" placeholder="name@example.com" autocomplete="email" required value="<?php echo esc_attr( $sxp_state['email'] ); ?>"></div>
        <div class="field"><label for="pw">Password</label><div class="pw"><input id="pw" name="pwd" type="password" autocomplete="current-password" required><button type="button" class="eye" id="eye">Show</button></div></div>
<?php foreach ( $sxp_guard['hidden'] as $sxp_name => $sxp_value ) : ?>
        <input type="hidden" name="<?php echo esc_attr( $sxp_name ); ?>" value="<?php echo esc_attr( $sxp_value ); ?>">
<?php endforeach; ?>
<?php if ( '' !== $sxp_guard['sum'] ) : ?>
        <div class="field"><label for="sum">Quick Check: What Is <?php echo esc_html( $sxp_guard['sum'] ); ?>?</label><input id="sum" name="jetpack_protect_num" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" autocomplete="off" placeholder="Your answer" required></div>
<?php endif; ?>
        <div class="row"><label class="check"><input type="checkbox" name="rememberme" value="forever" checked>Keep Me Logged In</label><a class="link" href="<?php echo esc_url( add_query_arg( $sxp_as + array( 'step' => 'forgot' ), $sxp_here ) ); ?>" data-go="forgot">Forgot Password?</a></div>
        <div class="actions"><button class="btn btn-blue" id="go" type="submit">Log In<?php echo $sxp_arrow; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button></div>
        <p class="alt">New to ScienceXperts? <a href="<?php sxp_link( 'register' ); ?>">Register</a></p>
      </form>

      <!-- 2: forgot password -->
      <form class="fstep" data-step="forgot" method="post" action="<?php echo esc_url( $sxp_here ); ?>"<?php echo 'forgot' === $sxp_state['step'] ? '' : ' hidden'; ?>>
        <input type="hidden" name="sxp_form" value="forgot">
        <input type="hidden" name="as" value="<?php echo esc_attr( $sxp_state['role'] ); ?>">
        <div class="auth-head">
          <h1>Forgot Your Password?</h1>
          <p class="sub">Enter the email on your account and we'll send you a link to set a new password.</p>
        </div>
        <p class="note bad" role="alert"<?php echo ( 'forgot' === $sxp_state['step'] && $sxp_state['error'] ) ? '' : ' hidden'; ?>><?php echo 'forgot' === $sxp_state['step'] ? esc_html( $sxp_state['error'] ) : ''; ?></p>
        <div class="field"><label for="f-email">Email</label><input id="f-email" name="sxp_email" type="email" placeholder="name@example.com" autocomplete="email" required value="<?php echo esc_attr( $sxp_state['email'] ); ?>"></div>
        <div class="actions"><button class="btn btn-blue" id="send" type="submit">Send Reset Link<?php echo $sxp_arrow; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button></div>
        <p class="alt"><a class="link" href="<?php echo esc_url( add_query_arg( $sxp_as, $sxp_here ) ); ?>" data-go="login">Back to Log In</a></p>
      </form>

      <!-- 3: sent -->
      <section class="fstep done" data-step="sent"<?php echo 'sent' === $sxp_state['step'] ? '' : ' hidden'; ?>>
        <div class="ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7l8 6 8-6"/><rect x="3" y="5" width="18" height="14" rx="2"/></svg></div>
        <div class="auth-head">
          <h1>Check Your Email</h1>
          <p class="sub">If <b id="sent-to"><?php echo esc_html( 'sent' === $sxp_state['step'] && $sxp_state['email'] ? $sxp_state['email'] : 'your email' ); ?></b> has an account with us, we've sent it a link to set a new password. The link expires in 24 hours. If it isn't there, check your spam folder.</p>
        </div>
        <a class="btn btn-ghost" href="<?php echo esc_url( add_query_arg( $sxp_as, $sxp_here ) ); ?>" data-go="login">Back to Log In</a>
      </section>
<?php if ( 'reset' === $sxp_state['step'] ) : ?>

      <!-- 4: set a password, from the link in an email -->
      <form class="fstep" data-step="reset" method="post" action="<?php echo esc_url( $sxp_here ); ?>">
        <input type="hidden" name="sxp_form" value="reset">
        <input type="hidden" name="sxp_key" value="<?php echo esc_attr( $sxp_state['key'] ); ?>">
        <input type="email" name="sxp_who" value="<?php echo esc_attr( $sxp_state['email'] ); ?>" autocomplete="username" readonly hidden>
        <div class="auth-head">
          <h1>Set Your Password</h1>
          <p class="sub">Choose a password for <b><?php echo esc_html( $sxp_state['email'] ); ?></b>. Use at least 8 characters.</p>
        </div>
        <p class="note bad" role="alert"<?php echo $sxp_state['error'] ? '' : ' hidden'; ?>><?php echo esc_html( $sxp_state['error'] ); ?></p>
        <div class="field"><label for="r-pw">New Password</label><div class="pw"><input id="r-pw" name="sxp_new" type="password" autocomplete="new-password" required><button type="button" class="eye">Show</button></div></div>
        <div class="actions"><button class="btn btn-blue" type="submit">Save Password<?php echo $sxp_arrow; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button></div>
        <p class="alt"><a class="link" href="<?php echo esc_url( add_query_arg( $sxp_as, $sxp_here ) ); ?>" data-go="login">Back to Log In</a></p>
      </form>
<?php endif; ?>
    </div>
</main>

<?php
get_footer( 'auth' );
