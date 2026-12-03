# Paper drafts (roadmap W7)

Three drafts written from `ml/EXPERIMENTS.md` (E1 to E46), in Markdown:

| Draft | Subject | Log sections |
|---|---|---|
| [paper1_recognition.md](paper1_recognition.md) | Landmark recognition of AzSL on unseen signers, unseen sentences and a signer outside the dataset; what did not help; letters; questions from the face | E0–E8, E15, E26–E33, E38–E40, E44, E46 |
| [paper2_language.md](paper2_language.md) | The language layer for a low-resource sign language: morphology in both directions, native rules against dataset grammar, the word-form model, evaluation design, directional verbs and imperatives | E9, E16–E25, E30–E33, E36, E43, E45 |
| [paper3_avatar.md](paper3_avatar.md) | The avatar lexicon from dataset landmarks, retargeting checks, and the V3 back-translation score with the swap test | E10–E14, E19, E24, E28, E34, E37, E41–E43 |

The avatar work became its own paper (decided with the user on 2026-11-28) so that paper 2 stays about language.
Related work and full bibliographic entries are still TODO in each draft; datasets are cited as `docs/DATA.md` does.

## Tables and figures are generated

Every table in a draft sits between `<!-- table:ID -->` and `<!-- /table:ID -->` and is written by a script, not by
hand. Each table ends with its sources and their kind:

- **raw**: read from a run's own output files (`summary.csv`, `metrics.json`, evaluation reports, V3 reports);
- **log**: the number exists only in `ml/EXPERIMENTS.md` (the tool that printed it ran at an older commit, or the run's
  output was not kept), read from the log's table by section and column;
- **raw + log**: both kinds in one table.

`generated/sources.md` lists every table's sources; `generated/p*_tables.md` holds the tables on their own.

Local result paths never enter the repository: the scripts take the roots from arguments or environment variables and
write sources as `results:…`, `data:…`, `log:…`, `repo:…`.

| Root | What | Argument / variable | Default |
|---|---|---|---|
| `results:` | `ml/results` (Kaggle and local run outputs; git-ignored) | `--results` / `CHEVIR_RESULTS` | the repository's `ml/results` |
| `data:` | the local data folder with `runs/` and `eval/` | `--data` / `CHEVIR_DATA` | none |
| `log:` | the experiment log | `--log` / `CHEVIR_LOG` | `ml/EXPERIMENTS.md` |

```
python docs/papers/scripts/make_tables.py --data <data folder> --check      # all tables into the drafts
python docs/papers/scripts/make_tables.py --data <data folder> --tools      # also re-run the evaluation tools first
python docs/papers/scripts/make_figures.py --data <data folder>             # figures/*.svg (needs matplotlib)
```

- `--check` compares raw values with the log's (rounding tolerance) and fails on a difference.
- `--tools` runs `node tools/eval_text_gloss.mjs` and `node tools/ci_gates.mjs --tagger <data>/e33/r2` on the current
  code and stores their output in `generated/tools/`; paper 2's "current code" rows read it.
- A table whose files are missing (for example without `--data`) is skipped and keeps its last generated text.
- `--only p1 p2 p3`, `--no-fill`, `--print` for partial runs.

Scripts: `scripts/paperlib.py` (roots, readers, the log's table parser, provenance), `scripts/tables_recognition.py`,
`scripts/tables_language.py`, `scripts/tables_avatar.py` (one function per table), `scripts/make_tables.py`,
`scripts/make_figures.py` (figures from the same table functions, so a figure and its table cannot disagree). Standard
library only, except matplotlib for figures.
