<?php
/**
 * Plugin Name: ScienceXperts
 * Description: The working parts of the ScienceXperts website that are not Tutor LMS: 2027 registrations (the form, the fee, Proof of Payment), package orders (the package, grade and subjects a family chooses), the package's monthly payments through Paystack with the family's accounts and classes, the contact form, tutor applications, the year's courses in Tutor LMS, and later the parts of the dashboard Tutor LMS does not have.
 * Author: ScienceXperts eTutoring
 * Version: 0.18.0
 * Requires at least: 6.4
 * Requires PHP: 8.0
 * Text Domain: sciencexperts
 * Update URI: false
 */

defined( 'ABSPATH' ) || exit;

// Loaded once. The ScienceXperts theme loads this file itself when the plugin has not been switched on
// under Plugins, so the pages work either way.
if ( defined( 'SXP_PLUGIN_DIR' ) ) {
	return;
}
define( 'SXP_PLUGIN_DIR', __DIR__ );

require SXP_PLUGIN_DIR . '/inc/helpers.php';
require SXP_PLUGIN_DIR . '/inc/files.php';
require SXP_PLUGIN_DIR . '/inc/settings.php';
require SXP_PLUGIN_DIR . '/inc/pdf-text.php';
require SXP_PLUGIN_DIR . '/inc/proof-check.php';
require SXP_PLUGIN_DIR . '/inc/registrations.php';
require SXP_PLUGIN_DIR . '/inc/paystack.php';
require SXP_PLUGIN_DIR . '/inc/mail.php';
require SXP_PLUGIN_DIR . '/inc/register.php';
require SXP_PLUGIN_DIR . '/inc/orders.php';
require SXP_PLUGIN_DIR . '/inc/choose.php';
require SXP_PLUGIN_DIR . '/inc/contact.php';
require SXP_PLUGIN_DIR . '/inc/applications.php';
require SXP_PLUGIN_DIR . '/inc/apply.php';
require SXP_PLUGIN_DIR . '/inc/courses.php';
require SXP_PLUGIN_DIR . '/inc/learning.php';
require SXP_PLUGIN_DIR . '/inc/media.php';
require SXP_PLUGIN_DIR . '/inc/assessments.php';
require SXP_PLUGIN_DIR . '/inc/assess-do.php';
require SXP_PLUGIN_DIR . '/inc/accounts.php';
require SXP_PLUGIN_DIR . '/inc/staff.php';
require SXP_PLUGIN_DIR . '/inc/va.php';
require SXP_PLUGIN_DIR . '/inc/parents.php';
require SXP_PLUGIN_DIR . '/inc/timetable.php';
require SXP_PLUGIN_DIR . '/inc/announcements.php';
require SXP_PLUGIN_DIR . '/inc/resources.php';
require SXP_PLUGIN_DIR . '/inc/profile.php';
require SXP_PLUGIN_DIR . '/inc/subs.php';
require SXP_PLUGIN_DIR . '/inc/family.php';
require SXP_PLUGIN_DIR . '/inc/billing.php';
require SXP_PLUGIN_DIR . '/inc/billing-do.php';
require SXP_PLUGIN_DIR . '/inc/mail-design.php';
require SXP_PLUGIN_DIR . '/inc/billing-mail.php';
require SXP_PLUGIN_DIR . '/inc/billing-admin.php';
require SXP_PLUGIN_DIR . '/inc/applicants.php';
require SXP_PLUGIN_DIR . '/inc/demo-reviews.php';
require SXP_PLUGIN_DIR . '/inc/portal.php';
require SXP_PLUGIN_DIR . '/inc/timetable-changes.php';
require SXP_PLUGIN_DIR . '/inc/class-plans.php';
require SXP_PLUGIN_DIR . '/inc/task-log.php';
require SXP_PLUGIN_DIR . '/inc/planner.php';
require SXP_PLUGIN_DIR . '/inc/nudges.php';
require SXP_PLUGIN_DIR . '/inc/activity.php';
require SXP_PLUGIN_DIR . '/inc/payments.php';
require SXP_PLUGIN_DIR . '/inc/oversight.php';
require SXP_PLUGIN_DIR . '/inc/atp.php';
require SXP_PLUGIN_DIR . '/inc/observe.php';
require SXP_PLUGIN_DIR . '/inc/marking.php';
require SXP_PLUGIN_DIR . '/inc/office.php';
require SXP_PLUGIN_DIR . '/inc/announce-mail.php';
require SXP_PLUGIN_DIR . '/inc/joined.php';
require SXP_PLUGIN_DIR . '/inc/recordings.php';
require SXP_PLUGIN_DIR . '/inc/class-list.php';
require SXP_PLUGIN_DIR . '/inc/family-page.php';
require SXP_PLUGIN_DIR . '/inc/overview.php';
require SXP_PLUGIN_DIR . '/inc/examples.php';
require SXP_PLUGIN_DIR . '/inc/agreement.php';
require SXP_PLUGIN_DIR . '/inc/agreement-sign.php';
