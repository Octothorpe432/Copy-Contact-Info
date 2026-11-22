# Copy Contact Info 2.5.0

Works in **Waterfox / Firefox** (Manifest V2, `.xpi`) and **Microsoft Edge** (Manifest V3, `.zip`; also loads in Chrome and other Chromium browsers). Both builds share the same detection code.

# Screenshots
<img width="1424" height="653" alt="Phone Numbers" src="https://github.com/user-attachments/assets/2b216cdf-0c8d-459f-8679-659b13daddef" />
<img width="773" height="995" alt="IP Addresses" src="https://github.com/user-attachments/assets/251ac6ba-87ae-46e3-9969-90d3ecd16bb0" />
<img width="876" height="728" alt="Email Addresses" src="https://github.com/user-attachments/assets/811fb5b1-70c8-4da7-9eb3-54e9cf611102" />
<img width="937" height="826" alt="Addresses" src="https://github.com/user-attachments/assets/c5a99841-8527-4aea-a19c-0776c530464f" />



Waterfox already offers **Copy Email Address** when you right-click a `mailto:` link. Copy Contact Info
fills the gaps: right-click an email address, phone number, or street address that is just text on the
page and the matching command appears in the context menu. No selecting required.

- **Copy Email Address** - plain-text emails, split-up emails, `name [at] site [dot] com` style
- **Copy Phone Number** - US/Canada formats, extensions, `1-800-FLOWERS`, international `+` and `00` numbers, and national
  formats without a country code (Japan `03-1234-5678` / `090-…` / `0120-…`, UK, France, Germany, Korea, China
  mobile and landline, Australia, Brazil, India). Full-width digits (`０３－１２３４－５６７８`) work too.
- **Copy IP Address** - IPv4 (`192.168.1.1`, `10.0.0.0/24`) and IPv6 (`2001:db8::1`, `::1`, bracketed `[2001:db8::1]:8080`);
  octets are range-checked, so `256.1.1.1`, versions like `1.2.3` and MAC addresses are ignored.
- **Copy Coordinates** - geo coordinates: decimal degrees (`40.7128, -74.0060`), with hemisphere letters
  (`40.7128° N, 74.0060° W`, `N 40.7128 W 74.0060`), degrees-minutes-seconds (`40°42'46"N 74°00'22"W`),
  degrees-decimal-minutes (`40°42.767'N`), labelled (`lat: 40.7128, lng: -74.0060`), simple UTM (`18T 585628 4511322`),
  and `geo:` links. Latitude is checked to be within 90 and longitude within 180.
- **Copy Address** - many address types, as plain text or in links:
  - US street addresses with apartment/suite/floor/pier/etc. lines, fractional (`123 1/2`), hyphenated (`123-45`)
    and grid (`N6W23001`) numbers, ZIP and ZIP+4
  - **c/o (care of)**, `Attn:` and `URB` (Puerto Rico urbanization) lines are kept with the address
  - **P.O. Boxes**, private mailboxes (`PMB`), **rural route / highway contract** (`RR 2 Box 152`, `HC 63 Box 1234`)
  - **Military** (`PSC 1234 Box 5678, APO AE 09012`, `USS ...`, `FPO` / `DPO`) and US territories (PR, GU, VI, AS, MP)
  - **International**: Canada, United Kingdom, Ireland (Eircode), Australia, New Zealand, continental Europe
    (postal code before the town, street number after the name, e.g. `Hilpertstr. 31, DE-64296 Darmstadt`,
    `12 rue de la Paix, 75002 Paris`, Poland, Portugal, Italy, Nordic), Brazil (CEP), India / Singapore (6-digit
    postal codes), with an optional country line
  - **Japan** (`〒100-0001 東京都千代田区千代田1-1`, `北海道札幌市中央区北1条西2丁目`, building and floor, and romaji
    `1-1 Chiyoda, Chiyoda-ku, Tokyo 100-0001`), **Korea** (`서울특별시 강남구 테헤란로 152`) and
    **China / Taiwan** (`北京市朝阳区建国路88号`, `台北市信義區信義路五段7號`)
  - multi-line and fielded layouts, schema.org / hCard markup, and maps links

Everything works whether or not it's a link: `mailto:` / `tel:` links, maps links (Google, Apple, Bing,
OpenStreetMap, MapQuest, Waze), and links whose text is an email, phone or address.

Waterfox already adds its own "Copy Email Address" / "Copy Phone Number" on `mailto:` / `tel:` links, and an
extension can't hide those, so on such links you'll see both. To avoid that, set
`DEFER_TO_BUILTIN_FOR_LINKS = true` at the top of `content.js`.

## How detection works

- Text is read as the page displays it: `<br>` and block boundaries become line breaks, so an address
  split across `<div>`s or `<br>`s is copied whole, as one line (`123 Main St, Suite 4, Chicago, IL 60601`).
- The command only appears when the mouse is actually over the text, not on empty space beside it.
- Emails and phones are copied exactly as displayed. Addresses are tidied to a single line.
- Works inside iframes and in email/text input fields.
- The menu item is hidden on pages where the extension can't run (about: pages, the PDF viewer).

## Files

| File | Purpose |
| --- | --- |
| `detect.js` | Pure text detection (emails, phones, addresses). Unit-tested. |
| `content.js` | Reads the page under the mouse and reports what it found. |
| `background.js` | Shows the menu item and writes to the clipboard. |
| `manifest.json` | Firefox/Waterfox manifest (MV2). |
| `edge/` | Edge/Chrome build: MV3 manifest, service-worker `background.js`, offscreen clipboard page. |
| `icons/` | Toolbar/add-on icons and the phone / envelope / pin / crosshair menu icons. |
| `build.py` | Validates and packages the `.xpi`. |
| `tests/` | `node tests/detect.test.js` (no dependencies); `tests/dom.test.js` needs `npm i jsdom`. |

## Develop

```text
npm install        # jsdom + web-ext (dev only)
npm test           # unit + DOM tests
npm run lint       # Mozilla's web-ext linter
python build.py    # package dist/*.xpi
```

## Build

Python 3.9+, standard library only:

```text
python build.py
```

Output: `dist/CopyContactInfo-2.5.0.xpi` (Firefox/Waterfox) and `dist/CopyContactInfo-Edge-2.5.0.zip` (Edge/Chrome).

## Install

- **Temporary (always works):** `about:debugging` > This Waterfox > Load Temporary Add-on > pick `manifest.json`.
  Removed when the browser closes.
- **Permanent:** upload the source zip to addons.mozilla.org as a *self-distributed* (unlisted) add-on to get
  a signed `.xpi`, or install the unsigned `.xpi` if your Waterfox allows it
  (`xpinstall.signatures.required` in `about:config`).

## Edge / Chrome

- **Try it:** unzip `CopyContactInfo-Edge-2.5.0.zip`, open `edge://extensions`, turn on Developer mode,
  click **Load unpacked**, and pick the folder.
- **Publish:** upload the zip in Microsoft Partner Center (Edge Add-ons).
- **Differences from Firefox:** Chromium can't show per-type icons in the context menu, and it builds the menu
  the instant you right-click. So the Edge build looks under the mouse as it pauses (and again on right-click)
  so the menu is already correct. Detection runs only locally; nothing leaves the browser.
- The `DEFER_TO_BUILTIN_FOR_LINKS` switch in `content.js` works the same way here.

## Privacy

Nothing is collected, stored, or transmitted. Detection and copying happen locally.

## Permissions

- `menus` - the context-menu item.
- `clipboardWrite` - copying the detected value.
- Content script on all pages - needed to see what is under the mouse.

## Extension ID

The ID is still `waterfox-copy-tools@example.com` so this installs over 1.3.2 as an update. Don't change it
if you submit future versions to AMO.

## License

MIT - see `LICENSE`.
