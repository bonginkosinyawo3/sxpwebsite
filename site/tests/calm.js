// Every browser check asks for less motion (the setting a person can switch on for their device), so that the
// site's soft transitions (the end of mock/styles.css and mock/dash.css) are off while boxes are measured:
// a box caught half way through a fade or a rise would differ between the mock and the theme by chance.
// The motion itself has a check of its own (check-motion.js), which does not load this file.
const { chromium } = require('playwright');
const launch = chromium.launch.bind(chromium);
chromium.launch = async (...args) => {
  const browser = await launch(...args);
  for (const make of ['newContext', 'newPage']) {
    const made = browser[make].bind(browser);
    browser[make] = options => made({ reducedMotion: 'reduce', ...(options || {}) });
  }
  return browser;
};
