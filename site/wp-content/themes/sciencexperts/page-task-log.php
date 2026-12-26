<?php
/**
 * The Task Log, at /task-log/ (owner, 19 Dec): a tutor's and a Subject Advisor's month, line by line, with the invoice
 * the lines come to; they submit it at the end of the month. An administrator sees everyone's month (Task Logs),
 * opens each person's (?who=) and approves or rejects it with a comment and supporting files; the lines stay the
 * person's to change. A rejected month is submitted again. The mock: mock/templates/task-log.html.
 *
 * A form opens over the page when the address names it (?line=new, ?line=<number>, ?sheet=details, ?sheet=submit,
 * and for an administrator ?sheet=approve and ?sheet=reject), so
 * it opens without JavaScript and comes back, with what was typed, when something in it was not right. The plugin
 * keeps everything and works the invoice out (inc/task-log.php). assets/js/task-log.js looks after the forms and
 * the Download PDF button, which asks the plugin for the month's words and lays them out with
 * assets/js/task-log-pdf.js. Who gets this page is decided in inc/dash.php.
 */

defined( 'ABSPATH' ) || exit;

$sxp_me    = get_current_user_id();
$sxp_admin = current_user_can( 'sxp_payments' ); // everyone's task logs: a director or a Payments VA (owner, 23 Dec)
$sxp_who   = $sxp_admin ? (int) sxp_asked( 'who' ) : $sxp_me;
if ( $sxp_admin && $sxp_who && ! get_userdata( $sxp_who ) ) {
	$sxp_who = 0;
}
$sxp_month = sxp_log_asked_month( $sxp_who );
$sxp_sheet = $sxp_who ? sxp_log_read( $sxp_who, $sxp_month ) : null;
// An administrator who asks for someone who keeps no task log gets the list.
if ( $sxp_sheet && '' === $sxp_sheet['kind'] ) {
	$sxp_who   = 0;
	$sxp_sheet = null;
	$sxp_month = sxp_log_asked_month( 0 );
}
$sxp_span  = sxp_log_span( $sxp_who );
$sxp_here  = function ( $more = array() ) use ( $sxp_month, $sxp_who, $sxp_admin ) {
	return sxp_url( 'tasklog', array_filter( array( 'who' => $sxp_admin && $sxp_who ? (string) $sxp_who : '' ) + $more + array( 'month' => $sxp_month ) ) );
};
$sxp_try   = sxp_log_try();
$sxp_lines = array(
	'line'      => 'Line saved.',
	'removed'   => 'Line removed.',
	'details'   => 'Details saved.',
	'submitted' => 'Task log submitted.',
	'again'     => 'Task log submitted again.',
	'approved'  => 'Task log approved.',
	'rejected'  => 'Task log rejected.',
	'paid'      => 'Task log marked as paid.',
);
$sxp_said  = $sxp_lines[ sxp_asked( 'did' ) ] ?? '';
// Mark As Paid has no form to show a refusal in, so the page says it.
if ( 'paid' === ( $sxp_try['form'] ?? '' ) && ! empty( $sxp_try['errors']['form'] ) ) {
	$sxp_said = (string) $sxp_try['errors']['form'];
}
$sxp_tick  = '<svg class="tick" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// The month, with the way to the one before and the one after.
$sxp_arrow = function ( $by ) use ( $sxp_month, $sxp_span, $sxp_here ) {
	$to   = sxp_log_month_step( $sxp_month, $by );
	$off  = $to < $sxp_span[0] || $to > $sxp_span[1];
	$icon = '<svg viewBox="0 0 24 24"><path d="' . ( $by < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7' ) . '"/></svg>';
	$word = $by < 0 ? 'Previous month' : 'Next month';
	return $off
		? '<span class="btn btn-ghost" aria-disabled="true" aria-label="' . $word . '">' . $icon . '</span>'
		: '<a class="btn btn-ghost" href="' . esc_url( $sxp_here( array( 'month' => $to ) ) ) . '" aria-label="' . $word . '">' . $icon . '</a>';
};
$sxp_tools = function ( $pdf ) use ( $sxp_arrow, $sxp_month, $sxp_me, $sxp_who, $sxp_here ) {
	echo '  <div class="tt-tools tl-tools"><div class="tl-month">' . $sxp_arrow( -1 ) . '<b>' . esc_html( sxp_log_month_name( $sxp_month ) ) . '</b>' . $sxp_arrow( 1 ) . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- written above.
	if ( $pdf ) {
		$libs = array( get_theme_file_uri( 'assets/js/vendor/jspdf.umd.min.js' ), get_theme_file_uri( 'assets/js/vendor/logo-print.js' ), add_query_arg( 'ver', sxp_asset_version( 'assets/js/task-log-pdf.js' ), get_theme_file_uri( 'assets/js/task-log-pdf.js' ) ) );
		echo '<button class="btn btn-ghost" type="button" id="tl-pdf" data-src="' . esc_url( $sxp_here( array( 'pdf' => sxp_log_pdf_code( $sxp_me, $sxp_who, $sxp_month ) ) ) ) . '" data-libs="' . esc_attr( implode( '|', $libs ) ) . '"><svg viewBox="0 0 24 24"><path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14"/></svg><span>Download PDF</span></button>';
	}
	echo "</div>\n";
};

get_header( 'dash' );

if ( ! $sxp_sheet ) :
	// ----- Everyone's month, for an administrator -----
	sxp_dash_topbar( 'Task Logs' );
	$sxp_rows = array(
		'wait'     => array(),
		'rejected' => array(),
		'pay'      => array(),
		'paid'     => array(),
		'open'     => array(),
	);
	foreach ( sxp_log_list( $sxp_month ) as $sxp_row ) {
		$sxp_look = sxp_subject_look( $sxp_row['subject'] );
		// An approved month is To Pay until an administrator marks it as paid (22 Dec).
		$sxp_group = 'approved' === $sxp_row['state'] ? ( $sxp_row['paid'] ? 'paid' : 'pay' ) : $sxp_row['state'];
		$sxp_rows[ $sxp_group ][] = '<li class="as-row"><div class="ic" style="background:' . esc_attr( $sxp_look['grad'] ) . '">' . esc_html( strtoupper( function_exists( 'mb_substr' ) ? mb_substr( $sxp_row['name'], 0, 1 ) : substr( $sxp_row['name'], 0, 1 ) ) ) . '</div>'
			. '<div><h3>' . esc_html( $sxp_row['name'] ) . '</h3><p>' . esc_html( $sxp_row['title'] . '. ' . $sxp_row['count'] . ( 1 === $sxp_row['count'] ? ' line. ' : ' lines. ' ) . $sxp_row['words'] ) . '</p></div>'
			. '<div class="act"><span class="got">' . esc_html( sxp_log_money( $sxp_row['total'] ) ) . '</span><a class="btn' . ( in_array( $sxp_group, array( 'wait', 'pay' ), true ) ? '' : ' btn-ghost' ) . '" href="' . esc_url( sxp_url( 'tasklog', array( 'who' => (string) $sxp_row['user'], 'month' => $sxp_month ) ) ) . '">View</a></div></li>';
	}
	?>
  <div class="tl" id="log">
	<?php $sxp_tools( false ); ?>
    <section class="sec"><div class="sec-head"><h2>To Approve</h2></div>
	<?php
	// phpcs:disable WordPress.Security.EscapeOutput.OutputNotEscaped -- each row is escaped where it is put together above.
	echo $sxp_rows['wait'] ? '<ul class="card as-rows done">' . implode( "\n", $sxp_rows['wait'] ) . '</ul>' : '<div class="card ann-none">' . esc_html( 'No task logs for ' . sxp_log_month_name( $sxp_month ) . ' are waiting to be approved.' ) . '</div>';
	?>
    </section>
	<?php
	foreach ( array( 'rejected' => 'Rejected', 'pay' => 'To Pay', 'paid' => 'Paid', 'open' => 'Not Submitted Yet' ) as $sxp_state => $sxp_head ) {
		if ( $sxp_rows[ $sxp_state ] ) {
			echo '    <section class="sec"><div class="sec-head"><h2>' . esc_html( $sxp_head ) . '</h2></div><ul class="card as-rows done">' . implode( "\n", $sxp_rows[ $sxp_state ] ) . "</ul></section>\n";
		}
	}
	?>
  </div>
	<?php
	// phpcs:enable
	get_footer( 'dash' );
	return;
endif;

// ----- One person's month -----
$sxp_kind    = sxp_log_kinds()[ $sxp_sheet['kind'] ];
$sxp_owner   = get_userdata( $sxp_who );
$sxp_own     = $sxp_who === $sxp_me && ! $sxp_admin; // the person's own: it can be changed
$sxp_work    = sxp_log_work( $sxp_sheet );
$sxp_details = sxp_log_details( $sxp_who );
$sxp_ready   = sxp_log_details_done( $sxp_details );
$sxp_name    = sxp_log_month_name( $sxp_month );
$sxp_state   = sxp_log_state( $sxp_sheet, $sxp_details );
$sxp_paid    = 'paid' === sxp_log_paid( $sxp_sheet, $sxp_details );
$sxp_fname   = (string) strtok( trim( (string) $sxp_owner->display_name ), ' ' );
// A file's kind as its row says it, and the files of a line or a decision as links.
$sxp_tag     = function ( $file ) {
	return strtoupper( (string) $file['ext'] );
};
$sxp_links   = function ( $files, $part ) use ( $sxp_sheet, $sxp_tag ) {
	$out = '';
	foreach ( $files as $sxp_at => $sxp_file ) {
		$out .= '<li><a href="' . esc_url( sxp_log_file_url( $sxp_sheet, $part, $sxp_at + 1 ) ) . '" target="_blank" rel="noopener">' . esc_html( $sxp_file['name'] ) . '</a> <span>' . esc_html( $sxp_tag( $sxp_file ) ) . '</span></li>';
	}
	return '' === $out ? '' : '<ul class="tl-files">' . $out . '</ul>';
};

// Which form is open over the page: the one that came back, else the one the address names.
$sxp_form = '';
if ( $sxp_admin && ! $sxp_own ) {
	// An administrator's: approving or rejecting a submitted month.
	$sxp_what = 'decide' === $sxp_try['form'] ? (string) ( $sxp_try['values']['what'] ?? '' ) : array_search( sxp_asked( 'sheet' ), array( 'approved' => 'approve', 'rejected' => 'reject' ), true );
	if ( $sxp_what && 'open' !== $sxp_state && ( $sxp_what !== $sxp_state || 'decide' === $sxp_try['form'] ) ) {
		$sxp_form = 'decide';
	}
}
if ( $sxp_own ) {
	if ( '' !== $sxp_try['form'] ) {
		$sxp_form = $sxp_try['form'];
	} elseif ( '' !== sxp_asked( 'line' ) ) {
		$sxp_form = 'line';
	} elseif ( in_array( sxp_asked( 'sheet' ), array( 'details', 'submit' ), true ) ) {
		$sxp_form = sxp_asked( 'sheet' );
	}
}
// A line's form is for a new line, or for one that is there and not removed.
$sxp_line_id = 'line' === $sxp_form ? ( '' !== sxp_posted( 'line' ) ? sxp_posted( 'line' ) : sxp_asked( 'line' ) ) : '';
$sxp_had     = null;
foreach ( $sxp_sheet['lines'] as $sxp_line ) {
	if ( (string) $sxp_line['id'] === $sxp_line_id && ! $sxp_line['removed'] ) {
		$sxp_had = $sxp_line;
	}
}
if ( 'line' === $sxp_form && 'new' !== $sxp_line_id && ! $sxp_had ) {
	$sxp_form = '';
}
if ( 'submit' === $sxp_form && $sxp_sheet['submitted'] && 'rejected' !== $sxp_state && empty( $sxp_try['errors'] ) ) {
	$sxp_form = '';
}
// Something that was not right with no form to say it in (a line that is no longer there) is said as the page's line.
if ( '' === $sxp_form && ! empty( $sxp_try['errors'] ) ) {
	$sxp_said = (string) reset( $sxp_try['errors'] );
}

sxp_dash_topbar( 'Task Log', $sxp_own ? '' : $sxp_owner->display_name . ', ' . sxp_log_title( $sxp_who, $sxp_sheet['kind'] ) );
?>
  <div class="tl" id="log"<?php echo '' !== $sxp_said ? ' data-said="' . esc_attr( $sxp_said ) . '"' : ''; ?>>
<?php if ( ! $sxp_own ) : ?>
    <a class="tl-back" href="<?php echo esc_url( sxp_url( 'tasklog', array( 'month' => $sxp_month ) ) ); ?>"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>All Task Logs</a>
<?php endif; ?>
<?php $sxp_tools( true ); ?>
    <p class="tl-status"><?php echo 'open' === $sxp_state ? '' : '<span class="state ' . ( 'rejected' === $sxp_state ? 'wait' : 'ok' ) . '">' . ( 'rejected' === $sxp_state ? '' : $sxp_tick ) . ( 'approved' === $sxp_state ? ( $sxp_paid ? 'Paid' : 'Approved' ) : ( 'rejected' === $sxp_state ? 'Rejected' : 'Submitted' ) ) . '</span>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- written above. ?><span><?php echo esc_html( sxp_log_status( $sxp_sheet, $sxp_details, false, $sxp_own ) . ( 'rejected' === $sxp_state && $sxp_own ? ' Make the changes, then submit it again.' : '' ) ); ?></span></p>
<?php if ( $sxp_sheet['decisions'] ) : ?>
    <section class="sec"><div class="sec-head"><h2>Decisions</h2></div><div class="card tl-decs">
	<?php
	// Every decision on the month, the newest first: who, when, the comment and the supporting files.
	foreach ( array_reverse( $sxp_sheet['decisions'], true ) as $sxp_at => $sxp_one ) {
		echo '<div class="tl-dec-row"><p><b>' . ( 'approved' === $sxp_one['what'] ? 'Approved' : 'Rejected' ) . '</b> ' . esc_html( sxp_log_on( $sxp_one['at'] ) . ' by ' . $sxp_one['name'] . '.' ) . '</p>'
			. ( '' !== $sxp_one['comment'] ? '<p class="say">' . esc_html( $sxp_one['comment'] ) . '</p>' : '' )
			. $sxp_links( $sxp_one['files'], 'd' . ( $sxp_at + 1 ) ) . "</div>\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped where it is put together.
	}
	?>
    </div></section>
<?php endif; ?>
    <section class="sec"><div class="sec-head"><h2><?php echo esc_html( $sxp_kind['lines'] ); ?></h2><?php echo $sxp_own ? '<a class="btn btn-blue" href="' . esc_url( $sxp_here( array( 'line' => 'new' ) ) ) . '">Add Line</a>' : ''; ?></div>
      <div class="card lessons">
<?php
if ( ! $sxp_sheet['lines'] ) {
	echo '        <div class="empty">' . esc_html( 'No lines yet for ' . $sxp_name . '.' ) . "</div>\n";
}
foreach ( $sxp_sheet['lines'] as $sxp_line ) :
	$sxp_day  = DateTimeImmutable::createFromFormat( '!Y-m-d', $sxp_line['date'] );
	$sxp_mark = sxp_log_line_mark( $sxp_line );
	?>
        <div class="lesson tl-line<?php echo $sxp_line['removed'] ? ' gone' : ''; ?>"><div class="when"><b><?php echo esc_html( $sxp_day->format( 'j M' ) ); ?></b><span><?php echo esc_html( $sxp_day->format( 'l' ) ); ?></span></div>
          <div><h3><?php echo esc_html( $sxp_line['cat'] ); ?></h3><p><?php echo esc_html( $sxp_line['desc'] ); ?></p><p class="meta"><?php echo esc_html( sxp_log_line_sum( $sxp_sheet['kind'], $sxp_line, $sxp_work['fees'][ $sxp_line['id'] ] ?? null ) ); ?><?php echo '' !== $sxp_line['link'] ? '<a href="' . esc_url( $sxp_line['link'] ) . '" target="_blank" rel="noopener noreferrer">Evidence</a>' : ''; ?></p><?php echo $sxp_links( $sxp_line['files'], 'l' . $sxp_line['id'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped where it is put together. ?><?php echo '' !== $sxp_line['notes'] ? '<p>' . nl2br( esc_html( $sxp_line['notes'] ) ) . '</p>' : ''; ?><?php echo '' !== $sxp_mark ? '<span class="state ' . ( $sxp_line['removed'] ? 'off' : 'wait' ) . '">' . esc_html( $sxp_mark ) . '</span>' : ''; ?></div>
	<?php if ( $sxp_own && ! $sxp_line['removed'] ) : ?>
          <a class="btn btn-ghost" href="<?php echo esc_url( $sxp_here( array( 'line' => (string) $sxp_line['id'] ) ) ); ?>">Edit</a>
	<?php endif; ?>
        </div>
<?php endforeach; ?>
      </div></section>
    <section class="sec"><div class="sec-head"><h2>Invoice</h2><?php echo $sxp_own ? '<a href="' . esc_url( $sxp_here( array( 'sheet' => 'details' ) ) ) . '">' . ( $sxp_ready ? 'Edit Details' : 'Add Details' ) . '</a>' : ''; ?></div>
      <div class="card tl-inv"><table class="tl-table"><thead><tr><th scope="col">Description</th><th scope="col">Qty</th><th scope="col" class="rate">Rate</th><th scope="col">Amount</th></tr></thead>
        <tbody>
<?php foreach ( $sxp_work['rows'] as $sxp_row ) : ?>
          <tr><td><?php echo esc_html( $sxp_row['d'] ); ?></td><td><?php echo esc_html( $sxp_row['qty'] ); ?></td><td class="rate"><?php echo esc_html( $sxp_row['rate'] ); ?></td><td><?php echo esc_html( sxp_log_money( $sxp_row['amount'] ) ); ?></td></tr>
<?php endforeach; ?>
        </tbody>
        <tfoot><tr><td>Total Due</td><td></td><td class="rate"></td><td><?php echo esc_html( sxp_log_money( $sxp_work['total'] ) ); ?></td></tr></tfoot></table>
        <div class="tl-who">
<?php if ( $sxp_ready ) : ?>
          <p><b>From:</b> <?php echo esc_html( $sxp_details['name'] . ', ' . $sxp_details['address'] . '. ' . $sxp_details['phone'] . '. ' . $sxp_owner->user_email . '. ID number ending ' . sxp_log_tail( $sxp_details['idno'], 3 ) . '.' ); ?></p>
          <p><b>Pay to:</b> <?php echo esc_html( $sxp_details['holder'] . ', ' . $sxp_details['bank'] . ', ' . $sxp_details['type'] . ' account ending ' . sxp_log_tail( $sxp_details['account'], 4 ) . ', branch code ' . $sxp_details['branch'] . '.' ); ?></p>
<?php else : ?>
          <p><?php echo esc_html( $sxp_own ? 'Add your invoice details before you submit: your ID number, address, phone and banking details.' : $sxp_owner->display_name . ' has not added invoice details yet.' ); ?></p>
<?php endif; ?>
        </div></div></section>
<?php if ( $sxp_own && 'open' === $sxp_state ) : ?>
    <div class="tl-send"><p>When the month's lines are all in, submit the task log. The invoice goes with it.</p><a class="btn btn-blue" href="<?php echo esc_url( $sxp_here( array( 'sheet' => 'submit' ) ) ); ?>">Submit Task Log</a></div>
<?php elseif ( $sxp_own && 'rejected' === $sxp_state ) : ?>
    <div class="tl-send"><p>When you have made the changes, submit the task log again.</p><a class="btn btn-blue" href="<?php echo esc_url( $sxp_here( array( 'sheet' => 'submit' ) ) ); ?>">Submit Again</a></div>
<?php elseif ( $sxp_admin && ! $sxp_own && 'open' !== $sxp_state ) : ?>
    <div class="tl-send"><p><?php echo esc_html( 'approved' === $sxp_state ? ( $sxp_paid ? 'This month is approved and marked as paid. If something is wrong after all, reject it with a comment.' : 'This month is approved. Once the payment is made, mark it as paid. If something is wrong after all, reject it with a comment.' ) : ( 'rejected' === $sxp_state ? 'This month is rejected. ' . $sxp_fname . ' can change it and submit it again, or you can approve it as it is.' : 'Read the lines and the invoice, then approve the month or reject it with a comment.' ) ); ?></p><div class="tl-pair"><?php echo 'rejected' === $sxp_state ? '' : '<a class="btn btn-ghost" href="' . esc_url( $sxp_here( array( 'sheet' => 'reject' ) ) ) . '">Reject</a>'; ?><?php echo 'approved' === $sxp_state ? '' : '<a class="btn btn-blue" href="' . esc_url( $sxp_here( array( 'sheet' => 'approve' ) ) ) . '">Approve</a>'; ?><?php if ( 'approved' === $sxp_state && ! $sxp_paid ) : ?><form class="tl-paid" method="post" action="<?php echo esc_url( $sxp_here() ); ?>"><input type="hidden" name="sxp_log" value="paid"><input type="hidden" name="code" value="<?php echo esc_attr( wp_create_nonce( 'sxp_log_paid_' . $sxp_me . '_' . $sxp_who . '_' . $sxp_month ) ); ?>"><button class="btn btn-blue" type="submit">Mark As Paid</button></form><?php endif; ?></div></div>
<?php endif; ?>
  </div>
<noscript><div class="toast show" role="status"<?php echo '' !== $sxp_said ? '' : ' hidden'; ?>><?php echo esc_html( $sxp_said ); ?></div><style>#tl-pdf{display:none}</style></noscript>
<?php
// ----- The form that is open over the page -----
ob_start();
$sxp_errors = (array) $sxp_try['errors'];
$sxp_err    = function ( $box ) use ( $sxp_errors ) {
	return '<small class="f-err"' . ( empty( $sxp_errors[ $box ] ) ? ' hidden' : ' role="alert"' ) . '>' . esc_html( (string) ( $sxp_errors[ $box ] ?? '' ) ) . '</small>';
};
$sxp_bad    = function ( $box ) use ( $sxp_errors ) {
	return empty( $sxp_errors[ $box ] ) ? '' : ' bad';
};
$sxp_code   = sxp_log_code( $sxp_me, $sxp_month );
$sxp_back   = $sxp_here();
$sxp_cross  = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
$sxp_top    = function ( $title, $under ) use ( $sxp_back, $sxp_cross, $sxp_form ) {
	echo '<div class="sheet-bg" id="team-bg"></div>' . "\n" . '<div class="sheet team-sheet" id="tl-sheet" role="dialog" aria-modal="true" aria-labelledby="team-title" data-back="' . esc_url( $sxp_back ) . '" data-form="' . esc_attr( $sxp_form ) . '">' . "\n";
	echo '  <a class="sheet-close" href="' . esc_url( $sxp_back ) . '" data-close aria-label="Close">' . $sxp_cross . "</a>\n  <div class=\"sheet-body\">\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- written above.
	echo '    <div class="sheet-head"><div><h2 id="team-title">' . esc_html( $title ) . '</h2><p class="when">' . esc_html( $under ) . "</p></div></div>\n";
};
$sxp_whole  = empty( $sxp_errors['form'] ) ? '' : '        <small class="f-err" role="alert">' . esc_html( $sxp_errors['form'] ) . "</small>\n";
// A box that takes several files: what is there already (each kept unless it is removed), and the files chosen now.
$sxp_files  = function ( $label, $had, $kinds, $hint, $say ) use ( $sxp_err, $sxp_bad, $sxp_tag ) {
	$most = sxp_log_limits()['files'];
	$ends = array();
	foreach ( array_keys( $kinds ) as $sxp_end ) {
		$ends = array_merge( $ends, explode( '|', $sxp_end ) );
	}
	$rows = '';
	foreach ( $had as $sxp_file ) {
		$rows .= '<li><span>' . esc_html( $sxp_tag( $sxp_file ) ) . '</span><b>' . esc_html( $sxp_file['name'] ) . '</b><input type="hidden" name="keep[]" value="' . esc_attr( $sxp_file['file'] ) . '"><button class="quiet warn" type="button" data-drop>Remove</button></li>';
	}
	return '<div class="field' . $sxp_bad( 'files' ) . '" data-f="files" data-kinds="' . esc_attr( implode( ',', $ends ) ) . '" data-max="' . ( 8 * MB_IN_BYTES ) . '" data-most="' . (int) $most . '"'
		. ' data-kind-line="' . esc_attr( 'Add ' . $say . '.' ) . '" data-big-line="The file is too big. The limit is 8 MB for each file." data-many-line="' . esc_attr( sxp_log_words( 'files' ) ) . '">'
		. '<label for="tl-add">' . esc_html( $label ) . '</label><ul class="as-files" id="tl-files"' . ( $had ? '' : ' hidden' ) . '>' . $rows . '</ul>'
		. '<input type="file" id="tl-pick" name="proof[]" multiple hidden accept="' . esc_attr( '.' . implode( ',.', $ends ) ) . '"><button class="btn btn-ghost" type="button" id="tl-add" data-add>Add Files</button>'
		. '<p class="f-hint">' . esc_html( $hint ) . '</p>' . $sxp_err( 'files' ) . '</div>';
};

if ( 'line' === $sxp_form ) :
	$sxp_today  = sxp_now()->format( 'Y-m-d' );
	$sxp_first  = $sxp_month . '-01';
	$sxp_last   = min( sxp_log_month_start( $sxp_month )->modify( 'last day of this month' )->format( 'Y-m-d' ), $sxp_today );
	$sxp_values = is_array( $sxp_try['values'] ) ? $sxp_try['values'] : array(
		'date'  => $sxp_had ? $sxp_had['date'] : ( $sxp_last === $sxp_today ? $sxp_today : '' ),
		'cat'   => $sxp_had ? $sxp_had['cat'] : $sxp_kind['cats'][0]['c'],
		'desc'  => $sxp_had ? $sxp_had['desc'] : '',
		'qty'   => $sxp_had && null !== $sxp_had['qty'] ? sxp_log_num( $sxp_had['qty'] ) : '',
		'rate'  => $sxp_had && null !== $sxp_had['rate'] ? sxp_log_num( $sxp_had['rate'] ) : '',
		'link'  => $sxp_had ? $sxp_had['link'] : '',
		'notes' => $sxp_had ? $sxp_had['notes'] : '',
	);
	// The proof the line holds: after a form that came back, only the files it still named.
	$sxp_proof = array();
	foreach ( $sxp_had ? $sxp_had['files'] : array() as $sxp_file ) {
		if ( ! is_array( $sxp_try['values'] ) || in_array( $sxp_file['file'], (array) ( $sxp_try['values']['keep'] ?? array() ), true ) ) {
			$sxp_proof[] = $sxp_file;
		}
	}
	$sxp_limits = sxp_log_limits();
	$sxp_cats   = array();
	foreach ( $sxp_kind['cats'] as $sxp_cat ) {
		$sxp_cat    = sxp_log_cat( $sxp_sheet['kind'], $sxp_cat['c'] );
		$sxp_cats[] = array(
			'c'    => $sxp_cat['c'],
			'unit' => $sxp_cat['unit'],
			'own'  => (bool) $sxp_cat['own'],
			'hint' => $sxp_cat['hint'],
		);
	}
	$sxp_top( $sxp_had ? 'Edit Line' : 'Add Line', $sxp_name );
	?>
      <form class="sheet-form" id="tl-form" method="post" enctype="multipart/form-data" action="<?php echo esc_url( $sxp_here( array( 'line' => $sxp_line_id ) ) ); ?>" novalidate
        data-cats="<?php echo esc_attr( wp_json_encode( $sxp_cats ) ); ?>" data-desc-line="<?php echo esc_attr( sxp_log_words( 'desc' ) ); ?>">
        <input type="hidden" name="sxp_log" value="line"><input type="hidden" name="line" value="<?php echo esc_attr( $sxp_line_id ); ?>"><input type="hidden" name="code" value="<?php echo esc_attr( $sxp_code ); ?>">
<?php echo $sxp_whole; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped above. ?>
        <div class="pair"><div class="field<?php echo $sxp_bad( 'date' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>" data-f="date"><label for="tl-date">Date</label><input id="tl-date" name="date" type="date" min="<?php echo esc_attr( $sxp_first ); ?>" max="<?php echo esc_attr( $sxp_last ); ?>" value="<?php echo esc_attr( (string) $sxp_values['date'] ); ?>"><?php echo $sxp_err( 'date' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div>
        <div class="field<?php echo $sxp_bad( 'cat' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>" data-f="cat"><label for="tl-cat">Category</label><select id="tl-cat" name="cat">
<?php foreach ( $sxp_cats as $sxp_cat ) : ?>
          <option<?php selected( $sxp_cat['c'], (string) $sxp_values['cat'] ); ?>><?php echo esc_html( $sxp_cat['c'] ); ?></option>
<?php endforeach; ?>
        </select><?php echo $sxp_err( 'cat' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div></div>
        <div class="field<?php echo $sxp_bad( 'desc' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>" data-f="desc"><label for="tl-desc">Description</label><input id="tl-desc" name="desc" maxlength="<?php echo (int) $sxp_limits['desc']; ?>" value="<?php echo esc_attr( (string) $sxp_values['desc'] ); ?>"><p class="f-hint">The grade, the topic or exam name, and what was done.</p><?php echo $sxp_err( 'desc' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div>
        <div class="pair"><div class="field<?php echo $sxp_bad( 'qty' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>" data-f="qty"><label for="tl-qty">Qty</label><input id="tl-qty" name="qty" inputmode="decimal" value="<?php echo esc_attr( (string) $sxp_values['qty'] ); ?>"><p class="f-hint">Hours, sessions, sets, scripts or videos, by the category.</p><?php echo $sxp_err( 'qty' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div>
        <div class="field<?php echo $sxp_bad( 'rate' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>" data-f="rate"><label for="tl-rate">Rate (R)</label><input id="tl-rate" name="rate" inputmode="decimal" value="<?php echo esc_attr( (string) $sxp_values['rate'] ); ?>"><p class="f-hint">Only for a pre-approved task.</p><?php echo $sxp_err( 'rate' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div></div>
        <div class="field<?php echo $sxp_bad( 'link' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>" data-f="link"><label for="tl-link">Evidence Link</label><input id="tl-link" name="link" type="url" inputmode="url" placeholder="https://" maxlength="<?php echo (int) $sxp_limits['link']; ?>" value="<?php echo esc_attr( (string) $sxp_values['link'] ); ?>"><p class="f-hint">A link to the document, screenshot or approval. Not every line needs one.</p><?php echo $sxp_err( 'link' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div>
<?php echo '        ' . $sxp_files( 'Proof', $sxp_proof, sxp_log_file_kinds(), 'Or the files themselves: up to 3, each a PDF, JPG, PNG or Word document of 8 MB or less.', 'a PDF, a JPG, a PNG or a Word document' ) . "\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped where it is put together. ?>
        <div class="field<?php echo $sxp_bad( 'notes' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>" data-f="notes"><label for="tl-notes">Notes</label><textarea id="tl-notes" name="notes" rows="2" maxlength="<?php echo (int) $sxp_limits['notes']; ?>"><?php echo esc_textarea( (string) $sxp_values['notes'] ); ?></textarea><?php echo $sxp_err( 'notes' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div>
        <div class="sheet-foot"><?php echo $sxp_had ? '<button class="quiet warn" type="submit" form="tl-remove">Remove Line</button>' : ''; ?><a class="btn btn-ghost" href="<?php echo esc_url( $sxp_back ); ?>" data-close>Close</a><button class="btn btn-blue" type="submit" id="tl-save" data-busy="Saving">Save Line</button></div>
      </form>
	<?php if ( $sxp_had ) : ?>
      <form id="tl-remove" method="post" action="<?php echo esc_url( $sxp_here( array( 'line' => $sxp_line_id ) ) ); ?>"><input type="hidden" name="sxp_log" value="remove"><input type="hidden" name="line" value="<?php echo esc_attr( $sxp_line_id ); ?>"><input type="hidden" name="code" value="<?php echo esc_attr( $sxp_code ); ?>"></form>
	<?php endif; ?>
  </div>
</div>
	<?php
elseif ( 'details' === $sxp_form ) :
	$sxp_values = is_array( $sxp_try['values'] ) ? $sxp_try['values'] : $sxp_details;
	$sxp_box    = function ( $key, $label, $more = '' ) use ( $sxp_values, $sxp_err, $sxp_bad ) {
		return '<div class="field' . $sxp_bad( $key ) . '" data-f="' . esc_attr( $key ) . '"><label for="tl-' . esc_attr( $key ) . '">' . esc_html( $label ) . '</label><input id="tl-' . esc_attr( $key ) . '" name="d_' . esc_attr( $key ) . '" maxlength="150" value="' . esc_attr( (string) ( $sxp_values[ $key ] ?? '' ) ) . '"' . ( '' !== $more ? ' ' . $more : '' ) . '>' . $sxp_err( $key ) . '</div>';
	};
	$sxp_top( 'Invoice Details', 'They go on every invoice, so you fill them in once.' );
	// phpcs:disable WordPress.Security.EscapeOutput.OutputNotEscaped -- each box is escaped where it is put together above.
	?>
      <form class="sheet-form" id="tl-form" method="post" action="<?php echo esc_url( $sxp_here( array( 'sheet' => 'details' ) ) ); ?>" novalidate>
        <input type="hidden" name="sxp_log" value="details"><input type="hidden" name="code" value="<?php echo esc_attr( $sxp_code ); ?>">
<?php echo $sxp_whole; ?>
        <?php echo $sxp_box( 'name', 'Full Name', 'autocomplete="name"' ); ?>

        <div class="pair"><?php echo $sxp_box( 'idno', 'ID Number', 'autocomplete="off"' ) . $sxp_box( 'phone', 'Phone', 'inputmode="tel" autocomplete="tel"' ); ?></div>
        <?php echo $sxp_box( 'address', 'Address', 'autocomplete="street-address"' ); ?>

        <h3 class="tl-sub">Banking Details</h3>
        <div class="pair"><?php echo $sxp_box( 'holder', 'Account Holder', 'autocomplete="off"' ) . $sxp_box( 'bank', 'Bank', 'autocomplete="off"' ); ?></div>
        <div class="pair"><?php echo $sxp_box( 'account', 'Account Number', 'inputmode="numeric" autocomplete="off"' ) . $sxp_box( 'branch', 'Branch Code', 'inputmode="numeric" autocomplete="off"' ); ?></div>
        <div class="field<?php echo $sxp_bad( 'type' ); ?>" data-f="type"><label for="tl-type">Account Type</label><select id="tl-type" name="d_type">
<?php foreach ( sxp_log_account_types() as $sxp_type ) : ?>
          <option<?php selected( $sxp_type, (string) ( $sxp_values['type'] ?? '' ) ); ?>><?php echo esc_html( $sxp_type ); ?></option>
<?php endforeach; ?>
        </select><?php echo $sxp_err( 'type' ); ?></div>
        <p class="secure"><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg><span>Kept locked on the site. Only you, the directors and the Payments VA see these details. They must match Annexure A of your contract. For an ID number, a passport number is fine.</span></p>
        <div class="sheet-foot"><a class="btn btn-ghost" href="<?php echo esc_url( $sxp_back ); ?>" data-close>Close</a><button class="btn btn-blue" type="submit" id="tl-save" data-busy="Saving">Save Details</button></div>
      </form>
  </div>
</div>
	<?php
	// phpcs:enable
elseif ( 'submit' === $sxp_form ) :
	$sxp_again = 'rejected' === $sxp_state;
	$sxp_word  = $sxp_again ? 'Submit Again' : 'Submit Task Log';
	$sxp_top( $sxp_word, $sxp_name . ': ' . $sxp_work['count'] . ( 1 === $sxp_work['count'] ? ' line' : ' lines' ) . ', total due ' . sxp_log_money( $sxp_work['total'] ) );
	$sxp_can = $sxp_work['count'] && $sxp_ready && ( ! $sxp_sheet['submitted'] || $sxp_again );
	?>
      <form class="sheet-form" id="tl-form" method="post" action="<?php echo esc_url( $sxp_here( array( 'sheet' => 'submit' ) ) ); ?>" novalidate data-agree-line="<?php echo esc_attr( sxp_log_words( 'agree' ) ); ?>">
        <input type="hidden" name="sxp_log" value="submit"><input type="hidden" name="code" value="<?php echo esc_attr( $sxp_code ); ?>">
<?php echo $sxp_whole; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped above. ?>
	<?php if ( ! $sxp_can && ! $sxp_whole ) : ?>
        <small class="f-err" role="alert"><?php echo esc_html( sxp_log_words( $sxp_work['count'] ? 'details' : 'none' ) ); ?></small>
	<?php endif; ?>
	<?php if ( $sxp_can ) : ?>
        <p class="tl-dec"><?php echo esc_html( $sxp_kind['declaration'] ); ?></p>
        <div class="field<?php echo $sxp_bad( 'agree' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>" data-f="agree"><label class="tl-tick" for="tl-agree"><input type="checkbox" id="tl-agree" name="agree" value="1"><span>I confirm this declaration.</span></label><?php echo $sxp_err( 'agree' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div>
		<?php if ( sxp_now()->format( 'Y-m' ) === $sxp_month ) : ?>
        <p class="tl-dec"><?php echo esc_html( $sxp_name . ' has not ended. A line you add after submitting is marked as added later.' ); ?></p>
		<?php endif; ?>
	<?php endif; ?>
        <div class="sheet-foot"><a class="btn btn-ghost" href="<?php echo esc_url( $sxp_back ); ?>" data-close>Close</a><?php echo $sxp_can ? '<button class="btn btn-blue" type="submit" id="tl-save" data-busy="Submitting">' . esc_html( $sxp_word ) . '</button>' : ( $sxp_work['count'] && ( ! $sxp_sheet['submitted'] || $sxp_again ) ? '<a class="btn btn-blue" href="' . esc_url( $sxp_here( array( 'sheet' => 'details' ) ) ) . '">Add Details</a>' : '' ); ?></div>
      </form>
  </div>
</div>
	<?php
elseif ( 'decide' === $sxp_form ) :
	$sxp_good = 'approved' === $sxp_what;
	$sxp_word = $sxp_good ? 'Approve' : 'Reject';
	$sxp_typed = 'decide' === $sxp_try['form'] ? (string) ( $sxp_try['values']['comment'] ?? '' ) : '';
	$sxp_top( $sxp_word . ' Task Log', $sxp_owner->display_name . ', ' . $sxp_name . ': total due ' . sxp_log_money( $sxp_work['total'] ) );
	?>
      <form class="sheet-form" id="tl-form" method="post" enctype="multipart/form-data" action="<?php echo esc_url( $sxp_here( array( 'sheet' => $sxp_good ? 'approve' : 'reject' ) ) ); ?>" novalidate<?php echo $sxp_good ? '' : ' data-say-line="' . esc_attr( sxp_log_words( 'say' ) ) . '"'; ?>>
        <input type="hidden" name="sxp_log" value="decide"><input type="hidden" name="what" value="<?php echo esc_attr( $sxp_what ); ?>"><input type="hidden" name="code" value="<?php echo esc_attr( wp_create_nonce( 'sxp_log_decide_' . $sxp_me . '_' . $sxp_who . '_' . $sxp_month ) ); ?>">
<?php echo $sxp_whole; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped above. ?>
        <div class="field<?php echo $sxp_bad( 'comment' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>" data-f="comment"><label for="tl-comment">Comment</label><textarea id="tl-comment" name="comment" rows="4" maxlength="<?php echo (int) sxp_log_limits()['say']; ?>"><?php echo esc_textarea( $sxp_typed ); ?></textarea><p class="f-hint"><?php echo esc_html( ( $sxp_good ? 'If there is anything to add. ' : 'What is wrong and what needs to change. ' ) . $sxp_fname . ' reads it.' ); ?></p><?php echo $sxp_err( 'comment' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div>
<?php echo '        ' . $sxp_files( 'Supporting Files', array(), sxp_log_file_kinds( true ), 'Up to 3, each a PDF, JPG, PNG, Word or Excel document of 8 MB or less.', 'a PDF, a JPG, a PNG, or a Word or Excel document' ) . "\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped where it is put together. ?>
        <div class="sheet-foot"><a class="btn btn-ghost" href="<?php echo esc_url( $sxp_back ); ?>" data-close>Close</a><button class="btn btn-blue" type="submit" id="tl-save" data-busy="Saving"><?php echo esc_html( $sxp_word ); ?></button></div>
      </form>
  </div>
</div>
	<?php
endif;
if ( in_array( $sxp_form, array( 'line', 'decide' ), true ) ) {
	echo '<noscript><style>#tl-pick{display:block;margin-top:12px}#tl-add,.as-files [data-drop]{display:none}</style></noscript>' . "\n";
}
get_footer( 'dash', array( 'after' => ob_get_clean() ) );
