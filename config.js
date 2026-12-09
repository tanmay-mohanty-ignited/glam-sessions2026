// Everything you might want to change without touching app.js.
window.PORTAL_CONFIG = {
  // Apps Script web app URL (ends in /exec). Leave empty to run in preview mode
  // with sample-data.js; submissions are then not saved anywhere.
  API_URL: "https://script.google.com/macros/s/AKfycbyYn_fkpTElKxr21_xODhomczwmv4n3gFP6RCJ4VdroP1uNxmfqw9BsiO7gZ4JskRvb/exec",

  GLAM_URL: "https://alumniconnect.iima.ac.in/glam.php",

  // "" = any email is accepted (the box still suggests you@iima.ac.in).
  // Set to "iima.ac.in" to allow only IIMA addresses. Must match EMAIL_DOMAIN in Code.gs.
  EMAIL_DOMAIN: "",

  // Link cards at the end of the page (before the red band), shown in this order.
  // To add one, copy a { ... } block. To remove one, delete its block.
  //   icon:     "calendar" or "people"
  //   featured: true = navy highlighted card
  //   badge:    small label next to the title (e.g. "Alumni only"); "" for none
  //   note:     a bold line under the text, for who it's for / who it isn't for
  //   hideFor:  hide the card when the "I am" choice contains any of these words
  //             (e.g. ["student"] hides it for "Current student")
  LINKS: [
    {
      featured: true,
      badge: "Alumni only",
      eyebrow: "IIMA Ventures · Fri 11 Dec · 6:30 – 8:00 PM",
      title: "Alumni Startup-Investor 1:1 Speed Dating",
      text: "A structured, speed-dating style session where alumni startups, founders and investors meet one on one. Hosted by IIMA Ventures as part of GLAM.",
      note: "Exclusively for alumni. This session is not open to current students.",
      button: "Fill the interest form",
      url: "https://forms.gle/CBaWsmq6JzNQWyFu9",
      icon: "people",
      hideFor: ["student"],
    },
    {
      eyebrow: "GLAM",
      title: "Event Schedule",
      text: "Every student club-led activity, and where to find it.",
      button: "View the schedule (PDF)",
      url: "https://alumniconnect.iima.ac.in/uploads/GLAM-Student-Schedule.pdf",
      icon: "calendar",
    },
  ],

  // FALLBACK ONLY. The live "I am" choices and Programme / Role options are read from the
  // Options tab of the Google Sheet. This list is used only in preview mode (no API_URL)
  // or if that tab is missing.
  GROUPS: [
    { id: "Alumni", label: "Alumni", key: "alumni",
      options: ["PGP & PGP-FABM", "PGP DUBAI", "PGPX", "BPGP", "BPGP: BA&AI", "AGP", "PhD"] },
    { id: "Current student", label: "Current student", key: "student",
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
