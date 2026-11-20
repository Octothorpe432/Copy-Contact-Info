/*
 * Copy Contact Info - Edge / Chrome background service worker (Manifest V3).
 * Shows one context-menu item ("Copy Phone Number" / "Copy Email Address" / "Copy Address") only when
 * the content script reported something under the mouse, and copies it when clicked.
 */
const MENU_ID = "bct-copy";
const CONTEXTS = ["page", "frame", "link", "selection", "editable", "image", "video", "audio"];
const URL_PATTERNS = ["http://*/*", "https://*/*", "file:///*"];

const TITLES = {
  phone: "Copy Phone Number",
  email: "Copy Email Address",
  address: "Copy Address",
  coordinates: "Copy Coordinates",
  ip: "Copy IP Address",
};

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    void chrome.runtime.lastError;
    chrome.contextMenus.create(
      { id: MENU_ID, title: "Copy", contexts: CONTEXTS, documentUrlPatterns: URL_PATTERNS, visible: false },
      () => void chrome.runtime.lastError
    );
  });
});

chrome.runtime.onMessage.addListener((message, sender) => {
  if (!message || message.type !== "bct-detect" || !sender.tab) return;
  const ok =
    Object.prototype.hasOwnProperty.call(TITLES, message.kind) &&
    typeof message.value === "string" &&
    message.value.length > 0 &&
    message.value.length <= 500;
  chrome.contextMenus.update(
    MENU_ID,
    ok ? { title: TITLES[message.kind], visible: true } : { visible: false },
    () => void chrome.runtime.lastError
  );
});

// Service workers have no clipboard access of their own, so copying goes through an offscreen document.
async function copyText(text) {
  try {
    await chrome.offscreen.createDocument({
      url: "offscreen.html",
      reasons: ["CLIPBOARD"],
      justification: "Copy the detected email address, phone number or address to the clipboard.",
    });
  } catch (e) {
    if (!/single|already|exist/i.test(String((e && e.message) || e))) throw e;
  }
  await chrome.runtime.sendMessage({ type: "bct-copy", target: "offscreen", text });
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU_ID || !tab) return;
  let res = null;
  try {
    res = await chrome.tabs.sendMessage(tab.id, { type: "bct-get" }, { frameId: info.frameId || 0 });
  } catch (_) {}
  if (!res || typeof res.value !== "string" || !res.value || res.value.length > 500) return;
  try { await copyText(res.value); } catch (_) {}
});
