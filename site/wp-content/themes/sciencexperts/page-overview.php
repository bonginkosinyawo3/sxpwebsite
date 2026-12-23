<?php
/**
 * Overview, at /overview/ (owner, 23 Dec: the directors' dashboard is "comprehensive to include all functionalities
 * and full oversight"). For the two directors only: a VA and a Payments VA have no Overview ("excluding total
 * revenue and analytics"). The mock: mock/templates/overview.html.
 *
 * Three parts, named in the address (?tab=): The Year (the totals), Team (everyone on the team, what each is and
 * may reach, and when each last logged in) and Activity (what the office did with money and with people's records,
 * who did it and when; ?kind= shows one kind of work). Nothing is changed from here: Add Someone and Change open
 * the account in WP Admin. The plugin counts everything (inc/oversight.php, inc/activity.php); who gets this page
 * is decided in inc/dash.php.
 */

defined( 'ABSPATH' ) || exit;

$sxp_tabs = sxp_oversight_tabs();
$sxp_tab  = isset( $sxp_tabs[ sxp_asked( 'tab' ) ] ) ? sxp_asked( 'tab' ) : 'year';
$sxp_num  = function ( $number, $words ) {
	return '<div><b>' . esc_html( $number ) . '</b><span>' . esc_html( $words ) . '</span></div>';
};
$sxp_none = function ( $words ) {
	return '<div class="card ann-none">' . esc_html( $words ) . '</div>';
};

get_header( 'dash' );
sxp_dash_topbar( 'Overview' );
?>
  <div class="narrow" id="over">
    <div class="pl-tools pay-tools"><div class="pl-seg pay-seg"><?php
	foreach ( $sxp_tabs as $sxp_key => $sxp_word ) {
		echo '<a href="' . esc_url( sxp_oversight_page_url( array( 'tab' => $sxp_key ) ) ) . '"' . ( $sxp_key === $sxp_tab ? ' aria-current="true"' : '' ) . '>' . esc_html( $sxp_word ) . '</a>';
	}
	?></div><?php echo 'team' === $sxp_tab ? '<div class="pl-acts"><a class="btn btn-blue" href="' . esc_url( admin_url( 'user-new.php' ) ) . '">Add Someone</a></div>' : ''; ?></div>
<?php
// phpcs:disable WordPress.Security.EscapeOutput.OutputNotEscaped -- each piece is escaped where it is put together.
if ( 'year' === $sxp_tab ) {
	$sxp_all = sxp_oversight_counts();
	$sxp_pay = sxp_oversight_tutor_pay();
	$sxp_top = 1;
	foreach ( $sxp_all['classes'] as $sxp_class ) {
		$sxp_top = max( $sxp_top, $sxp_class['learners'] );
	}
	?>
    <section class="sec"><div class="sec-head"><h2><?php echo esc_html( $sxp_all['year'] . ' So Far' ); ?></h2></div>
      <div class="card nums"><?php echo $sxp_num( (string) $sxp_all['registered'], 'Registered' ) . $sxp_num( (string) $sxp_all['fee_paid'], 'Registration Fee Paid' ) . $sxp_num( (string) $sxp_all['running'], 'Packages Running' ) . $sxp_num( (string) $sxp_all['behind'], 'Behind On Payment' ); ?></div>
	<?php if ( $sxp_all['clipped'] ) : ?>
      <p class="ov-note"><?php echo esc_html( 'There are more than ' . number_format( sxp_overview_most(), 0, '', ' ' ) . ' records of one kind, so these numbers are too low.' ); ?></p>
	<?php endif; ?>
    </section>
    <section class="sec"><div class="sec-head"><h2>Payments By Month</h2><a href="<?php echo esc_url( sxp_pay_page_url( array( 'tab' => 'history' ) ) ); ?>">View Payments</a></div>
	<?php
	if ( $sxp_all['months'] ) {
		echo '      <div class="card pays hist">';
		foreach ( array_reverse( $sxp_all['months'], true ) as $sxp_month => $sxp_one ) {
			echo '<div class="pay-row"><div><h3>' . esc_html( sxp_oversight_month_name( $sxp_month ) ) . '</h3><p>' . esc_html( ( 1 === $sxp_one['n'] ? '1 payment.' : $sxp_one['n'] . ' payments.' ) . ( $sxp_one['back'] ? ' ' . sxp_pay_money( $sxp_one['back'] ) . ' refunded.' : '' ) ) . '</p></div><div class="pay-amt">' . esc_html( sxp_pay_money( $sxp_one['cents'] ) ) . '</div><span></span></div>';
		}
		echo "</div>\n";
	} else {
		echo '      ' . $sxp_none( 'No payments yet.' ) . "\n";
	}
	?>
    </section>
    <section class="sec"><div class="sec-head"><h2>Tutor Pay</h2><a href="<?php echo esc_url( sxp_url( 'tasklog', array( 'month' => $sxp_pay['month'] ) ) ); ?>">View Task Logs</a></div>
      <div class="card nums two"><?php echo $sxp_num( sxp_pay_money( $sxp_pay['approved'] ), 'Approved For ' . $sxp_pay['name'] ) . $sxp_num( sxp_pay_money( $sxp_pay['paid'] ), 'Marked As Paid' ); ?></div>
    </section>
    <section class="sec"><div class="sec-head"><h2>Learners In Each Class</h2></div>
	<?php
	if ( $sxp_all['classes'] ) {
		echo '      <div class="card ov-bars">';
		foreach ( $sxp_all['classes'] as $sxp_class ) {
			echo '<div class="ov-bar"><span>' . esc_html( $sxp_class['title'] ) . '</span><i><em style="width:' . (int) round( 100 * $sxp_class['learners'] / $sxp_top ) . '%"></em></i><b>' . (int) $sxp_class['learners'] . '</b></div>';
		}
		echo "</div>\n";
	} else {
		echo '      ' . $sxp_none( 'No learner is in a class yet.' ) . "\n";
	}
	?>
    </section>
	<?php
} elseif ( 'team' === $sxp_tab ) {
	?>
    <section class="sec"><div class="sec-head"><h2>Everyone On The Team</h2></div><ul class="card as-rows"><?php
	foreach ( sxp_oversight_team() as $sxp_row ) {
		echo '<li class="as-row no-ic"><div><h3>' . esc_html( $sxp_row['name'] ) . '</h3><p>' . esc_html( sxp_oversight_person_says( $sxp_row ) ) . '</p></div><div class="act"><a class="btn btn-ghost" href="' . esc_url( admin_url( 'user-edit.php?user_id=' . (int) $sxp_row['id'] ) ) . '">Change</a></div></li>';
	}
	?></ul></section>
	<?php
} else {
	$sxp_lines = sxp_did_list( 600 );
	$sxp_kinds = array();
	foreach ( $sxp_lines as $sxp_line ) {
		$sxp_kinds[ $sxp_line['kind'] ] = true;
	}
	ksort( $sxp_kinds );
	$sxp_kind = isset( $sxp_kinds[ sxp_asked( 'kind' ) ] ) ? sxp_asked( 'kind' ) : '';
	$sxp_rows = array();
	foreach ( $sxp_lines as $sxp_line ) {
		if ( ( '' === $sxp_kind || $sxp_kind === $sxp_line['kind'] ) && count( $sxp_rows ) < 100 ) {
			$sxp_who    = sxp_pay_name( $sxp_line['by'] );
			$sxp_rows[] = '<li class="as-row no-ic"><div><h3>' . esc_html( '' !== $sxp_who ? $sxp_who : 'Someone no longer on the site' ) . '</h3><p>' . esc_html( $sxp_line['what'] ) . '</p></div><div class="act"><span class="ov-when">' . esc_html( sxp_pay_at( $sxp_line['at'] ) ) . '</span></div></li>';
		}
	}
	?>
    <section class="sec"><div class="sec-head"><h2>What Was Done</h2></div>
      <form class="field pay-find" id="ov-show" method="get" action="<?php echo esc_url( sxp_oversight_page_url() ); ?>"><input type="hidden" name="tab" value="activity"><label for="ov-kind">Show</label><select id="ov-kind" name="kind"><option value="">Everything</option><?php
		foreach ( array_keys( $sxp_kinds ) as $sxp_key ) {
			echo '<option' . ( $sxp_key === $sxp_kind ? ' selected' : '' ) . '>' . esc_html( $sxp_key ) . '</option>';
		}
		?></select><noscript><button class="btn btn-ghost" type="submit">Show</button></noscript></form>
      <?php echo $sxp_rows ? '<ul class="card as-rows">' . implode( '', $sxp_rows ) . '</ul>' : $sxp_none( 'Nothing has been noted yet.' ); ?>

    </section>
	<?php
}
// phpcs:enable
?>
  </div>
<?php
get_footer( 'dash' );
