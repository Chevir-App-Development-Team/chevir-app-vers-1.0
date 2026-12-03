"""
Qəbulun (sessiya 22, docs/UPLOAD.md §4.3) ortaq hissəsi: qovluqlar, tapşırıq siyahısı, ciddi JSON, iştirakçı id-ləri.

Yerli qovluqlar (git-də yox; kök CHEVIR_DATA və ya D:/chevir):
  contrib/clips/<gün>/<kod>/<upload_id>.zip        göndərilən yazı (22b-nin pull-u endirir), yanında:
          <upload_id>.record.json                  Firestore uploads/{id} qeydi (RECORD_FIELDS), pull yazır
          <upload_id>.webm | .mp4                  video, yalnız iştirakçı "Videonu da göndər" seçibsə
  contrib/handed/**/*.zip                          əldən verilən ZIP-lər (/qeyd/-in "endir" düyməsi, qeydsiz)
  contrib/reviews/**/*.csv                         /rey/ CSV-ləri və rəy paketinin (E36) cavabları
  contrib/corrections/**/*.json                    /tercume/, /danis/ düzəlişləri (sessiya 20; indi "Yüklə (JSON)")
  contrib/looks.csv                                komandanın baxışı: uid, verdict (ok | reject), reason
  intake/<tarix>/                                  gate.json, gate.csv (yazı-yazı nəticə), report.json (yalnız saylar)
  landmarks/contrib_words, contrib_sentences, contrib_test   təlimin oxuduğu anbar (ml/azsl/store.py)

Kodlar və açarlar heç vaxt git-ə düşmür; report.json-da yalnız saylar var.
"""
import hashlib
import json
import os
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
DATA = Path(os.environ.get('CHEVIR_DATA', 'D:/chevir'))
PROMPTS = ROOT / 'public' / 'qeyd' / 'prompts.json'

RECORD_SUFFIX = '.record.json'
VIDEO_SUFFIXES = ('.webm', '.mp4')
# Firestore uploads/{id}-in pull-un yanına yazdığı sahələri (docs/UPLOAD.md §4.2); qalanlar oxunmur
RECORD_FIELDS = ('upload_id', 'contributor', 'code', 'kind', 'prompt_id', 'take', 'recorded', 'duration_ms',
                 'consent_version', 'has_video', 'zip', 'video', 'status', 'created')   # created: ISO, serverin vaxtı
CONSENT_VERSIONS = ('qeyd-2',)          # serverin CONSENT_VERSIONS-unun qeyd hissəsi (UPLOAD.md §8.7)
FORMAT = 'chevir-qeyd-1'
# src/qeyd/main.js FIELDS = FRAME_SIZES + EXTRA_SIZES (src/tercume/landmarks.js)
FIELDS = {'hand': 126, 'hand_world': 126, 'pose': 27, 'face': 204, 'blend': 52, 'pose_world': 27}
SINGLE_KINDS = ('sign', 'letter', 'spell')
KINDS = (*SINGLE_KINDS, 'sentence')
STORES = {'words': 'contrib_words', 'sentences': 'contrib_sentences', 'test': 'contrib_test'}


class BadJson(ValueError):
    pass


def _no_constant(name):
    raise BadJson(f'JSON-da {name} ola bilməz')


def _no_dupes(pairs):
    out = {}
    for k, v in pairs:
        if k in out:
            raise BadJson(f'təkrar açar "{k}"')
        out[k] = v
    return out


def strict_json(data: bytes):
    """Etibarsız baytlar → JSON: yalnız UTF-8, NaN / Infinity yox, təkrar açar yox, dərinlik həddi Python-un özünündür."""
    try:
        text = data.decode('utf-8')
        return json.loads(text, parse_constant=_no_constant, object_pairs_hook=_no_dupes)
    except BadJson:
        raise
    except (UnicodeDecodeError, ValueError, RecursionError) as e:
        raise BadJson(f'JSON oxunmadı: {type(e).__name__}') from None


def read_json_file(path: Path, limit: int):
    size = path.stat().st_size
    if size > limit:
        raise BadJson(f'fayl çox böyükdür ({size} bayt > {limit})')
    with open(path, 'rb') as f:
        return strict_json(f.read(limit + 1))


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def signer_id(contributor: str | None, code: str) -> str:
    """Yeni iştirakçı id-si: açarın (yoxdursa kodun) qısa hash-i. Açar özü (yükləmənin icazəsidir) heç yerə yazılmır."""
    if contributor:
        return 'c-' + hashlib.sha256(f'chevir-signer:{contributor}'.encode()).hexdigest()[:12]
    return 'h-' + hashlib.sha256(f'chevir-signer-code:{code}'.encode()).hexdigest()[:12]


def valid_code(code) -> bool:
    """Səhifənin yoxlaması: /^[\\p{L}\\d_-]{1,12}$/u (\\d yalnız ASCII rəqəmlər)."""
    return (isinstance(code, str) and 1 <= len(code) <= 12
            and all(ch.isalpha() or ch in '0123456789_-' for ch in code))


def parse_time(s):
    """ISO vaxtı (brauzerin toISOString-i) → datetime və ya None."""
    if not isinstance(s, str) or len(s) > 40:
        return None
    try:
        return datetime.fromisoformat(s.replace('Z', '+00:00'))
    except ValueError:
        return None


def load_prompts(path: Path = PROMPTS):
    """public/qeyd/prompts.json → ({id: tapşırıq}, köhnəlmiş id-lər)."""
    data = json.loads(path.read_text(encoding='utf-8'))
    return {p['id']: p for p in data['prompts']}, set(data.get('retired', []))


def prompt_weight(prompt) -> int:
    """İşarə, hərf, hərf-hərf ad 1; set C cümləsi sözlərinin sayı (yalnız hesabatın setc hissəsi üçün)."""
    return 1 if prompt['kind'] in SINGLE_KINDS else len(prompt['text'].split())


def store_of(kind: str, split: str) -> str:
    """Yazının düşdüyü anbar: test (set C-nin test yarısı) yalnız contrib_test-ə, heç vaxt təlimə."""
    if split == 'test':
        return 'test'
    return 'sentences' if kind == 'sentence' else 'words'
