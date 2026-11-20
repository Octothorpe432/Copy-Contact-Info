/*
 * Copy Contact Info - background script.
 * Shows one context-menu item ("Copy Phone Number" / "Copy Email Address" / "Copy Address")
 * only when the content script reported something under the mouse, and copies it on click.
 */
const MENU_ID = "bct-copy";
const FRESH_MS = 1500; // a detection older than this belongs to an earlier right-click

const TITLES = {
  phone: "Copy Phone Number",
  email: "Copy Email Address",
  address: "Copy Address",
  coordinates: "Copy Coordinates",
  ip: "Copy IP Address",
};

const ICONS = {
  phone: { 16: "icons/menu-phone-16.png", 32: "icons/menu-phone-32.png" },
  email: { 16: "icons/menu-email-16.png", 32: "icons/menu-email-32.png" },
  address: { 16: "icons/menu-address-16.png", 32: "icons/menu-address-32.png" },
  coordinates: { 16: "icons/menu-coordinates-16.png", 32: "icons/menu-coordinates-32.png" },
  ip: { 16: "icons/menu-ip-16.png", 32: "icons/menu-ip-32.png" },
};

let current = { kind: null, value: null, time: 0 };

browser.menus.create({ id: MENU_ID, title: "Copy", contexts: ["all"], visible: false });

function isFresh() {
  return !!current.value && Date.now() - current.time < FRESH_MS;
}

function showForCurrent() {
  const fresh = isFresh();
  return browser.menus
    .update(MENU_ID, { title: TITLES[current.kind] || "Copy", icons: ICONS[current.kind], visible: fresh })
    .then(() => browser.menus.refresh())
    .catch(() => {});
}

browser.runtime.onMessage.addListener((message, sender) => {
  if (!message || message.type !== "bct-detect" || !sender.tab) return;
  const ok =
    Object.prototype.hasOwnProperty.call(TITLES, message.kind) &&
    typeof message.value === "string" &&
    message.value.length > 0 &&
    message.value.length <= 500;
  current = ok
    ? { kind: message.kind, value: message.value, time: Date.now() }
    : { kind: null, value: null, time: 0 };
  showForCurrent();
});

// Right-clicking somewhere the content script doesn't run (about: pages, the PDF viewer, ...)
// must not show a leftover item from the previous right-click.
browser.menus.onShown.addListener(() => {
  if (!isFresh()) {
    browser.menus.update(MENU_ID, { visible: false }).then(() => browser.menus.refresh()).catch(() => {});
  }
});

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch (_) {}
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.left = "-9999px";
  document.body.appendChild(ta);
  ta.select();
  document.execCommand("copy");
  ta.remove();
}

browser.menus.onClicked.addListener((info) => {
  if (info.menuItemId !== MENU_ID || !current.value) return;
  copyText(current.value);
});
