<?php
/**
 * Timetable, at /timetable/: the week's live lessons for every subject in the learner's grade, their own in bold,
 * with a PDF of the same table. The mock: mock/templates/timetable.html.
 *
 * The lessons are the ones staff set under Registrations, Timetable (the plugin's inc/timetable.php).
 * The table is not tappable: joining a lesson is on Upcoming Live Lessons and on Home (owner, 9 Dec).
 *
 * The team sees the timetable of every grade they have a course in, their own courses in bold. An administrator
 * also gets Edit Timetable beside the profile circle, which opens WP Admin (inc/portal.php).
 */

defined( 'ABSPATH' ) || exit;

$sxp_user   = sxp_dash_learner_id() ? get_userdata( sxp_dash_learner_id() ) : wp_get_current_user(); // A parent's PDF names their learner.
$sxp_sets   = function_exists( 'sxp_learner_sets' ) ? sxp_learner_sets( sxp_dash_learner_id() ) : array();
$sxp_now    = function_exists( 'sxp_now' ) ? sxp_now() : new DateTimeImmutable( 'now', new DateTimeZone( 'Africa/Johannesburg' ) );
$sxp_shown  = function_exists( 'sxp_timetable_monday' ) ? sxp_timetable_monday() : array( 'monday' => $sxp_now, 'current' => true );
$sxp_monday = $sxp_shown['monday'];
$sxp_sunday = $sxp_monday->modify( '+6 days' );
$sxp_days   = function_exists( 'sxp_timetable_days' ) ? sxp_timetable_days() : array();

// Each grade's week as rows: Monday to Sunday, every subject in the grade, each day in time order.
$sxp_tables = array();
$sxp_pdf    = array();
foreach ( $sxp_sets as $sxp_set ) {
	$sxp_title = $sxp_set['curric'] . ' Grade ' . $sxp_set['grade'] . ' Timetable';
	$sxp_week  = array();
	$sxp_plain = array();
	foreach ( $sxp_days as $sxp_number => $sxp_name ) {
		$sxp_date = $sxp_monday->modify( '+' . ( $sxp_number - 1 ) . ' days' );
		$sxp_day  = array(
			'name'  => $sxp_name,
			'date'  => $sxp_date,
			'today' => $sxp_shown['current'] && $sxp_date->format( 'Y-m-d' ) === $sxp_now->format( 'Y-m-d' ),
			'slots' => array(),
		);
		// The PDF is the standing week, whatever this week's dates: a page to keep.
		$sxp_print = array( 'name' => $sxp_name, 'slots' => array() );
		foreach ( sxp_timetable_week( $sxp_set['curric'], $sxp_set['grade'] ) as $sxp_slot ) {
			if ( $sxp_slot['day'] !== $sxp_number ) {
				continue;
			}
			$sxp_mine             = in_array( $sxp_slot['subject'], $sxp_set['subjects'], true );
			$sxp_print['slots'][] = array( 'times' => $sxp_slot['start'] . ' to ' . $sxp_slot['end'], 'subject' => $sxp_slot['subject'], 'mine' => $sxp_mine );
		}
		// The page is this week as it really runs: the standing week with any change for one day (a lesson
		// cancelled, moved or added once; the plugin's inc/timetable-changes.php).
		foreach ( sxp_timetable_day( $sxp_set['curric'], $sxp_set['grade'], $sxp_date->format( 'Y-m-d' ) ) as $sxp_slot ) {
			$sxp_day['slots'][] = array(
				'start'   => $sxp_slot['start'],
				'end'     => $sxp_slot['end'],
				'subject' => $sxp_slot['subject'],
				'mine'    => in_array( $sxp_slot['subject'], $sxp_set['subjects'], true ),
				'past'    => $sxp_slot['ends'] < $sxp_now,
			);
		}
		$sxp_week[]  = $sxp_day;
		$sxp_plain[] = $sxp_print;
	}
	$sxp_tables[] = array( 'title' => $sxp_title, 'week' => $sxp_week, 'changes' => sxp_timetable_week_changes( $sxp_set['curric'], $sxp_set['grade'], $sxp_monday ) );
	$sxp_pdf[]    = array( 'title' => $sxp_title, 'week' => $sxp_plain );
}

// A list in words: "Mathematics and Life Sciences", "Mathematics, Life Sciences and Accounting".
$sxp_listed = function ( $items ) {
	$items = array_values( $items );
	return count( $items ) < 2 ? implode( '', $items ) : implode( ', ', array_slice( $items, 0, -1 ) ) . ' and ' . end( $items );
};

get_header( 'dash' );
sxp_dash_topbar( 'Timetable For The Week', '', array( 'chip' => 'Week of ' . $sxp_monday->format( 'j M' ) . ' to ' . $sxp_sunday->format( 'j M Y' ) ) + sxp_portal_top( 'timetable' ) );

if ( ! $sxp_tables ) :
	?>
  <div class="card empty"><?php echo sxp_dash_is_team() ? 'The timetable will show here once your courses are published.' : 'Your timetable will show here once your package is active.'; ?></div>
	<?php
else :
	$sxp_subjects = array();
	foreach ( $sxp_sets as $sxp_set ) {
		$sxp_subjects = array_merge( $sxp_subjects, $sxp_set['subjects'] );
	}
	$sxp_file = 1 === count( $sxp_sets ) ? 'ScienceXperts-' . $sxp_sets[0]['curric'] . '-Grade-' . $sxp_sets[0]['grade'] . '-Timetable.pdf' : 'ScienceXperts-Timetable.pdf';
	$sxp_data = array(
		'file'  => $sxp_file,
		'pages' => $sxp_pdf,
		'notes' => array(
			(string) $sxp_user->display_name . "'s subjects are in bold: " . $sxp_listed( array_unique( $sxp_subjects ) ) . '.',
			'Lessons run on Microsoft Teams. Learners can join 15 to 20 minutes before a lesson starts.',
			'Downloaded on ' . $sxp_now->format( 'j F Y' ) . '. The latest timetable is always on your dashboard.',
		),
		'libs'  => array( get_theme_file_uri( 'assets/js/vendor/jspdf.umd.min.js' ), get_theme_file_uri( 'assets/js/vendor/logo-print.js' ) ),
	);
	?>
  <div class="tt-tools"><p><?php echo esc_html( sxp_dash_whose( 'Your subjects are in bold.', '{first}\'s subjects are in bold.' ) ); ?></p><button class="btn btn-ghost" type="button" id="tt-pdf"><svg viewBox="0 0 24 24"><path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14"/></svg><span>Download PDF</span></button></div>
	<?php foreach ( $sxp_tables as $sxp_table ) : ?>
		<?php if ( $sxp_table['changes'] ) : ?>
  <p class="tt-note tt-changes"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg><span><b>This week is different.</b> <?php echo esc_html( implode( ' ', $sxp_table['changes'] ) ); ?></span></p>
		<?php endif; ?>
  <div class="card tt-card"><table class="tt"><caption><?php echo esc_html( $sxp_table['title'] ); ?></caption><thead><tr><th scope="col">Day</th><th scope="col">Time</th><th scope="col">Subject</th></tr></thead><tbody>
		<?php
		foreach ( $sxp_table['week'] as $sxp_day ) :
			$sxp_head = '<th scope="row" class="d' . ( $sxp_day['today'] ? ' today' : '' ) . '" rowspan="' . max( count( $sxp_day['slots'] ), 1 ) . '"><b>' . esc_html( $sxp_day['name'] ) . '</b><span>' . ( $sxp_day['today'] ? 'Today, ' : '' ) . esc_html( $sxp_day['date']->format( 'j M' ) ) . '</span></th>';
			if ( ! $sxp_day['slots'] ) :
				?>
<tr class="first"><?php echo $sxp_head; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped where it is put together above. ?><td class="none" colspan="2">No lessons</td></tr>
				<?php
				continue;
			endif;
			foreach ( $sxp_day['slots'] as $sxp_i => $sxp_slot ) :
				?>
<tr class="<?php echo esc_attr( ( $sxp_i ? '' : 'first ' ) . ( $sxp_slot['mine'] ? 'mine' : 'other' ) . ( $sxp_slot['past'] ? ' past' : '' ) ); ?>"><?php echo $sxp_i ? '' : $sxp_head; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><td class="t"><span><?php echo esc_html( $sxp_slot['start'] ); ?> to</span> <span><?php echo esc_html( $sxp_slot['end'] ); ?></span></td>
        <td class="s"><div><i style="background:<?php echo esc_attr( sxp_subject_look( $sxp_slot['subject'] )['colour'] ); ?>"></i><b><?php echo esc_html( $sxp_slot['subject'] ); ?></b><?php echo $sxp_slot['mine'] ? '<span class="sr">' . esc_html( sxp_dash_whose( 'Your subject', '{first}\'s subject' ) ) . '</span>' : ''; ?></div></td></tr>
				<?php
			endforeach;
		endforeach;
		?>
</tbody></table></div>
	<?php endforeach; ?>
  <p class="tt-note"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg><span><?php echo esc_html( sxp_dash_is_team() ? 'This is the timetable for every subject in the grades you work with. Lessons run on Microsoft Teams, and learners can join 15 to 20 minutes before a lesson starts.' : sxp_dash_whose( 'This is the timetable for every subject in your grade. Lessons run on Microsoft Teams, and you can join 15 to 20 minutes before a lesson starts.', 'This is the timetable for every subject in {first}\'s grade. Lessons run on Microsoft Teams, and learners can join 15 to 20 minutes before a lesson starts.' ) ); ?> The timetable is set by the ScienceXperts admin team; you will see changes here as soon as they are made.</span></p>
  <noscript><style>#tt-pdf{display:none}</style></noscript>
  <script type="application/json" id="tt-data"><?php echo wp_json_encode( $sxp_data, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_SLASHES ); ?></script>
	<?php
endif;
get_footer( 'dash' );
