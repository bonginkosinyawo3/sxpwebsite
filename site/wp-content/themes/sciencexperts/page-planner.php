<?php
/**
 * The Year Planner, at /planner/ (owner, 19 Dec): the team's calendar. Everyone on the team reads it; Subject Advisors
 * and administrators add events; a task is ticked off by the person it was given to. The mock:
 * mock/templates/planner.html.
 *
 * The address says what is on show, so every button is a link and the page works without JavaScript: ?view= (month,
 * 3, year or custom), ?at= (the first month), ?from= and ?to= (a custom view's months), ?off= (the kinds that are
 * hidden). Over the page, when the address names it: an event (?event=), a day (?day=), and the form for an event
 * (?sheet=add, or ?event=<number>&sheet=edit), which comes back with what was typed when something in it was not
 * right. The plugin keeps everything (inc/planner.php). assets/js/planner.js looks after the form. Who gets this
 * page is decided in inc/dash.php.
 *
 * Added on 20 Dec: Download PDF (the year on show; the script asks the plugin for its words and lays them out with
 * assets/js/planner-pdf.js), an event's name dragged to another day in the month view (the script sends the small
 * form at the foot of the page), the reminder and the email when an event is added (two boxes of the form), and
 * Apply To, for an event that is one of a repeat.
 */

defined( 'ABSPATH' ) || exit;

$sxp_me     = get_current_user_id();
$sxp_admin  = current_user_can( 'sxp_payments' ); // everyone's task logs: a director or a Payments VA
$sxp_can    = sxp_planner_may_add( $sxp_me );
$sxp_view   = sxp_planner_view();
$sxp_limits = sxp_planner_limits();
$sxp_today  = sxp_now()->format( 'Y-m-d' );
$sxp_here   = substr( $sxp_today, 0, 7 );
$sxp_kinds  = sxp_planner_kinds();
$sxp_to     = function ( $more = array(), $view = null ) use ( $sxp_view ) {
	return sxp_planner_url( $view ? $view + $sxp_view : $sxp_view, $more );
};
$sxp_try    = sxp_planner_try();
$sxp_count  = max( 1, min( $sxp_limits['copies'], (int) sxp_asked( 'n' ) ) );
$sxp_lines  = array(
	'added'    => $sxp_count > 1 ? $sxp_count . ' events added.' : 'Event added.',
	'saved'    => $sxp_count > 1 ? $sxp_count . ' events saved.' : 'Event saved.',
	'removed'  => $sxp_count > 1 ? $sxp_count . ' events removed.' : 'Event removed.',
	'moved'    => sxp_is_date( sxp_asked( 'moved' ) ) ? 'Event moved to ' . sxp_planner_long( sxp_asked( 'moved' ) ) . '.' : '',
	'ticked'   => 'Task done.',
	'unticked' => 'Task not done.',
);
$sxp_said   = $sxp_lines[ sxp_asked( 'did' ) ] ?? '';

// ----- What is on show: the months, and everything in them that is this person's to see -----
$sxp_months = array();
for ( $sxp_m = $sxp_view['a']; $sxp_m <= $sxp_view['b'] && count( $sxp_months ) < $sxp_limits['months']; $sxp_m = sxp_planner_step( $sxp_m, 1 ) ) {
	$sxp_months[] = $sxp_m;
}
$sxp_list = array();
foreach ( sxp_planner_list( $sxp_me, $sxp_view['a'] . '-01', sxp_planner_last_day( $sxp_view['b'] ) ) as $sxp_one ) {
	if ( ! in_array( $sxp_one['kind'], $sxp_view['off'], true ) ) {
		$sxp_list[] = $sxp_one;
	}
}
$sxp_on_day = function ( $day ) use ( $sxp_list ) {
	$found = array();
	foreach ( $sxp_list as $event ) {
		if ( $event['date'] <= $day && ( '' !== $event['end'] ? $event['end'] : $event['date'] ) >= $day ) {
			$found[] = $event;
		}
	}
	return $found;
};
$sxp_first  = DateTimeImmutable::createFromFormat( '!Y-m-d', $sxp_view['a'] . '-01' );
$sxp_title  = 'year' === $sxp_view['kind'] ? substr( $sxp_view['a'], 0, 4 ) : ( $sxp_view['a'] === $sxp_view['b'] ? sxp_planner_month_name( $sxp_view['a'] ) : ( substr( $sxp_view['a'], 0, 4 ) === substr( $sxp_view['b'], 0, 4 ) ? $sxp_first->format( 'F' ) : sxp_planner_month_name( $sxp_view['a'] ) ) . ' to ' . sxp_planner_month_name( $sxp_view['b'] ) );
$sxp_inside = $sxp_here >= $sxp_view['a'] && $sxp_here <= $sxp_view['b'];
$sxp_dot    = function ( $kind ) {
	return '<i class="pl-dot k-' . esc_attr( $kind ) . '"></i>';
};

// ----- The pieces the page and its sheets share -----
// One month as a grid, weeks from Monday. Big: each day's events by name (dots on a phone). Small: a dot for each kind.
$sxp_grid = function ( $month, $big ) use ( $sxp_on_day, $sxp_today, $sxp_can, $sxp_kinds, $sxp_dot, $sxp_to, $sxp_me ) {
	$first = DateTimeImmutable::createFromFormat( '!Y-m-d', $month . '-01' );
	$cells = str_repeat( '<span class="pl-cell out"></span>', ( (int) $first->format( 'N' ) - 1 ) );
	for ( $d = 1; $d <= (int) $first->format( 't' ); $d++ ) {
		$day   = $month . '-' . str_pad( (string) $d, 2, '0', STR_PAD_LEFT );
		$all   = $sxp_on_day( $day );
		$real  = array();
		$break = false;
		foreach ( $all as $event ) {
			if ( 'break' === $event['kind'] ) {
				$break = true;
			} else {
				$real[] = $event;
			}
		}
		$chips = '';
		foreach ( $big ? array_slice( $real, 0, 3 ) : array() as $event ) {
			// Those who may change an event can drag its name to another day (assets/js/planner.js).
			$chips .= '<span class="pl-chip k-' . esc_attr( $event['kind'] ) . '"' . ( sxp_planner_may_change( $sxp_me, $event ) ? ' draggable="true" data-move="' . (int) $event['id'] . '"' : '' ) . '>' . esc_html( ( $event['allday'] || '' === $event['start'] || $event['date'] !== $day ? '' : $event['start'] . ' ' ) . $event['title'] ) . '</span>';
		}
		if ( $big && count( $real ) > 3 ) {
			$chips .= '<span class="pl-more">' . ( count( $real ) - 3 ) . ' more</span>';
		}
		$dots = '';
		foreach ( array_keys( $sxp_kinds ) as $kind ) {
			if ( in_array( $kind, array_column( $real, 'kind' ), true ) ) {
				$dots .= $sxp_dot( $kind );
			}
		}
		$inner = '<b>' . $d . '</b>' . $chips . '<span class="pl-dots">' . $dots . '</span>';
		$label = sxp_planner_long( $day ) . ( $real ? ', ' . count( $real ) . ( 1 === count( $real ) ? ' event' : ' events' ) : '' ) . ( $break ? ', school break' : '' );
		$class = 'pl-cell' . ( $day === $sxp_today ? ' today' : '' ) . ( $break ? ' brk' : '' ) . ( $real ? ' has' : '' );
		// A day leads to what is on it; an empty day, for those who add events, to the form for that day.
		$link = '';
		if ( ! $all ) {
			$link = $sxp_can ? $sxp_to(
				array(
					'sheet' => 'add',
					'date'  => $day,
				)
			) : '';
		} elseif ( 1 === count( $all ) && ! $sxp_can ) {
			$link = $sxp_to( array( 'event' => (string) $all[0]['id'] ) );
		} else {
			$link = $sxp_to( array( 'day' => $day ) );
		}
		$cells .= '' !== $link
			? '<a class="' . $class . '" href="' . esc_url( $link ) . '" draggable="false" data-day="' . esc_attr( $day ) . '" aria-label="' . esc_attr( $label ) . '">' . $inner . '</a>'
			: '<span class="' . $class . '">' . $inner . '</span>';
	}
	$heads = '';
	foreach ( array( 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun' ) as $head ) {
		$heads .= '<span class="pl-head"><span>' . $head[0] . '</span><span>' . substr( $head, 1 ) . '</span></span>';
	}
	$name = $big ? '' : '<h3><a href="' . esc_url(
		$sxp_to(
			array(),
			array(
				'kind' => 'month',
				'at'   => $month,
			)
		)
	) . '">' . esc_html( sxp_planner_month_name( $month ) ) . '</a></h3>';
	return '<div class="card pl-month' . ( $big ? ' big' : '' ) . '">' . $name . '<div class="pl-grid">' . $heads . $cells . '</div></div>';
};
// One event as a row of a list.
$sxp_row = function ( $event ) use ( $sxp_dot, $sxp_to ) {
	$at    = DateTimeImmutable::createFromFormat( '!Y-m-d', $event['date'] );
	$meta  = implode( ', ', array_filter( array( '' !== $event['end'] ? 'to ' . sxp_planner_long( $event['end'] ) : '', $event['allday'] || '' === $event['start'] ? '' : $event['start'] . ( '' !== $event['finish'] ? ' to ' . $event['finish'] : '' ), $event['place'] ) ) );
	$tasks = count( $event['tasks'] );
	$done  = count( array_filter( array_column( $event['tasks'], 'done' ) ) );
	$more  = $event['auto'] ? '' : implode( ' ', array_filter( array( $event['lead'] ? 'Responsible: ' . sxp_planner_name( $event['lead'] ) . '.' : '', $tasks ? $done . ' of ' . $tasks . ( 1 === $tasks ? ' task done.' : ' tasks done.' ) : '' ) ) );
	return '<div class="lesson pl-row"><div class="when"><b>' . esc_html( $at->format( 'j M' ) ) . '</b><span>' . esc_html( $at->format( 'l' ) ) . '</span></div>'
		. '<div><h3>' . esc_html( $event['title'] ) . '</h3><p class="meta">' . $sxp_dot( $event['kind'] ) . esc_html( sxp_planner_kind_name( $event['kind'] ) . ( '' !== $meta ? ', ' . $meta : '' ) ) . '</p>' . ( '' !== $more ? '<p>' . esc_html( $more ) . '</p>' : '' ) . '</div>'
		. '<a class="btn btn-ghost" href="' . esc_url( $sxp_to( array( 'event' => (string) $event['id'] ) ) ) . '">View</a></div>';
};
// A task's tick: a button for the person who may tick it, and no more than its mark for anyone else.
$sxp_tick = function ( $event, $task, $may, $on ) use ( $sxp_me, $sxp_to ) {
	$class = 'pl-tick' . ( $task['done'] ? ' on' : '' );
	if ( ! $may ) {
		return '<span class="' . $class . '"></span>';
	}
	return '<form class="pl-tick-form" method="post" action="' . esc_url( $sxp_to() ) . '"><input type="hidden" name="sxp_planner" value="tick"><input type="hidden" name="event" value="' . (int) $event['id'] . '"><input type="hidden" name="task" value="' . (int) $task['id'] . '"><input type="hidden" name="on" value="' . esc_attr( $on ) . '">'
		. '<input type="hidden" name="code" value="' . esc_attr( wp_create_nonce( 'sxp_planner_tick_' . $sxp_me . '_' . (int) $event['id'] ) ) . '">'
		. '<button class="' . $class . '" type="submit" aria-label="' . esc_attr( ( $task['done'] ? 'Mark as not done: ' : 'Mark as done: ' ) . $task['what'] ) . '"></button></form>';
};

// ----- What is open over the page -----
$sxp_asked = sxp_asked( 'event' );
$sxp_event = '' !== $sxp_asked ? sxp_planner_find( $sxp_me, $sxp_asked ) : null;
$sxp_day   = sxp_is_date( sxp_asked( 'day' ) ) ? sxp_asked( 'day' ) : '';
$sxp_open  = '';
if ( 'add' === sxp_asked( 'sheet' ) && $sxp_can ) {
	$sxp_open  = 'form';
	$sxp_event = null;
} elseif ( $sxp_event && 'edit' === sxp_asked( 'sheet' ) && sxp_planner_may_change( $sxp_me, $sxp_event ) ) {
	$sxp_open = 'form';
} elseif ( $sxp_event ) {
	$sxp_open = 'event';
} elseif ( '' !== $sxp_day && $sxp_on_day( $sxp_day ) ) {
	$sxp_open = 'day';
} elseif ( '' !== $sxp_asked && '' === $sxp_said ) {
	$sxp_said = sxp_planner_words( 'gone' );
}
// Something that was not right with no form to say it in is said as the page's line.
if ( 'form' !== $sxp_open && ! empty( $sxp_try['errors'] ) ) {
	$sxp_said = (string) reset( $sxp_try['errors'] );
}

get_header( 'dash' );
sxp_dash_topbar( 'Year Planner' );
?>
  <div class="pl" id="planner"<?php echo '' !== $sxp_said ? ' data-said="' . esc_attr( $sxp_said ) . '"' : ''; ?>>
    <div class="pl-tools"><div class="pl-seg" role="group" aria-label="View"><?php
	foreach ( array( 'month' => 'Month', '3' => '3 Months', 'year' => 'Year', 'custom' => 'Custom' ) as $sxp_kind => $sxp_word ) {
		// As the mock: a custom view starts from what is on show; a year is the year on show; a month or 3 months start at this month when it is on show.
		if ( 'custom' === $sxp_kind ) {
			$sxp_next = array(
				'kind' => 'custom',
				'from' => $sxp_view['a'],
				'to'   => 'month' === $sxp_view['kind'] ? sxp_planner_step( $sxp_view['a'], 5 ) : $sxp_view['b'],
			);
		} elseif ( 'year' === $sxp_kind ) {
			$sxp_next = array(
				'kind' => 'year',
				'at'   => substr( $sxp_view['a'], 0, 4 ) . '-01',
			);
		} else {
			$sxp_next = array(
				'kind' => (string) $sxp_kind,
				'at'   => $sxp_inside ? $sxp_here : $sxp_view['a'],
			);
		}
		echo '<a href="' . esc_url( $sxp_to( array(), $sxp_next ) ) . '"' . ( (string) $sxp_kind === $sxp_view['kind'] ? ' aria-current="true"' : '' ) . '>' . esc_html( $sxp_word ) . '</a>';
	}
	// Download PDF: the year of the first month on show, with the kinds that are switched on.
	$sxp_libs = array( get_theme_file_uri( 'assets/js/vendor/jspdf.umd.min.js' ), get_theme_file_uri( 'assets/js/vendor/logo-print.js' ), add_query_arg( 'ver', sxp_asset_version( 'assets/js/planner-pdf.js' ), get_theme_file_uri( 'assets/js/planner-pdf.js' ) ) );
	$sxp_src  = $sxp_to(
		array(
			'pdf'  => sxp_planner_pdf_code( $sxp_me ),
			'year' => substr( $sxp_view['a'], 0, 4 ),
		)
	);
	?></div><div class="pl-acts"><button class="btn btn-ghost" type="button" id="pl-pdf" data-src="<?php echo esc_url( $sxp_src ); ?>" data-libs="<?php echo esc_attr( implode( '|', $sxp_libs ) ); ?>"><svg viewBox="0 0 24 24"><path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14"/></svg><span>Download PDF</span></button><?php echo $sxp_can ? '<a class="btn btn-blue" href="' . esc_url( $sxp_to( array( 'sheet' => 'add' ) ) ) . '">Add Event</a>' : ''; ?></div></div>
<?php if ( 'custom' === $sxp_view['kind'] ) : ?>
    <form class="pl-custom" method="get" action="<?php echo esc_url( sxp_url( 'planner' ) ); ?>"><input type="hidden" name="view" value="custom"><?php echo $sxp_view['off'] ? '<input type="hidden" name="off" value="' . esc_attr( implode( ',', $sxp_view['off'] ) ) . '">' : ''; ?><div class="field"><label for="pl-from">From</label><input id="pl-from" name="from" type="month" value="<?php echo esc_attr( $sxp_view['from'] ); ?>"></div><div class="field"><label for="pl-to">To</label><input id="pl-to" name="to" type="month" value="<?php echo esc_attr( $sxp_view['to'] ); ?>"></div><button class="btn btn-ghost" type="submit">Show</button></form>
<?php endif; ?>
    <div class="pl-nav"><?php
	$sxp_unit  = 'month' === $sxp_view['kind'] ? 'month' : ( '3' === $sxp_view['kind'] ? '3 months' : 'year' );
	$sxp_by    = 'month' === $sxp_view['kind'] ? 1 : ( '3' === $sxp_view['kind'] ? 3 : 12 );
	$sxp_arrow = function ( $way ) use ( $sxp_view, $sxp_by, $sxp_unit, $sxp_to ) {
		$at = sxp_planner_step( $sxp_view['at'], $way * $sxp_by );
		return '<a class="btn btn-ghost" href="' . esc_url( $sxp_to( array(), array( 'at' => $at ) ) ) . '" aria-label="' . ( $way < 0 ? 'Previous ' : 'Next ' ) . $sxp_unit . '"><svg viewBox="0 0 24 24"><path d="' . ( $way < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7' ) . '"/></svg></a>';
	};
	$sxp_moves = 'custom' !== $sxp_view['kind'];
	echo ( $sxp_moves ? $sxp_arrow( -1 ) : '' ) . '<b>' . esc_html( $sxp_title ) . '</b>' . ( $sxp_moves ? $sxp_arrow( 1 ) : '' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- written above.
	if ( $sxp_moves && ! $sxp_inside ) {
		echo '<a class="pl-today" href="' . esc_url( $sxp_to( array(), array( 'at' => 'year' === $sxp_view['kind'] ? substr( $sxp_here, 0, 4 ) . '-01' : $sxp_here ) ) ) . '">Today</a>';
	}
	?></div>
    <div class="pl-months<?php echo 1 === count( $sxp_months ) ? ' one' : ( count( $sxp_months ) > 3 ? ' many' : '' ); ?>"><?php
	foreach ( $sxp_months as $sxp_m ) {
		echo $sxp_grid( $sxp_m, 'month' === $sxp_view['kind'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped where it is made.
	}
	?></div>
    <div class="pl-keys" role="group" aria-label="Show"><?php
	foreach ( array_merge( array_keys( $sxp_kinds ), array( 'break' ) ) as $sxp_kind ) {
		$sxp_is_off = in_array( $sxp_kind, $sxp_view['off'], true );
		$sxp_next   = array( 'off' => $sxp_is_off ? array_values( array_diff( $sxp_view['off'], array( $sxp_kind ) ) ) : array_merge( $sxp_view['off'], array( $sxp_kind ) ) );
		echo '<a class="pl-key' . ( $sxp_is_off ? ' off' : '' ) . '" href="' . esc_url( $sxp_to( array(), $sxp_next ) ) . '" role="button" aria-pressed="' . ( $sxp_is_off ? 'false' : 'true' ) . '">' . $sxp_dot( $sxp_kind ) . esc_html( sxp_planner_kind_name( $sxp_kind ) ) . '</a>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped where it is made.
	}
	?></div>
<?php
// The tasks given to this person that are not done, the soonest first.
$sxp_mine = sxp_planner_my_tasks( $sxp_me );
if ( $sxp_mine ) {
	echo '    <section class="sec"><div class="sec-head"><h2>Your Tasks</h2></div><div class="card pl-tasks">';
	foreach ( $sxp_mine as $sxp_one ) {
		echo '<div class="pl-task">' . $sxp_tick( $sxp_one['event'], $sxp_one['task'], true, 'page' ) . '<div><b>' . esc_html( $sxp_one['task']['what'] ) . '</b><p>' . esc_html( $sxp_one['event']['title'] . ', ' . sxp_planner_long( $sxp_one['event']['date'] ) . '.' . ( '' !== $sxp_one['task']['due'] ? ' Due ' . sxp_planner_long( $sxp_one['task']['due'] ) . '.' : '' ) ) . '</p></div>' // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped where it is made.
			. '<a class="btn btn-ghost" href="' . esc_url( $sxp_to( array( 'event' => (string) $sxp_one['event']['id'] ) ) ) . '">View</a></div>';
	}
	echo "</div></section>\n";
}
?>
    <section class="sec"><div class="sec-head"><h2>Events</h2></div><?php
	// Month by month when more than one shows. An event is listed once, where it starts (or in the first month, when it started before).
	$sxp_any = false;
	foreach ( $sxp_months as $sxp_m ) {
		$sxp_rows = '';
		foreach ( $sxp_list as $sxp_one ) {
			if ( substr( $sxp_one['date'], 0, 7 ) === $sxp_m || ( $sxp_one['date'] < $sxp_m . '-01' && $sxp_m === $sxp_months[0] ) ) {
				$sxp_rows .= $sxp_row( $sxp_one );
			}
		}
		if ( '' !== $sxp_rows ) {
			$sxp_any = true;
			echo ( count( $sxp_months ) > 1 ? '<h3 class="pl-sub">' . esc_html( sxp_planner_month_name( $sxp_m ) ) . '</h3>' : '' ) . '<div class="card lessons">' . $sxp_rows . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped where it is made.
		}
	}
	if ( ! $sxp_any ) {
		echo '<div class="card ann-none">' . esc_html( $sxp_view['off'] ? 'Nothing to show for the kinds chosen.' : 'Nothing is planned for ' . ( count( $sxp_months ) > 1 && 'year' !== $sxp_view['kind'] ? 'these months' : $sxp_title ) . ' yet.' ) . '</div>';
	}
	?></section>
  </div>
<?php if ( $sxp_can && 'month' === $sxp_view['kind'] ) : ?>
<form id="pl-move" method="post" action="<?php echo esc_url( $sxp_to() ); ?>" hidden><input type="hidden" name="sxp_planner" value="move"><input type="hidden" name="code" value="<?php echo esc_attr( wp_create_nonce( 'sxp_planner_move_' . $sxp_me ) ); ?>"><input type="hidden" name="event" value=""><input type="hidden" name="from" value=""><input type="hidden" name="to" value=""></form>
<?php endif; ?>
<noscript><div class="toast show" role="status"<?php echo '' !== $sxp_said ? '' : ' hidden'; ?>><?php echo esc_html( $sxp_said ); ?></div><style>#pl-pdf{display:none}</style></noscript>
<?php
// ----- The sheet that is open over the page -----
ob_start();
$sxp_back  = $sxp_to();
$sxp_cross = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
$sxp_top   = function ( $title, $under = '' ) use ( $sxp_back, $sxp_cross, $sxp_open ) {
	echo '<div class="sheet-bg" id="team-bg"></div>' . "\n" . '<div class="sheet team-sheet" id="pl-sheet" role="dialog" aria-modal="true" aria-labelledby="team-title" data-back="' . esc_url( $sxp_back ) . '" data-open="' . esc_attr( $sxp_open ) . '">' . "\n";
	echo '  <a class="sheet-close" href="' . esc_url( $sxp_back ) . '" data-close aria-label="Close">' . $sxp_cross . "</a>\n  <div class=\"sheet-body\">\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- written above.
	echo '    <div class="sheet-head"><div><h2 id="team-title">' . esc_html( $title ) . '</h2>' . ( '' !== $under ? '<p class="when">' . esc_html( $under ) . '</p>' : '' ) . "</div></div>\n";
};
$sxp_tag   = function ( $file ) {
	$ext = strtoupper( (string) $file['ext'] );
	return 'JPEG' === $ext ? 'JPG' : substr( $ext, 0, 4 );
};

if ( 'event' === $sxp_open ) :
	$sxp_e      = $sxp_event;
	$sxp_change = sxp_planner_may_change( $sxp_me, $sxp_e );
	$sxp_top( $sxp_e['title'], sxp_planner_when( $sxp_e ) );
	echo '    <div class="pl-view">' . "\n";
	echo '      <p class="pl-kind">' . $sxp_dot( $sxp_e['kind'] ) . esc_html( sxp_planner_kind_name( $sxp_e['kind'] ) . ( '' !== $sxp_e['place'] ? ', ' . $sxp_e['place'] : '' ) ) . "</p>\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped where it is made.
	if ( '' !== $sxp_e['link'] ) {
		echo '      <a class="btn btn-blue pl-join" href="' . esc_url( $sxp_e['link'], array( 'https' ) ) . '" target="_blank" rel="noopener noreferrer">Join Meeting</a>' . "\n";
	}
	if ( '' !== $sxp_e['desc'] ) {
		echo '      <p class="pl-desc">' . esc_html( $sxp_e['desc'] ) . "</p>\n";
	}
	if ( ! $sxp_e['auto'] ) {
		// How many events of its repeat this person sees, when it is one of a repeat.
		$sxp_sib = 0;
		foreach ( sxp_planner_series( $sxp_e['series'] ) as $sxp_one ) {
			$sxp_sib += sxp_planner_sees( $sxp_me, $sxp_one ) ? 1 : 0;
		}
		echo '      <dl class="pl-facts"><div><dt>For</dt><dd>' . esc_html( sxp_planner_for()[ $sxp_e['for'] ] ) . '</dd></div>' . ( $sxp_e['lead'] ? '<div><dt>Responsible</dt><dd>' . esc_html( sxp_planner_name( $sxp_e['lead'] ) ) . '</dd></div>' : '' ) . '<div><dt>Added By</dt><dd>' . esc_html( sxp_planner_name( $sxp_e['by'] ) ) . '</dd></div>'
			. ( $sxp_sib > 1 ? '<div><dt>Repeats</dt><dd>' . esc_html( sxp_planner_repeat_says( $sxp_e['repeat'] ) . ', ' . $sxp_sib . ' events' ) . '</dd></div>' : '' )
			. ( '' !== $sxp_e['remind'] ? '<div><dt>Reminder</dt><dd>' . esc_html( sxp_planner_remind_says( $sxp_e['remind'] ) ) . '</dd></div>' : '' ) . "</dl>\n";
	}
	if ( $sxp_e['links'] ) {
		echo '      <h3 class="tl-sub">Links</h3><ul class="tl-files">';
		foreach ( $sxp_e['links'] as $sxp_one ) {
			echo '<li><a href="' . esc_url( $sxp_one['url'], array( 'https' ) ) . '" target="_blank" rel="noopener noreferrer">' . esc_html( '' !== $sxp_one['name'] ? $sxp_one['name'] : $sxp_one['url'] ) . '</a></li>';
		}
		echo "</ul>\n";
	}
	if ( $sxp_e['files'] ) {
		echo '      <h3 class="tl-sub">Files</h3><ul class="tl-files">';
		foreach ( $sxp_e['files'] as $sxp_n => $sxp_one ) {
			echo '<li><a href="' . esc_url( sxp_url( 'planner', array( 'file' => (int) $sxp_e['id'] . '-' . ( $sxp_n + 1 ) ) ) ) . '" target="_blank" rel="noopener">' . esc_html( $sxp_one['name'] ) . '</a> <span>' . esc_html( $sxp_tag( $sxp_one ) ) . '</span></li>';
		}
		echo "</ul>\n";
	}
	if ( $sxp_e['tasks'] ) {
		echo '      <h3 class="tl-sub">Tasks</h3><div class="pl-tasks">';
		foreach ( $sxp_e['tasks'] as $sxp_one ) {
			echo '<div class="pl-task' . ( $sxp_one['done'] ? ' is-done' : '' ) . '">' . $sxp_tick( $sxp_e, $sxp_one, $sxp_one['who'] === $sxp_me || $sxp_change, 'sheet' ) . '<div><b>' . esc_html( $sxp_one['what'] ) . '</b><p>' . esc_html( sxp_planner_name( $sxp_one['who'] ) . ( '' !== $sxp_one['due'] ? ', by ' . sxp_planner_long( $sxp_one['due'] ) : '' ) . '.' . ( $sxp_one['done'] ? ' Done ' . sxp_log_on( $sxp_one['done'] ) . '.' : '' ) ) . '</p></div></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped where it is made.
		}
		echo "</div>\n";
	}
	echo "    </div>\n";
	echo '    <div class="sheet-foot">'
		. ( $sxp_change ? '<a class="btn btn-ghost" href="' . esc_url(
			$sxp_to(
				array(
					'event' => (string) $sxp_e['id'],
					'sheet' => 'edit',
				)
			)
		) . '">Edit Event</a>' : '' )
		. ( 'due' === $sxp_e['auto'] && sxp_dash_tasklog() ? '<a class="btn btn-ghost" href="' . esc_url( sxp_url( 'tasklog' ) ) . '">' . ( $sxp_admin ? 'Task Logs' : 'Task Log' ) . '</a>' : '' )
		. ( $sxp_e['auto'] ? '' : '<a class="btn btn-ghost" href="' . esc_url( $sxp_to( array( 'ics' => (string) $sxp_e['id'] ) ) ) . '">Add To Calendar</a>' )
		. '<a class="btn btn-blue" href="' . esc_url( $sxp_back ) . '" data-close>Close</a></div>' . "\n  </div>\n</div>\n";

elseif ( 'day' === $sxp_open ) :
	$sxp_top( sxp_planner_long( $sxp_day ) );
	echo '    <div class="lessons pl-day-list">';
	foreach ( $sxp_on_day( $sxp_day ) as $sxp_one ) {
		echo $sxp_row( $sxp_one ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped where it is made.
	}
	echo "</div>\n";
	echo '    <div class="sheet-foot">' . ( $sxp_can ? '<a class="btn btn-ghost" href="' . esc_url(
		$sxp_to(
			array(
				'sheet' => 'add',
				'date'  => $sxp_day,
			)
		)
	) . '">Add Event</a>' : '' ) . '<a class="btn btn-blue" href="' . esc_url( $sxp_back ) . '" data-close>Close</a></div>' . "\n  </div>\n</div>\n";

elseif ( 'form' === $sxp_open ) :
	$sxp_new    = ! $sxp_event;
	$sxp_date   = sxp_is_date( sxp_asked( 'date' ) ) ? sxp_asked( 'date' ) : $sxp_today;
	$sxp_errors = (array) $sxp_try['errors'];
	$sxp_typed  = is_array( $sxp_try['values'] ) ? $sxp_try['values'] : null;
	// What the form starts with: what was typed (when it came back), the event as it is, or an empty one.
	$sxp_v      = $sxp_typed ? $sxp_typed : ( $sxp_event ? array(
		'lead'   => $sxp_event['lead'] ? (string) $sxp_event['lead'] : '',
		'keep'   => array_column( $sxp_event['files'], 'file' ),
		'repeat' => '',
		'until'  => '',
		'tell'   => false,
		'scope'  => 'one',
	) + $sxp_event : array(
		'title'  => '',
		'kind'   => 'meeting',
		'for'    => 'all',
		'date'   => $sxp_date,
		'end'    => '',
		'allday' => false,
		'start'  => '',
		'finish' => '',
		'place'  => '',
		'link'   => '',
		'desc'   => '',
		'lead'   => (string) $sxp_me,
		'remind' => '1',
		'links'  => array(),
		'tasks'  => array(),
		'keep'   => array(),
		'repeat' => '',
		'until'  => '',
		'tell'   => true,
		'scope'  => 'one',
	) );
	// How many events the repeat has that this person may change, when this event is one of a repeat.
	$sxp_many = 0;
	foreach ( $sxp_event ? sxp_planner_series( $sxp_event['series'] ) : array() as $sxp_one ) {
		$sxp_many += sxp_planner_may_change( $sxp_me, $sxp_one ) ? 1 : 0;
	}
	$sxp_many = $sxp_many > 1 ? $sxp_many : 0;
	$sxp_people = sxp_planner_people();
	$sxp_err    = function ( $box ) use ( $sxp_errors ) {
		return '<small class="f-err"' . ( empty( $sxp_errors[ $box ] ) ? ' hidden' : ' role="alert"' ) . '>' . esc_html( (string) ( $sxp_errors[ $box ] ?? '' ) ) . '</small>';
	};
	$sxp_bad    = function ( $box ) use ( $sxp_errors ) {
		return empty( $sxp_errors[ $box ] ) ? '' : ' bad';
	};
	$sxp_field  = function ( $box, $label, $inner, $hint = '' ) use ( $sxp_err, $sxp_bad ) {
		return '<div class="field' . $sxp_bad( $box ) . '" data-f="' . esc_attr( $box ) . '"><label for="pl-' . esc_attr( $box ) . '">' . esc_html( $label ) . '</label>' . $inner . ( '' !== $hint ? '<p class="f-hint">' . esc_html( $hint ) . '</p>' : '' ) . $sxp_err( $box ) . '</div>';
	};
	$sxp_opts   = function ( $list, $chosen ) {
		$out = '';
		foreach ( $list as $value => $word ) {
			$out .= '<option value="' . esc_attr( (string) $value ) . '"' . ( (string) $value === (string) $chosen ? ' selected' : '' ) . '>' . esc_html( $word ) . '</option>';
		}
		return $out;
	};
	// The team, and with it anyone the event already names who has left the team.
	$sxp_who    = function ( $chosen ) use ( $sxp_people, $sxp_opts ) {
		$chosen = (int) $chosen;
		return $sxp_opts( $sxp_people + ( $chosen && ! isset( $sxp_people[ $chosen ] ) ? array( $chosen => sxp_planner_name( $chosen ) ) : array() ), $chosen );
	};
	$sxp_end    = '' !== (string) $sxp_v['end'] && $sxp_v['end'] !== $sxp_v['date'] ? $sxp_v['end'] : '';
	$sxp_id     = $sxp_new ? 'new' : (string) $sxp_event['id'];
	$sxp_action = $sxp_new ? $sxp_to( array( 'sheet' => 'add' ) + ( sxp_is_date( sxp_asked( 'date' ) ) ? array( 'date' => sxp_asked( 'date' ) ) : array() ) ) : $sxp_to(
		array(
			'event' => $sxp_id,
			'sheet' => 'edit',
		)
	);
	$sxp_words  = array();
	foreach ( array( 'title', 'date', 'end', 'start', 'finish', 'link', 'links', 'until' ) as $sxp_one ) {
		$sxp_words[ $sxp_one ] = sxp_planner_words( $sxp_one );
	}
	// The files that are there already (each kept unless it is removed).
	$sxp_had  = array();
	foreach ( $sxp_event ? $sxp_event['files'] : array() as $sxp_one ) {
		if ( in_array( $sxp_one['file'], (array) $sxp_v['keep'], true ) ) {
			$sxp_had[] = $sxp_one;
		}
	}
	$sxp_ends = array();
	foreach ( array_keys( sxp_planner_file_kinds() ) as $sxp_one ) {
		$sxp_ends = array_merge( $sxp_ends, explode( '|', $sxp_one ) );
	}
	$sxp_top( $sxp_new ? 'Add Event' : 'Edit Event' );
	?>
      <form class="sheet-form pl-form" id="pl-form" method="post" enctype="multipart/form-data" action="<?php echo esc_url( $sxp_action ); ?>" novalidate data-me="<?php echo (int) $sxp_me; ?>" data-lines="<?php echo esc_attr( wp_json_encode( $sxp_words ) ); ?>">
        <input type="hidden" name="sxp_planner" value="save"><input type="hidden" name="event" value="<?php echo esc_attr( $sxp_id ); ?>"><input type="hidden" name="code" value="<?php echo esc_attr( sxp_planner_code( $sxp_me, $sxp_id ) ); ?>">
<?php echo empty( $sxp_errors['form'] ) ? '' : '        <small class="f-err" role="alert">' . esc_html( $sxp_errors['form'] ) . "</small>\n"; ?>
<?php
	// phpcs:disable WordPress.Security.EscapeOutput.OutputNotEscaped -- every piece is escaped where it is made, above and here.
	echo '        ' . $sxp_field( 'title', 'Title', '<input id="pl-title" name="title" maxlength="' . (int) $sxp_limits['title'] . '" value="' . esc_attr( $sxp_v['title'] ) . '">' ) . "\n";
	echo '        <div class="pair">' . $sxp_field( 'kind', 'Kind', '<select id="pl-kind" name="kind">' . $sxp_opts( $sxp_kinds, $sxp_v['kind'] ) . '</select>' ) . $sxp_field( 'for', 'For', '<select id="pl-for" name="for">' . $sxp_opts( sxp_planner_for(), $sxp_v['for'] ) . '</select>' ) . "</div>\n";
	echo '        <div class="pair">' . $sxp_field( 'date', 'Date', '<input id="pl-date" name="date" type="date" value="' . esc_attr( $sxp_v['date'] ) . '">' ) . $sxp_field( 'end', 'Last Day', '<input id="pl-end" name="end" type="date" value="' . esc_attr( $sxp_end ) . '">', 'Only for more than one day.' ) . "</div>\n";
	echo '        <div class="field" data-f="allday"><label class="tl-tick" for="pl-allday"><input type="checkbox" id="pl-allday" name="allday" value="1"' . ( $sxp_v['allday'] ? ' checked' : '' ) . '><span>All day</span></label></div>' . "\n";
	echo '        <div class="pair" id="pl-times">' . $sxp_field( 'start', 'Start Time', '<input id="pl-start" name="start" type="time" value="' . esc_attr( $sxp_v['start'] ) . '">' ) . $sxp_field( 'finish', 'End Time', '<input id="pl-finish" name="finish" type="time" value="' . esc_attr( $sxp_v['finish'] ) . '">' ) . "</div>\n";
	echo '        ' . $sxp_field( 'place', 'Place', '<input id="pl-place" name="place" maxlength="' . (int) $sxp_limits['place'] . '" value="' . esc_attr( $sxp_v['place'] ) . '">', 'For example Microsoft Teams, or an address.' ) . "\n";
	echo '        ' . $sxp_field( 'link', 'Meeting Link', '<input id="pl-link" name="link" type="url" inputmode="url" placeholder="https://" value="' . esc_attr( $sxp_v['link'] ) . '">', 'The event gets a Join Meeting button.' ) . "\n";
	echo '        ' . $sxp_field( 'desc', 'Description', '<textarea id="pl-desc" name="desc" rows="4" maxlength="' . (int) $sxp_limits['desc'] . '">' . esc_textarea( $sxp_v['desc'] ) . '</textarea>' ) . "\n";
	echo '        <div class="pair">' . $sxp_field( 'lead', 'Responsible', '<select id="pl-lead" name="lead"><option value="">Nobody yet</option>' . $sxp_who( $sxp_v['lead'] ) . '</select>', 'The person who sees that the event happens.' ) . $sxp_field( 'remind', 'Reminder', '<select id="pl-remind" name="remind">' . $sxp_opts( sxp_planner_reminders(), $sxp_v['remind'] ) . '</select>', 'An email that morning to everyone the event is for.' ) . "</div>\n";

	// Links and tasks: the rows there are, then empty ones up to the limit, which stay out of sight until Add is pressed.
	$sxp_rows = '';
	for ( $sxp_n = 0; $sxp_n < $sxp_limits['links']; $sxp_n++ ) {
		$sxp_one   = $sxp_v['links'][ $sxp_n ] ?? null;
		$sxp_rows .= '<div class="pl-line"' . ( $sxp_one ? '' : ' hidden' ) . '><input name="link_name[]" aria-label="Link ' . ( $sxp_n + 1 ) . ', its name" placeholder="Name" maxlength="' . (int) $sxp_limits['name'] . '" value="' . esc_attr( $sxp_one['name'] ?? '' ) . '"><input name="link_url[]" aria-label="Link ' . ( $sxp_n + 1 ) . ', its address" type="url" inputmode="url" placeholder="https://" value="' . esc_attr( $sxp_one['url'] ?? '' ) . '"><button class="quiet warn" type="button" data-unrow>Remove</button></div>';
	}
	echo '        <div class="field' . $sxp_bad( 'links' ) . '" data-f="links"><label>Links</label><div class="pl-lines" id="pl-links">' . $sxp_rows . '</div><button class="btn btn-ghost" type="button" id="pl-link-add" data-add-row="pl-links"' . ( count( $sxp_v['links'] ) >= $sxp_limits['links'] ? ' hidden' : '' ) . '>Add Link</button>' . $sxp_err( 'links' ) . "</div>\n";

	$sxp_rows = '';
	foreach ( $sxp_had as $sxp_one ) {
		$sxp_rows .= '<li><span>' . esc_html( $sxp_tag( $sxp_one ) ) . '</span><b>' . esc_html( $sxp_one['name'] ) . '</b><input type="hidden" name="keep[]" value="' . esc_attr( $sxp_one['file'] ) . '"><button class="quiet warn" type="button" data-drop>Remove</button></li>';
	}
	echo '        <div class="field' . $sxp_bad( 'files' ) . '" data-f="files" data-kinds="' . esc_attr( implode( ',', $sxp_ends ) ) . '" data-max="' . ( $sxp_limits['mb'] * MB_IN_BYTES ) . '" data-most="' . (int) $sxp_limits['files'] . '"'
		. ' data-kind-line="Add a PDF, a JPG, a PNG, or a Word, PowerPoint or Excel file." data-big-line="The file is too big. The limit is ' . (int) $sxp_limits['mb'] . ' MB for each file." data-many-line="' . esc_attr( sxp_planner_words( 'files' ) ) . '">'
		. '<label for="pl-add">Files</label><ul class="as-files" id="pl-files"' . ( $sxp_had ? '' : ' hidden' ) . '>' . $sxp_rows . '</ul>'
		. '<input type="file" id="pl-pick" name="files[]" multiple hidden accept=".' . esc_attr( implode( ',.', $sxp_ends ) ) . '"><button class="btn btn-ghost" type="button" id="pl-add" data-add>Add Files</button>'
		. '<p class="f-hint">Slides, an agenda or anything else: up to ' . (int) $sxp_limits['files'] . ', each a PDF, JPG, PNG, Word, PowerPoint or Excel file of ' . (int) $sxp_limits['mb'] . ' MB or less. Only the team can open them.</p>' . $sxp_err( 'files' ) . "</div>\n";

	$sxp_rows = '';
	for ( $sxp_n = 0; $sxp_n < $sxp_limits['tasks']; $sxp_n++ ) {
		$sxp_one   = $sxp_v['tasks'][ $sxp_n ] ?? null;
		$sxp_rows .= '<div class="pl-line task"' . ( $sxp_one ? '' : ' hidden' ) . '><input type="hidden" name="task_id[]" value="' . ( $sxp_one ? (int) $sxp_one['id'] : '' ) . '"><input name="task_what[]" aria-label="Task ' . ( $sxp_n + 1 ) . '" placeholder="What needs doing" maxlength="' . (int) $sxp_limits['task'] . '" value="' . esc_attr( $sxp_one['what'] ?? '' ) . '">'
			. '<select name="task_who[]" aria-label="Task ' . ( $sxp_n + 1 ) . ', who does it">' . $sxp_who( $sxp_one ? $sxp_one['who'] : $sxp_me ) . '</select><input name="task_due[]" aria-label="Task ' . ( $sxp_n + 1 ) . ', by when" type="date" value="' . esc_attr( $sxp_one['due'] ?? '' ) . '"><button class="quiet warn" type="button" data-unrow>Remove</button></div>';
	}
	echo '        <div class="field' . $sxp_bad( 'tasks' ) . '" data-f="tasks"><label>Tasks</label><div class="pl-lines" id="pl-tasks">' . $sxp_rows . '</div><button class="btn btn-ghost" type="button" id="pl-task-add" data-add-row="pl-tasks"' . ( count( $sxp_v['tasks'] ) >= $sxp_limits['tasks'] ? ' hidden' : '' ) . '>Add Task</button><p class="f-hint">What needs doing for this event, who does it and by when. Each person ticks off their own.</p>' . $sxp_err( 'tasks' ) . "</div>\n";

	if ( $sxp_new ) {
		echo '        <div class="pair">' . $sxp_field( 'repeat', 'Repeat', '<select id="pl-repeat" name="repeat">' . $sxp_opts( sxp_planner_repeats(), $sxp_v['repeat'] ) . '</select>', 'Each one is saved as its own event. Files go with the first.' ) . $sxp_field( 'until', 'Until', '<input id="pl-until" name="until" type="date" value="' . esc_attr( $sxp_v['until'] ) . '">' ) . "</div>\n";
		echo '        <div class="field' . $sxp_bad( 'tell' ) . '" data-f="tell"><label class="tl-tick" for="pl-tell"><input type="checkbox" id="pl-tell" name="tell" value="1"' . ( $sxp_v['tell'] ? ' checked' : '' ) . '><span>Email everyone it is for</span></label>' . ( empty( $sxp_errors['tell'] ) ? '' : $sxp_err( 'tell' ) ) . "</div>\n";
	}
	if ( $sxp_many ) {
		echo '        ' . $sxp_field(
			'scope',
			'Apply To',
			'<select id="pl-scope" name="scope">' . $sxp_opts(
				array(
					'one' => 'This Event Only',
					'all' => 'All ' . $sxp_many . ' Events Of The Repeat',
				),
				$sxp_v['scope']
			) . '</select>',
			'For all of them, a change to the date moves each one by the same number of days. Files stay with this event.'
		) . "\n";
	}
	echo '        <div class="sheet-foot">' . ( $sxp_new ? '' : '<button class="quiet warn" type="submit" form="pl-remove"' . ( $sxp_many ? ' id="pl-remove-btn" data-one="Remove Event" data-all="Remove All ' . $sxp_many . ' Events"' : '' ) . '>Remove Event</button>' ) . '<a class="btn btn-ghost" href="' . esc_url( $sxp_back ) . '" data-close>Close</a><button class="btn btn-blue" type="submit" id="pl-save" data-busy="Saving">Save Event</button></div>' . "\n";
	echo "      </form>\n";
	if ( ! $sxp_new ) {
		echo '      <form id="pl-remove" method="post" action="' . esc_url( $sxp_to() ) . '"><input type="hidden" name="sxp_planner" value="remove"><input type="hidden" name="event" value="' . esc_attr( $sxp_id ) . '"><input type="hidden" name="code" value="' . esc_attr( sxp_planner_code( $sxp_me, $sxp_id ) ) . '">' . ( $sxp_many ? '<input type="hidden" name="scope" value="one">' : '' ) . '</form>' . "\n";
	}
	echo "  </div>\n</div>\n";
	// Without JavaScript: the plain file box, every row for a link and a task, and nothing that needs the script.
	echo '<noscript><style>#pl-pick{display:block;margin-top:12px}#pl-add,#pl-link-add,#pl-task-add,.pl-form [data-drop],.pl-form [data-unrow]{display:none}.pl-form .pl-line[hidden]{display:grid}</style></noscript>' . "\n";
	// phpcs:enable
endif;
get_footer( 'dash', array( 'after' => ob_get_clean() ) );
