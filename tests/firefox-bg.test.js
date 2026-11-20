"use strict";
// Firefox background script against a mock of the browser.* API.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
let pass = 0, fail = 0;
const eq = (a, b, label) => { if (JSON.stringify(a) === JSON.stringify(b)) pass++; else { fail++; console.log("FAIL", label, "\n got", JSON.stringify(a), "\n exp", JSON.stringify(b)); } };

const calls = { update: [] };
let onMessage, onClicked;
const ok = () => Promise.resolve();
const browser = {
  menus: {
    create() {},
    update: (id, o) => { calls.update.push(o); return ok(); },
    refresh: ok,
    onShown: { addListener() {} },
    onClicked: { addListener: (f) => (onClicked = f) },
  },
  runtime: { onMessage: { addListener: (f) => (onMessage = f) } },
};
const src = fs.readFileSync(path.join(__dirname, "..", "background.js"), "utf8");
vm.runInNewContext(src, { browser, Date, Object, navigator: { clipboard: { writeText: ok } }, document: {} });

const send = (kind, value) => onMessage({ type: "bct-detect", kind, value }, { tab: { id: 1 } });
const TITLES = { email: "Copy Email Address", phone: "Copy Phone Number", address: "Copy Address", coordinates: "Copy Coordinates", ip: "Copy IP Address" };
for (const [k, v] of Object.entries({ email: "a@b.com", phone: "312-555-1234", address: "1 Main St", coordinates: "40.7128, -74.0060", ip: "10.0.0.1" })) {
  send(k, v);
  const u = calls.update.at(-1);
  eq([u.title, u.visible], [TITLES[k], true], k + " title");
  eq(Object.keys(u.icons).length, 2, k + " has menu icons");
  eq(u.icons[16], `icons/menu-${k}-16.png`, k + " icon path");
}
send("evil", "x");
eq(calls.update.at(-1).visible, false, "unknown kind rejected");
for (const k of ["email", "phone", "address", "coordinates", "ip"]) {
  for (const n of [16, 32]) {
    pass += fs.existsSync(path.join(__dirname, "..", "icons", `menu-${k}-${n}.png`)) ? 1 : (fail++, console.log("MISSING icon", k, n), 0);
  }
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
