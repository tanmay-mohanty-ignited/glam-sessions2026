// Everything you might want to change without touching app.js.
window.PORTAL_CONFIG = {
  // Apps Script web app URL (ends in /exec). Leave empty to run in preview mode
  // with sample-data.js; submissions are then not saved anywhere.
  API_URL: "https://script.google.com/macros/s/AKfycbyYn_fkpTElKxr21_xODhomczwmv4n3gFP6RCJ4VdroP1uNxmfqw9BsiO7gZ4JskRvb/exec",

  GLAM_URL: "https://alumniconnect.iima.ac.in/glam.php",
  EMAIL_DOMAIN: "iima.ac.in",

  // "no-clash": pick any number of sessions as long as none overlap in time.
  // "single":   pick exactly one session in total.
  // Must match SELECTION_MODE in apps-script/Code.gs.
  SELECTION_MODE: "no-clash",

  // Countdown target in the intro card (IST). Set to "" to hide the countdown.
  COUNTDOWN_TO: "2026-12-12T14:00:00+05:30",

  PHOTO_DIR: "images/speakers/",
};
