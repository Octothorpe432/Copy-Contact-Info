const { JSDOM } = require("jsdom");
const path = require("path").resolve(__dirname, "..") + "/";
let pass = 0, fail = 0;

function run(html, targetSel, needle, expectKind, expectValue, label) {
  const dom = new JSDOM(`<!doctype html><body>${html}</body>`, { pretendToBeVisual: true });
  const { window } = dom;
  global.window = window; global.document = window.document; global.Node = window.Node;
  global.getComputedStyle = window.getComputedStyle.bind(window);
  delete require.cache[require.resolve(path + "content.js")];
  delete require.cache[require.resolve(path + "detect.js")];
  globalThis.BCTDetect = require(path + "detect.js");
  const C = require(path + "content.js");

  const target = document.querySelector(targetSel);
  // find text node containing needle, caret just inside it
  const w = document.createTreeWalker(document.body, 4);
  let node, caret = null;
  while ((node = w.nextNode())) {
    const i = node.nodeValue.indexOf(needle);
    if (i >= 0) { caret = { node, offset: i + 1 }; break; }
  }
  document.caretPositionFromPoint = () => ({ offsetNode: caret.node, offset: caret.offset });
  const ev = { target, composedPath: () => [target], clientX: 5, clientY: 5 };
  const r = C.detect(ev);
  const got = r ? [r.kind, r.value] : null;
  const exp = expectKind ? [expectKind, expectValue] : null;
  if (JSON.stringify(got) === JSON.stringify(exp)) pass++;
  else { fail++; console.log("FAIL", label, "\n got", JSON.stringify(got), "\n exp", JSON.stringify(exp)); }
}

run(`<p>Email <span>john</span>@<span>example.com</span> please</p>`, "span", "john", "email", "john@example.com", "email split over spans");
run(`<p>Call <b>(312)</b> 555-1234 now</p>`, "b", "(312)", "phone", "(312) 555-1234", "phone split over tags");
run(`<p>Acme<br>123 Main St<br>Chicago, IL 60601</p>`, "p", "Main", "address", "123 Main St, Chicago, IL 60601", "br-separated address");
run(`<div><div class="a">123 Main St</div><div class="c">Chicago, IL 60601</div></div>`, ".a", "Main", "address", "123 Main St, Chicago, IL 60601", "address in sibling divs (climb)");
run(`<div><div>Name</div><div>123 Main St</div><div>Suite 4</div><div>Chicago</div><div>IL</div><div>60601</div></div>`, "div div:nth-child(2)", "Main", "address", "123 Main St, Suite 4, Chicago, IL, 60601", "fully fielded divs");
run(`<div itemscope itemtype="https://schema.org/PostalAddress"><span itemprop="streetAddress">9 Rue de Rivoli</span><span itemprop="addressLocality">Paris</span><span itemprop="postalCode">75001</span><span itemprop="addressCountry">France</span></div>`, "span", "Rue", "address", "9 Rue de Rivoli, Paris, 75001, France", "microdata non-US address");
run(`<address class="adr"><span class="street-address">500 Oak Ave</span> <span class="locality">Denver</span>, <span class="region">CO</span> <span class="postal-code">80202</span></address>`, "address", "Oak", "address", "500 Oak Ave, Denver, CO 80202", "hCard");
run(`<p><a href="mailto:a@b.com">a@b.com</a></p>`, "a", "a@b", "email", "a@b.com", "mailto link");
run(`<p><a href="tel:+13125551234">Call us</a></p>`, "a", "Call", "phone", "+13125551234", "tel link, text has no number");
run(`<p><a href="tel:+13125551234">(312) 555-1234</a></p>`, "a", "312", "phone", "(312) 555-1234", "tel link keeps displayed format");
run(`<p><a href="mailto:sales%40acme.com,other@acme.com?subject=Hi%20there">Email us</a></p>`, "a", "Email", "email", "sales@acme.com", "mailto with different link text, subject, two recipients");
run(`<p><a href="https://www.google.com/maps/search/?api=1&query=123+Main+St%2C+Chicago%2C+IL+60601">Directions</a></p>`, "a", "Direct", "address", "123 Main St, Chicago, IL 60601", "Google Maps query link");
run(`<p><a href="https://www.google.com/maps/place/350+Fifth+Avenue,+New+York,+NY+10118/@40.7,-73.9,17z">Find us</a></p>`, "a", "Find", "address", "350 Fifth Avenue, New York, NY 10118", "Google Maps place path link");
run(`<p><a href="https://maps.apple.com/?daddr=500+Oak+Ave%2C+Denver%2C+CO+80202">Map</a></p>`, "a", "Map", "address", "500 Oak Ave, Denver, CO 80202", "Apple Maps link");
run(`<p><a href="https://www.google.com/maps/@40.7,-73.9,17z">Map</a></p>`, "a", "Map", null, null, "maps link with only coordinates");
run(`<p><a href="https://example.com/contact">Visit 123 Main St, Chicago, IL 60601</a></p>`, "a", "Main", "address", "123 Main St, Chicago, IL 60601", "ordinary link whose text is an address");
run(`<p><a href="https://example.com/team">john@example.com</a></p>`, "a", "john", "email", "john@example.com", "ordinary link whose text is an email");
run(`<p><a href="https://example.com/call">Call 312-555-1234</a></p>`, "a", "312", "phone", "312-555-1234", "ordinary link whose text is a phone");
run(`<p>\u3012150-0002<br>\u6771\u4EAC\u90FD\u6E0B\u8C37\u533A\u6E0B\u8C372-21-1</p>`, "p", "\u6E0B\u8C37\u533A", "address", "\u3012150-0002 \u6771\u4EAC\u90FD\u6E0B\u8C37\u533A\u6E0B\u8C372-21-1", "Japanese address split over <br>");
run(`<div><div>\u3012100-0001</div><div class="a">\u6771\u4EAC\u90FD\u5343\u4EE3\u7530\u533A\u5343\u4EE3\u75301-1</div></div>`, ".a", "\u5343\u4EE3\u7530\u533A", "address", "\u3012100-0001 \u6771\u4EAC\u90FD\u5343\u4EE3\u7530\u533A\u5343\u4EE3\u75301-1", "Japanese address in sibling divs");
run(`<p>TEL <span>\uFF10\uFF13</span>\uFF0D<span>1234</span>\uFF0D5678</p>`, "span", "1234", "phone", "03-1234-5678", "full-width phone split over spans");
run(`<p>Hauptstr. 5<br>10115 Berlin<br>Germany</p>`, "p", "Hauptstr", "address", "Hauptstr. 5, 10115 Berlin, Germany", "German address over <br>");
run(`<p><a href="geo:40.7128,-74.0060">Open map</a></p>`, "a", "Open", "coordinates", "40.7128, -74.0060", "geo: link");
run(`<p><a href="geo:40.7128,-74.0060?z=12">Open map</a></p>`, "a", "Open", "coordinates", "40.7128, -74.0060", "geo: link with zoom");
run(`<p>Located at <span>40.7128</span>, <span>-74.0060</span> today</p>`, "span", "40.7128", "coordinates", "40.7128, -74.0060", "coordinates split over spans");
run(`<p>Seen at 40.7128, -74.0060</p>`, "p", "7128", "coordinates", "40.7128, -74.0060", "coordinates as plain text");
run(`<div><div>1234 MG Road</div><div>Near Central Park</div><div>Bengaluru, Karnataka 560001</div><div>India</div></div>`, "div div:nth-child(1)", "MG Road", "address", "1234 MG Road, Near Central Park, Bengaluru, Karnataka 560001, India", "address with landmark line in separate blocks");
run(`<p>7890 Corporate Blvd.<br>Head Office<br>Chicago, IL 60601<br>USA</p>`, "p", "Corporate", "address", "7890 Corporate Blvd., Head Office, Chicago, IL 60601, USA", "head-office line over <br>");
run(`<p>Router <span>192.168</span>.1.1 admin</p>`, "span", "192", "ip", "192.168.1.1", "IP split over spans");
run(`<p>Just some words here</p>`, "p", "words", null, null, "nothing");
run(`<p>x</p><script>var a="john@evil.com"</script>`, "p", "x", null, null, "script text ignored");
run(`<input id="i" type="text" value="reach me: bob@site.org">`, "#i", "reach", "email", "bob@site.org", "email inside an input field");
run(`<address><span class="street-address">500 Oak Ave</span> <span class="locality">Denver</span> <span class="region">CO</span> <span class="postal-code">80202</span></address>`, "address", "Oak", "address", "500 Oak Ave, Denver, CO 80202", "plain <address> with field classes");

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
