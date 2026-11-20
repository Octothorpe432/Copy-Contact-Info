"use strict";
// Every email and postal-address example from the examples.com "45+ Address Examples" page.
// Text is given as the extension sees it: one line per block/<br>. Expected values are the one-line copies.
const D = require("../detect.js");
let pass = 0, fail = 0;
function check(text, needle, kind, expected, label) {
  const r = D.findAtOffset(text, text.indexOf(needle) + 1);
  const got = r ? [r.kind, r.value] : null;
  if (JSON.stringify(got) === JSON.stringify([kind, expected])) pass++;
  else { fail++; console.log("FAIL", label || needle, "\n  got:", JSON.stringify(got), "\n  exp:", JSON.stringify([kind, expected])); }
}
const A = (text, needle, expected, label) => check(text, needle, "address", expected, label);

// ---- Types of addresses
A("789 Oak Avenue, Houston, TX 77002, USA", "Oak", "789 Oak Avenue, Houston, TX 77002, USA");
A("101 Corporate Plaza, Suite 300, Dallas, TX 75201, USA", "Plaza", "101 Corporate Plaza, Suite 300, Dallas, TX 75201, USA");
A("P.O. Box 1234, New York, NY 10001, USA", "Box", "P.O. Box 1234, New York, NY 10001, USA");
A("555 Credit Lane, Miami, FL 33101, USA", "Credit", "555 Credit Lane, Miami, FL 33101, USA");
A("321 Delivery Road, San Francisco, CA 94103, USA", "Delivery", "321 Delivery Road, San Francisco, CA 94103, USA");
check("Email: example@domain.com", "example", "email", "example@domain.com");

// ---- Address formats by country
A("John Doe\n1234 Main Street\nApartment 56B\nSpringfield, IL 62704\nUSA", "Main", "1234 Main Street, Apartment 56B, Springfield, IL 62704, USA", "US format");
A("Mrs. Jane Smith\n10 Downing Street\nLondon\nSW1A 2AA\nUnited Kingdom", "Downing", "10 Downing Street, London, SW1A 2AA, United Kingdom", "UK format");
A("Mr. John Doe\n123 Maple Street\nOttawa, ON K1A 0B1\nCanada", "Maple", "123 Maple Street, Ottawa, ON K1A 0B1, Canada", "Canada format");
A("Ms. Emma Brown\n50 George Street\nSydney NSW 2000\nAustralia", "George", "50 George Street, Sydney NSW 2000, Australia", "Australia format");
A("\u5C71\u7530 \u592A\u90CE\n\u3012100-0001\n\u6771\u4EAC\u90FD\u5343\u4EE3\u7530\u533A\u5343\u4EE3\u75301-1\n\u65E5\u672C", "\u5343\u4EE3\u7530\u533A", "\u3012100-0001 \u6771\u4EAC\u90FD\u5343\u4EE3\u7530\u533A\u5343\u4EE3\u75301-1 \u65E5\u672C", "Japan format");
A("Mr. Rajesh Kumar\n1234 MG Road\nNear Central Park\nBengaluru, Karnataka 560001\nIndia", "MG Road", "1234 MG Road, Near Central Park, Bengaluru, Karnataka 560001, India", "India format (landmark line)");

// ---- Gmail address examples
for (const e of ["johnsmith@gmail.com", "john.smith@gmail.com", "jsmith@gmail.com", "john.s@gmail.com", "john.m.smith@gmail.com",
  "johnsmith.company@gmail.com", "john_smith@gmail.com", "johnsmith1980@gmail.com", "johnsmith.university@gmail.com",
  "john.smith.2024@gmail.com", "johnsmith.math@gmail.com", "jsmith.schoolname@gmail.com", "johnny.smith@gmail.com",
  "johnphotography@gmail.com", "johnsmith42@gmail.com", "johnsmith.nyc@gmail.com", "johnsmith.consulting@gmail.com",
  "johnsmith.designer@gmail.com", "john.company@gmail.com", "johnsmith.ceo@gmail.com"]) {
  check("FirstNameLastName: " + e, e.slice(0, 4), "email", e, e);
}

// ---- Business address examples
A("ABC Corporation\n1234 Market Street\nSuite 400\nSan Francisco, CA 94103\nUSA", "Market", "1234 Market Street, Suite 400, San Francisco, CA 94103, USA", "standard business");
A("XYZ Enterprises\n7890 Corporate Blvd.\nHead Office\nChicago, IL 60601\nUSA", "Corporate", "7890 Corporate Blvd., Head Office, Chicago, IL 60601, USA", "head office");
A("Tech Innovations Inc.\n456 Elm Street\nBranch Office\nAustin, TX 78701\nUSA", "Elm", "456 Elm Street, Branch Office, Austin, TX 78701, USA", "branch office");
A("Global Solutions LLC\nP.O. Box 12345\nDenver, CO 80202\nUSA", "Box", "P.O. Box 12345, Denver, CO 80202, USA", "business PO box");
A("Innovatech GmbH\nMusterstra\u00DFe 1\n10115 Berlin\nGermany", "Muster", "Musterstra\u00DFe 1, 10115 Berlin, Germany", "international business");
A("HealthCare Corp.\nAttn: Billing Department\n987 Wellness Drive\nLos Angeles, CA 90017\nUSA", "Wellness", "Attn: Billing Department, 987 Wellness Drive, Los Angeles, CA 90017, USA", "department");
A("Logistics Solutions\nWarehouse #5\n204 Industrial Park\nNewark, NJ 07102\nUSA", "Industrial", "204 Industrial Park, Newark, NJ 07102, USA", "warehouse");
A("Tech Park Innovations\nBuilding 6, Tech Park\n88 Silicon Valley Way\nSan Jose, CA 95110\nUSA", "Silicon", "88 Silicon Valley Way, San Jose, CA 95110, USA", "business park");
A("Green Leaf Cafe\n123 Downtown Road\nSuite 2\nPortland, OR 97204\nUSA", "Downtown", "123 Downtown Road, Suite 2, Portland, OR 97204, USA", "small business");
A("MegaCorp International\nCorporate Office\n555 Corporate Drive\nAtlanta, GA 30303\nUSA", "555", "555 Corporate Drive, Atlanta, GA 30303, USA", "corporate office");

// ---- Residential address examples
A("Mr. John Smith\n1234 Oak Street\nApt. 56B\nSpringfield, IL 62704\nUSA", "Oak", "1234 Oak Street, Apt. 56B, Springfield, IL 62704, USA", "US residential");
A("Mrs. Jane Doe\n10 Downing Street\nFlat 3B\nLondon\nSW1A 2AA\nUnited Kingdom", "Downing", "10 Downing Street, Flat 3B, London, SW1A 2AA, United Kingdom", "UK residential");
A("Mr. Michael Johnson\n123 Maple Street\nApt. 2\nOttawa, ON K1A 0B1\nCanada", "Maple", "123 Maple Street, Apt. 2, Ottawa, ON K1A 0B1, Canada", "Canada residential");
A("Ms. Emma Brown\n50 George Street\nUnit 12\nSydney NSW 2000\nAustralia", "George", "50 George Street, Unit 12, Sydney NSW 2000, Australia", "Australia residential");
A("Mr. Rajesh Kumar\n1234 MG Road\nNear Central Park\nBengaluru, Karnataka 560001\nIndia", "MG Road", "1234 MG Road, Near Central Park, Bengaluru, Karnataka 560001, India", "India residential");
A("Herr Max M\u00FCller\nMusterstra\u00DFe 1\n10115 Berlin\nGermany", "Muster", "Musterstra\u00DFe 1, 10115 Berlin, Germany", "German");
A("Mme. Marie Dupont\n123 Rue de Rivoli\n75001 Paris\nFrance", "Rivoli", "123 Rue de Rivoli, 75001 Paris, France", "French");
A("Signor Luca Rossi\nVia Roma 123\n00184 Roma RM\nItaly", "Roma 1", "Via Roma 123, 00184 Roma RM, Italy", "Italian");
A("Sr. Jo\u00E3o Silva\nRua das Flores, 789\nApartamento 101\nS\u00E3o Paulo, SP 01000-000\nBrazil", "Flores", "Rua das Flores, 789, Apartamento 101, S\u00E3o Paulo, SP 01000-000, Brazil", "Brazilian");

// ---- Proof-of-address examples
A("Electricity Bill\nPower Company Inc.\n123 Energy Drive\nSpringfield, IL 62704\nUSA\nBill To:\nMr. John Smith\n1234 Oak Street\nApt. 56B\nSpringfield, IL 62704\nUSA", "Energy", "123 Energy Drive, Springfield, IL 62704, USA", "utility: company");
A("Electricity Bill\nPower Company Inc.\n123 Energy Drive\nSpringfield, IL 62704\nUSA\nBill To:\nMr. John Smith\n1234 Oak Street\nApt. 56B\nSpringfield, IL 62704\nUSA", "Oak", "1234 Oak Street, Apt. 56B, Springfield, IL 62704, USA", "utility: customer");
A("Bank Statement\nFirst National Bank\n456 Financial Blvd.\nNew York, NY 10001\nUSA", "Financial", "456 Financial Blvd., New York, NY 10001, USA", "bank");
A("Account Holder:\nMrs. Jane Doe\n10 Downing Street\nFlat 3B\nLondon\nSW1A 2AA\nUnited Kingdom", "Downing", "10 Downing Street, Flat 3B, London, SW1A 2AA, United Kingdom", "bank: holder");
A("Landlord Address: 789 Realty Lane, San Francisco, CA 94103, USA", "Realty", "789 Realty Lane, San Francisco, CA 94103, USA", "lease: landlord");
A("Tenant Address: 123 Maple Street, Apt. 2, Ottawa, ON K1A 0B1, Canada", "Maple", "123 Maple Street, Apt. 2, Ottawa, ON K1A 0B1, Canada", "lease: tenant");
A("Address: 50 George Street, Unit 12, Sydney NSW 2000, Australia", "George", "50 George Street, Unit 12, Sydney NSW 2000, Australia", "driver's license");
A("Home Insurance Policy\nInsurance Co.\n1234 Policy St.\nChicago, IL 60601\nUSA", "Policy St", "1234 Policy St., Chicago, IL 60601, USA", "insurance company");
A("Insured:\nMr. Rajesh Kumar\n1234 MG Road\nNear Central Park\nBengaluru, Karnataka 560001\nIndia", "MG Road", "1234 MG Road, Near Central Park, Bengaluru, Karnataka 560001, India", "insurance: insured");
A("Mortgage Statement\nLending Bank\n123 Mortgage Ave.\nAustin, TX 78701\nUSA", "Mortgage Ave", "123 Mortgage Ave., Austin, TX 78701, USA", "mortgage lender");
A("Borrower:\nMs. Maria Rodriguez\nCalle Mayor, 45\n28013 Madrid\nSpain", "Mayor", "Calle Mayor, 45, 28013 Madrid, Spain", "mortgage: borrower (Spain)");
A("Election Commission\n123 Democracy Blvd.\nAtlanta, GA 30303\nUSA", "Democracy", "123 Democracy Blvd., Atlanta, GA 30303, USA", "voter card: commission");
A("Address: 456 Elm Street, Branch Office, Austin, TX 78701, USA", "Elm", "456 Elm Street, Branch Office, Austin, TX 78701, USA", "voter card: voter");
A("Employer: XYZ Enterprises\n1234 Employment St.\nLos Angeles, CA 90017\nUSA", "Employment", "1234 Employment St., Los Angeles, CA 90017, USA", "pay stub: employer");
A("Mr. Amit Sharma\n7890 Commerce Blvd., Suite 400, Los Angeles, CA 90017, USA", "Commerce", "7890 Commerce Blvd., Suite 400, Los Angeles, CA 90017, USA", "pay stub: employee");
A("Internal Revenue Service\n1234 Taxpayer Rd.\nWashington, DC 20001\nUSA", "Taxpayer", "1234 Taxpayer Rd., Washington, DC 20001, USA", "tax: IRS");
A("Ms. Emily Wilson\n123 Broadway Ave., New York, NY 10001, USA", "Broadway", "123 Broadway Ave., New York, NY 10001, USA", "tax: taxpayer");
A("Healthcare Provider: City Hospital\n123 Wellness Way\nMiami, FL 33101\nUSA", "Wellness", "123 Wellness Way, Miami, FL 33101, USA", "medical: provider");
A("Patient:\nMr. Andrew White\n555 Health Blvd., Miami, FL 33101, USA", "Health", "555 Health Blvd., Miami, FL 33101, USA", "medical: patient");

// ---- FAQ
A("Example: Jane Doe, 1234 Elm St, Apt 56B, Springfield, IL 62704", "Elm", "1234 Elm St, Apt 56B, Springfield, IL 62704", "FAQ apartment");

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
