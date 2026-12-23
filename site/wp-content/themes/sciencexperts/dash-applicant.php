<?php
/**
 * A tutor applicant's Home, at the dashboard's address: the stages of their application with the moment each was
 * done, and what they must do next (owner, 5 Dec and 18 Dec). The mock: mock/tutor.html, as the applicant.
 * What happens at each stage, and the forms this page sends, are in the plugin's inc/applicants.php.
 * The demo video goes up in pieces from assets/js/applicant.js. The agreement is read, filled in and signed in a
 * sheet (owner, 23 Dec): assets/js/agreement.js and the mock's own agreement-sign.js; the plugin's inc/agreement-sign.php
 * checks and keeps what is signed.
 */

defined( 'ABSPATH' ) || exit;

$sxp_record = function_exists( 'sxp_applicant_record' ) ? sxp_applicant_record( get_current_user_id() ) : null;
$sxp_view   = $sxp_record ? sxp_applicant_view( $sxp_record ) : null;
$sxp_hour   = sxp_dash_hour();
$sxp_greet  = $sxp_hour < 12 ? 'Good morning' : ( $sxp_hour < 18 ? 'Good afternoon' : 'Good evening' );
$sxp_first  = sxp_dash_first_name();
$sxp_try    = function_exists( 'sxp_applicant_try' ) ? sxp_applicant_try() : array( 'errors' => array() );
$sxp_code   = function_exists( 'sxp_applicant_code' ) ? sxp_applicant_code( get_current_user_id() ) : '';
// The agreement to sign: its words, what it asks for, and what is known before anything is typed.
$sxp_ag     = ( $sxp_view && 'sign' === $sxp_view['act'] && function_exists( 'sxp_agreement_now' ) ) ? sxp_agreement_now() : null;
$sxp_asks   = $sxp_ag ? sxp_agreement_asks( $sxp_ag['found'] ) : array();
$sxp_pol    = function_exists( 'sxp_agreement_policies_url' ) ? sxp_agreement_policies_url() : '';
$sxp_signed = ( $sxp_record && function_exists( 'sxp_agreement_mine' ) ) ? sxp_agreement_mine( get_current_user_id() ) : null;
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
<?php
// Signed, and waiting for the dashboard to be opened: the signed copy is here to keep (afterwards it is on Help).
if ( $sxp_signed ) :
	?>
        <section class="card act-card" id="docs"><h2>Your Documents</h2>
          <div class="act-row"><div><h3>Tutor Agreement</h3><p>Your details, the signatures and your initials on every page, as a PDF.</p></div><?php echo sxp_agreement_button( (int) $sxp_signed['id'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- built and escaped in sxp_agreement_button(). ?></div>
        </section>
<?php endif; ?>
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
<?php
if ( 'sign' === $sxp_view['act'] && $sxp_ag ) :
	$sxp_e = (array) ( $sxp_try['errors'] ?? array() );
	$sxp_v = (array) ( $sxp_try['values'] ?? array() );
	// Details the Task Log already holds are not typed again.
	$sxp_had = function_exists( 'sxp_log_details' ) ? sxp_log_details( get_current_user_id() ) : array( 'at' => 0 );
	if ( ! $sxp_v && ! empty( $sxp_had['at'] ) ) {
		$sxp_v = array(
			'full_name' => $sxp_had['name'],
			'idno'      => $sxp_had['idno'],
			'holder'    => $sxp_had['holder'],
			'bank'      => $sxp_had['bank'],
			'account'   => $sxp_had['account'],
			'branch'    => $sxp_had['branch'],
			'type'      => $sxp_had['type'],
		);
	}
	// One box: its place in the form, the name it is sent under, its label, what it needs and the line when it is not right.
	$sxp_box = function ( $f, $name, $label, $need, $line, $attrs = '', $hint = '', $more = '' ) use ( $sxp_e, $sxp_v ) {
		$bad = ! empty( $sxp_e[ $name ] );
		return '<div class="field' . ( 'initials' === $f ? ' ag-short' : '' ) . ( $bad ? ' bad' : '' ) . '" data-f="' . esc_attr( $f ) . '" data-need="' . esc_attr( $need ) . '" data-line="' . esc_attr( sxp_agreement_words( $line ) ) . '"' . $more . '><label for="s-' . esc_attr( $f ) . '">' . esc_html( $label ) . '</label>'
			. '<input id="s-' . esc_attr( $f ) . '" name="' . esc_attr( $name ) . '" value="' . esc_attr( (string) ( $sxp_v[ $name ] ?? '' ) ) . '" ' . $attrs . '>'
			. ( '' !== $hint ? '<p class="f-hint">' . esc_html( $hint ) . '</p>' : '' )
			. '<small class="f-err"' . ( $bad ? '' : ' hidden' ) . '>' . esc_html( (string) ( $sxp_e[ $name ] ?? '' ) ) . '</small></div>';
	};
	$sxp_pad = function ( $f, $name, $label, $line ) use ( $sxp_e ) {
		$bad = ! empty( $sxp_e[ $f ] );
		return '<div class="field' . ( $bad ? ' bad' : '' ) . '" data-f="' . esc_attr( $f ) . '" data-need="sig" data-line="' . esc_attr( sxp_agreement_words( $line ) ) . '"><div class="sign-pad" data-name="' . esc_attr( $name ) . '" data-label="' . esc_attr( $label ) . '"></div>'
			. '<small class="f-err"' . ( $bad ? '' : ' hidden' ) . '>' . esc_html( (string) ( $sxp_e[ $f ] ?? '' ) ) . '</small></div>';
	};
	// phpcs:disable WordPress.Security.EscapeOutput.OutputNotEscaped -- each box is built and escaped by the two helpers above.
	?>
<div class="sheet team-sheet sheet-wide" id="sign-sheet" role="dialog" aria-modal="true" aria-labelledby="sign-title"<?php echo $sxp_sign_open ? '' : ' hidden'; ?>>
  <a class="sheet-close" href="<?php echo esc_url( sxp_dash_home_url() ); ?>" data-close aria-label="Close"><?php echo $sxp_cross; ?></a>
  <div class="sheet-body">
    <div class="sheet-head"><div><h2 id="sign-title">Tutor Agreement</h2><p class="when">ScienceXperts eTutoring, <?php echo esc_html( $sxp_record['year'] ); ?></p></div></div>
      <form class="sheet-form" id="sign-form" method="post" action="<?php echo esc_url( sxp_dash_home_url() ); ?>" novalidate data-ag-form data-fill="<?php echo esc_attr( wp_json_encode( sxp_agreement_fill_start( $sxp_record ) ) ); ?>">
        <input type="hidden" name="sxp_applicant" value="sign"><input type="hidden" name="code" value="<?php echo esc_attr( $sxp_code ); ?>">
	<?php if ( '' !== $sxp_pol ) : ?>
        <p class="about">Read the agreement and the policies that go with it. Then fill in your details and sign.</p>
        <ul class="resources"><li><a href="<?php echo esc_url( $sxp_pol ); ?>" target="_blank" rel="noopener"><span class="ft">PDF</span>Important Policies for Tutors</a></li></ul>
	<?php else : ?>
        <p class="about">Read the agreement. Then fill in your details and sign.</p>
	<?php endif; ?>
        <div class="agree-read" id="s-read" tabindex="0" role="group" aria-label="Tutor agreement" data-ag-read></div>
        <script type="application/json" id="ag-blocks"><?php echo wp_json_encode( sxp_agreement_blocks( $sxp_ag['hash'] ), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT ); ?></script>
        <noscript><p class="m">Signing needs JavaScript. Switch it on in your browser, then open this page again.</p></noscript>
	<?php if ( ! empty( $sxp_e['form'] ) ) : ?>
        <small class="f-err" role="alert"><?php echo esc_html( $sxp_e['form'] ); ?></small>
	<?php endif; ?>
        <h3 class="tl-sub">Your Details</h3>
	<?php if ( $sxp_asks['idno'] ) : ?>
        <div class="pair"><?php echo $sxp_box( 'name', 'full_name', 'Full Name', 'two', 'name', 'autocomplete="name"', 'As it is on your ID.' ) . $sxp_box( 'idno', 'idno', 'ID Or Passport Number', 'id', 'idno', 'autocomplete="off"' ); ?></div>
	<?php else : ?>
        <?php echo $sxp_box( 'name', 'full_name', 'Full Name', 'two', 'name', 'autocomplete="name"', 'As it is on your ID.' ); ?>

	<?php endif; ?>
	<?php if ( $sxp_asks['place'] ) : ?>
        <?php echo $sxp_box( 'place', 'place', 'Signed At', 'text', 'place', 'autocomplete="address-level2"', 'The town or city you are in.' ); ?>

	<?php endif; ?>
	<?php if ( $sxp_asks['banking'] ) : ?>
        <h3 class="tl-sub">Banking Details</h3>
        <div class="pair"><?php echo $sxp_box( 'holder', 'holder', 'Account Holder', 'text', 'holder' ) . $sxp_box( 'bank', 'bank', 'Bank', 'text', 'bank' ); ?></div>
        <div class="pair"><?php echo $sxp_box( 'account', 'account', 'Account Number', 'acct', 'account', 'inputmode="numeric"' ) . $sxp_box( 'branch', 'branch', 'Branch Code', 'branch', 'branch', 'inputmode="numeric"' ); ?></div>
        <div class="field" data-f="type"><label for="s-type">Account Type</label><select id="s-type" name="type">
		<?php foreach ( sxp_log_account_types() as $sxp_type ) : ?>
<option<?php selected( (string) ( $sxp_v['type'] ?? '' ), $sxp_type ); ?>><?php echo esc_html( $sxp_type ); ?></option>
		<?php endforeach; ?>
        </select><small class="f-err" hidden></small></div>
	<?php endif; ?>
        <h3 class="tl-sub">Your Signature</h3>
        <?php echo $sxp_pad( 'sig', 'sig_tutor', 'Your signature', 'sig' ); ?>

        <?php echo $sxp_box( 'initials', 'initials', 'Initials', 'letters', 'initials', 'maxlength="5" autocomplete="off" autocapitalize="characters"', 'They go at the bottom of every page.' ); ?>

	<?php if ( $sxp_asks['witness'] ) : ?>
        <h3 class="tl-sub">Witness</h3>
        <p class="tl-dec">Ask someone to witness your signature. They sign here, on your device.</p>
        <?php echo $sxp_box( 'wname', 'witness_name', 'Witness Full Name', 'two', 'wname', 'autocomplete="off"', '', ' data-unlike="full_name" data-line2="' . esc_attr( sxp_agreement_words( 'wself' ) ) . '"' ); ?>

        <?php echo $sxp_pad( 'wsig', 'sig_witness', 'The signature of the witness', 'wsig' ); ?>

	<?php endif; ?>
        <div class="field<?php echo ! empty( $sxp_e['agree'] ) ? ' bad' : ''; ?>" data-f="agree" data-need="tick" data-line="<?php echo esc_attr( sxp_agreement_words( '' !== $sxp_pol ? 'agree' : 'agree1' ) ); ?>"><label class="tl-tick" for="s-agree"><input type="checkbox" id="s-agree" name="agree" value="1"><span><?php echo '' !== $sxp_pol ? 'I have read the agreement and the Important Policies for Tutors, and I agree to them.' : 'I have read the agreement, and I agree to it.'; ?></span></label><small class="f-err"<?php echo ! empty( $sxp_e['agree'] ) ? '' : ' hidden'; ?>><?php echo esc_html( (string) ( $sxp_e['agree'] ?? '' ) ); ?></small></div>
        <p class="secure"><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg><span>Kept locked on the site. Only you and the directors see your ID number, your banking details and the signatures.</span></p>
        <div class="sheet-foot"><a class="btn btn-ghost" href="<?php echo esc_url( sxp_dash_home_url() ); ?>" data-close>Close</a><button class="btn btn-blue" type="submit">Sign Agreement</button></div>
      </form>
  </div>
</div>
	<?php
	// phpcs:enable
endif;
?>
<?php
get_footer( 'dash', array( 'after' => ob_get_clean() ) );
