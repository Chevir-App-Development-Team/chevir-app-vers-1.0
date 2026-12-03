"""
Google Cloud-dan qəbul (sessiya 22b): HƏLƏ QURULMAYIB. Sessiya 21-in xidməti main-ə birləşib yerləşdiriləndən sonra
yazılır; burada yalnız docs/UPLOAD.md §4.3-ün təsvir etdiyi interfeys var. Bulud kitabxanası və açar yoxdur.

  D:/chevir/venv/Scripts/python -I tools/intake/pull_contributions.py pull | mark --gate <gate.json> | reviews | purge

  pull     Firestore uploads where status == "new", ZIP-i bucket-də olanlar → contrib/clips/<gün>/<kod>/<upload_id>.zip
           (+ .webm / .mp4), iki SHA-256 yoxlanır, yanına <upload_id>.record.json (common.RECORD_FIELDS; Firestore
           vaxtları ISO), sonra status "pulled", pulled_at. 24 saatdan köhnə, faylı olmayan "new": failed,
           reason "missing" (və ya olduğu kimi qalır).
  mark     intake.py-nin gate.json-u → hər upload_id üçün status "passed" / "failed", reason (sha256, zip, format,
           prompt, consent, quality, duplicate, review), checked_at. Heç nə silinmir.
  reviews  reviews where status == "new" → contrib/reviews/<tarix>.csv (src/rey/main.js COLUMNS + contributor, status),
           sonra "pulled" (baxışdan sonra "passed"). counts.py bu sütunları oxuyur.
  purge    uploads və reviews where status == "deleted" və purged_at yoxdur → yerli surətlər (contrib/...) silinir,
           intake.py yenidən işlədilir (landmark anbarı hər dəfə sıfırdan qurulur, silinən yazı düşür), purged_at.
           "deleting"-də qalan iştirakçı: xidmətin addımları təkrarlanır (obyektlər, qeydlər, sonra iştirakçı).

Giriş: komanda rəhbərinin öz Google hesabı (gcloud auth application-default login), bucket-də roles/storage.objectUser,
layihədə roles/datastore.user (UPLOAD.md §8.4); xidmət hesabının açar faylı yaradılmır. Açar faylı lazım olsa, yalnız
repo-dan kənarda (məs. D:/chevir/keys/), yolu GOOGLE_APPLICATION_CREDENTIALS ilə. Layihə, bucket, verilənlər bazası
mühit dəyişənlərindən: CHEVIR_CONTRIB_PROJECT, CHEVIR_CONTRIB_BUCKET, FIRESTORE_DATABASE (standart "(default)").
Kodlar, açarlar və bu datanın heç biri git-ə düşmür.
"""
import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))      # -I ilə skriptin qovluğu yolda deyil
from common import DATA, RECORD_FIELDS, RECORD_SUFFIX  # noqa: E402

ENV = ('CHEVIR_CONTRIB_PROJECT', 'CHEVIR_CONTRIB_BUCKET', 'FIRESTORE_DATABASE')


def record_path(zip_path: Path) -> Path:
    """<upload_id>.zip → yanındakı <upload_id>.record.json (gate.read_record onu oxuyur)."""
    return zip_path.with_name(zip_path.stem + RECORD_SUFFIX)


def sidecar(doc: dict) -> dict:
    """Firestore uploads/{id} sənədi → .record.json: yalnız RECORD_FIELDS, vaxtlar ISO sətri (22b-də doldurulur)."""
    raise NotImplementedError('22b')


def main():
    ap = argparse.ArgumentParser(description='Google Cloud-dan qəbul (sessiya 22b, hələ qurulmayıb)')
    sub = ap.add_subparsers(dest='cmd', required=True)
    sub.add_parser('pull')
    sub.add_parser('mark').add_argument('--gate', type=Path, required=True)
    sub.add_parser('reviews')
    sub.add_parser('purge')
    args = ap.parse_args()
    sys.stderr.reconfigure(encoding='utf-8')
    print(f'{args.cmd}: sessiya 22b-də yazılacaq (sessiya 21 main-ə birləşib yerləşdiriləndən sonra). '
          f'Data qovluğu {DATA / "contrib"}; qeydin sahələri: {", ".join(RECORD_FIELDS)}; mühit: {", ".join(ENV)}.',
          file=sys.stderr)
    sys.exit(2)


if __name__ == '__main__':
    main()
