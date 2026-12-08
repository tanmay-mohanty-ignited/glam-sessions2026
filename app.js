/* =====================================================================
   Paste this whole block at the END of styles.css.
   Adds: "I am" selector, "(optional)" label, "Other" box, dropdown styling.
   Safe to paste even if some dropdown styles are already in your file.
   ===================================================================== */

/* Details card: 2 columns on desktop; the "I am" row spans both */
@media (min-width: 901px) {
  .fields { grid-template-columns: repeat(2, 1fr); column-gap: 28px; }
}
.field-full { grid-column: 1 / -1; }

/* "I am" selector: pill buttons built on real radio inputs */
fieldset.field { border: 0; margin: 0; padding: 0; min-width: 0; }
fieldset.field legend { font-weight: 700; font-size: 14px; margin-bottom: 8px; padding: 0; }
.segmented { display: flex; flex-wrap: wrap; gap: 10px; }
.seg { position: relative; cursor: pointer; }
.seg input { position: absolute; opacity: 0; width: 1px; height: 1px; padding: 0; pointer-events: none; }
.seg span {
  display: inline-flex; align-items: center; gap: 9px; padding: 10px 18px 10px 14px;
  border: 1px solid #D0D5DD; border-radius: 999px; background: #fff;
  font: 600 14.5px var(--font); color: var(--ink); user-select: none;
  transition: background .15s, border-color .15s, color .15s;
}
.seg span::before {
  content: ""; width: 16px; height: 16px; border-radius: 50%; box-sizing: border-box;
  border: 2px solid #98A2B3; background: #fff; transition: border-color .15s, background .15s;
}
.seg:hover span { border-color: var(--navy); }
.seg input:checked + span { background: var(--navy); border-color: var(--navy); color: #fff; }
.seg input:checked + span::before { border-color: #fff; background: radial-gradient(circle, #fff 0 3px, var(--navy) 3.5px); }
.seg input:focus-visible + span { outline: 3px solid rgba(27, 47, 110, .35); outline-offset: 2px; }
.segmented[aria-invalid="true"] .seg span { border-color: var(--brick); }

/* "(optional)" next to a label */
.optional { font-weight: 500; color: var(--muted); }

/* Programme / Role dropdown */
.field select {
  width: 100%; font: 500 15px var(--font); color: var(--ink);
  padding: 12px 42px 12px 14px; border-radius: var(--radius-sm); border: 1px solid #D0D5DD;
  background-color: #fff; cursor: pointer; appearance: none; -webkit-appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%231B2F6E' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E");
  background-repeat: no-repeat; background-position: right 14px center;
}
.field select:hover { border-color: #98A2B3; }
.field select:focus-visible { outline: 3px solid rgba(27, 47, 110, .35); outline-offset: 2px; }
.field select:invalid { color: #98A2B3; }
.field select option { color: var(--ink); }
.field select:disabled { background-color: var(--bg); cursor: not-allowed; }
.field select[aria-invalid="true"] { border-color: var(--brick); background-color: #FFF8F8; }

/* "Please specify" box under the dropdown, shown only for "Other" */
#programmeOther { margin-top: 10px; }
#programmeOther[hidden] { display: none; }
