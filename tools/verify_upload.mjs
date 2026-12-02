/**
 * Yükləmə servisinin sınağı (server/, docs/UPLOAD.md): razılıq, imzalı URL ilə yükləmə, hədlər, rəylər, silmə.
 * Yaddaş bazası və yerli saxta bucket ilə işləyir, ona görə server/-in öz asılılıqları (Firestore, Storage) lazım
 * deyil: CI-də kökdəki `npm ci` kifayətdir. Eyni sınaqları Firestore emulyatorunda işlətmək: docs/UPLOAD.md §9.
 */
import { spawnSync } from 'node:child_process';

const env = { ...process.env };
delete env.FIRESTORE_EMULATOR_HOST;
const r = spawnSync(process.execPath, ['--test', '--test-reporter=spec', 'server/test/api.test.js'], { env, encoding: 'utf8' });
const out = `${r.stdout}${r.stderr}`;
for (const line of out.split('\n')) {
  const m = /^\s*([✔✖])\s(.+?)(?: \([\d.]+ms\))?$/.exec(line);
  if (m) console.log(`${m[1] === '✔' ? '✓' : '✗'} ${m[2]}`);
}
if (r.status !== 0) {
  console.log(out);
  process.exit(1);
}
