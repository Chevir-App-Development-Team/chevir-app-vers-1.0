"""
Etibarsız ZIP-in oxunması (hər yükləmə etibarsız girişdir): heç nə diskə açılmır, heç nə işə salınmır.

- Adlar: yalnız consent.json və clips/<tapşırıq>_t<yazı>.json | .webm | .mp4 (src/qeyd/main.js-in yazdığı); "..",
  mütləq yol, "\\", sürücü hərfi, idarə simvolu olan ad bütün ZIP-i rədd edir, təkrar ad da.
- Ölçü: girişlərin sayı, JSON girişinin açılmış ölçüsü (başlıqdakı ölçü əvvəlcədən, sonra oxunanda da sayılır:
  başlıq yalan desə də həddən artıq açılmır), şifrələnmiş və STORE / DEFLATE-dən başqa sıxılma rədd olunur.
- Videolar oxunmur: yalnız adı və ölçüsü.
"""
import re
import zipfile
import zlib

MAX_ZIP_BYTES = 2 << 30          # əldən verilən ZIP-də video da ola bilər (UPLOAD.md §5: bütöv keçid ≈ 0.6 GB)
MAX_ENTRIES = 2000               # /qeyd/-in 232 tapşırığı × bir neçə yazı, videoları ilə
MAX_JSON_BYTES = 32 << 20        # 45 s × 60 kadr/s × ~4.8 KB ≈ 13 MB; iki qatı ehtiyat
MAX_CONSENT_BYTES = 256 << 10
ENTRY = re.compile(r'^clips/([a-z0-9_]{1,16})_t([1-9][0-9]{0,3})\.(json|webm|mp4)$')


class UnsafeZip(ValueError):
    """ZIP özü qəbul olunmur (ad, ölçü, quruluş): bütün yazıları "zip" səbəbi ilə rədd olunur."""


def _bad_name(name: str) -> bool:
    if not name or len(name) > 200 or name.startswith('/') or '\\' in name or ':' in name:
        return True
    if any(ord(ch) < 32 or ord(ch) == 127 for ch in name):
        return True
    return any(part in ('', '.', '..') for part in name.rstrip('/').split('/'))


def _read_capped(zf: zipfile.ZipFile, info: zipfile.ZipInfo, limit: int) -> bytes:
    if info.file_size > limit:
        raise UnsafeZip(f'{info.filename}: açılmış ölçü {info.file_size} > {limit}')
    out = bytearray()
    with zf.open(info) as f:
        while True:
            chunk = f.read(1 << 20)
            if not chunk:
                break
            out += chunk
            if len(out) > limit:
                raise UnsafeZip(f'{info.filename}: açılmış ölçü həddi keçir ({limit})')
    return bytes(out)


class ClipZip:
    """Bir ZIP: consent.json-un baytları, kliplərin JSON baytları (generator), videoların adları."""

    def __init__(self, path):
        self.path = path
        if path.stat().st_size > MAX_ZIP_BYTES:
            raise UnsafeZip(f'ZIP çox böyükdür ({path.stat().st_size} bayt)')
        try:
            self.zf = zipfile.ZipFile(path)
            infos = self.zf.infolist()
        except (zipfile.BadZipFile, zipfile.LargeZipFile, OSError, EOFError, ValueError, NotImplementedError) as e:
            raise UnsafeZip(f'ZIP oxunmadı: {type(e).__name__}') from None
        if len(infos) > MAX_ENTRIES:
            self.close()
            raise UnsafeZip(f'{len(infos)} giriş > {MAX_ENTRIES}')
        seen = set()
        self.consent = None
        self.clips, self.videos = {}, {}
        try:
            for info in infos:
                name = info.filename
                if _bad_name(name):
                    raise UnsafeZip(f'təhlükəli ad: {name!r}')
                if name in seen:
                    raise UnsafeZip(f'təkrar ad: {name}')
                seen.add(name)
                if info.flag_bits & 0x1:
                    raise UnsafeZip(f'{name}: şifrələnib')
                if info.compress_type not in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED):
                    raise UnsafeZip(f'{name}: sıxılma üsulu {info.compress_type}')
                if name == 'clips/':
                    continue
                if name == 'consent.json':
                    if info.file_size > MAX_CONSENT_BYTES:
                        raise UnsafeZip(f'{name}: açılmış ölçü {info.file_size} > {MAX_CONSENT_BYTES}')
                    self.consent = info
                    continue
                m = ENTRY.match(name)
                if not m:
                    raise UnsafeZip(f'gözlənilməyən fayl: {name}')
                if m.group(3) == 'json' and info.file_size > MAX_JSON_BYTES:
                    raise UnsafeZip(f'{name}: açılmış ölçü {info.file_size} > {MAX_JSON_BYTES}')
                stem = f'{m.group(1)}_t{m.group(2)}'
                (self.clips if m.group(3) == 'json' else self.videos)[stem] = info
        except UnsafeZip:
            self.close()
            raise

    def consent_bytes(self):
        if self.consent is None:
            return None
        return self._read(self.consent, MAX_CONSENT_BYTES)

    def clip_bytes(self, stem):
        return self._read(self.clips[stem], MAX_JSON_BYTES)

    def _read(self, info, limit):
        try:
            return _read_capped(self.zf, info, limit)
        except UnsafeZip:
            raise
        except (zipfile.BadZipFile, OSError, EOFError, zlib.error, ValueError, NotImplementedError, RuntimeError) as e:
            raise UnsafeZip(f'{info.filename}: oxunmadı ({type(e).__name__})') from None

    def close(self):
        if getattr(self, 'zf', None) is not None:
            self.zf.close()
            self.zf = None

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.close()
