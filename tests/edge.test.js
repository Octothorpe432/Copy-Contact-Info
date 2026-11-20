"use strict";
// Tests the Edge/Chrome (Manifest V3) pieces against a mock of the chrome.* API.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const root = path.resolve(__dirname, "..");
let pass = 0, fail = 0;
const ok = (c, label) => { if (c) pass++; else { fail++; console.log("FAIL", label); } };
const eq = (a, b, label) => { if (JSON.stringify(a) === JSON.stringify(b)) pass++; else { fail++; console.log("FAIL", label, "\n got", JSON.stringify(a), "\n exp", JSON.stringify(b)); } };

(async () => {
  // ---------------------------------------------------------- background.js
  function makeChrome() {
    const calls = { create: [], update: [], removeAll: 0, tabs: [], offscreen: [], runtimeMsgs: [] };
    const L = {};
    const chrome = {
      runtime: {
        lastError: undefined,
        onInstalled: { addListener: (f) => (L.installed = f) },
        onMessage: { addListener: (f) => (L.message = f) },
        sendMessage: async (m) => { calls.runtimeMsgs.push(m); },
      },
      contextMenus: {
        removeAll: (cb) => { calls.removeAll++; cb(); },
        create: (o, cb) => { calls.create.push(o); cb && cb(); },
        update: (id, o, cb) => { calls.update.push([id, o]); cb && cb(); },
        onClicked: { addListener: (f) => (L.clicked = f) },
      },
      tabs: { sendMessage: async (id, msg, opts) => { calls.tabs.push([id, msg, opts]); return calls.reply; } },
      offscreen: { createDocument: async (o) => { calls.offscreen.push(o); if (calls.offscreenThrows) throw new Error("Only a single offscreen document may be created."); } },
    };
    return { chrome, calls, L };
  }
  const src = fs.readFileSync(path.join(root, "edge", "background.js"), "utf8");
  const { chrome, calls, L } = makeChrome();
  vm.runInNewContext(src, { chrome, Object, String, RegExp, Error });

  L.installed();
  eq(calls.removeAll, 1, "removeAll on install");
  eq(calls.create[0].visible, false, "item starts hidden");
  ok(calls.create[0].documentUrlPatterns.includes("https://*/*"), "item limited to web pages");

  L.message({ type: "bct-detect", kind: "email", value: "a@b.com" }, { tab: { id: 1 } });
  eq(calls.update.at(-1), ["bct-copy", { title: "Copy Email Address", visible: true }], "email shows item");
  L.message({ type: "bct-detect", kind: "phone", value: "312-555-1234" }, { tab: { id: 1 } });
  eq(calls.update.at(-1)[1].title, "Copy Phone Number", "phone title");
  L.message({ type: "bct-detect", kind: "address", value: "1 Main St" }, { tab: { id: 1 } });
  eq(calls.update.at(-1)[1].title, "Copy Address", "address title");
  L.message({ type: "bct-detect", kind: "coordinates", value: "40.7128, -74.0060" }, { tab: { id: 1 } });
  eq(calls.update.at(-1), ["bct-copy", { title: "Copy Coordinates", visible: true }], "coordinates title");
  L.message({ type: "bct-detect", kind: "ip", value: "192.168.1.1" }, { tab: { id: 1 } });
  eq(calls.update.at(-1), ["bct-copy", { title: "Copy IP Address", visible: true }], "ip title");
  L.message({ type: "bct-detect", kind: null, value: null }, { tab: { id: 1 } });
  eq(calls.update.at(-1)[1], { visible: false }, "nothing found hides item");
  L.message({ type: "bct-detect", kind: "email", value: "x".repeat(501) }, { tab: { id: 1 } });
  eq(calls.update.at(-1)[1], { visible: false }, "oversized value rejected");
  L.message({ type: "bct-detect", kind: "evil", value: "x" }, { tab: { id: 1 } });
  eq(calls.update.at(-1)[1], { visible: false }, "unknown kind rejected");
  const n = calls.update.length;
  L.message({ type: "bct-detect", kind: "email", value: "a@b.com" }, {});
  eq(calls.update.length, n, "message without a tab ignored");

  calls.reply = { kind: "phone", value: "(312) 555-1234" };
  await L.clicked({ menuItemId: "bct-copy", frameId: 3 }, { id: 7 });
  eq(calls.tabs[0], [7, { type: "bct-get" }, { frameId: 3 }], "asks the clicked frame for its value");
  eq(calls.offscreen[0].reasons, ["CLIPBOARD"], "offscreen clipboard document created");
  eq(calls.runtimeMsgs.at(-1), { type: "bct-copy", target: "offscreen", text: "(312) 555-1234" }, "copy request sent");

  calls.offscreenThrows = true; calls.runtimeMsgs.length = 0;
  await L.clicked({ menuItemId: "bct-copy", frameId: 0 }, { id: 7 });
  eq(calls.runtimeMsgs.at(-1).text, "(312) 555-1234", "still copies when the offscreen document already exists");

  calls.reply = null; calls.runtimeMsgs.length = 0;
  await L.clicked({ menuItemId: "bct-copy", frameId: 0 }, { id: 7 });
  eq(calls.runtimeMsgs.length, 0, "no copy when the frame has nothing");
  await L.clicked({ menuItemId: "other" }, { id: 7 });
  eq(calls.runtimeMsgs.length, 0, "other menu items ignored");

  // ------------------------------------------------------------ offscreen.js
  const off = fs.readFileSync(path.join(root, "edge", "offscreen.js"), "utf8");
  let handler, copied = null;
  const ta = { value: "", select() {} };
  vm.runInNewContext(off, {
    chrome: { runtime: { onMessage: { addListener: (f) => (handler = f) } } },
    document: { getElementById: () => ta, execCommand: (c) => { copied = [c, ta.value]; return true; } },
  });
  handler({ type: "bct-copy", target: "offscreen", text: "hello" });
  eq(copied, ["copy", "hello"], "offscreen copies the text");
  copied = null; handler({ type: "bct-copy", text: "no target" });
  eq(copied, null, "offscreen ignores messages not addressed to it");

  // -------------------------------------------- content.js in a Chromium world
  const { JSDOM } = require("jsdom");
  const dom = new JSDOM(`<!doctype html><body><p>Mail <span>jane</span>@<span>site.org</span> now</p></body>`, { pretendToBeVisual: true });
  const { window } = dom;
  global.window = window; global.document = window.document; global.Node = window.Node;
  global.getComputedStyle = window.getComputedStyle.bind(window);
  delete global.browser;
  const sent = []; let onMsg;
  global.chrome = { runtime: { sendMessage: async (m) => { sent.push(m); }, onMessage: { addListener: (f) => (onMsg = f) } } };
  globalThis.BCTDetect = require(path.join(root, "detect.js"));
  require(path.join(root, "content.js"));

  const span = document.querySelector("span");
  const caretNode = span.firstChild;
  document.caretPositionFromPoint = () => ({ offsetNode: caretNode, offset: 1 });

  span.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, button: 2, clientX: 5, clientY: 5 }));
  eq(sent.at(-1), { type: "bct-detect", kind: "email", value: "jane@site.org" }, "right mousedown reports the email");
  let reply; onMsg({ type: "bct-get" }, {}, (r) => (reply = r));
  eq(reply, { kind: "email", value: "jane@site.org" }, "content script answers bct-get");

  const before = sent.length;
  span.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, button: 0, clientX: 5, clientY: 5 }));
  eq(sent.length, before, "left mousedown does nothing");

  // hover somewhere with nothing detectable -> the background is told to hide the item
  const plain = document.querySelector("p").firstChild; // "Mail "
  document.caretPositionFromPoint = () => ({ offsetNode: plain, offset: 1 });
  sent.length = 0;
  span.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 50, clientY: 5 }));
  eq(sent.length, 0, "hover is debounced");
  await new Promise((r) => setTimeout(r, 200));
  eq(sent.at(-1), { type: "bct-detect", kind: null, value: null }, "hover over plain text hides the item");

  // hover over the email -> the menu is prepared before the right-click happens
  document.caretPositionFromPoint = () => ({ offsetNode: caretNode, offset: 1 });
  span.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 5, clientY: 5 }));
  await new Promise((r) => setTimeout(r, 200));
  eq(sent.at(-1), { type: "bct-detect", kind: "email", value: "jane@site.org" }, "hover over email pre-reports it");
  const afterHover = sent.length;
  span.dispatchEvent(new window.MouseEvent("mousemove", { bubbles: true, clientX: 6, clientY: 5 }));
  await new Promise((r) => setTimeout(r, 200));
  eq(sent.length, afterHover, "unchanged hover result is not re-sent");

  span.dispatchEvent(new window.MouseEvent("contextmenu", { bubbles: true, clientX: 5, clientY: 5 }));
  eq(sent.at(-1).value, "jane@site.org", "contextmenu event reports too (keyboard menu key)");

  console.log(`${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
