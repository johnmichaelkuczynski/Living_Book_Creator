import { readFileSync, writeFileSync } from "node:fs";

// Portable generated lockfile metadata; dependency versions and integrity hashes stay unchanged.
const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
let updated = 0;
function normalize(value) {
  if (typeof value === "string" && /^https?:\/\//.test(value)) {
    const url = new URL(value);
    if (url.hostname === "package-firewall.replit.local" || url.hostname.endsWith("replit.internal")) {
      updated++;
      return `https://registry.npmjs.org${url.pathname.replace(/^\/npm(?=\/)/, "")}${url.search}`;
    }
  }
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalize(item)]));
  return value;
}
writeFileSync("package-lock.json", JSON.stringify(normalize(lock), null, 2) + "\n");
console.log(`Normalized ${updated} registry URLs without changing package versions or integrity hashes.`);
