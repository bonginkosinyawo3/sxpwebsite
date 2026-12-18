<?php
/**
 * What staff see of package payments in WP Admin: the Subscriptions and Package Payments lists under
 * Registrations, and each one's own screen. Everything shown is read from the payments themselves, and nothing
 * is typed in here. The one thing staff can do is end a subscription at once (sxp_sub_end_now() in
 * inc/billing.php). The saved card's Paystack code is never shown.
 *
 * @package ScienceXperts
 */

defined( 'ABSPATH' ) || exit;

/**
 * A person as these screens name them: the name, the email, and a link to the account.
 */
function sxp_bill_admin_person( $user_id ) {
	$user = get_userdata( (int) $user_id );
	if ( ! $user ) {
		return array(
			'name'  => 'The account is no longer on the site',
			'email' => '',
			'link'  => '',
		);
	}
	return array(
		'name'  => (string) $user->display_name,
		'email' => (string) $user->user_email,
		'link'  => (string) get_edit_user_link( (int) $user->ID ),
	);
}

/**
 * Where a subscription stands, in staff's words: a short word for the list, and a line that says more.
 */
function sxp_sub_admin_state( $sub ) {
	$today = sxp_bill_today();
	if ( '' !== $sub['ended'] ) {
		return array( 'Ended', ( '1' === $sub['stopped'] ? 'Ended by staff on ' : 'Ended on ' ) . sxp_bill_long( $sub['ended'] ) );
	}
	$due = sxp_sub_due_payment( $sub );
	if ( '' !== $sub['cancelled'] ) {
		return array( 'Cancelled', $sub['paid_until'] >= $today ? 'Classes stay open until ' . sxp_bill_long( $sub['paid_until'] ) : 'Classes are closed' );
	}
	if ( $due && 'failed' === $due['status'] ) {
		$month = sxp_bill_month_name( $due );
		if ( sxp_sub_is_open( $sub, $today ) ) {
			return array( 'Payment Failed', $month . "'s payment is not paid. Classes close after " . sxp_bill_long( sxp_sub_open_until( $sub ) ) );
		}
		return array( 'Classes Closed', $month . "'s payment is not paid" );
	}
	if ( $due ) {
		return array( 'Active', sxp_bill_month_name( $due ) . "'s payment is being confirmed" );
	}
	if ( sxp_sub_is_last_month( $sub ) ) {
		return array( 'Active', 'No more payments this year. Paid until ' . sxp_bill_long( $sub['paid_until'] ) );
	}
	return array( 'Active', 'Next payment: ' . sxp_bill_money( sxp_sub_next_cents( $sub ) ) . ' on ' . sxp_bill_long( $sub['next'] ) );
}

/**
 * Where a payment stands, in staff's words.
 */
function sxp_payment_admin_state( $payment ) {
	$words = array(
		'paid'    => 'Paid',
		'failed'  => 'Not paid',
		'pending' => 'Being confirmed',
		'dropped' => 'No longer owed',
	);
	return $words[ $payment['status'] ] ?? 'Not set';
}

/**
 * The learner a payment is for: from its subscription, or (a first payment that set nothing up yet) its order.
 */
function sxp_payment_admin_learner( $payment ) {
	$sub = '' !== $payment['sub'] ? sxp_sub_get( (int) $payment['sub'] ) : null;
	if ( $sub ) {
		return sxp_bill_admin_person( (int) $sub['learner'] )['name'];
	}
	$order = '' !== $payment['order'] ? sxp_order_get( (int) $payment['order'] ) : null;
	return $order ? sxp_order_title( $order ) : '';
}

// ---------- The lists ----------

add_filter(
	'manage_sxp_sub_posts_columns',
	function ( $columns ) {
		return array(
			'cb'          => $columns['cb'] ?? '',
			'title'       => 'Learner',
			'sxp_package' => 'Package',
			'sxp_holder'  => 'Account Holder',
			'sxp_state'   => 'Status',
			'sxp_card'    => 'Card',
			'date'        => 'Started',
		);
	}
);

add_action(
	'manage_sxp_sub_posts_custom_column',
	function ( $column, $id ) {
		$sub = sxp_sub_get( $id );
		if ( ! $sub ) {
			return;
		}
		if ( 'sxp_package' === $column ) {
			echo esc_html( sxp_sub_plan_name( $sub['curric'], count( $sub['subject_list'] ) ) . ', ' . sxp_price_words( $sub['price'] ) ) . '<br>' . esc_html( 'Grade ' . $sub['grade'] . ': ' . implode( ', ', $sub['subject_list'] ) );
		} elseif ( 'sxp_holder' === $column ) {
			$holder = sxp_bill_admin_person( (int) $sub['holder'] );
			echo esc_html( $holder['name'] ) . '<br>' . esc_html( $holder['email'] ) . '<br>' . esc_html( (int) $sub['holder'] === (int) $sub['learner'] ? 'Learner' : 'Parent' );
		} elseif ( 'sxp_state' === $column ) {
			list( $word, $line ) = sxp_sub_admin_state( $sub );
			echo '<strong>' . esc_html( $word ) . '</strong><br>' . esc_html( $line );
		} elseif ( 'sxp_card' === $column ) {
			echo esc_html( '' !== $sub['card'] ? $sub['card'] : 'No card saved' );
		}
	},
	10,
	2
);

add_filter(
	'manage_sxp_payment_posts_columns',
	function ( $columns ) {
		return array(
			'cb'          => $columns['cb'] ?? '',
			'title'       => 'Payment',
			'sxp_learner' => 'Learner',
			'sxp_amount'  => 'Amount',
			'sxp_state'   => 'Status',
			'sxp_ref'     => 'Paystack Reference',
			'date'        => 'Made',
		);
	}
);

add_action(
	'manage_sxp_payment_posts_custom_column',
	function ( $column, $id ) {
		$payment = sxp_payment_get( $id );
		if ( ! $payment ) {
			return;
		}
		if ( 'sxp_learner' === $column ) {
			echo esc_html( sxp_payment_admin_learner( $payment ) );
		} elseif ( 'sxp_amount' === $column ) {
			echo esc_html( sxp_bill_money( $payment['cents'] ) );
		} elseif ( 'sxp_state' === $column ) {
			echo '<strong>' . esc_html( sxp_payment_admin_state( $payment ) ) . '</strong>';
			if ( 'paid' === $payment['status'] && '' !== $payment['paid_at'] ) {
				echo '<br>' . esc_html( sxp_bill_long( substr( $payment['paid_at'], 0, 10 ) ) );
			}
			if ( '' !== $payment['extra'] ) {
				echo '<br>' . esc_html( 'Refund needed' );
			}
		} elseif ( 'sxp_ref' === $column ) {
			echo esc_html( $payment['reference'] );
		}
	},
	10,
	2
);

// A payment is listed by what it is for today ("February 2027"), which a first payment only gets once it is paid.
add_filter(
	'the_title',
	function ( $title, $id = 0 ) {
		if ( is_admin() && $id && 'sxp_payment' === get_post_type( $id ) ) {
			$what = (string) get_post_meta( $id, '_sxp_what', true );
			return '' !== $what ? esc_html( $what ) : $title;
		}
		return $title;
	},
	10,
	2
);

// ---------- One subscription's screen ----------

add_action(
	'add_meta_boxes_sxp_sub',
	function () {
		add_meta_box( 'sxp-sub', 'Subscription', 'sxp_sub_admin_box', 'sxp_sub', 'normal', 'high' );
	}
);

/**
 * Prints the rows of a box: label, then a value that is already safe to print.
 */
function sxp_bill_admin_rows( $rows ) {
	echo '<table class="form-table" role="presentation">';
	foreach ( $rows as $label => $value ) {
		if ( '' !== $value ) {
			echo '<tr><th scope="row">' . esc_html( $label ) . '</th><td>' . $value . '</td></tr>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- each value is escaped where it is built.
		}
	}
	echo '</table>';
}

/**
 * A person as a row's value: the name as a link to the account, and the email.
 */
function sxp_bill_admin_person_cell( $user_id, $more = '' ) {
	$person = sxp_bill_admin_person( $user_id );
	$name   = '' !== $person['link'] ? '<a href="' . esc_url( $person['link'] ) . '">' . esc_html( $person['name'] ) . '</a>' : esc_html( $person['name'] );
	return $name . ( '' !== $person['email'] ? ', ' . esc_html( $person['email'] ) : '' ) . ( '' !== $more ? ' (' . esc_html( $more ) . ')' : '' );
}

/**
 * A link to another record's screen, or a line saying it is gone.
 */
function sxp_bill_admin_link( $post_id, $words ) {
	$link = $post_id ? get_edit_post_link( (int) $post_id ) : '';
	return $link ? '<a href="' . esc_url( $link ) . '">' . esc_html( $words ) . '</a>' : '';
}

/**
 * The box on a subscription's own screen.
 */
function sxp_sub_admin_box( $post ) {
	$sub = sxp_sub_get( $post->ID );
	if ( ! $sub ) {
		return;
	}
	list( $word, $line ) = sxp_sub_admin_state( $sub );
	$running             = '' === $sub['ended'];
	sxp_bill_admin_rows(
		array(
			'Status'         => '<strong>' . esc_html( $word ) . '</strong>. ' . esc_html( $line ) . '.',
			'Learner'        => sxp_bill_admin_person_cell( (int) $sub['learner'] ),
			'Account Holder' => sxp_bill_admin_person_cell( (int) $sub['holder'], (int) $sub['holder'] === (int) $sub['learner'] ? 'the learner' : 'the parent' ),
			'Package'        => esc_html( sxp_sub_plan_name( $sub['curric'], count( $sub['subject_list'] ) ) . ', ' . sxp_price_words( $sub['price'] ) . ', for ' . $sub['year'] ),
			'Subjects'       => esc_html( 'Grade ' . $sub['grade'] . ': ' . implode( ', ', $sub['subject_list'] ) ),
			'Billing Date'   => esc_html( sxp_bill_day_words( $sub['day'] ) . ( '' !== $sub['pick'] ? '. Chosen on the plan form' : '' ) ),
			'Paid Until'     => esc_html( sxp_bill_long( $sub['paid_until'] ) ),
			'Card'           => esc_html( '' !== $sub['card'] ? $sub['card'] : 'No card saved' ),
			'Cancelled'      => '' !== $sub['cancelled'] ? esc_html( 'By the account holder on ' . sxp_bill_long( substr( $sub['cancelled'], 0, 10 ) ) ) : '',
			'Came From'      => implode( ' and ', array_filter( array( sxp_bill_admin_link( (int) $sub['order'], 'the package order' ), sxp_bill_admin_link( (int) $sub['registration'], 'the registration' ) ) ) ),
		)
	);

	$payments = array_reverse( sxp_sub_payments( $sub['id'] ) );
	echo '<h3>Payments</h3>';
	if ( ! $payments ) {
		echo '<p>None yet.</p>';
	} else {
		echo '<table class="widefat striped"><thead><tr><th>For</th><th>Amount</th><th>Status</th><th>Paid On</th><th>Paystack Reference</th></tr></thead><tbody>';
		foreach ( $payments as $payment ) {
			$link = get_edit_post_link( (int) $payment['id'] );
			echo '<tr><td>' . ( $link ? '<a href="' . esc_url( $link ) . '">' . esc_html( $payment['what'] ) . '</a>' : esc_html( $payment['what'] ) ) . '</td>';
			echo '<td>' . esc_html( sxp_bill_money( $payment['cents'] ) . ( (int) $payment['fee'] > 0 ? ', with the late payment fee' : '' ) ) . '</td>';
			echo '<td>' . esc_html( sxp_payment_admin_state( $payment ) . ( '' !== $payment['extra'] ? '. Refund needed' : '' ) ) . '</td>';
			echo '<td>' . esc_html( 'paid' === $payment['status'] ? sxp_bill_long( substr( $payment['paid_at'], 0, 10 ) ) : '' ) . '</td>';
			echo '<td>' . esc_html( $payment['reference'] ) . '</td></tr>';
		}
		echo '</tbody></table>';
	}

	if ( $running ) {
		wp_nonce_field( 'sxp_sub_end_' . $post->ID, 'sxp_sub_end_nonce' );
		echo '<h3>End This Subscription</h3>';
		echo '<p><label><input type="checkbox" name="sxp_sub_end" value="1"> End this subscription now</label></p>';
		echo '<p class="description">Tick the box and choose Update. No more payments are taken, an unpaid month is no longer owed, and the classes this package opened close today. This cannot be undone: to carry on, the family chooses a package again. Nobody is emailed, and no money is refunded: a refund is made from the Paystack dashboard. A family that only wants to stop paying uses Cancel Subscription on their own dashboard, which keeps the classes open to the end of the paid month.</p>';
	}
}

add_action(
	'save_post_sxp_sub',
	function ( $id ) {
		if ( ! isset( $_POST['sxp_sub_end_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['sxp_sub_end_nonce'] ) ), 'sxp_sub_end_' . $id ) ) {
			return;
		}
		if ( ! current_user_can( 'manage_options' ) || ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) ) {
			return;
		}
		if ( '1' === sxp_posted( 'sxp_sub_end' ) ) {
			sxp_sub_end_now( $id );
		}
	}
);

// A subscription moved to the bin is ended first, so that no payment is taken for a record nobody can see.
add_action(
	'wp_trash_post',
	function ( $id ) {
		if ( 'sxp_sub' === get_post_type( $id ) ) {
			sxp_sub_end_now( $id );
		}
	}
);
add_action(
	'before_delete_post',
	function ( $id ) {
		if ( 'sxp_sub' === get_post_type( $id ) ) {
			sxp_sub_end_now( $id );
		}
	}
);

// ---------- One payment's screen ----------

add_action(
	'add_meta_boxes_sxp_payment',
	function () {
		add_meta_box( 'sxp-payment', 'Package Payment', 'sxp_payment_admin_box', 'sxp_payment', 'normal', 'high' );
	}
);

/**
 * The box on a payment's own screen.
 */
function sxp_payment_admin_box( $post ) {
	$payment = sxp_payment_get( $post->ID );
	if ( ! $payment ) {
		return;
	}
	$kinds = array(
		'month'  => 'A month of the package',
		'change' => 'The once-off for a bigger package',
		'card'   => 'A small payment that checks a new card, refunded straight away',
	);
	$paid  = 'paid' === $payment['status'];
	$other = array_diff( sxp_bill_list( $payment['tried'] ), array( $payment['reference'] ), sxp_bill_list( $payment['extra'] ) );
	sxp_bill_admin_rows(
		array(
			'For'                   => esc_html( $payment['what'] ),
			'Kind'                  => esc_html( $kinds[ $payment['kind'] ] ?? '' ),
			'Learner'               => esc_html( sxp_payment_admin_learner( $payment ) ),
			'Amount'                => esc_html( sxp_bill_money( $payment['cents'] ) . ( (int) $payment['fee'] > 0 ? ', of which ' . sxp_bill_money( $payment['fee'] ) . ' is the once-off late payment fee' : '' ) ),
			'Status'                => '<strong>' . esc_html( sxp_payment_admin_state( $payment ) ) . '</strong>',
			'Fell Due'              => esc_html( sxp_bill_long( $payment['due'] ) ),
			'Paid'                  => $paid ? esc_html( sxp_bill_long( substr( $payment['paid_at'], 0, 10 ) ) . ', ' . substr( $payment['paid_at'], 11, 5 ) ) : '',
			'Paid With'             => $paid ? esc_html( $payment['card'] ) : '',
			'Paystack Reference'    => esc_html( $payment['reference'] ),
			'Receipt Number'        => $paid && 'card' !== $payment['kind'] ? esc_html( sxp_payment_number( $payment ) ) : '',
			'Refund Needed'         => '' !== $payment['extra'] ? esc_html( 'This was paid more than once, or after it was no longer owed. Refund from the Paystack dashboard: ' . implode( ', ', sxp_bill_list( $payment['extra'] ) ) ) : '',
			'Card Check Refund'     => 'card' === $payment['kind'] && '' !== $payment['refunded'] ? esc_html( 'yes' === $payment['refunded'] ? 'Refunded by the website' : 'The website could not refund it: refund it from the Paystack dashboard' ) : '',
			'Tries Of The Saved Card' => (int) $payment['tries'] > 0 ? esc_html( (string) (int) $payment['tries'] ) : '',
			'Other Tries'           => $other ? esc_html( implode( ', ', $other ) ) : '',
			'Still Being Asked About' => '' !== $payment['open'] ? esc_html( implode( ', ', sxp_bill_list( $payment['open'] ) ) ) : '',
			'Belongs To'            => implode( ' and ', array_filter( array( sxp_bill_admin_link( (int) $payment['sub'], 'the subscription' ), sxp_bill_admin_link( (int) $payment['order'], 'the package order' ) ) ) ),
		)
	);
	echo '<p class="description">Nothing is changed here. A refund is made from the Paystack dashboard, with the Paystack reference above.</p>';
}

// A subscription and a payment stay private whatever the Publish box is set to.
add_filter(
	'wp_insert_post_data',
	function ( $data ) {
		if ( in_array( $data['post_type'], array( 'sxp_sub', 'sxp_payment' ), true ) && in_array( $data['post_status'], array( 'publish', 'future', 'pending', 'draft' ), true ) ) {
			$data['post_status'] = 'private';
		}
		return $data;
	}
);
