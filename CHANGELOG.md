# Changelog

## 2.5.0
- New: **Copy IP Address** (IPv4 and IPv6, optional CIDR). Nothing else changed.

## 2.4.1
- Checked against every email and postal-address example on the examples.com address page (71 checks, now part of
  the test suite) and fixed what it found: a landmark / office / department line between the street and the town
  (`Near Central Park`, `Head Office`, `Branch Office`), `Flat 3B` (was misread as a floor), Brazilian addresses
  with the postal code on a later line, Spanish `Calle Mayor, 45`, and the trailing `日本` line on Japanese addresses.

## 2.4.0
- New: **Copy Coordinates** for geo coordinates (decimal degrees, hemisphere letters, degrees-minutes-seconds,
  degrees-decimal-minutes, `lat` / `lng` labels, simple UTM, `geo:` links). Nothing else changed.

## 2.3.0
- **Phones:** national formats without a country code for Japan, UK, France, Germany, Korea, China, Australia,
  Brazil and India; `00` international prefix; full-width digits and punctuation (Japanese/Chinese pages).
- **Addresses:** Japan (kanji with 〒, prefecture/city/ward, 丁目/番/号, building and floor; romaji), Korea,
  China/Taiwan, Brazil, India, Singapore, Ireland, New Zealand, Poland, Portugal, Italy/Spain province codes,
  Nordic street names, more country names.
- Japanese/Chinese/Korean addresses are copied on one line without commas.

## 2.2.0
- Many more **address types**: c/o (care of), Attn and URB lines; PMB; rural route and highway contract; military
  (APO/FPO/DPO, PSC/CMR/Unit, USS); US territories; fractional, hyphenated and grid street numbers; Spanish street
  words; Canada, United Kingdom, Australia and continental Europe (postal code before the town); optional country line.
- Fewer false positives: no longer starts a street number after a thousands separator (`1,234 Main`), and
  international formats require capitalised street/town names.

## 2.0.4
- Works on links as well as plain text: `mailto:`, `tel:` / `sms:` / `callto:`, and maps links (the address is read
  from the link itself, so "Directions" links work). On `mailto:` / `tel:` links Waterfox's own item also shows;
  set `DEFER_TO_BUILTIN_FOR_LINKS = true` in `content.js` to hide ours there.

## 2.0.3
- Hardened the background script against malformed messages.
- Smaller scan window around the mouse for faster detection on huge text blocks.

## 2.0.2
- Renamed to **Copy Contact Info**.
- Phone, envelope and pin icons in the context menu.
- MIT license, `.gitignore`, tests, build script.

## 2.0.1
- `tel:` links are left to Waterfox's built-in "Copy Phone Number" (no duplicate item).

## 2.0.0
- Rebuilt from 1.3.2: text read as displayed (handles `<br>`, split tags, multi-line and fielded addresses),
  international and vanity phone numbers, obfuscated emails, hit-testing so the item only appears over text,
  iframe support, no stale menu item on pages the extension can't run on.

## 1.3.2
- Original "Waterfox Copy Tools" release.
