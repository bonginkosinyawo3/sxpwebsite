<?php
/**
 * The top of every page: the header bar and the menu drawer. From mock/partials/header.html.
 */

defined( 'ABSPATH' ) || exit;
?><!doctype html>
<html <?php language_attributes(); ?>>
<head>
<meta charset="<?php bloginfo( 'charset' ); ?>">
<meta name="viewport" content="width=device-width, initial-scale=1">
<?php wp_head(); ?>
</head>
<body <?php body_class(); ?>>
<?php wp_body_open(); ?>

<header>
  <div class="wrap nav" id="nav">
    <a href="<?php sxp_link( 'home' ); ?>" aria-label="ScienceXperts eTutoring home"><img class="logo" src="<?php sxp_img( 'logo.svg' ); ?>" alt="ScienceXperts eTutoring"></a>
    <div class="nav-mid">
      <div class="signin" id="signin">
        <button type="button" aria-haspopup="true" aria-expanded="false"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="8" r="4.5"/><path d="M3.5 21c0-4.5 3.8-7 8.5-7s8.5 2.5 8.5 7z"/></svg>Log In</button>
        <div class="menu" role="menu">
          <a href="<?php sxp_link( 'login', array( 'as' => 'parent' ) ); ?>" role="menuitem"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>Parent</a>
          <a href="<?php sxp_link( 'login', array( 'as' => 'learner' ) ); ?>" role="menuitem"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c0 2 3 3 6 3s6-1 6-3v-5"/></svg>Learner</a>
          <a href="<?php sxp_link( 'login', array( 'as' => 'tutor' ) ); ?>" role="menuitem"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M5 21V8l7-4 7 4v13M9 21v-6h6v6"/></svg>Tutor</a>
        </div>
      </div>
    </div>
    <div class="nav-right">
      <a class="btn btn-reg" href="<?php sxp_link( 'register' ); ?>">Register</a>
      <button class="hamburger" type="button" aria-label="Open menu" aria-controls="drawer" aria-expanded="false">
        <svg width="44" height="36" viewBox="0 0 44 36" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M2 4h40M2 18h40M2 32h40"/></svg>
      </button>
    </div>
  </div>
</header>

<div class="drawer" id="drawer" aria-hidden="true">
  <div class="drawer-bg"></div>
  <div class="drawer-panel" role="dialog" aria-modal="true" aria-label="Menu">
    <div class="drawer-top">
      <img class="logo" src="<?php sxp_img( 'logo.svg' ); ?>" alt="ScienceXperts eTutoring">
      <button class="close" type="button" aria-label="Close menu"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg><span>Close</span></button>
    </div>
    <nav class="drawer-nav">
      <a<?php sxp_active( 'home' ); ?> href="<?php sxp_link( 'home' ); ?>">Home</a>
      <a<?php sxp_active( 'register' ); ?> href="<?php sxp_link( 'register' ); ?>">Register</a>
      <a<?php sxp_active( 'packages' ); ?> href="<?php sxp_link( 'packages' ); ?>"><?php echo esc_html( sxp_fact( 'year' ) ); ?> Packages</a>
      <a href="<?php sxp_link( 'join' ); ?>">Join Our Team</a>
      <a href="<?php sxp_link( 'about' ); ?>">About Us</a>
      <div class="legal">
        <a href="<?php sxp_link( 'terms' ); ?>">Terms &amp; Conditions</a>
        <a href="<?php sxp_link( 'privacy' ); ?>">Privacy Policy</a>
        <a href="<?php sxp_link( 'cancellation' ); ?>">Cancellation Policy</a>
        <a href="<?php sxp_link( 'refund' ); ?>">Refund Policy</a>
      </div>
    </nav>
    <div class="drawer-actions">
      <div class="login-choices" id="loginChoices" hidden>
        <a href="<?php sxp_link( 'login', array( 'as' => 'parent' ) ); ?>"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>Parent</a>
        <a href="<?php sxp_link( 'login', array( 'as' => 'learner' ) ); ?>"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c0 2 3 3 6 3s6-1 6-3v-5"/></svg>Learner</a>
        <a href="<?php sxp_link( 'login', array( 'as' => 'tutor' ) ); ?>"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M5 21V8l7-4 7 4v13M9 21v-6h6v6"/></svg>Tutor</a>
      </div>
      <button class="btn btn-grey" type="button" id="drawerLogin" aria-expanded="false" aria-controls="loginChoices">Log In</button>
      <a class="btn btn-blue" href="<?php sxp_link( 'register' ); ?>">Register for <?php echo esc_html( sxp_fact( 'year' ) ); ?></a>
    </div>
  </div>
</div>
