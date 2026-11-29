#!/usr/bin/env node
import { readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([a-zA-Z]):/, "$1:");
const AZ_DIR = join(ROOT, "src", "i18n", "az");
const EN_DIR = join(ROOT, "src", "i18n", "en");
const OUT_FILE = join(ROOT, "i18n-ru-source.json");

function flatten(value, prefix, out) {
  if (value === null || typeof value !== "object") {
    out[prefix] = value;
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => flatten(item, `${prefix}.${index}`, out));
    return;
  }
  for (const [key, val] of Object.entries(value)) {
    flatten(val, prefix ? `${prefix}.${key}` : key, out);
  }
}

function flattenFile(path) {
  const data = JSON.parse(readFileSync(path, "utf8"));
  const out = {};
  for (const [key, val] of Object.entries(data)) {
    flatten(val, key, out);
  }
  return out;
}

const fileNames = readdirSync(AZ_DIR).filter((name) => name.endsWith(".json"));

const result = {};
let totalKeys = 0;
let azOnly = 0;
let enOnly = 0;

for (const fileName of fileNames) {
  const azPath = join(AZ_DIR, fileName);
  const enPath = join(EN_DIR, fileName);

  const azFlat = flattenFile(azPath);
  const enFlat = statSync(enPath, { throwIfNoEntry: false }) ? flattenFile(enPath) : {};

  const keys = new Set([...Object.keys(azFlat), ...Object.keys(enFlat)]);
  const fileEntries = {};

  for (const key of keys) {
    const az = Object.prototype.hasOwnProperty.call(azFlat, key) ? azFlat[key] : "";
    const en = Object.prototype.hasOwnProperty.call(enFlat, key) ? enFlat[key] : "";

    if (az === "" && en !== "") enOnly++;
    if (en === "" && az !== "") azOnly++;

    fileEntries[key] = { az, en };
    totalKeys++;
  }

  result[fileName] = fileEntries;
}

writeFileSync(OUT_FILE, JSON.stringify(result, null, 2) + "\n", "utf8");

const sizeKb = (statSync(OUT_FILE).size / 1024).toFixed(1);

console.log(`files: ${fileNames.length}`);
console.log(`keys: ${totalKeys}`);
console.log(`size: ${sizeKb} KB`);
console.log(`az-only (missing en): ${azOnly}`);
console.log(`en-only (missing az): ${enOnly}`);
