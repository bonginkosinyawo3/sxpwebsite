<?php
/**
 * A tutor applicant's Home, at the dashboard's address: the stages of their application with the moment each was
 * done, and what they must do next (owner, 5 Dec and 18 Dec). The mock: mock/tutor.html, as the applicant.
 * What happens at each stage, and the forms this page sends, are in the plugin's inc/applicants.php.
 * The demo video goes up in pieces from assets/js/applicant.js; the agreement's form works without JavaScript.
 */

defined( 'ABSPATH' ) || exit;

$sxp_record = function_exists( 'sxp_applicant_record' ) ? sxp_applicant_record( get_current_user_id() ) : null;
$sxp_view   = $sxp_record ? sxp_applicant_view( $sxp_record ) : null;
$sxp_hour   = sxp_dash_hour();
$sxp_greet  = $sxp_hour < 12 ? 'Good morning' : ( $sxp_hour < 18 ? 'Good afternoon' : 'Good evening' );
$sxp_first  = sxp_dash_first_name();
$sxp_try    = function_exists( 'sxp_applicant_try' ) ? sxp_applicant_try() : array( 'errors' => array() );
$sxp_code   = function_exists( 'sxp_applicant_code' ) ? sxp_applicant_code( get_current_user_id() ) : '';
$sxp_tick   = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
$sxp_cross  = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
$sxp_did    = function_exists( 'sxp_asked' ) ? sxp_asked( 'did' ) : '';
$sxp_said   = array(
	'video'  => 'Your demo video was submitted.',
	'signed' => 'Your tutor agreement is signed.',
);
// The agreement's sheet is open when its address asks for it, and after a form that was not right.
$sxp_sign_open = $sxp_view && 'sign' === $sxp_view['act'] && ( 'sign' === ( function_exists( 'sxp_asked' ) ? sxp_asked( 'sheet' ) : '' ) || ! empty( $sxp_try['errors'] ) );

get_header( 'dash' );
sxp_dash_topbar( $sxp_greet . ( '' !== $sxp_first ? ', ' . $sxp_first : '' ), $sxp_view ? $sxp_view['position'] : '' );

if ( ! $sxp_view ) :
	?>
  <div class="apply">
        <section class="card steps-card"><h2>Your Application</h2><p class="m">We could not find your application. For help, WhatsApp us on <?php echo esc_html( sxp_fact( 'phone' ) ); ?>.</p></section>
  </div>
	<?php
	get_footer( 'dash' );
	return;
endif;

// Which stage is being waited for: the first one that is not done.
$sxp_open = -1;
foreach ( $sxp_view['stages'] as $sxp_at => $sxp_stage ) {
	if ( ! $sxp_stage[1] ) {
		$sxp_open = $sxp_at;
		break;
	}
}
?>
  <div class="apply"<?php echo isset( $sxp_said[ $sxp_did ] ) ? ' data-said="' . esc_attr( $sxp_said[ $sxp_did ] ) . '"' : ''; ?>>
        <section class="card steps-card"><h2>Your Application</h2><p class="m">Your application number is <?php echo (int) $sxp_view['id']; ?>.</p><ol class="stages">
<?php
foreach ( $sxp_view['stages'] as $sxp_at => $sxp_stage ) {
	$sxp_done = (bool) $sxp_stage[1];
	$sxp_cur  = $sxp_at === $sxp_open;
	$sxp_line = '';
	if ( $sxp_done ) {
		// The outcome says what it was; every other stage says when it was done.
		$sxp_line = 4 === $sxp_at
			? ( $sxp_view['approved'] ? 'Approved ' : 'Not approved ' ) . sxp_assess_stamp( $sxp_stage[1] )
			: ucfirst( preg_replace( '/^on /', '', sxp_assess_stamp( $sxp_stage[1] ) ) );
	} elseif ( $sxp_cur ) {
		$sxp_line = 'asked' === $sxp_stage[2] ? 'We asked for a new video ' . sxp_assess_stamp( $sxp_view['asked'] ) . '.' : $sxp_stage[2];
	}
	echo '          <li class="' . ( $sxp_done ? 'st-done' : ( $sxp_cur ? 'st-now' : 'st-todo' ) ) . '"><span class="dot">' . ( $sxp_done ? $sxp_tick : '' ) . '</span><div><b>' . esc_html( $sxp_stage[0] ) . '</b>' . ( '' !== $sxp_line ? '<span>' . esc_html( $sxp_line ) . '</span>' : '' ) . '</div></li>' . "\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- the tick is written above.
}
?>
        </ol></section>
        <section class="card act-card"><h2>Awaiting Your Action</h2>
<?php
$sxp_tasks = array(
	'again' => array( 'Upload A New Demo Video', 'We would like to see another demo lesson before we decide. Record it and upload it here.', 'Upload Video' ),
	'video' => array( 'Upload Your Demo Video', 'Record a lesson for ' . $sxp_view['course'] . ' and upload it here. The ' . $sxp_view['subject'] . ' Subject Advisor will review it.', 'Upload Video' ),
	'sign'  => array( 'Sign Your Tutor Agreement', 'Your application was approved. Read the agreement and sign it to open your tutor dashboard.', 'Open Agreement' ),
);
if ( isset( $sxp_tasks[ $sxp_view['act'] ] ) ) {
	$sxp_task = $sxp_tasks[ $sxp_view['act'] ];
	echo '          <div class="act-row"><div><h3>' . esc_html( $sxp_task[0] ) . '</h3><p>' . esc_html( $sxp_task[1] ) . '</p></div>';
	if ( 'sign' === $sxp_view['act'] ) {
		// A link, so the agreement opens without JavaScript too.
		echo '<a class="btn" href="' . esc_url( add_query_arg( 'sheet', 'sign', sxp_dash_home_url() ) ) . '" data-do="sign">' . esc_html( $sxp_task[2] ) . '</a></div>' . "\n";
	} else {
		echo '<button class="btn" type="button" data-do="video">' . esc_html( $sxp_task[2] ) . '</button></div>' . "\n";
		echo '          <noscript><p class="m">Uploading a video needs JavaScript. Switch it on in your browser, then open this page again.</p></noscript>' . "\n";
	}
} elseif ( 'wait_sign' === $sxp_view['act'] ) {
	echo '          <div class="act-row"><div><h3>Sign Your Tutor Agreement</h3><p>Your application was approved. We are getting your agreement ready and will email you when it is here to sign.</p></div><button class="btn" type="button" disabled>Open Agreement</button></div>' . "\n";
} elseif ( 'no' === $sxp_view['act'] ) {
	echo '          <p class="m">Your application was not approved this time. Thank you for applying to ScienceXperts eTutoring.</p>' . "\n";
} else {
	echo '          <p class="m">You are all caught up.</p>' . "\n";
}
?>
        </section>
      </div>
<?php
ob_start();
?>
<div class="sheet-bg" id="team-bg"<?php echo $sxp_sign_open ? '' : ' hidden'; ?>></div>
<?php if ( in_array( $sxp_view['act'], array( 'video', 'again' ), true ) ) : ?>
<div class="sheet team-sheet" id="video-sheet" role="dialog" aria-modal="true" aria-labelledby="video-title" hidden
  data-code="<?php echo esc_attr( $sxp_code ); ?>" data-to="<?php echo esc_url( sxp_dash_home_url() ); ?>" data-max="<?php echo (int) sxp_demo_video_limit(); ?>" data-kinds="<?php echo esc_attr( implode( ',', array_keys( sxp_demo_video_kinds() ) ) ); ?>"
  data-kind-line="<?php echo esc_attr( sxp_demo_video_words( 'kind' ) ); ?>" data-big-line="<?php echo esc_attr( sxp_demo_video_words( 'big' ) ); ?>" data-lost-line="<?php echo esc_attr( sxp_demo_video_words( 'lost' ) ); ?>">
  <button class="sheet-close" type="button" data-close aria-label="Close"><?php echo $sxp_cross; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- written above. ?></button>
  <div class="sheet-body">
    <div class="sheet-head"><div><h2 id="video-title">Upload Your Demo Video</h2><p class="when"><?php echo esc_html( $sxp_view['position'] ); ?></p></div></div>
      <form class="sheet-form" id="video-form" novalidate>
        <p class="about">Choose the recording of your demo lesson. One video for this position.</p>
        <ul class="as-files" id="v-list" hidden></ul>
        <input type="file" id="v-pick" accept="video/mp4,video/quicktime,video/webm,.mp4,.m4v,.mov,.webm" hidden>
        <button class="btn btn-ghost" type="button" id="v-add">Choose Video</button>
        <p class="f-hint" id="v-hint">An MP4, MOV or WebM file, up to <?php echo (int) round( sxp_demo_video_limit() / MB_IN_BYTES ); ?> MB.</p>
        <small class="f-err" id="v-err" role="alert" hidden></small>
        <div class="sheet-foot"><button class="btn btn-ghost" type="button" data-close>Close</button><button class="btn btn-blue" type="submit" id="v-send" disabled>Submit Video</button></div>
      </form>
  </div>
</div>
<?php endif; ?>
<?php if ( 'sign' === $sxp_view['act'] ) : ?>
<div class="sheet team-sheet" id="sign-sheet" role="dialog" aria-modal="true" aria-labelledby="sign-title"<?php echo $sxp_sign_open ? '' : ' hidden'; ?>>
  <a class="sheet-close" href="<?php echo esc_url( sxp_dash_home_url() ); ?>" data-close aria-label="Close"><?php echo $sxp_cross; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- written above. ?></a>
  <div class="sheet-body">
    <div class="sheet-head"><div><h2 id="sign-title">Tutor Agreement</h2><p class="when">ScienceXperts eTutoring, <?php echo esc_html( $sxp_record['year'] ); ?></p></div></div>
      <form class="sheet-form" id="sign-form" method="post" action="<?php echo esc_url( sxp_dash_home_url() ); ?>" novalidate>
        <input type="hidden" name="sxp_applicant" value="sign"><input type="hidden" name="code" value="<?php echo esc_attr( $sxp_code ); ?>">
        <p class="about">Read the agreement, then sign it with your full name.</p>
        <ul class="resources"><li><a href="<?php echo esc_url( $sxp_view['agreement'] ); ?>" target="_blank" rel="noopener"><span class="ft">PDF</span>Tutor agreement <?php echo esc_html( $sxp_record['year'] ); ?></a></li></ul>
<?php if ( ! empty( $sxp_try['errors']['form'] ) ) : ?>
        <small class="f-err" role="alert"><?php echo esc_html( $sxp_try['errors']['form'] ); ?></small>
<?php endif; ?>
        <div class="field<?php echo ! empty( $sxp_try['errors']['full_name'] ) ? ' bad' : ''; ?>" data-f="name"><label for="s-name">Full Name</label><input id="s-name" name="full_name" autocomplete="name" value="<?php echo esc_attr( (string) ( $sxp_try['name'] ?? '' ) ); ?>"><small class="f-err"<?php echo ! empty( $sxp_try['errors']['full_name'] ) ? '' : ' hidden'; ?>><?php echo esc_html( (string) ( $sxp_try['errors']['full_name'] ?? '' ) ); ?></small></div>
        <div class="sheet-foot"><a class="btn btn-ghost" href="<?php echo esc_url( sxp_dash_home_url() ); ?>" data-close>Close</a><button class="btn btn-blue" type="submit">Sign Agreement</button></div>
      </form>
  </div>
</div>
<?php endif; ?>
<?php
get_footer( 'dash', array( 'after' => ob_get_clean() ) );
