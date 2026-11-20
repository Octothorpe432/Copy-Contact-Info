"use strict";
const assert = require("assert");
const D = require("../detect.js");

let pass = 0, fail = 0;
function at(text, needle, kind, expected, label) {
  const off = text.indexOf(needle) + 1;
  const r = D.findAtOffset(text, off);
  const got = r ? { kind: r.kind, value: r.value } : null;
  const exp = expected === null ? null : { kind, value: expected };
  try { assert.deepStrictEqual(got, exp); pass++; }
  catch (e) { fail++; console.log("FAIL", label || needle, "\n  got:", JSON.stringify(got), "\n  exp:", JSON.stringify(exp)); }
}

// ---- email
at("Contact: john.doe@example.com today", "john", "email", "john.doe@example.com");
at("mail me at jane_smith+tag@sub.example.co.uk.", "jane", "email", "jane_smith+tag@sub.example.co.uk");
at("Reach us (info@acme.org), thanks", "info@", "email", "info@acme.org");
at("name [at] example [dot] com", "name", "email", "name@example.com");
at("no email here @ all", "email", null, null);
at("price is 5@3.5", "5@", null, null);

// ---- phone
at("Call (312) 555-1234 now", "555", "phone", "(312) 555-1234");
at("Call 312-555-1234 now", "555", "phone", "312-555-1234");
at("Call 312.555.1234 now", "555", "phone", "312.555.1234");
at("Call 3125551234 now", "555", "phone", "3125551234");
at("Call +1 (312) 555-1234 now", "555", "phone", "+1 (312) 555-1234");
at("Call 1-800-555-0199 ext. 42 now", "555", "phone", "1-800-555-0199 ext. 42");
at("Call 312 555 1234 x7 now", "555", "phone", "312 555 1234 x7");
at("London +44 20 7946 0958 office", "7946", "phone", "+44 20 7946 0958");
at("Berlin +49 (0)30 123456 office", "123456", "phone", "+49 (0)30 123456");
at("Tokyo +81-3-1234-5678 office", "1234", "phone", "+81-3-1234-5678");
at("Order 1-800-FLOWERS today", "FLOWERS", "phone", "1-800-FLOWERS");
at("Local 555-1234 only", "555", "phone", "555-1234");
at("Order number 12345678901234567890", "1234", null, null);
at("Born 2026-11-17 here", "2026", null, null);

// ---- phones: Japan, Korea, China, Europe, Australia, Brazil, India, full-width digits
at("TEL: 03-1234-5678 (Tokyo office)", "1234", "phone", "03-1234-5678");
at("Mobile 090-1234-5678", "1234", "phone", "090-1234-5678");
at("Toll free 0120-123-456", "123", "phone", "0120-123-456");
at("Call 03(1234)5678 today", "1234", "phone", "03(1234)5678");
at("\u96FB\u8A71\uFF1A\uFF10\uFF13\uFF0D\uFF11\uFF12\uFF13\uFF14\uFF0D\uFF15\uFF16\uFF17\uFF18", "\uFF11\uFF12", "phone", "03-1234-5678");
at("Tokyo +81 3-1234-5678 office", "1234", "phone", "+81 3-1234-5678");
at("London 020 7946 0958 office", "7946", "phone", "020 7946 0958");
at("UK mobile 07911 123456 now", "123456", "phone", "07911 123456");
at("Paris 01 23 45 67 89 now", "23", "phone", "01 23 45 67 89");
at("Berlin 030 123456 now", "123456", "phone", "030 123456");
at("Sydney (02) 9876 5432 now", "9876", "phone", "(02) 9876 5432");
at("S\u00E3o Paulo (11) 91234-5678 now", "91234", "phone", "(11) 91234-5678");
at("Seoul 02-123-4567 now", "123", "phone", "02-123-4567");
at("Beijing 010-12345678 now", "12345678", "phone", "010-12345678");
at("Shenzhen mobile 138 0013 8000 now", "0013", "phone", "138 0013 8000");
at("Delhi +91 98765 43210 now", "98765", "phone", "+91 98765 43210");
at("From abroad 0044 20 7946 0958", "7946", "phone", "0044 20 7946 0958");
at("ISBN 0-306-40615-2 is a book", "306", null, null);
at("Dated 01.02.2026 in the log", "01.02", null, null);
at("Account 000123456789 closed", "0001", null, null);
at("Card 0000 1234 5678 9012 expired", "1234", null, null);

// ---- address (single line)
at("Visit 123 Main St, Chicago, IL 60601 for info", "Main", "address", "123 Main St, Chicago, IL 60601");
at("Visit 123 Main Street Chicago IL 60601", "Main", "address", "123 Main Street Chicago IL 60601");
at("1600 Pennsylvania Ave NW, Washington, DC 20500", "Pennsylvania", "address", "1600 Pennsylvania Ave NW, Washington, DC 20500");
at("We are at 350 Fifth Avenue, Suite 7700, New York, NY 10118, USA.", "Fifth", "address", "350 Fifth Avenue, Suite 7700, New York, NY 10118, USA");
at("Send to 42 Elm Rd Apt 4B, Springfield, Illinois 62704", "Elm", "address", "42 Elm Rd Apt 4B, Springfield, Illinois 62704");
at("Mail: P.O. Box 1234, Madison, WI 53701", "Box", "address", "P.O. Box 1234, Madison, WI 53701");
at("PO Box 99", "Box", "address", "PO Box 99");
at("100 Broadway, New York, NY 10005", "Broadway", "address", "100 Broadway, New York, NY 10005");
at("1234 US Highway 41", "Highway", "address", "1234 US Highway 41");
at("123 main st, chicago, IL 60601", "main", "address", "123 main st, chicago, IL 60601");
at("I live at 123 Main St in the city", "Main", "address", "123 Main St");
at("123 Main St, Chicago, in the loop", "Main", "address", "123 Main St");   // 'in' must not be read as a state
at("Call 2 friends at 123 Main St", "Main", "address", "123 Main St");
at("a 10 minute walk", "walk", null, null);

// ---- address (multi-line, as assembled from <br>/blocks)
at("Acme Corp\n123 Main St\nChicago, IL 60601\nTel 312-555-9999", "Main", "address", "123 Main St, Chicago, IL 60601");
at("Acme Corp\n123 Main St\nSuite 200\nChicago, IL 60601", "Suite", "address", "123 Main St, Suite 200, Chicago, IL 60601");
at("123 Main St,\nChicago,\nIL\n60601", "Main", "address", "123 Main St, Chicago, IL, 60601");
at("123\u00A0Main\u00A0St,\u00A0Chicago,\u00A0IL\u00A060601", "Main", "address", "123 Main St, Chicago, IL 60601");

// ---- c/o (care of), attention lines, business, apartment variations (examples.com / USPS)
at("John Smith\nc/o Janet Jones\n123 Anyplace Road Unit 111\nMedford MA 02155", "Anyplace", "address", "c/o Janet Jones, 123 Anyplace Road Unit 111, Medford MA 02155");
at("John Smith\nc/o Tufts International Center\n20 Sawyer Avenue\nMedford MA 02155", "Sawyer", "address", "c/o Tufts International Center, 20 Sawyer Avenue, Medford MA 02155");
at("Care of Pat Lee, 9 Oak Ln, Austin, TX 78701", "Oak", "address", "Care of Pat Lee, 9 Oak Ln, Austin, TX 78701");
at("Acme Co\nAttn: Accounts Payable\n55 Pine St\nDenver, CO 80202", "Pine", "address", "Attn: Accounts Payable, 55 Pine St, Denver, CO 80202");
at("Tufts International Center\n20 Sawyer Ave\nMedford MA 02155", "Sawyer", "address", "20 Sawyer Ave, Medford MA 02155");
at("John Smith\n999 Anywhere St., Apt 555\nMedford MA 02155", "Anywhere", "address", "999 Anywhere St., Apt 555, Medford MA 02155");
at("John Smith\n999 Anywhere St #555\nMedford MA 02155", "Anywhere", "address", "999 Anywhere St #555, Medford MA 02155");
at("Jane Doe, 1234 Elm St, Apt 56B, Springfield, IL 62704", "Elm", "address", "1234 Elm St, Apt 56B, Springfield, IL 62704");
at("77 Dock Rd Pier 4, Seattle, WA 98101", "Dock", "address", "77 Dock Rd Pier 4, Seattle, WA 98101");
at("500 Main St 3rd Floor, Boston, MA 02110", "Main", "address", "500 Main St 3rd Floor, Boston, MA 02110");
// ---- P.O. boxes, private mailboxes
at("John Smith\nPO Box 999\nMedford MA 02155", "Box", "address", "PO Box 999, Medford MA 02155");
at("Send it to P.O. Box 1234, Madison, WI 53701.", "Box", "address", "P.O. Box 1234, Madison, WI 53701");
at("Post Office Box 77, Reno, NV 89501", "Box", "address", "Post Office Box 77, Reno, NV 89501");
at("100 Main St PMB 123, Chicago, IL 60601", "Main", "address", "100 Main St PMB 123, Chicago, IL 60601");
// ---- military
at("PSC 1234 Box 5678\nAPO AE 09012", "PSC", "address", "PSC 1234 Box 5678, APO AE 09012");
at("Unit 2050 Box 4190, APO AP 96278", "Unit", "address", "Unit 2050 Box 4190, APO AP 96278");
at("CMR 480 Box 123\nAPO AE 09128", "CMR", "address", "CMR 480 Box 123, APO AE 09128");
at("USS Enterprise\nFPO AA 34090", "USS", "address", "USS Enterprise, FPO AA 34090");
// ---- rural route / highway contract
at("RR 2 Box 152, Cityville, TX 75001", "Box", "address", "RR 2 Box 152, Cityville, TX 75001");
at("Rural Route 1 Box 45\nGreenfield, IA 50849", "Rural", "address", "Rural Route 1 Box 45, Greenfield, IA 50849");
at("HC 63 Box 1234\nHollis, AK 99950", "HC", "address", "HC 63 Box 1234, Hollis, AK 99950");
// ---- numbering styles: fractional, hyphenated (Queens), grid (Wisconsin)
at("123 1/2 Main St, Chicago, IL 60601", "Main", "address", "123 1/2 Main St, Chicago, IL 60601");
at("123-45 Main St, Flushing, NY 11355", "Main", "address", "123-45 Main St, Flushing, NY 11355");
at("N6W23001 Bluemound Rd, Waukesha, WI 53188", "Bluemound", "address", "N6W23001 Bluemound Rd, Waukesha, WI 53188");
// ---- Puerto Rico / territories / Spanish street words
at("URB Las Gladiolas\n150 Calle A\nSan Juan PR 00926", "Calle", "address", "URB Las Gladiolas, 150 Calle A, San Juan PR 00926");
at("150 Calle Mayor, San Juan, PR 00926", "Calle", "address", "150 Calle Mayor, San Juan, PR 00926");
at("120 Marine Corps Dr, Hag\u00E5t\u00F1a, GU 96910", "Marine", "address", "120 Marine Corps Dr, Hag\u00E5t\u00F1a, GU 96910");
// ---- Canada
at("2701 Promenade Riverside, Ottawa ON K1A 0B1", "Promenade", "address", "2701 Promenade Riverside, Ottawa ON K1A 0B1");
at("2701, promenade Riverside\nOttawa ON K1A 0B1", "promenade", "address", "2701, promenade Riverside, Ottawa ON K1A 0B1");
at("123 Main Street West, Toronto, ON M5V 2T6, Canada", "Main", "address", "123 Main Street West, Toronto, ON M5V 2T6, Canada");
at("45 Rue Sainte-Catherine, Montr\u00E9al QC H3B 1A7", "Catherine", "address", "45 Rue Sainte-Catherine, Montr\u00E9al QC H3B 1A7");
// ---- United Kingdom
at("312 Glasgow Row\nLondon WC1B 4BH", "Glasgow", "address", "312 Glasgow Row, London WC1B 4BH");
at("10 Downing Street, London SW1A 2AA", "Downing", "address", "10 Downing Street, London SW1A 2AA");
at("10 Downing Street London SW1A 2AA", "Downing", "address", "10 Downing Street London SW1A 2AA");
at("221B Baker Street\nLondon NW1 6XE\nUnited Kingdom", "Baker", "address", "221B Baker Street, London NW1 6XE, United Kingdom");
// ---- Australia
at("123 George Street, Sydney NSW 2000", "George", "address", "123 George Street, Sydney NSW 2000");
at("1 Collins St, Melbourne VIC 3000, Australia", "Collins", "address", "1 Collins St, Melbourne VIC 3000, Australia");
// ---- continental Europe (postal code before town, number after street)
at("Herrn Erich M\u00FCller\nHilpertstr. 31\nDE-64296 Darmstadt", "Hilpert", "address", "Hilpertstr. 31, DE-64296 Darmstadt");
at("Eventyrvejen 1\nDK-5000 Odense\nDANMARK", "Eventyr", "address", "Eventyrvejen 1, DK-5000 Odense, DANMARK");
at("Einimel 80\nIS-107 Reykjavik", "Einimel", "address", "Einimel 80, IS-107 Reykjavik");
at("Vasav\u00E4gen 3\nSE-582 20 Link\u00F6ping", "Vasav", "address", "Vasav\u00E4gen 3, SE-582 20 Link\u00F6ping");
at("P.O.Box 1992\n2130 GC Hoofdorp\nNEDERLAND", "Box", "address", "P.O.Box 1992, 2130 GC Hoofdorp, NEDERLAND");
at("12 rue de la Paix, 75002 Paris", "Paix", "address", "12 rue de la Paix, 75002 Paris");
at("Musterstra\u00DFe 12, 10115 Berlin, Germany", "Muster", "address", "Musterstra\u00DFe 12, 10115 Berlin, Germany");
// ---- Japan: kanji
at("\u3012100-0001 \u6771\u4EAC\u90FD\u5343\u4EE3\u7530\u533A\u5343\u4EE3\u75301-1", "\u5343\u4EE3\u7530\u533A", "address", "\u3012100-0001 \u6771\u4EAC\u90FD\u5343\u4EE3\u7530\u533A\u5343\u4EE3\u75301-1");
at("\u3012150-0002\n\u6771\u4EAC\u90FD\u6E0B\u8C37\u533A\u6E0B\u8C372-21-1 \u6E0B\u8C37\u30D3\u30EB 5F", "\u6E0B\u8C37\u533A", "address", "\u3012150-0002 \u6771\u4EAC\u90FD\u6E0B\u8C37\u533A\u6E0B\u8C372-21-1 \u6E0B\u8C37\u30D3\u30EB 5F");
at("\u4F4F\u6240\uFF1A\u5927\u962A\u5E02\u5317\u533A\u6885\u7530\uFF13\uFF0D\uFF11\uFF0D\uFF13", "\u5317\u533A", "address", "\u5927\u962A\u5E02\u5317\u533A\u6885\u75303-1-3");
at("\u5317\u6D77\u9053\u672D\u5E4C\u5E02\u4E2D\u592E\u533A\u5317\uFF11\u6761\u897F2\u4E01\u76EE", "\u672D\u5E4C", "address", "\u5317\u6D77\u9053\u672D\u5E4C\u5E02\u4E2D\u592E\u533A\u53171\u6761\u897F2\u4E01\u76EE");
at("\u795E\u5948\u5DDD\u770C\u6A2A\u6D5C\u5E02\u4E2D\u533A\u5C71\u4E0B\u753A279", "\u6A2A\u6D5C", "address", "\u795E\u5948\u5DDD\u770C\u6A2A\u6D5C\u5E02\u4E2D\u533A\u5C71\u4E0B\u753A279");
at("\u79C1\u306F\u5343\u4EE3\u7530\u533A\u5343\u4EE3\u75301\u4E01\u76EE1\u756A1\u53F7\u306B\u3042\u308A\u307E\u3059", "\u5343\u4EE3\u7530\u533A", "address", "\u5343\u4EE3\u7530\u533A\u5343\u4EE3\u75301\u4E01\u76EE1\u756A1\u53F7");
at("\u4eca\u65e5\u306f\u5e02\u5834\u306b\u884c\u304d\u307e\u3057\u305f", "\u5e02", null, null);
// ---- Japan: romaji
at("1-1 Chiyoda, Chiyoda-ku, Tokyo 100-0001, Japan", "Chiyoda", "address", "1-1 Chiyoda, Chiyoda-ku, Tokyo 100-0001, Japan");
at("2-3-4 Shibuya, Shibuya-ku, Tokyo 150-0002", "Shibuya", "address", "2-3-4 Shibuya, Shibuya-ku, Tokyo 150-0002");
// ---- Korea
at("\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uAC15\uB0A8\uAD6C \uD14C\uD5E4\uB780\uB85C 152", "\uAC15\uB0A8", "address", "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uAC15\uB0A8\uAD6C \uD14C\uD5E4\uB780\uB85C 152");
at("(06236) \uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uAC15\uB0A8\uAD6C \uD14C\uD5E4\uB780\uB85C 152", "\uAC15\uB0A8", "address", "(06236) \uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uAC15\uB0A8\uAD6C \uD14C\uD5E4\uB780\uB85C 152");
at("\uACBD\uAE30\uB3C4 \uC131\uB0A8\uC2DC \uBD84\uB2F9\uAD6C \uD310\uAD50\uC5ED\uB85C 235", "\uC131\uB0A8", "address", "\uACBD\uAE30\uB3C4 \uC131\uB0A8\uC2DC \uBD84\uB2F9\uAD6C \uD310\uAD50\uC5ED\uB85C 235");
// ---- China / Taiwan
at("\u5317\u4EAC\u5E02\u671D\u9633\u533A\u5EFA\u56FD\u8DEF88\u53F7", "\u671D\u9633", "address", "\u5317\u4EAC\u5E02\u671D\u9633\u533A\u5EFA\u56FD\u8DEF88\u53F7");
at("\u4E0A\u6D77\u5E02\u6D66\u4E1C\u65B0\u533A\u4E16\u7EAA\u5927\u90531001\u53F7", "\u6D66\u4E1C", "address", "\u4E0A\u6D77\u5E02\u6D66\u4E1C\u65B0\u533A\u4E16\u7EAA\u5927\u90531001\u53F7");
at("\u5E7F\u4E1C\u7701\u6DF1\u5733\u5E02\u5357\u5C71\u533A\u79D1\u6280\u56ED\u8DEF1\u53F7\u521B\u667A\u5927\u53A612\u697C", "\u5357\u5C71", "address", "\u5E7F\u4E1C\u7701\u6DF1\u5733\u5E02\u5357\u5C71\u533A\u79D1\u6280\u56ED\u8DEF1\u53F7\u521B\u667A\u5927\u53A612\u697C");
at("\u4ED6\u4F4F\u5728\u5317\u4EAC\u5E02\u671D\u9633\u533A\u5EFA\u56FD\u8DEF88\u53F7", "\u671D\u9633", "address", "\u5317\u4EAC\u5E02\u671D\u9633\u533A\u5EFA\u56FD\u8DEF88\u53F7");
at("\u53F0\u5317\u5E02\u4FE1\u7FA9\u5340\u4FE1\u7FA9\u8DEF\u4E94\u6BB57\u865F", "\u4FE1\u7FA9\u5340", "address", "\u53F0\u5317\u5E02\u4FE1\u7FA9\u5340\u4FE1\u7FA9\u8DEF\u4E94\u6BB57\u865F");
// ---- Brazil, India, Singapore, Ireland, New Zealand, Poland, Portugal, Italy, Norway
at("Av. Paulista, 1578 - Bela Vista, S\u00E3o Paulo - SP, 01310-200", "Paulista", "address", "Av. Paulista, 1578 - Bela Vista, S\u00E3o Paulo - SP, 01310-200");
at("123, MG Road, Bengaluru, Karnataka 560001", "Road", "address", "123, MG Road, Bengaluru, Karnataka 560001");
at("5 Connaught Place, New Delhi 110001, India", "Connaught", "address", "5 Connaught Place, New Delhi 110001, India");
at("10 Anson Road #10-01, Singapore 079903", "Anson", "address", "10 Anson Road #10-01, Singapore 079903");
at("1 Main Street, Dublin D02 X285, Ireland", "Main", "address", "1 Main Street, Dublin D02 X285, Ireland");
at("123 Queen Street, Auckland 1010, New Zealand", "Queen", "address", "123 Queen Street, Auckland 1010, New Zealand");
at("ul. Marsza\u0142kowska 1, 00-001 Warszawa", "Marsza", "address", "ul. Marsza\u0142kowska 1, 00-001 Warszawa");
at("Rua Augusta 100, 1100-053 Lisboa", "Augusta", "address", "Rua Augusta 100, 1100-053 Lisboa");
at("Via Roma 10, 00184 Roma RM", "Roma", "address", "Via Roma 10, 00184 Roma RM");
at("Karl Johans gate 1, 0154 Oslo, Norge", "Johans", "address", "Karl Johans gate 1, 0154 Oslo, Norge");
at("Calle Mayor 5, 28013 Madrid, Spain", "Mayor", "address", "Calle Mayor 5, 28013 Madrid, Spain");
// ---- more things that must not be addresses
at("Shop 5 minutes, Paris 2024 Olympics", "Shop", null, null);

// ---- things that must NOT be read as addresses
at("I bought 5 apples, 12345 people came", "apples", null, null);
at("Chapter 3, 2021 was a year", "Chapter", null, null);
at("Order 12 items, 90210 total", "items", null, null);

at("Call us in 2024, 10115 Berlin was great", "Call", null, null);
at("Total: 1,234 Main Street visits, New York attendance up", "Main", null, null);
at("4 people, 12345 Maple Grove Ave NY", "people", null, null);
at("Gro\u00DFe Stra\u00DFe 5, 10115 Berlin", "Gro", "address", "Gro\u00DFe Stra\u00DFe 5, 10115 Berlin");
at("Am Markt 5\n50667 K\u00F6ln", "Markt", "address", "Am Markt 5, 50667 K\u00F6ln");
at("Rue de la Paix 12\nCH-1003 Lausanne", "Paix", "address", "Rue de la Paix 12, CH-1003 Lausanne");

// ---- geo coordinates
at("Located at 40.7128, -74.0060 near the park", "7128", "coordinates", "40.7128, -74.0060");
at("GPS -33.8688,151.2093 Sydney", "8688", "coordinates", "-33.8688,151.2093");
at("Site (41.8781, -87.6298).", "8781", "coordinates", "41.8781, -87.6298");
at("Pos 40.7128, \u221274.0060 end", "7128", "coordinates", "40.7128, -74.0060");
at("40.7128\u00B0 N, 74.0060\u00B0 W", "7128", "coordinates", "40.7128\u00B0 N, 74.0060\u00B0 W");
at("It is at 51.5074 N, 0.1278 W today", "5074", "coordinates", "51.5074 N, 0.1278 W");
at("N 40.7128 W 74.0060", "7128", "coordinates", "N 40.7128 W 74.0060");
at("Summit: 27\u00B059'17\"N 86\u00B055'31\"E", "59'", "coordinates", "27\u00B059'17\"N 86\u00B055'31\"E");
at("40\u00B042\u203246\u2033N 74\u00B000\u203222\u2033W", "42", "coordinates", "40\u00B042\u203246\u2033N 74\u00B000\u203222\u2033W");
at("40\u00B042.767'N 74\u00B000.360'W", "767", "coordinates", "40\u00B042.767'N 74\u00B000.360'W");
at("N40\u00B042.767' W74\u00B000.360'", "767", "coordinates", "N40\u00B042.767' W74\u00B000.360'");
at("Marker 40.7128\u00B0, -74.0060\u00B0 here", "7128", "coordinates", "40.7128\u00B0, -74.0060\u00B0");
at("Spot 40\u00B042'46\", -74\u00B00'22\" here", "42'", "coordinates", "40\u00B042'46\", -74\u00B00'22\"");
at("lat: 40.7128, lng: -74.0060", "7128", "coordinates", "lat: 40.7128, lng: -74.0060");
at("Latitude = 51.5074 Longitude = -0.1278", "5074", "coordinates", "Latitude = 51.5074 Longitude = -0.1278");
at("Zone 18T 585628 4511322 grid", "5856", "coordinates", "18T 585628 4511322");
at("lat=40.7128&lng=-74.0060", "7128", "coordinates", "lat=40.7128&lng=-74.0060");
// ---- coordinates that must NOT match
at("Prices 12.99, 14.99 today", "12.99", null, null);
at("Version 1.2.3, build 4.5.6", "1.2.3", null, null);
at("Server 192.168.100.100 is up", "192.168", "ip", "192.168.100.100");
at("Lat 95.1234, 10.5678 is not valid", "95.1234", null, null);
at("Bad 40.1234, 190.1234 lon", "40.1234", null, null);
at("Bad minutes 40\u00B075'10\"N 74\u00B000'22\"W", "75", null, null);
at("Ratio 3.5, 2.1 only two decimals", "3.5", null, null);
// ---- other kinds still win where they overlap
at("Call (312) 555-1234 or see 40.7128, -74.0060", "555", "phone", "(312) 555-1234");
at("Visit 123 Main St, Chicago, IL 60601", "Main", "address", "123 Main St, Chicago, IL 60601");

// ---- IP addresses
at("Router at 192.168.1.1 is up", "168", "ip", "192.168.1.1");
at("Allow 10.0.0.0/24 only", "0.0", "ip", "10.0.0.0/24");
at("DNS 8.8.8.8.", "8.8", "ip", "8.8.8.8");
at("Broadcast 255.255.255.255", "255", "ip", "255.255.255.255");
at("Host 2001:db8::1 responds", "db8", "ip", "2001:db8::1");
at("Loopback ::1 only", "::1", "ip", "::1");
at("fe80::1ff:fe23:4567:890a link-local", "fe80", "ip", "fe80::1ff:fe23:4567:890a");
at("Full 2001:0db8:85a3:0000:0000:8a2e:0370:7334 form", "85a3", "ip", "2001:0db8:85a3:0000:0000:8a2e:0370:7334");
at("Open [2001:db8::1]:8080 now", "db8", "ip", "2001:db8::1");
at("Net 2001:db8::/32 range", "db8", "ip", "2001:db8::/32");
at("Bad 256.1.1.1 octet", "256", null, null);
at("Bad 999.999.999.999 octets", "999", null, null);
at("Version 1.2.3 only", "1.2", null, null);
at("Build 1.2.3.4.5 is five parts", "1.2", null, null);
at("Time 12:34:56 today", "12:34", null, null);
at("MAC 00:1A:2B:3C:4D:5E device", "1A:2B", null, null);
at("Call (312) 555-1234 from 192.168.1.1", "555", "phone", "(312) 555-1234");

// ---- cursor must be on the match
at("Call (312) 555-1234 now", "Call", null, null);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
