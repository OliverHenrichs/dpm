// Compares `npm audit --json` (path in argv, default audit.json) against the
// advisories we have reviewed and accepted. Any advisory not listed here fails
// the check, whatever its severity; an accepted one that no longer appears is
// reported so its entry can be removed. Each entry says why it is accepted.
//
// Every acceptance expires: past `until` (a UTC date) the advisory fails the
// check again, so it is re-reviewed rather than accepted indefinitely. Check
// whether a fix has shipped; if not, set a new date. Within WARN_DAYS of the
// date the check passes with a warning.
const fs = require("fs");

const ACCEPTED = {
  // All four are extended to 2027-01-15 to cover the Expo SDK 58 upgrade, which
  // should clear decode-uri-component (expo-router 58 drops query-string) and
  // most of glob/minimatch. Remove each entry the upgrade clears.
  // expo-router -> query-string@7 -> decode-uri-component@0.2. The fixes
  // (0.4.3, 0.5.1) are ESM-only and cannot be forced under a CJS parent; waits
  // for expo-router upstream. Both are slow-decoding DoS on crafted URLs, at
  // worst a hang of the app on the phone that opens such a link.
  "GHSA-vcc3-ghjq-m6fr": { name: "decode-uri-component", until: "2027-01-15" },
  "GHSA-qr28-fpjm-wq7f": { name: "decode-uri-component", until: "2027-01-15" },
  // @expo/config, @expo/config-plugins, @expo/fingerprint, @expo/metro-config,
  // @jest/reporters, test-exclude -> glob@10/13. Dev and build tooling only,
  // never in the app bundle; none of them pass an AbortSignal, which is what
  // the bypass needs. The fix is glob 14, a major the Expo packages don't allow.
  "GHSA-3g3m-2fjr-6pw4": { name: "glob", until: "2027-01-15" },
  // Same parents and reasoning as above: glob@7/10/13 need glob 14, a major
  // these tools don't allow. Both are patterns/ignore options we never feed
  // untrusted input. Reviewed 2026-12-07.
  "GHSA-qxr8-q827-836c": { name: "glob", until: "2027-01-15" },
  // eslint, glob, @expo/fingerprint, test-exclude -> minimatch@3/9/10. Dev and
  // build tooling only, matching our own patterns, never in the app bundle.
  // The fix is minimatch 11, a major none of these parents allow.
  "GHSA-g3hv-75wg-m249": { name: "minimatch", until: "2027-01-15" },
  // minimatch.escape() output mismatch; same parents, fix is minimatch 11.0.8+
  // (a major). We never use escape(). Reviewed 2026-12-07.
  "GHSA-c859-jr93-m5j4": { name: "minimatch", until: "2027-01-15" },
  // react-native-svg -> css-select@5 -> css-what@6. Only reached by react-native-svg's
  // SvgXml/SvgCss/SvgUri CSS parsing, which the app never calls (it draws SVG
  // from components only, no untrusted selectors). The fix is css-what 8.1, a
  // major that is ESM-only and that css-select 5 does not allow, so an override
  // risks breaking the bundle. Reviewed 2026-12-14.
  "GHSA-4x64-245j-54h4": { name: "css-what", until: "2027-01-15" },
  "GHSA-2xp8-p559-r942": { name: "css-what", until: "2027-01-15" },
  "GHSA-9j36-46c5-8qff": { name: "css-what", until: "2027-01-15" },
  // react-native-svg -> css-select@5 -> domutils@3. Same path as css-what above:
  // only SvgXml/SvgCss/SvgUri parse markup, and the app never calls them, so no
  // untrusted document reaches domutils. All six are CPU or stack exhaustion on
  // deeply nested or wide documents. The fix is domutils 4.1, a major that is
  // ESM-only and that css-select 5 does not allow. Reviewed 2026-12-27.
  "GHSA-42h4-gpjh-8xhf": { name: "domutils", until: "2027-01-15" },
  "GHSA-qx47-vpjg-465w": { name: "domutils", until: "2027-01-15" },
  "GHSA-f3vc-4w2g-4762": { name: "domutils", until: "2027-01-15" },
  "GHSA-5pwf-qwq7-cwxj": { name: "domutils", until: "2027-01-15" },
  "GHSA-pvqx-4ghw-x6gp": { name: "domutils", until: "2027-01-15" },
  "GHSA-67qx-9g9r-35qr": { name: "domutils", until: "2027-01-15" },
  // jest-expo -> jest-environment-jsdom@29 -> jsdom@20 -> parse5@7. Test tooling
  // only, never in the app bundle; it parses our own test markup. The fix is
  // parse5 8.1.1, a major that is ESM-only and that jsdom 20 does not allow.
  // Reviewed 2026-12-27.
  "GHSA-wp8c-jm64-5g84": { name: "parse5", until: "2027-01-15" },
};

const WARN_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

const audit = JSON.parse(
  fs.readFileSync(process.argv[2] || "audit.json", "utf8"),
);

const found = new Map();
for (const vuln of Object.values(audit.vulnerabilities || {})) {
  for (const via of vuln.via) {
    if (typeof via === "string") continue;
    const id = via.url.split("/").pop();
    found.set(id, `${via.name} (${via.severity}) ${via.title}`);
  }
}

const now = Date.now();
const daysLeft = (id) =>
  Math.ceil((Date.parse(`${ACCEPTED[id].until}T23:59:59Z`) - now) / DAY_MS);

const unexpected = [...found].filter(([id]) => !(id in ACCEPTED));
const expired = [...found].filter(
  ([id]) => id in ACCEPTED && !(daysLeft(id) > 0),
);
const expiring = [...found].filter(
  ([id]) => id in ACCEPTED && daysLeft(id) > 0 && daysLeft(id) <= WARN_DAYS,
);
const resolved = Object.keys(ACCEPTED).filter((id) => !found.has(id));

console.log("npm audit counts:", audit.metadata.vulnerabilities);
for (const id of resolved) {
  console.log(
    `::warning::${id} (${ACCEPTED[id].name}) no longer reported; remove it from scripts/check-audit.js`,
  );
}
for (const [id] of expiring) {
  console.log(
    `::warning::Acceptance of ${id} (${ACCEPTED[id].name}) expires on ${ACCEPTED[id].until}; re-review it`,
  );
}
let failed = false;
if (expired.length > 0) {
  console.error("Accepted advisories whose review date has passed:");
  for (const [id, desc] of expired) {
    console.error(`  ${id}: ${desc} (accepted until ${ACCEPTED[id].until})`);
  }
  console.error(
    "Re-review them: fix them if a patched release exists, otherwise set a new `until` in scripts/check-audit.js.",
  );
  failed = true;
}
if (unexpected.length > 0) {
  console.error(
    "npm audit reports advisories that are not in the accepted list:",
  );
  for (const [id, desc] of unexpected) console.error(`  ${id}: ${desc}`);
  console.error(
    "Fix them (an override in package.json), or review and add them to ACCEPTED in scripts/check-audit.js with the reason.",
  );
  failed = true;
}
if (failed) process.exit(1);
console.log(`All ${found.size} reported advisories are accepted.`);
