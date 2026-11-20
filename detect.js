/*
 * Copy Contact Info - detection engine (pure text logic, no DOM access).
 * Finds email addresses, phone numbers and postal addresses inside plain text.
 * Loaded as a content script before content.js; also unit-tested under Node.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.BCTDetect = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const H = "[ \\t\\u00A0]"; // horizontal whitespace (includes NBSP)
  const ci = (w) => w.replace(/[A-Za-z]/g, (c) => "[" + c.toUpperCase() + c.toLowerCase() + "]");
  const spaced = (w) => ci(w).replace(/ /g, H + "+");

  // ---------------------------------------------------------------- EMAIL
  const EMAIL_RE = /[\p{L}\p{N}][\p{L}\p{N}._%+'-]*@(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+\p{L}{2,63}(?![\p{L}\p{N}-])/giu;
  // "name [at] example [dot] com" style obfuscation
  const EMAIL_OBF_RE = /[\p{L}\p{N}][\p{L}\p{N}._%+'-]*[ \t]*[\[(][ \t]*at[ \t]*[\])][ \t]*(?:[\p{L}\p{N}-]+[ \t]*(?:\.|[\[(][ \t]*dot[ \t]*[\])])[ \t]*)+\p{L}{2,63}/giu;

  function deobfuscate(s) {
    return s
      .replace(/[ \t]*[\[(][ \t]*at[ \t]*[\])][ \t]*/gi, "@")
      .replace(/[ \t]*[\[(][ \t]*dot[ \t]*[\])][ \t]*/gi, ".")
      .replace(/[ \t]*\.[ \t]*/g, ".");
  }

  // ---------------------------------------------------------------- PHONE
  const PS = "[ \\t\\u00A0.-]";
  const EXT = "(?:" + H + "*(?:ext\\.?|extension|x|#)" + H + "*\\d{1,6})?";
  const PHONES = [
    // North American: (312) 555-1234, 312.555.1234, +1 312 555 1234, 3125551234, optional extension
    { re: new RegExp("(?<!\\d)(?:\\+?1" + PS + "*)?(?:\\(" + H + "*\\d{3}" + H + "*\\)|\\d{3})" + PS + "*\\d{3}" + PS + "*\\d{4}(?!\\d)" + EXT, "gi") },
    // International with +: +44 20 7946 0958, +49 (0)30 123456, +81-3-1234-5678, +91 98765 43210
    { re: new RegExp("(?<![\\d\\w])\\+\\d{1,3}(?:" + PS + "*\\(\\d{1,4}\\))?(?:" + PS + "?\\d{1,5}){2,5}(?!\\d)" + EXT, "gi"), min: 8, max: 15 },
    // International with 00: 0044 20 7946 0958
    { re: new RegExp("(?<![\\d+])00[1-9]\\d{0,2}(?:" + PS + "?\\d{1,5}){2,5}(?!\\d)" + EXT, "gi"), min: 10, max: 15 },
    // National numbers with a leading 0 trunk prefix - Japan 03-1234-5678, 090-1234-5678, 0120-123-456;
    // UK 020 7946 0958, 07911 123456; France 01 23 45 67 89; Germany 030 123456; Korea 02-123-4567; China 010-12345678
    { re: new RegExp("(?<![\\d+\\w-])(?:\\(0\\d{1,4}\\)|0\\d{1,4})(?:" + PS + "?\\(?\\d{1,8}\\)?){1,4}(?!\\d)" + EXT, "gi"), min: 9, max: 11, notDate: true },
    // Parenthesised area code: (02) 9876 5432, (03) 1234-5678, (11) 91234-5678
    { re: new RegExp("(?<![\\d\\w])\\(\\d{2,4}\\)" + PS + "?\\d{3,5}" + PS + "?\\d{3,5}(?!\\d)" + EXT, "gi"), min: 9, max: 11 },
    // Chinese mobile: 138 0013 8000
    { re: /(?<![\d-])1[3-9]\d[ .-]?\d{4}[ .-]?\d{4}(?!\d)/g, min: 11, max: 11 },
    // Vanity: 1-800-FLOWERS, 800-GO-FEDEX
    { re: /(?<![\w])(?:1[ \t.-]*)?\(?8(?:00|33|44|55|66|77|88)(?:[-.]|\)[ \t]*)[A-Z0-9]{3}[ \t.-]*[A-Z0-9]{4}(?![\w])/gi, vanity: true },
    // 7-digit local: 555-1234
    { re: /(?<![\d.-])\d{3}-\d{4}(?![\d-])/g },
  ];

  function phoneOk(p, text) {
    if (p.vanity) return /[A-Za-z]/.test(text);
    if (!p.min) return true;
    const core = text.replace(/[ \t\u00A0]*(?:ext\.?|extension|x|#)[ \t\u00A0]*\d{1,6}$/i, "");
    const digits = core.replace(/\D/g, "").length;
    if (digits < p.min || digits > p.max) return false;
    if (p.notDate && /^\d{1,2}[./-]\d{1,2}[./-]\d{2,4}$/.test(core)) return false;
    return true;
  }

  // Full-width characters (common on Japanese/Chinese pages) become ASCII, one character for one,
  // so offsets into the original text stay valid: ０３－１２３４ -> 03-1234, ＠ -> @, U+3000 -> space.
  function fold(text) {
    return text
      .replace(/[\uFF01-\uFF5E]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
      .replace(/\u3000/g, " ")
      .replace(/[\u2010-\u2015\u2212]/g, "-");
  }

  // -------------------------------------------------------------- ADDRESS
  const SUFFIX = [
    "Street", "St", "Avenue", "Ave", "Av", "Road", "Rd", "Boulevard", "Blvd", "Drive", "Dr",
    "Lane", "Ln", "Court", "Ct", "Circle", "Cir", "Parkway", "Pkwy", "Highway", "Hwy", "Route",
    "Rte", "Way", "Place", "Pl", "Terrace", "Ter", "Trail", "Trl", "Turnpike", "Tpke", "Square",
    "Sq", "Alley", "Aly", "Plaza", "Plz", "Loop", "Expressway", "Expy", "Freeway", "Fwy", "Pike",
  ].map(ci).join("|");

  // US states and territories, plus military "states" (AA/AE/AP)
  const ST_ABBR = "AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC|PR|GU|VI|AS|MP|AA|AE|AP";
  const ST_NAMES = [
    "Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado", "Connecticut", "Delaware",
    "Florida", "Georgia", "Hawaii", "Idaho", "Illinois", "Indiana", "Iowa", "Kansas", "Kentucky",
    "Louisiana", "Maine", "Maryland", "Massachusetts", "Michigan", "Minnesota", "Mississippi",
    "Missouri", "Montana", "Nebraska", "Nevada", "New Hampshire", "New Jersey", "New Mexico",
    "New York", "North Carolina", "North Dakota", "Ohio", "Oklahoma", "Oregon", "Pennsylvania",
    "Rhode Island", "South Carolina", "South Dakota", "Tennessee", "Texas", "Utah", "Vermont",
    "Virginia", "Washington", "West Virginia", "Wisconsin", "Wyoming", "District of Columbia",
    "Puerto Rico", "Guam", "American Samoa", "Virgin Islands", "Northern Mariana Islands",
  ].sort((a, b) => b.length - a.length).map(spaced).join("|");
  const STATE = "(?:" + ST_NAMES + "|" + ST_ABBR + ")(?![A-Za-z])";

  const SEP = "(?:" + H + "*," + H + "*\\n?" + H + "*|" + H + "*\\n" + H + "*|" + H + "+)";
  const CNL = "(?:" + H + "*," + H + "*\\n?" + H + "*|" + H + "*\\n" + H + "*)"; // comma and/or newline required
  const LET = "A-Za-z\\u00C0-\\u024F";
  const WORD = "[" + LET + "][" + LET + ".'\\u2019-]*";
  const CITY = WORD + "(?:" + H + WORD + "){0,3}";
  // International place names must start with a capital (cuts false positives in ordinary prose)
  const UPW = "[A-Z\\u00C0-\\u00DE][" + LET + ".'\\u2019-]*";
  const CONN = "(?:am|an|de|del|della|la|le|les|sur|en|upon|bei|im|auf|di|da|do|von|zu|der|den|dem|die|das|zur|zum|van|het|du|des)";
  const CITY_UP = UPW + "(?:" + H + "+(?:" + UPW + "|" + CONN + H + "+" + UPW + ")){0,3}";

  const ZIP = "\\d{5}(?:-\\d{4})?(?!\\d)";
  const POST_CA = "[A-Z]\\d[A-Z]" + H + "?\\d[A-Z]\\d(?![A-Za-z0-9])";
  const POST_UK = "[A-Z]{1,2}\\d[A-Z\\d]?" + H + "?\\d[A-Z]{2}(?![A-Za-z0-9])";
  const POST_AU = "\\d{4}(?!\\d)";
  const POST_JP = "\\d{3}-\\d{4}(?!\\d)";
  const POST_6 = "\\d{6}(?!\\d)"; // India PIN, Singapore, China, Russia
  const POST_IE = "[A-Z]\\d{2}" + H + "?[A-Z0-9]{4}(?![A-Za-z0-9])"; // Irish Eircode
  // Postal code written before the town: DE-64296, 75002, 2130 GC, SE-582 20, IS-107
  const POST_EU = "(?:[A-Z]{1,3}-\\d{3,5}(?:" + H + "\\d{2})?|\\d{4}-\\d{3}|\\d{2}-\\d{3}|\\d{4}" + H + "?[A-Z]{2}|\\d{3}" + H + "\\d{2}|\\d{4,5})(?!\\d)";
  const PROV_CA = "(?:AB|BC|MB|NB|NL|NS|NT|NU|ON|PE|QC|SK|YT)(?![A-Za-z])";
  const STATE_AU = "(?:NSW|VIC|QLD|SA|WA|TAS|NT|ACT)(?![A-Za-z])";

  const COUNTRY_US = "(?:USA|U\\.S\\.A\\.?|US|U\\.S\\.|" + ci("United") + H + "+" + ci("States") + "(?:" + H + "+" + ci("of") + H + "+" + ci("America") + ")?)";
  const COUNTRY_INTL = "(?:" + [
    "United Kingdom", "Great Britain", "England", "Scotland", "Wales", "Northern Ireland", "Canada", "Mexico",
    "Germany", "Deutschland", "France", "Spain", "Italy", "Netherlands", "Nederland", "Belgium", "Switzerland",
    "Austria", "Denmark", "Danmark", "Sweden", "Sverige", "Norway", "Norge", "Finland", "Iceland", "Ireland",
    "Portugal", "Poland", "Australia", "New Zealand", "Japan", "China", "India", "Brazil", "Brasil",
    "South Korea", "Korea", "Singapore", "Hong Kong", "Taiwan", "Thailand", "Malaysia", "Indonesia", "Philippines",
    "Vietnam", "United Arab Emirates", "UAE", "Saudi Arabia", "Turkey", "Israel", "Egypt", "South Africa", "Nigeria",
    "Kenya", "Argentina", "Chile", "Colombia", "Peru", "Russia", "Ukraine", "Greece", "Czech Republic", "Hungary",
    "Romania", "Luxembourg",
  ].map(spaced).join("|") + "|UK|U\\.K\\.|GB|AUS|NZ)(?![A-Za-z])";
  // optional Italian / Spanish province code after the town: 00184 Roma RM
  const PROVINCE_OPT = "(?:" + H + "+\\(?[A-Z]{2}\\)?(?![A-Za-z]))?";
  const COUNTRY_OPT = "(?:" + CNL + "(?:" + COUNTRY_US + "|" + COUNTRY_INTL + ")(?![A-Za-z]))?";

  // Street number: 123, 123A, 123-45, 123 1/2, grid style N6W23001
  const NUM = "(?:\\d{1,6}[A-Za-z]?(?:[-/]\\d{1,6}){0,3}(?:" + H + "+\\d/\\d)?|[NSEW]\\d{1,4}[NSEW]\\d{1,6})";
  const TOKEN = "(?!\\d+\\b)[A-Za-z0-9\\u00C0-\\u024F.'\\u2019-]+";
  const DIR = "(?:N|S|E|W|NE|NW|SE|SW)\\.?(?![A-Za-z])";
  const STREET_US =
    NUM + "(?:" + H + "+" + TOKEN + "){1,5}" + H + "+(?:" + SUFFIX + ")(?![A-Za-z0-9])\\.?" +
    "(?:" + H + "+\\d{1,5}[A-Za-z]?(?![\\w]))?(?:" + H + "+" + DIR + ")?";
  // Spanish-style / Puerto Rico: 150 Calle A, 12 Avenida Ponce de Leon
  const STREET_ES =
    NUM + H + "+(?:" + ["Calle", "Avenida", "Av", "Carretera", "Carr", "Camino", "Paseo", "Via"].map(ci).join("|") + ")\\.?" +
    H + "+" + TOKEN + "(?:" + H + "+" + TOKEN + "){0,3}";
  const STREET = "(?:" + STREET_US + "|" + STREET_ES + ")";

  const PO = "(?<![A-Za-z])(?:[Pp]\\.?" + H + "*[Oo]\\.?|" + ci("Post") + H + "+" + ci("Office") + ")" + H + "*" + ci("Box") + H + "*\\d{1,8}";
  const PMB = "(?<![A-Za-z])(?:PMB|" + ci("Box") + ")" + H + "+\\d{1,8}";
  const RURAL =
    "(?<![A-Za-z])(?:RR|R\\.R\\.|" + ci("Rural") + H + "+" + ci("Route") + "|HC|" + ci("Highway") + H + "+" + ci("Contract") +
    "(?:" + H + "+" + ci("Route") + ")?|" + ci("Star") + H + "+" + ci("Route") + ")" + H + "*\\d{1,3}" +
    H + "*,?" + H + "*" + ci("Box") + H + "*\\d{1,6}";

  const UNIT_WORDS = [
    "Apartment", "Apt", "Suite", "Ste", "Unit", "Room", "Rm", "Floor", "Flat", "Fl", "Building", "Bldg", "Lot", "Spc",
    "Space", "Dept", "Office", "Ofc", "Trailer", "Trlr", "Hangar", "Hngr", "Pier", "Slip", "Stop", "Key",
    "Penthouse", "Ph", "Basement", "Bsmt",
  ].map(ci).join("|");
  const UNIT =
    "(?:" + SEP + "(?:(?:" + UNIT_WORDS + ")(?![A-Za-z])\\.?" + H + "*#?" + H + "*[A-Za-z0-9-]{1,8}(?![A-Za-z0-9])" +
    "|#" + H + "*[A-Za-z0-9-]{1,8}(?![A-Za-z0-9])" +
    "|\\d{1,3}(?:st|nd|rd|th)" + H + "+" + ci("Floor") + "))";

  // Lines that may precede the street: "c/o Janet Jones", "Attn: Accounting", "URB Las Gladiolas"
  const CARE =
    "(?:(?:" + [ci("c/o"), ci("care") + H + "+" + ci("of"), ci("attn") + "\\.?:?", ci("attention") + ":?"].join("|") + ")" +
    H + "*[^\\n,]{2,60}?" + CNL + "|" + ci("urb") + "(?:" + ci("anization") + ")?\\.?" + H + "+[^\\n,]{2,40}?" + CNL + ")";

  // City / state / postal code after the street. More specific (postal-code-required) forms come first.
  const TAIL =
    "(?:" +
    "(?:" + CNL + CITY_UP + "(?:" + CNL + CITY_UP + ")?|" + H + "+" + CITY_UP + ")" + SEP + POST_UK + COUNTRY_OPT + // UK
    "|(?:" + CNL + "|" + H + "+)" + CITY_UP + SEP + PROV_CA + SEP + POST_CA + COUNTRY_OPT + // Canada
    "|(?:" + CNL + "|" + H + "+)" + CITY_UP + SEP + STATE_AU + SEP + POST_AU + COUNTRY_OPT + // Australia
    "|" + CNL + POST_EU + H + "+" + CITY_UP + PROVINCE_OPT + COUNTRY_OPT + // postal code before town
    "|" + H + "+" + CITY + SEP + STATE + SEP + ZIP + "(?:" + SEP + COUNTRY_US + "(?![A-Za-z]))?" + // US, ZIP anchors a comma-less form
    "|" + CNL + CITY + SEP + STATE + "(?:" + SEP + ZIP + ")?(?:" + SEP + COUNTRY_US + "(?![A-Za-z]))?" + // US
    "|" + CNL + CITY_UP + "(?:" + SEP + CITY_UP + ")?" + SEP + POST_6 + COUNTRY_OPT + // India / Singapore / China
    "|" + CNL + CITY_UP + "(?:" + SEP + CITY_UP + ")?" + SEP + POST_IE + COUNTRY_OPT + // Ireland
    "|" + CNL + CITY_UP + SEP + POST_AU + COUNTRY_OPT + // New Zealand style (town + 4 digits)
    "|" + CNL + CITY_UP + SEP + PROV_CA + // Canada, no postal code
    ")";

  // e.g. "Near Central Park", "Head Office", "Branch Office"
  const EXTRA_LINE = "[A-Z\\u00C0-\\u00DE][^\\n,]{1,38}";
  const MIL_LINE1 =
    "(?:(?:PSC|CMR|" + ci("Unit") + ")" + H + "+\\d{1,5}(?:" + H + "*,?" + H + "*" + ci("Box") + H + "+\\d{1,5})?" +
    "|" + ci("Box") + H + "+\\d{1,5}" +
    "|(?:USS|USNS|USCGC)" + H + "+" + WORD + "(?:" + H + WORD + "){0,2}(?:" + H + "*\\([^)\\n]{2,20}\\))?)";
  const MIL = "(?<![\\w#])" + MIL_LINE1 + CNL + "(?:APO|FPO|DPO)" + SEP + "(?:AA|AE|AP)(?![A-Za-z])(?:" + SEP + ZIP + ")?";

  const STREET_WORDS = [
    "rue", "avenue", "av", "boulevard", "bd", "boul", "promenade", "place", "chemin", "all\u00E9e", "allee", "impasse", "quai",
    "cours", "route", "via", "viale", "corso", "piazza", "calle", "plaza", "paseo", "avenida", "camino",
    "strasse", "stra\u00DFe", "weg", "platz", "gasse", "laan", "straat", "gatan", "gate", "gata", "veien", "vegen", "v\u00E4gen", "plass", "torg", "vej", "gade",
  ].map(ci).join("|");
  const STREET_PART = "(?:[A-Z\\u00C0-\\u00DE]|(?:" + STREET_WORDS + ")(?![A-Za-z]))[^\\n,]{1,49}?";

  // Street not recognised by suffix (or written the international way), but ending in a postal code.
  const NAME = "(?:(?:ul|al|pl|os)\\.?" + H + "+)?" + UPW + "(?:" + H + "+(?:" + UPW + "|(?:" + CONN + "|" + STREET_WORDS + ")(?![A-Za-z]))){0,3}";
  const GENERIC_TAIL =
    "(?:" + CITY + SEP + STATE + SEP + ZIP +
    "|" + CITY_UP + "(?:" + CNL + CITY_UP + ")?" + SEP + POST_UK +
    "|" + CITY_UP + SEP + PROV_CA + SEP + POST_CA +
    "|" + CITY_UP + SEP + STATE_AU + SEP + POST_AU +
    "|" + POST_EU + H + "+" + CITY_UP + PROVINCE_OPT +
    "|" + CITY_UP + "(?:" + CNL + CITY_UP + "){0,2}" + SEP + POST_JP +
    "|" + CITY_UP + "(?:" + SEP + CITY_UP + ")?" + SEP + POST_6 +
    "|" + CITY_UP + "(?:" + SEP + CITY_UP + ")?" + SEP + POST_IE +
    "|" + CITY_UP + SEP + POST_AU + ")" + COUNTRY_OPT;

  const ADDR_RES = [
    new RegExp("(?<![\\w#]|\\d[,.])(?:" + CARE + ")?" + STREET + UNIT + "?(?:(?:" + CNL + EXTRA_LINE + ")?" + TAIL + ")?", "g"),
    new RegExp("(?:" + CARE + ")?(?:" + PO + "|" + PMB + ")" + TAIL + "?", "g"),
    new RegExp("(?:" + CARE + ")?" + RURAL + TAIL + "?", "g"),
    new RegExp(MIL, "g"),
    // 100 Broadway, New York, NY 10005 | 12 rue de la Paix, 75002 Paris | 2701, promenade Riverside, Ottawa ON K1A 0B1
    new RegExp("(?<![\\w#]|\\d[,.])" + NUM + ",?" + H + "+" + STREET_PART + CNL + GENERIC_TAIL, "g"),
    // Street name before number, postal code before town: Hilpertstr. 31, DE-64296 Darmstadt
    new RegExp("(?<![\\w#]|\\d[,.])" + NAME + ",?" + H + "+\\d{1,5}[A-Za-z]?(?:[-/]\\d{1,4})?" + CNL + POST_EU + H + "+" + CITY_UP + COUNTRY_OPT, "g"),
  ];


  // ---- Japan (kanji): 〒100-0001 東京都千代田区千代田1-1, 大阪市北区梅田3-1-3, 千代田区千代田1丁目1番1号
  const CJK = "\\u3400-\\u4DBF\\u4E00-\\u9FFF\\u3005";
  const KATA = "\\u30A1-\\u30FF";
  const JP_PREF = "(?:北海道|東京都|京都府|大阪府|[" + CJK + "]{2,3}県)";
  const JP_CH = "(?:(?![在位于是的和与及请到从向至]|住(?![吉之]))[" + CJK + KATA + "])";
  const JP_LOC = "(?:さいたま|つくば|" + JP_CH + "{1,6}?)(?:市|区|町|村|郡)";
  const JP_FILL = JP_CH + "{0,8}?";
  const JP_N = "[\\d一二三四五六七八九十]{1,4}";
  const JP_UNIT = "(?:丁目|番地|番|号|条|-(?=\\d)|ー(?=\\d)|の(?=\\d))";
  const JP_NUMS = JP_N + JP_UNIT + "?(?:[東西南北]?" + JP_N + JP_UNIT + "?){0,4}";
  const JP_NUMS_STRICT = JP_N + "(?:丁目|番地|番|号)" + "(?:[東西南北]?" + JP_N + JP_UNIT + "?){0,4}";
  const JP_BLDG =
    "(?:[ ]?(?:[" + CJK + KATA + "A-Za-z0-9]{1,16}?(?:ビル|マンション|ハイツ|コーポ|タワー|ヒルズ|レジデンス|荘|館|棟|センター|プラザ)" +
    "(?:[ ]?\\d{1,3}(?:階|F|号室))?|\\d{1,3}(?:階|F|号室)))?";
  const JP_POST = "〒[ ]?\\d{3}-?\\d{4}";
  const JP_COUNTRY = "(?:[ \\n,]*日本(?![A-Za-z]))?";

  // ---- Korea: 서울특별시 강남구 테헤란로 152
  const HAN = "\\uAC00-\\uD7A3";
  const KR_PROV =
    "(?:서울특별시|서울시|서울|부산광역시|대구광역시|인천광역시|광주광역시|대전광역시|울산광역시|세종특별자치시|경기도|강원특별자치도|강원도|" +
    "충청북도|충청남도|전북특별자치도|전라북도|전라남도|경상북도|경상남도|제주특별자치도|제주도)";
  const KR_STREET = "[" + HAN + "\\d]{1,12}(?:대로|로|길)[ ]?\\d{1,4}(?:-\\d{1,4})?";
  const KR_BLDG = "(?:[ ,]*[" + HAN + "A-Za-z\\d ]{1,16}?(?:빌딩|타워|아파트|센터|동|호|층)(?:[ ]?\\d{1,4}(?:호|층))?)?";

  // ---- China / Taiwan / Hong Kong: 北京市朝阳区建国路88号, 台北市信義區信義路五段7號
  const CN_CH = "(?:(?![在住位于是的和与及请到从向至])[\\u4E00-\\u9FFF])";
  const CN =
    "(?:\\d{6}[ ]?)?(?:" + CN_CH + "{2,3}(?:省|自治区|特别行政区))?(?:" + CN_CH + "{2,4}市)?(?:" + CN_CH + "{1,5}(?:区|區|县|縣|旗))?" +
    CN_CH + "{1,8}(?:大道|路|街|道|巷|弄|胡同)(?:[一二三四五六七八九十\\d]{1,3}段)?\\d{1,5}(?:-\\d{1,4})?(?:号|號)" +
    "(?:" + CN_CH + "{0,12}?\\d{0,4}(?:楼|樓|室|层|層|栋|座|单元|大厦|大楼)(?:\\d{1,4}(?:楼|樓|室|层|層))?)?";

  // ---- Brazil: Av. Paulista, 1578 - Bela Vista, São Paulo - SP, 01310-200
  const BR =
    "(?<![\\w#])(?:Rua|Av\\.?|Avenida|Alameda|Travessa|Estrada|Rodovia|Pra\\u00E7a|Largo)" + H + "+[^\\n,\\d]{2,40}?,?" + H + "*(?:n[\\u00BA\\u00B0o]\\.?" + H + "*)?" +
    "\\d{1,6}[^]{0,90}?(?<!\\d)\\d{5}-\\d{3}(?!\\d)(?:" + CNL + "(?:Brasil|Brazil)(?![A-Za-z]))?";

  const CJK_START = ADDR_RES.length; // regexes from here on only need to look near the cursor
  ADDR_RES.push(
    new RegExp(JP_POST + "[ \\n,]*(?:" + JP_PREF + ")?(?:" + JP_LOC + "){1,3}(?:" + JP_FILL + JP_NUMS + JP_BLDG + ")?" + JP_COUNTRY, "g"),
    new RegExp(JP_PREF + "(?:" + JP_LOC + "){1,3}" + JP_FILL + JP_NUMS + JP_BLDG + JP_COUNTRY, "g"),
    new RegExp("(?:" + JP_LOC + "){2,3}" + JP_FILL + JP_NUMS + JP_BLDG + JP_COUNTRY, "g"),
    new RegExp(JP_LOC + JP_FILL + JP_NUMS_STRICT + JP_BLDG + JP_COUNTRY, "g"),
    new RegExp("(?:\\(?\\d{5}\\)?[ ]?)?" + KR_PROV + "[ ]?(?:[" + HAN + "]{1,5}(?:시|군|구)[ ]?){1,2}" + KR_STREET + KR_BLDG, "g"),
    new RegExp("[" + HAN + "]{1,5}(?:시|군|구)[ ]" + KR_STREET, "g"),
    new RegExp(CN, "g"),
    new RegExp(BR, "g")
  );

  function tidyAddress(s) {
    if (/[\u3000-\u9FFF\uAC00-\uD7A3\uFF00-\uFFEF]/.test(s)) {
      return s.replace(/[ \t\u00A0]*\n[ \t\u00A0]*/g, " ").replace(/[ \t\u00A0]+/g, " ").trim();
    }
    return s
      .replace(/,[ \t\u00A0]*\n[ \t\u00A0]*/g, ", ")
      .replace(/[ \t\u00A0]*\n[ \t\u00A0]*/g, ", ")
      .replace(/[ \t\u00A0]+/g, " ")
      .replace(/\s+,/g, ",")
      .trim();
  }

  // ---------------------------------------------------------- COORDINATES
  // Decimal degrees, degrees-minutes-seconds, degrees-decimal-minutes, hemisphere letters or signs,
  // "lat / lng" labels, and simple UTM. Latitude must be within 90 and longitude within 180.
  const DEGSYM = "[\\u00B0\\u00BA\\u02DA]";
  const MINSYM = "['\\u2032\\u2019]";
  const SECSYM = "(?:[\"\\u2033\\u201D]|''|\\u2032\\u2032|\\u2019\\u2019)";
  const MM = "[0-5]?\\d(?:\\.\\d+)?";
  const DMS_TAIL = "(?:" + H + "?" + MM + MINSYM + "(?:" + H + "?" + MM + SECSYM + ")?)?";
  // degrees written with a degree sign, optionally followed by minutes / seconds
  const angSym = (n) => "(\\d{1," + n + "}(?:\\.\\d+)?)" + DEGSYM + DMS_TAIL;
  // ...or a decimal number with a fractional part
  const angReq = (n) => "(?:(\\d{1," + n + "}(?:\\.\\d+)?)" + DEGSYM + DMS_TAIL + "|(\\d{1," + n + "}\\.\\d+))";
  const CSEP = "(?:" + H + "*[,;/]" + H + "*|" + H + "+)";
  const CEND = "(?!\\d)(?!\\.\\d)";
  const okAng = (m) => +(m[1] || m[2]) <= 90 && +(m[3] || m[4]) <= 180;
  const okSym = (m) => +m[1] <= 90 && +m[2] <= 180;
  const COORD_RES = [
    // hemisphere letter after each value: 40.7128° N, 74.0060° W | 40°42'46"N 74°00'22"W
    { re: new RegExp("(?<![\\d.])" + angReq(2) + H + "?[NS]" + CSEP + angReq(3) + H + "?[EW](?![A-Za-z])", "g"), ok: okAng },
    // hemisphere letter before each value: N 40.7128 W 74.0060 | N40°42.767' W74°00.360'
    { re: new RegExp("(?<![A-Za-z\\d])[NS]" + H + "?" + angReq(2) + CSEP + "[EW]" + H + "?" + angReq(3) + CEND, "g"), ok: okAng },
    // signed, with degree signs: 40.7128°, -74.0060° | 40°42'46", -74°0'22"
    { re: new RegExp("(?<![\\d.])[-+]?" + angSym(2) + CSEP + "[-+]?" + angSym(3) + CEND, "g"), ok: okSym },
    // labelled: lat: 40.7128, lng: -74.0060 | Latitude = 51.5074 Longitude = -0.1278
    { re: new RegExp("(?<![A-Za-z])(?:latitude|lat)" + H + "*[:=]?" + H + "*[-+]?(\\d{1,2}(?:\\.\\d+)?)(?:" + H + "*[,;&/|]" + H + "*|" + H + "+)(?:longitude|long|lng|lon)" + H + "*[:=]?" + H + "*[-+]?(\\d{1,3}(?:\\.\\d+)?)" + CEND, "gi"), ok: okSym },
    // plain decimal pair, at least 4 decimals each: 40.7128, -74.0060
    { re: new RegExp("(?<![\\w.])[-+]?(\\d{1,2}\\.\\d{4,})" + CSEP + "[-+]?(\\d{1,3}\\.\\d{4,})" + CEND, "g"), ok: okSym },
    // UTM: 18T 585628 4511322
    { re: /(?<![\w.])\d{1,2}[C-HJ-NP-X][ ]\d{6}(?:\.\d+)?(?:[ ]?m?E)?[ ,]+\d{7}(?:\.\d+)?(?:[ ]?m?N)?(?![\w.])/g, ok: (m) => { const z = parseInt(m[0], 10); return z >= 1 && z <= 60; } },
  ];

  // ----------------------------------------------------------- IP ADDRESSES
  const OCT = "(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)";
  const H4 = "[0-9a-fA-F]{1,4}";
  const IPV4 = "(?<![\\d.])" + OCT + "(?:\\." + OCT + "){3}(?:/(?:3[0-2]|[12]?\\d))?(?![\\d])(?!\\.\\d)";
  const IPV6 =
    "(?<![\\w:.])(?:(?:" + H4 + ":){7}" + H4 + "|(?:" + H4 + ":){1,7}:|(?:" + H4 + ":){1,6}:" + H4 +
    "|(?:" + H4 + ":){1,5}(?::" + H4 + "){1,2}|(?:" + H4 + ":){1,4}(?::" + H4 + "){1,3}|(?:" + H4 + ":){1,3}(?::" + H4 + "){1,4}" +
    "|(?:" + H4 + ":){1,2}(?::" + H4 + "){1,5}|" + H4 + ":(?::" + H4 + "){1,6}|:(?:(?::" + H4 + "){1,7}|:))(?:/(?:12[0-8]|1[01]\\d|[1-9]?\\d))?(?![\\w:])";
  const IP_RES = [new RegExp(IPV4, "g"), new RegExp(IPV6, "g")];

  // --------------------------------------------------------------- SEARCH
  const ORDER = ["email", "phone", "address", "coordinates", "ip"];

  function collect(text, kind, offset) {
    const out = [];
    if (kind === "email") {
      for (const m of text.matchAll(EMAIL_RE)) out.push({ kind, start: m.index, end: m.index + m[0].length, value: m[0] });
      for (const m of text.matchAll(EMAIL_OBF_RE)) out.push({ kind, start: m.index, end: m.index + m[0].length, value: deobfuscate(m[0]) });
    } else if (kind === "phone") {
      for (const p of PHONES) {
        for (const m of text.matchAll(p.re)) {
          const v = m[0].replace(/[ \t\u00A0]+$/, "");
          if (phoneOk(p, v)) out.push({ kind, start: m.index, end: m.index + v.length, value: v });
        }
      }
    } else if (kind === "address") {
      ADDR_RES.forEach((re, i) => {
        let src = text, base = 0;
        if (i >= CJK_START && offset != null) { // CJK addresses are short: scan only around the cursor
          base = Math.max(0, offset - 160);
          src = text.slice(base, offset + 160);
        }
        for (const m of src.matchAll(re)) {
          const v = tidyAddress(m[0]);
          if (v.length >= 6 && v.length <= 220) out.push({ kind, start: m.index + base, end: m.index + base + m[0].length, value: v });
        }
      });
    } else if (kind === "ip") {
      for (const re of IP_RES) {
        for (const m of text.matchAll(re)) out.push({ kind, start: m.index, end: m.index + m[0].length, value: m[0] });
      }
    } else if (kind === "coordinates") {
      for (const c of COORD_RES) {
        for (const m of text.matchAll(c.re)) {
          if (c.ok(m)) out.push({ kind, start: m.index, end: m.index + m[0].length, value: m[0].replace(/[ \t\u00A0]+/g, " ").trim() });
        }
      }
    }
    return out;
  }

  /** The match that contains `offset` (cursor position), preferring email > phone > address. */
  function findAtOffset(text, offset, kinds) {
    text = fold(text);
    for (const kind of kinds || ORDER) {
      let best = null;
      for (const c of collect(text, kind, offset)) {
        if (offset >= c.start && offset <= c.end && (!best || c.end - c.start > best.end - best.start)) best = c;
      }
      if (best) return best;
    }
    return null;
  }

  /** First match anywhere in `text`. */
  function findFirst(text, kinds) {
    text = fold(text);
    for (const kind of kinds || ORDER) {
      const all = collect(text, kind).sort((a, b) => a.start - b.start || b.end - a.end);
      if (all.length) return all[0];
    }
    return null;
  }

  return { findAtOffset, findFirst, tidyAddress };
});
