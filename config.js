// Everything you might want to change without touching app.js.
window.PORTAL_CONFIG = {
  // Apps Script web app URL (ends in /exec). Leave empty to run in preview mode
  // with sample-data.js; submissions are then not saved anywhere.
  API_URL: "https://script.google.com/macros/s/AKfycbyYn_fkpTElKxr21_xODhomczwmv4n3gFP6RCJ4VdroP1uNxmfqw9BsiO7gZ4JskRvb/exec",

  GLAM_URL: "https://alumniconnect.iima.ac.in/glam.php",

  // "" = any email is accepted (the box still suggests you@iima.ac.in).
  // Set to "iima.ac.in" to allow only IIMA addresses. Must match EMAIL_DOMAIN in Code.gs.
  EMAIL_DOMAIN: "",

  // The "I am" choices and the Programme / Role options each one shows.
  // "Other" (with a "please specify" box) is added to every list automatically.
  // `key` is what goes in a link to preselect a choice, e.g. .../?as=alumni
  GROUPS: [
    { id: "Alumni", label: "Alumni", key: "alumni",
      options: ["PGP & PGP-FABM", "PGP DUBAI", "PGPX", "BPGP", "BPGP: BA&AI", "AGP", "PhD"] },
    { id: "Student", label: "Current student", key: "student",
      options: ["PGP & PGP-FABM", "PGP DUBAI", "PGPX", "BPGP", "BPGP: BA&AI", "AGP", "PhD"] },
    { id: "Faculty / Staff", label: "Faculty / Staff", key: "staff",
      options: ["FACULTY", "STAFF (AA / RA)"] },
  ],

  // "no-clash": pick any number of sessions as long as none overlap in time.
  // "single":   pick exactly one session in total.
  // Must match SELECTION_MODE in apps-script/Code.gs.
  SELECTION_MODE: "no-clash",

  // Countdown target in the intro card (IST). Set to "" to hide the countdown.
  COUNTDOWN_TO: "2026-12-12T14:00:00+05:30",

  PHOTO_DIR: "images/speakers/",
};
