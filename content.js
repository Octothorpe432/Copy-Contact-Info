/*
 * Copy Contact Info - content script.
 * On right-click, works out whether an email address, phone number or postal address
 * is under the mouse and tells the background script so it can show the right menu item.
 */
(function () {
  "use strict";

  const D = globalThis.BCTDetect || require("./detect.js");

  // Waterfox already shows its own "Copy Email Address" / "Copy Phone Number" on mailto: / tel: links.
  // false = this extension offers its item on those links too (you'll see both).
  // true  = leave mailto: / tel: links to Waterfox alone.
  const DEFER_TO_BUILTIN_FOR_LINKS = false;

  const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "TEXTAREA", "SELECT", "OPTION"]);
  const MAX_ASSEMBLED = 200000; // characters
  const WINDOW = 600;           // characters scanned either side of the cursor
  const MAX_CLIMB_TEXT = 1200;  // don't climb into containers with more text than this
  const STRUCTURED_SEL =
    '[itemtype*="PostalAddress" i], [itemprop~="address"], .adr, .h-adr, address';

  // ------------------------------------------------------------- DOM text
  function isInline(el) {
    const d = getComputedStyle(el).display;
    return d.startsWith("inline") || d === "contents" || d === "ruby";
  }

  function blockAncestor(node) {
    let el = node.parentElement;
    while (el && el !== document.documentElement && el !== document.body && isInline(el)) {
      el = el.parentElement;
    }
    return el || document.body;
  }

  /**
   * Flatten an element into text. Block boundaries and <br> become "\n"; source-code whitespace
   * is turned into spaces one-for-one so offsets still map back to the original text nodes.
   */
  function assemble(root) {
    const segs = [];
    let text = "";
    const brk = () => { if (text && !text.endsWith("\n")) text += "\n"; };

    (function walk(el) {
      for (const n of el.childNodes) {
        if (text.length > MAX_ASSEMBLED) return;
        if (n.nodeType === Node.TEXT_NODE) {
          let v = n.nodeValue;
          if (!v) continue;
          const parent = n.parentElement;
          const ws = parent ? getComputedStyle(parent).whiteSpace : "normal";
          if (!ws.startsWith("pre")) v = v.replace(/[\n\r\t\f]/g, " ");
          segs.push({ node: n, start: text.length, end: text.length + v.length });
          text += v;
        } else if (n.nodeType === Node.ELEMENT_NODE) {
          if (SKIP_TAGS.has(n.tagName)) continue;
          const cs = getComputedStyle(n);
          if (cs.display === "none") continue;
          if (n.tagName === "BR") { brk(); continue; }
          const inline = isInline(n);
          if (!inline) brk();
          walk(n);
          if (!inline) brk();
        }
      }
    })(root);

    return { text, segs };
  }

  function offsetIn(ctx, node, offset) {
    for (const g of ctx.segs) if (g.node === node) return g.start + Math.min(offset, g.end - g.start);
    return -1;
  }

  function findNear(ctx, off, kinds) {
    const lo = Math.max(0, off - WINDOW);
    const hi = Math.min(ctx.text.length, off + WINDOW);
    const r = D.findAtOffset(ctx.text.slice(lo, hi), off - lo, kinds);
    return r ? { kind: r.kind, value: r.value, start: r.start + lo, end: r.end + lo } : null;
  }

  /** Is the mouse really over the matched text (not just empty space near it)? */
  function pointOnMatch(ctx, s, e, x, y) {
    let first = null, last = null;
    for (const g of ctx.segs) {
      if (!first && g.end > s) first = g;
      if (g.start < e) last = g;
    }
    if (!first || !last) return true;
    try {
      const range = document.createRange();
      range.setStart(first.node, Math.max(0, s - first.start));
      range.setEnd(last.node, Math.min(last.end - last.start, e - last.start));
      const rects = range.getClientRects();
      if (!rects.length) return true;
      for (const r of rects) {
        if (x >= r.left - 3 && x <= r.right + 3 && y >= r.top - 3 && y <= r.bottom + 3) return true;
      }
      return false;
    } catch (_) {
      return true;
    }
  }

  function caretAt(x, y) {
    try {
      if (document.caretPositionFromPoint) {
        const p = document.caretPositionFromPoint(x, y);
        if (p && p.offsetNode && p.offsetNode.nodeType === Node.TEXT_NODE) return { node: p.offsetNode, offset: p.offset };
      }
      if (document.caretRangeFromPoint) {
        const r = document.caretRangeFromPoint(x, y);
        if (r && r.startContainer.nodeType === Node.TEXT_NODE) return { node: r.startContainer, offset: r.startOffset };
      }
    } catch (_) {}
    return null;
  }

  // ----------------------------------------------- structured (fielded) addresses
  function leaf(root, selectors) {
    for (const s of selectors) {
      const n = root.querySelector(s);
      const t = n && n.textContent.replace(/\s+/g, " ").trim();
      if (t) return t;
    }
    return "";
  }

  /** schema.org microdata / hCard markup: fields may be laid out any way the page likes. */
  function structuredAddress(el) {
    const street = leaf(el, ['[itemprop~="streetAddress"]', ".street-address", ".p-street-address"]);
    const city = leaf(el, ['[itemprop~="addressLocality"]', ".locality", ".p-locality"]);
    const region = leaf(el, ['[itemprop~="addressRegion"]', ".region", ".p-region"]);
    const zip = leaf(el, ['[itemprop~="postalCode"]', ".postal-code", ".p-postal-code"]);
    const country = leaf(el, ['[itemprop~="addressCountry"]', ".country-name", ".p-country-name"]);
    if (!street && !city) return null;
    return [street, city, [region, zip].filter(Boolean).join(" "), country].filter(Boolean).join(", ");
  }

  // ------------------------------------------------------------------ links
  const MAP_PARAMS = ["query", "q", "daddr", "destination", "address", "where"];

  /** Address carried by a maps link (Google, Apple, Bing, OpenStreetMap, MapQuest, Waze). */
  function mapAddress(href) {
    let u;
    try { u = new URL(href, document.baseURI); } catch (_) { return null; }
    const host = u.hostname.toLowerCase();
    const isMaps =
      /^maps\./.test(host) || u.pathname.startsWith("/maps") ||
      /(^|\.)(waze\.com|mapquest\.com|openstreetmap\.org)$/.test(host);
    if (!isMaps) return null;

    const candidates = [];
    for (const k of MAP_PARAMS) { const v = u.searchParams.get(k); if (v) candidates.push(v); }
    const pm = u.pathname.match(/\/(?:place|search)\/([^/@]+)/);
    if (pm) { try { candidates.push(decodeURIComponent(pm[1].replace(/\+/g, " "))); } catch (_) {} }

    for (const raw of candidates) {
      const v = raw.trim();
      if (!v || /^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/.test(v)) continue; // bare lat,lng
      const m = D.findFirst(v, ["address"]);
      if (m) return m.value;
      if (/\d/.test(v) && v.includes(",") && v.length <= 200) return v; // non-US style address
    }
    return null;
  }

  /** Email / phone / address carried by the link itself (mailto:, tel:, maps links). */
  function fromLink(link) {
    const href = (link.getAttribute("href") || "").trim();
    const proto = (href.match(/^([a-z][a-z0-9+.-]*):/i) || [, ""])[1].toLowerCase();

    if (proto === "mailto") {
      if (DEFER_TO_BUILTIN_FOR_LINKS) return null;
      let v = href.slice(7).split("?")[0];
      try { v = decodeURIComponent(v); } catch (_) {}
      v = v.split(/[,;]/)[0].trim();
      const m = D.findFirst(v, ["email"]);
      return m ? { kind: "email", value: m.value } : v ? { kind: "email", value: v } : null;
    }

    if (proto === "tel" || proto === "callto" || proto === "sms" || proto === "smsto") {
      if (DEFER_TO_BUILTIN_FOR_LINKS && proto === "tel") return null;
      const shown = D.findFirst(link.textContent || "", ["phone"]); // keep the page's own formatting
      if (shown) return { kind: "phone", value: shown.value };
      let v = href.slice(proto.length + 1).split(/[?;]/)[0];
      try { v = decodeURIComponent(v); } catch (_) {}
      v = v.trim();
      return v ? { kind: "phone", value: v } : null;
    }

    if (proto === "geo") {
      let v = href.slice(4).split(/[?;]/)[0];
      try { v = decodeURIComponent(v); } catch (_) {}
      const p = v.split(",").map((x) => x.trim());
      const lat = parseFloat(p[0]);
      const lon = parseFloat(p[1]);
      if (p.length >= 2 && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) return { kind: "coordinates", value: p[0] + ", " + p[1] };
      return null;
    }

    if (proto === "" || proto === "http" || proto === "https") {
      const a = mapAddress(href);
      if (a) return { kind: "address", value: a };
    }
    return null;
  }

  // ------------------------------------------------------------ detection
  function detectInField(t) {
    const v = t.value || "";
    let off = null;
    try { off = t.selectionStart; } catch (_) {}
    let r = off != null ? D.findAtOffset(v, off) : null;
    if (!r && t.tagName === "INPUT" && v.length <= 300) r = D.findFirst(v);
    return r;
  }

  function detect(ev) {
    const t = (ev.composedPath && ev.composedPath()[0]) || ev.target;
    if (!t || t.nodeType !== Node.ELEMENT_NODE) return null;

    if (t.tagName === "INPUT" || t.tagName === "TEXTAREA") return detectInField(t);

    const link = t.closest("a[href]");
    if (link) {
      const r = fromLink(link);
      if (r) return r;
    }

    const caret = caretAt(ev.clientX, ev.clientY);
    if (!caret) {
      const st = t.closest(STRUCTURED_SEL);
      const v = st && structuredAddress(st);
      return v ? { kind: "address", value: v } : null;
    }

    // 1) email / phone within the block holding the text
    const base = blockAncestor(caret.node);
    let ctx = assemble(base);
    let off = offsetIn(ctx, caret.node, caret.offset);
    if (off >= 0) {
      const r = findNear(ctx, off, ["email", "phone", "coordinates", "ip"]);
      if (r && pointOnMatch(ctx, r.start, r.end, ev.clientX, ev.clientY)) return r;
    }

    // 2) fielded addresses marked up with schema.org / hCard: use the fields themselves
    const st = t.closest(STRUCTURED_SEL);
    if (st) {
      const v = structuredAddress(st);
      if (v) return { kind: "address", value: v };
    }

    // 3) plain-text addresses. Start in the block under the mouse, then widen a few levels so an
    //    address spread over several elements (street / city / state / ZIP in separate divs) is
    //    found whole. The longest address containing the cursor wins.
    let best = null;
    const consider = () => {
      if (off < 0) return;
      const r = findNear(ctx, off, ["address"]);
      if (r && pointOnMatch(ctx, r.start, r.end, ev.clientX, ev.clientY) &&
          (!best || r.value.length > best.value.length)) best = r;
    };
    consider();
    let el = base;
    for (let i = 0; i < 4 && el.parentElement && el !== document.body; i++) {
      el = el.parentElement;
      if ((el.textContent || "").length > MAX_CLIMB_TEXT) break;
      ctx = assemble(el);
      off = offsetIn(ctx, caret.node, caret.offset);
      consider();
    }
    return best;
  }

  // -------------------------------------------------------------- wiring
  const api = globalThis.browser || globalThis.chrome;
  const IS_CHROMIUM = typeof globalThis.browser === "undefined"; // Edge / Chrome have no `browser`
  let last = null;     // result for the latest right-click; the background asks for it on click (Edge)
  let sentKey = null;  // what the background was last told

  function report(ev, force) {
    let r = null;
    try { r = detect(ev); } catch (_) {}
    last = r ? { kind: r.kind, value: r.value } : null;
    const key = r ? r.kind + "\u0000" + r.value : "";
    if (!force && key === sentKey) return;
    sentKey = key;
    try {
      const p = api.runtime.sendMessage({
        type: "bct-detect",
        kind: r ? r.kind : null,
        value: r ? r.value : null,
      });
      if (p && p.catch) p.catch(() => {});
    } catch (_) {}
  }

  if (api && api.runtime && api.runtime.sendMessage) {
    document.addEventListener("contextmenu", (ev) => report(ev, true), true);

    api.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (msg && msg.type === "bct-get") sendResponse(last);
    });

    if (IS_CHROMIUM) {
      // Chromium builds its context menu the instant you right-click and cannot be refreshed
      // afterwards, so the menu must already be correct. Detect when the mouse pauses over
      // something (and again on mousedown), then the background has time to update the menu.
      document.addEventListener("mousedown", (ev) => { if (ev.button === 2) report(ev, true); }, true);
      let timer = null;
      document.addEventListener("mousemove", (ev) => {
        clearTimeout(timer);
        const t0 = (ev.composedPath && ev.composedPath()[0]) || ev.target;
        const snap = { target: t0, composedPath: () => [t0], clientX: ev.clientX, clientY: ev.clientY };
        timer = setTimeout(() => report(snap, false), 120);
      }, true);
    }
  }

  if (typeof module === "object" && module.exports) {
    module.exports = { detect, assemble, blockAncestor };
  }
})();
