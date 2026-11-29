#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([a-zA-Z]):/, "$1:");
const AZ_DIR = join(ROOT, "src", "i18n", "az");
const RU_DIR = join(ROOT, "src", "i18n", "ru");
const SRC_FILE = join(ROOT, "i18n-ru.json");

const source = JSON.parse(readFileSync(SRC_FILE, "utf8"));
const fileNames = Object.keys(source);

let totalKeys = 0;
const missingInRu = [];
const extraInRu = [];

for (const fileName of fileNames) {
  const az = JSON.parse(readFileSync(join(AZ_DIR, fileName), "utf8"));
  const ru = source[fileName];
  const azKeys = Object.keys(az);
  const ruKeys = new Set(Object.keys(ru));

  const ordered = {};
  for (const key of azKeys) {
    if (!ruKeys.has(key)) {
      missingInRu.push(`${fileName}: ${key}`);
      continue;
    }
    ordered[key] = ru[key];
    ruKeys.delete(key);
    totalKeys++;
  }
  for (const key of ruKeys) {
    extraInRu.push(`${fileName}: ${key}`);
  }

  if (missingInRu.length === 0 && extraInRu.length === 0) {
    writeFileSync(join(RU_DIR, fileName), JSON.stringify(ordered, null, 2) + "\n", "utf8");
  }
}

if (missingInRu.length > 0 || extraInRu.length > 0) {
  console.error(`missing in RU (${missingInRu.length}):`);
  missingInRu.forEach((k) => console.error(`  ${k}`));
  console.error(`extra in RU (${extraInRu.length}):`);
  extraInRu.forEach((k) => console.error(`  ${k}`));
  process.exit(1);
}

console.log(`files: ${fileNames.length}`);
console.log(`keys: ${totalKeys}`);
console.log("parity: OK (0 missing, 0 extra)");
