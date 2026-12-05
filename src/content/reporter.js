// Opens a platform's own report menu for one message, inside the user's
// logged-in session, when the user presses "Report on <platform>".
//
// It never submits anything. The last step ("point") highlights the report
// reason that matches what SafeHer detected. The user picks it (or another
// one) and submits, so every report is the user's own decision.
//
// Elements are found by their visible text and accessibility labels (what the
// user sees) instead of class names, which platforms change constantly. If a
// step can't be found in time, run() returns { ok: false, step } and the
// caller shows written steps instead.

const CLICKABLE = 'button, [role="button"], [role="menuitem"], [role="menuitemradio"], [role="radio"], [role="option"], [role="link"], a[href], [tabindex]';
const DEPTH = { message: 4, row: 10 };

const visible = (el) => {
  if (!el.isConnected || !el.getClientRects().length) return false;
  const st = getComputedStyle(el);
  return st.visibility !== "hidden" && st.display !== "none" && Number(st.opacity) > 0;
};
const norm = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const res = (list) => list.map((p) => new RegExp(p, "i"));

function hover(el) {
  for (let n = el, i = 0; n && n !== document.body && i < 6; n = n.parentElement, i++) {
    for (const type of ["pointerover", "pointerenter", "mouseover", "mouseenter", "mousemove"]) {
      n.dispatchEvent(new MouseEvent(type, { bubbles: type.endsWith("over") || type === "mousemove", cancelable: true, view: window }));
    }
  }
}

/** Clickable elements whose aria-label/title matches, searching outward from the message. */
function byLabel(root, patterns) {
  const out = [];
  for (const el of root.querySelectorAll("[aria-label], [title]")) {
    const label = norm(el.getAttribute("aria-label") || el.getAttribute("title"));
    if (!patterns.some((p) => p.test(label))) continue;
    const target = el.closest(CLICKABLE) ?? el;
    if (visible(target)) out.push(target);
  }
  return out;
}

function byText(root, patterns) {
  const out = [];
  for (const el of root.querySelectorAll(CLICKABLE)) {
    if (!visible(el)) continue;
    const text = norm(el.innerText || el.textContent);
    if (text && text.length < 80 && patterns.some((p) => p.test(text))) out.push(el);
  }
  // Prefer the innermost match (e.g. the menu item, not the whole menu).
  return out.filter((el) => !out.some((o) => o !== el && el.contains(o)));
}

function newestDialog() {
  const dialogs = [...document.querySelectorAll('[role="dialog"], [aria-modal="true"], dialog[open]')].filter(visible);
  return dialogs[dialogs.length - 1] ?? null;
}

function find(step, msgEl) {
  const patterns = res(step.label ?? step.text);
  const search = (root) => (step.label ? byLabel(root, patterns) : byText(root, patterns));
  if (step.scope) {
    // A part of the page, e.g. the open chat's header.
    const roots = [...document.querySelectorAll(step.scope)].filter(visible);
    for (const r of roots) { const found = search(r); if (found.length) return found[0]; }
    return null;
  }
  if (step.inDialog) {
    // Prefer the open dialog; some sites don't mark their popups as dialogs.
    const found = search(newestDialog() ?? document);
    return found[found.length - 1] ?? null;
  }
  if (step.within) {
    let n = msgEl;
    for (let i = 0; n && i < DEPTH[step.within]; i++, n = n.parentElement) {
      const found = search(n);
      if (found.length) return found[0];
    }
    return null;
  }
  // Menus and dialogs: the newest one is usually last in the document.
  const found = search(document);
  return found[found.length - 1] ?? null;
}

/** Finds the report reason option for the detected category (first matching term wins). */
function findReason(terms) {
  // Look inside the newest open dialog if there is one, so buttons elsewhere
  // on the page can't be mistaken for a report reason.
  const root = newestDialog() ?? document;
  const options = byText(root, [/./]).filter((el) => !el.closest("safeher-root, safeher-chip"));
  for (const term of terms) {
    const hit = options.filter((el) => norm(el.innerText || el.textContent).toLowerCase().includes(term));
    if (hit.length) return hit[hit.length - 1];
  }
  return null;
}

// Resolves as soon as fn() finds something: re-checks on the next animation
// frame after any page change (at most once per frame, so busy pages like
// WhatsApp stay smooth), plus a slow timer as a safety net.
function waitFor(fn, timeout) {
  const first = fn();
  if (first) return Promise.resolve(first);
  return new Promise((resolve) => {
    let frame = 0;
    const finish = (v) => { obs.disconnect(); clearInterval(tick); clearTimeout(stop); cancelAnimationFrame(frame); resolve(v); };
    const check = () => { frame = 0; const v = fn(); if (v) finish(v); };
    const obs = new MutationObserver(() => { if (!frame) frame = requestAnimationFrame(check); });
    obs.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class", "hidden", "aria-hidden"] });
    const tick = setInterval(check, 250);
    const stop = setTimeout(() => finish(fn()), timeout);
  });
}

/** Closes open menus/drawers before trying another route. */
function escape() {
  for (const target of [document.activeElement, document.body]) {
    target?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", keyCode: 27, bubbles: true }));
  }
}

/**
 * Tries each route (a list of steps) in turn until one reaches the end.
 * Platforms often offer more than one way to report (e.g. WhatsApp: the chat
 * menu, or the contact's profile), and which one exists varies by version.
 */
export async function runRoutes(routes, msgEl, reason, opts = {}) {
  let last = { ok: false, step: 0 };
  for (let i = 0; i < routes.length; i++) {
    last = await runReport(routes[i], msgEl, reason, opts);
    if (last.ok) return { ...last, route: i };
    escape();
    await new Promise((r) => setTimeout(r, 100));
  }
  return last;
}

/**
 * Runs the automatic steps for one message.
 * @param steps    platform `auto` steps from lib/reporting.js
 * @param msgEl    the flagged message element
 * @param reason   { label, match } from reasonFor()
 * @param onPoint  called with the highlighted reason element
 */
// The first click target (e.g. a menu button) is already on the page, so if it
// isn't found quickly it isn't there: move on to the next route sooner.
export async function runReport(steps, msgEl, reason, { onPoint, timeout = 1200, firstTimeout = 800 } = {}) {
  let firstClick = true;
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    if (step.action === "hover") { hover(msgEl); await new Promise((r) => setTimeout(r, 60)); continue; }
    if (step.action === "click") {
      const wait = firstClick ? Math.min(firstTimeout, timeout) : timeout;
      firstClick = false;
      const el = await waitFor(() => { if (step.within) hover(msgEl); return find(step, msgEl); }, wait);
      if (!el) return { ok: false, step: i };
      el.click();
      continue;
    }
    if (step.action === "point" && !step.reason) {
      // Point at a final button (e.g. WhatsApp's "Report") without pressing it.
      const el = await waitFor(() => find(step, msgEl), timeout);
      if (!el) return { ok: false, step: i };
      onPoint?.(el);
      return { ok: true, pointed: norm(el.innerText || el.textContent), confirm: true };
    }
    if (step.action === "point") {
      const el = await waitFor(() => findReason(reason.match), timeout);
      if (!el) return { ok: true, pointed: null }; // menu is open; the user picks the reason
      onPoint?.(el);
      return { ok: true, pointed: norm(el.innerText || el.textContent) };
    }
  }
  return { ok: true, pointed: null };
}

/** Outlines an element on the page until it's clicked or 30 s pass. */
export function highlight(el) {
  const prev = { outline: el.style.outline, outlineOffset: el.style.outlineOffset, boxShadow: el.style.boxShadow };
  el.style.outline = "3px solid #e0457b";
  el.style.outlineOffset = "2px";
  el.style.boxShadow = "0 0 0 6px rgba(224, 69, 123, .25)";
  el.scrollIntoView({ block: "center", behavior: "smooth" });
  const undo = () => { Object.assign(el.style, prev); el.removeEventListener("click", undo); clearTimeout(t); };
  const t = setTimeout(undo, 30000);
  el.addEventListener("click", undo);
  return undo;
}
