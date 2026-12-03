# Experiment log

Every number here is tied to the exact run that produced it and the split it was measured on.
**Split vN** = version N of Kaggle notebook `03-split-benchmark`; **run N** = version N of
`04-train-words`. A number measured on one split version is not comparable with another.
"Majority" = accuracy of always answering the most frequent training class (MƏN). It is the
floor every model has to beat.

Kaggle account `mammadovelnur`. All runs are on Kaggle, the extraction on CPU, training on a T4.

---

## E0 — Audit of the previous word model (`Nigar21/WL-AzSL-I3DCNN`), not re-run

Numbers are read from the repo's own training plots and data files.

| | |
|---|---|
| Model | Keras two-stream I3D (Inception, Kinetics-pretrained): RGB + TV-L1 flow |
| Data | 10 words, 4,383 clips cut from AzSLD sentence videos, 1280×960 at 30 fps, median 0.75 s |
| Split | random per clip, stratified by label; validation set = test set (880 clips) |
| Reported val accuracy | RGB ≈ 0.87–0.93 · flow ≈ 0.60–0.64 |
| Majority on that test set | **0.575** (506 / 880 clips are MƏN) |

Why those numbers overstate the model:
1. The same signers and recording sessions appear in train and test, because the clips are UUID-named and carry no signer id.
2. The best epoch was picked on the test set.
3. Clips shorter than 20 frames were padded with black frames. Clip length differs by class (MƏN median 17 frames, ƏLİL 32), so the padding leaks the label.
4. The flow stream is roughly at the majority baseline.

---

## E1 — Landmark extraction (Phase 1)

MediaPipe 0.10.35 (Python 3.13 on Kaggle), using the same md5-pinned `.task` models as the browser.
Hands run in VIDEO mode (tracking) for videos and IMAGE mode for the fingerspelling images.

| Subset | Items | Frames | Median length | Hand found | Both hands | Pose | Face | Errors | Runtime (Kaggle CPU) |
|---|---|---|---|---|---|---|---|---|---|
| Words_200 clips | 8,557 | 186,934 | 20 | 0.971 | 0.524 | 1.000 | 0.998 | 0 | part of notebook 01 |
| Sentences, frontal camera | 10,189 | 2,177,018 | 197 | 0.805 | 0.495 | 1.000 | 1.000 | 0 | 4 shards, 5.6–7.0 h each, 22–27 frames/s |
| Sentences, side camera (Cam1) | 9,571 | 2,011,680 | 195 | 0.785 | 0.347 | 1.000 | not extracted | 0 (21 videos empty) | 4 shards, 3.1–5.1 h each, ~34 frames/s |
| Fingerspelling images | 7,359 | — | — | 0.935 (static 0.931, dynamic 0.935) | — | — | — | 0 | 0.1 h |

- "Hand found" for words and sentences is the frame-weighted share of frames with at least one hand.
  Sentences are lower because signers rest their hands between signs.
- Frontal-camera check (nose offset from the shoulder centre ÷ shoulder width): median 0.025, max 0.125.
  All 10,189 recordings are frontal.
- The annotation index has 10,104 annotated recordings and 49,287 sign annotations; 7 lack a frame range.

### The side camera (Cam1, notebooks 02c1, added for run 9)

AzSLD films every sentence from a second camera, to one side and above the signer. These 9,571
recordings were not used before. They hold the same annotated signs from another angle, so they can be
a second training sample of each sign. Only hands and body were extracted (the word models use no face),
which made it faster than the frontal pass. The angle measure (nose offset ÷ shoulder width) has median
0.37 (frontal camera: 0.025). Hands are found about as often as from the front (0.785 vs 0.805), but
both hands much less often (0.347 vs 0.495), as one hand hides the other.

The annotations belong to the frontal camera, and the two cameras start a few frames apart. Each
recording gets the frame lag at which the arms' vertical movement agrees best between the views
(`azsl/views.py`, searched over ±45 frames):

| | |
|---|---|
| Recordings aligned | 9,550 (21 empty) |
| Agreement at the best lag (Pearson r, mean of 3 signals) | median 0.693, IQR 0.594–0.786 |
| Best lag minus the best lag more than 5 frames away (margin) | median 0.434 |
| Lag | −3 … +4 frames for 99 % (0: 1,778, +1: 1,939, +2: 1,869, −1: 1,606, +3: 1,333) |
| Used (agreement ≥ 0.3 and margin ≥ 0.1, fixed before any training) | **9,463 (98.9 %)**, of which 99.9 % have \|lag\| ≤ 5 |

The thresholds were set from this table only. A recording is in the same split as its frontal view,
since the split is by recording.

---

## E2 — Signer-independent split (Phase 0): iterations

AzSLD has no signer ids, so pseudo-signers come from SFace face embeddings (one mean vector per
recording). The table is the history of how that grouping was made leak-free.

| Split | Method | Pseudo-signers | Split groups | Signers train / val / test | Closest pair across splits | Mixed rows | Words_200 clips train / val / test | Majority val / test | Verdict |
|---|---|---|---|---|---|---|---|---|---|
| v1 | sittings (15-min gap) → session centroids → average linkage 0.45 | 35 | — | 23 / 7 / 5 | not measured | yes (later check) | 6,008 / 1,313 / 1,236 | 0.314 / 0.279 | superseded |
| v2–v3 | v1 + merging clusters whose centroids are ≥ 0.40 alike | 20 | — | 14 / 3 / 3 | 0.493 (cluster centroids) | yes: one cluster of 3,015 recordings | 5,955 / 1,266 / 1,336 | 0.294 / 0.308 | rejected: chained different people |
| v4 | v1 + tying clusters with centroids ≥ 0.40 alike into split groups | 35 | 21 | 25 / 5 / 5 | 0.398 by centroids, **0.67 by sittings** | yes | 5,995 / 1,274 / 1,288 | 0.287 / 0.289 | rejected: sitting-level leaks (test p030 ~ train p011 at 0.58–0.67) |
| v5 | sittings clustered at 0.60; tie if any two sittings are ≥ 0.50 alike | 38 | 28 | 24 / 5 / 9 | 0.492 (sittings) | **yes**: 29 of 179 sittings hold two people; 5 clusters mixed | 5,957 / 1,302 / 1,298 | 0.312 / 0.294 | rejected: two people per row (seen on the contact sheet) |
| v6 | **recordings** clustered at 0.55; tie if any two (sitting, signer) units are ≥ 0.50 alike | 39 (6 with < 20 recordings) | 35 (largest 9.7%) | 27 / 7 / 5 | 0.492 (units) | none: 0% of within-cluster face pairs < 0.40 | 6,009 / 1,254 / 1,294 (glosses 200 / 186 / 180) | 0.286 / 0.311 | **current** (committed in `ml/splits/`) |

What the data showed:
- One person's recordings agree at a median similarity of 0.95. Different people are mostly below 0.4.
- Recordings of the same person in different sittings score 0.6 or more.
- Clustering per recording gives the same 39 clusters at thresholds 0.50, 0.55 and 0.60, so the gap is real.
- Clustering per sitting fails because some sittings have two people taking turns. Their average face resembles neither.
- v6 sentence-cut signs with ≥ 20 clips and ≥ 3 signers (645 glosses): 32,946 / 6,576 / 7,156.
  Signer–sentence repeats fell from 965 (v1) to 415, now mostly genuine retakes.
- Every version is optimised for 70/15/15 of samples, with all testable glosses of the 200-word vocabulary
  in both val and test (198 testable). Unlinked Words_200 clips (78) go to train only.

---

## E3 — Word recognition from landmarks (Phase 2)

Model: Conv1D (depthwise, ECA) + Transformer, 656 features per frame, ~1.7 M parameters.
Training data: sentence-cut signs of train signers, 200-word vocabulary, ±8 frames of context.
Defaults: 60 epochs, batch 64, AdamW lr 1e-3, weight decay 0.05, cosine decay, label smoothing 0.1,
batches drawn with weights n_c^-0.5. The checkpoint is chosen on val Words_200 macro-F1, and test is
scored once with it. `W` = Words_200 clips (the benchmark); `S` = sentence-cut signs.

| Run | Split | Status | Best epoch | Val W top-1 / macro-F1 | Test W top-1 / top-5 / macro-F1 / balanced | Test S top-1 / macro-F1 | Majority (test W) | Notes |
|---|---|---|---|---|---|---|---|---|
| 1 | v4 | crashed while loading data | — | — | — | — | — | 7 annotations without a frame range (fixed) |
| 2 | v5 | done, 60 epochs × 26 s on T4 | 60 | 0.834 / 0.855 (top-1 peaked at 0.875, epoch 35) | 0.853 / 0.988 / 0.859 / 0.871 · mirror-TTA 0.859 / 0.988 / 0.869 / 0.882 | 0.872 / 0.874 (majority 0.179) | 0.294 | v5 later rejected for mixed rows, so this checks the setup; the number may be slightly optimistic |
| **3** | **v6** | done, 60 epochs × 26.6 s on T4 | 58 | 0.885 / 0.857 (top-1 peaked at 0.893, epoch 32) | **0.853 / 0.981 / 0.835 / 0.850** · mirror-TTA 0.851 / 0.981 / 0.832 / 0.848 | 0.858 / 0.853 (majority 0.162) | 0.309 | **headline**: clean split, same config as run 2 |
| 4a | v6 | done, 60 epochs × 27.4 s | 39 | 0.865 / 0.882 | 0.775 / 0.985 / 0.825 / 0.845 | 0.829 / 0.852 | 0.309 | seed 1 (otherwise run 3) |
| 4b | v6 | done, 60 epochs × 27.4 s | 41 | 0.877 / 0.856 | 0.822 / 0.981 / 0.830 / 0.847 | 0.848 / 0.848 | 0.309 | seed 2 |
| 4c | v6 | done, 60 epochs × 25.9 s | 35 | 0.889 / 0.861 | 0.820 / 0.985 / 0.833 / 0.849 | 0.845 / 0.837 | 0.309 | hands only: 382 features (hands, hand shape, hand velocity, flags) |
| **4d** | **v6** | done, 60 epochs × 26.0 s | 45 | 0.902 / 0.861 | **0.878 / 0.986 / 0.863 / 0.885** | 0.868 / 0.852 | 0.309 | **no face**: 400 features (hands + 9 body points); best run so far, one seed |
| 4e | v6 | done, 100 epochs × 27.6 s | 84 | 0.890 / 0.861 | 0.843 / 0.977 / 0.825 / 0.844 | 0.861 / 0.849 | 0.309 | 100 epochs |

Runs 4a–4e are one Kaggle session (notebook 04 v4, 2 h 35 min of training on a T4). Everything not named in
Notes is the run 3 setup (656 features, 60 epochs, seed 0).

### Run 2: per epoch (split v5)

| Epoch | Train loss | Train acc | Val W top-1 | Val W top-5 | Val W macro-F1 | Val W balanced | Val S top-1 | Val S macro-F1 |
|---|---|---|---|---|---|---|---|---|
| 1 | 4.563 | 0.140 | 0.582 | 0.818 | 0.231 | 0.279 | 0.558 | 0.276 |
| 2 | 2.671 | 0.509 | 0.572 | 0.842 | 0.476 | 0.531 | 0.589 | 0.536 |
| 3 | 1.968 | 0.670 | 0.782 | 0.960 | 0.635 | 0.669 | 0.756 | 0.682 |
| 5 | 1.607 | 0.772 | 0.736 | 0.971 | 0.683 | 0.727 | 0.747 | 0.727 |
| 10 | 1.342 | 0.852 | 0.860 | 0.982 | 0.790 | 0.816 | 0.845 | 0.821 |
| 15 | 1.245 | 0.880 | 0.857 | 0.986 | 0.803 | 0.826 | 0.851 | 0.833 |
| 20 | 1.177 | 0.900 | 0.857 | 0.983 | 0.814 | 0.823 | 0.843 | 0.823 |
| 30 | 1.088 | 0.927 | 0.865 | 0.986 | 0.814 | 0.843 | 0.854 | 0.836 |
| 40 | 1.020 | 0.948 | 0.865 | 0.981 | 0.838 | 0.853 | 0.878 | 0.861 |
| 50 | 0.974 | 0.966 | 0.853 | 0.982 | 0.846 | 0.863 | 0.866 | 0.867 |
| 60 | 0.961 | 0.971 | 0.834 | 0.982 | 0.855 | 0.869 | 0.857 | 0.869 |

Observations (run 2):
- Top-1 peaks mid-training while macro-F1 keeps rising. The n_c^-0.5 sampling trades some accuracy
  on MƏN for the rare glosses, and the best macro-F1 is at the last epoch, so longer training is
  worth its own run.
- Mirror test-time augmentation (average of the clip and its mirror) adds +0.6 top-1 and +1.0 macro-F1
  in run 2. Run 3 does not replicate this (−0.2 top-1), so it is not counted as a gain.
- Most test errors are between word forms that are likely the same sign: İSTƏYİRƏM → İSTƏMƏK (0/5),
  İŞSİZ → İŞLƏMƏK (0/5), MƏNİM → MƏN (2/21), GEDƏ → GETMƏK, OLMUSUZ → OLMAQ. AzSLD labels
  Azerbaijani word forms, not sign glosses, so a lemma-merged evaluation is a candidate experiment.
- ONNX export works (6.8 MB). The onnxruntime check was skipped because Kaggle lacks onnxruntime.

### Run 3: per epoch (split v6, headline)

| Epoch | Train loss | Train acc | Val W top-1 | Val W top-5 | Val W macro-F1 | Val W balanced | Val S top-1 | Val S macro-F1 |
|---|---|---|---|---|---|---|---|---|
| 1 | 4.561 | 0.140 | 0.553 | 0.807 | 0.221 | 0.279 | 0.544 | 0.226 |
| 2 | 2.668 | 0.514 | 0.742 | 0.941 | 0.540 | 0.590 | 0.746 | 0.587 |
| 3 | 1.982 | 0.672 | 0.743 | 0.946 | 0.613 | 0.690 | 0.725 | 0.622 |
| 5 | 1.622 | 0.768 | 0.796 | 0.970 | 0.716 | 0.769 | 0.797 | 0.734 |
| 10 | 1.354 | 0.846 | 0.845 | 0.979 | 0.782 | 0.819 | 0.835 | 0.790 |
| 15 | 1.247 | 0.879 | 0.858 | 0.986 | 0.791 | 0.824 | 0.864 | 0.832 |
| 20 | 1.184 | 0.894 | 0.819 | 0.985 | 0.813 | 0.850 | 0.843 | 0.821 |
| 30 | 1.097 | 0.921 | 0.830 | 0.988 | 0.847 | 0.867 | 0.852 | 0.860 |
| 40 | 1.024 | 0.948 | 0.878 | 0.983 | 0.836 | 0.857 | 0.888 | 0.864 |
| 50 | 0.975 | 0.967 | 0.878 | 0.980 | 0.852 | 0.871 | 0.898 | 0.881 |
| 60 | 0.966 | 0.969 | 0.884 | 0.982 | 0.851 | 0.871 | 0.897 | 0.872 |

The full 60-epoch history is in `history.csv` in the Kaggle output of `04-train-words` version 3.

Test, best-on-val checkpoint (epoch 58), split v6:

| Test set | Samples | Top-1 | Top-5 | Macro-F1 | Balanced acc | Majority |
|---|---|---|---|---|---|---|
| Words_200 clips | 1,290 | 0.853 | 0.981 | 0.835 | 0.850 | 0.309 |
| Sentence-cut signs | 4,646 | 0.858 | 0.979 | 0.853 | 0.856 | 0.162 |

Observations (run 3):
- 129 of the 180 glosses in the test set reach recall ≥ 0.9. The 11 at recall 0 mostly have only 1–2
  test clips (HARDA, HƏKİM, ORA, QARABAĞ, SONRA, TAKSİ, YATMAQ, YOXDUR, ZƏNG, ÇANTA, İŞSİZ).
- MƏNİM → MƏN is still the main systematic confusion (recall 3/33): a possessive "my" vs "I",
  probably the same or a near-identical sign.
- Val top-1 swings by ±3 points between epochs (0.819 at epoch 20, 0.893 at 32). Val has 7 signers,
  so one signer's clips move the number. Macro-F1 is steadier and keeps improving to the end.
- Runs 2 and 3 both score 0.853 test top-1, but on different test sets (v5 vs v6); this is a coincidence.
- Test is below val (0.853 vs 0.885 top-1), as expected when val is used to pick the checkpoint and the
  test signers are new.
- Local copies of run 2's full outputs were overwritten by a download bug (now fixed). Run 2's
  numbers above were copied before that.

Candidate next experiments after run 3 (one change at a time, all on split v6), all run in run 4:
- longer training (100 epochs; best macro-F1 was at the end in both runs)
- lemma-merged evaluation (İSTƏYİRƏM/İSTƏMƏK, MƏNİM/MƏN, GEDƏ/GETMƏK, …)
- feature ablations: no face/blendshapes, hands only (what the browser can run most cheaply)
- several seeds, to put error bars on the headline number

### Run 4: seeds, feature ablations, 100 epochs (split v6)

Validation per epoch, Words_200 clips, **top-1 / macro-F1**. The full histories (every epoch, all
columns of the run 3 table) are in `history.csv` of each run in the Kaggle output of
`04-train-words` version 4.

| Epoch | 4a seed 1 | 4b seed 2 | 4c hands only | 4d no face | 4e 100 epochs |
|---|---|---|---|---|---|
| 1 | 0.581 / 0.230 | 0.576 / 0.226 | 0.584 / 0.270 | 0.620 / 0.265 | 0.567 / 0.238 |
| 2 | 0.634 / 0.507 | 0.698 / 0.551 | 0.727 / 0.575 | 0.733 / 0.595 | 0.668 / 0.571 |
| 3 | 0.580 / 0.536 | 0.742 / 0.640 | 0.795 / 0.679 | 0.748 / 0.677 | 0.763 / 0.631 |
| 5 | 0.820 / 0.723 | 0.807 / 0.725 | 0.851 / 0.762 | 0.828 / 0.750 | 0.812 / 0.741 |
| 10 | 0.807 / 0.801 | 0.871 / 0.806 | 0.854 / 0.811 | 0.861 / 0.806 | 0.854 / 0.788 |
| 15 | 0.813 / 0.822 | 0.855 / 0.799 | 0.847 / 0.816 | 0.859 / 0.794 | 0.802 / 0.786 |
| 20 | 0.824 / 0.839 | 0.875 / 0.817 | 0.874 / 0.824 | 0.872 / 0.816 | 0.731 / 0.814 |
| 30 | 0.836 / 0.847 | 0.883 / 0.854 | 0.884 / 0.846 | 0.865 / 0.832 | 0.851 / 0.821 |
| 40 | 0.867 / 0.865 | 0.883 / 0.830 | 0.851 / 0.846 | 0.890 / 0.850 | 0.859 / 0.830 |
| 50 | 0.865 / 0.862 | 0.881 / 0.843 | 0.886 / 0.856 | 0.897 / 0.851 | 0.881 / 0.840 |
| 60 | 0.897 / 0.867 | 0.872 / 0.838 | 0.884 / 0.845 | 0.899 / 0.854 | 0.866 / 0.847 |
| 70 | — | — | — | — | 0.880 / 0.836 |
| 80 | — | — | — | — | 0.854 / 0.851 |
| 90 | — | — | — | — | 0.867 / 0.858 |
| 100 | — | — | — | — | 0.877 / 0.856 |

Test, best-on-val checkpoint of each run. "Merged" = the 13 word-form families confirmed by Nigar
Alishzade counted as one class (183 classes, `ml/analyze.py`). Run 3 saved no predictions, so it
has no merged score.

| Run | Features | Test W top-1 / top-5 / macro-F1 / balanced | Test W merged (183): top-1 / top-5 / macro-F1 / balanced | Test S top-1 / top-5 / macro-F1 / balanced | Mirror-TTA test W top-1 / macro-F1 |
|---|---|---|---|---|---|
| 3 (seed 0) | 656 | 0.853 / 0.981 / 0.835 / 0.850 | — | 0.858 / 0.979 / 0.853 / 0.856 | 0.851 / 0.832 |
| 4a seed 1 | 656 | 0.775 / 0.985 / 0.825 / 0.845 | 0.937 / 0.987 / 0.871 / 0.889 | 0.829 / 0.984 / 0.852 / 0.863 | 0.761 / 0.828 |
| 4b seed 2 | 656 | 0.822 / 0.981 / 0.830 / 0.847 | 0.940 / 0.983 / 0.880 / 0.891 | 0.848 / 0.981 / 0.848 / 0.857 | 0.824 / 0.835 |
| 4c hands only | 382 | 0.820 / 0.985 / 0.833 / 0.849 | 0.936 / 0.985 / 0.881 / 0.893 | 0.845 / 0.981 / 0.837 / 0.851 | 0.833 / 0.833 |
| **4d no face** | **400** | **0.878 / 0.986 / 0.863 / 0.885** | **0.950 / 0.988 / 0.906 / 0.925** | 0.868 / 0.984 / 0.852 / 0.863 | 0.872 / 0.854 |
| 4e 100 epochs | 656 | 0.843 / 0.977 / 0.825 / 0.844 | 0.942 / 0.981 / 0.875 / 0.891 | 0.861 / 0.978 / 0.849 / 0.859 | 0.848 / 0.842 |

Full model (656 features), 3 seeds (runs 3, 4a, 4b), mean ± sample std:

| Test set | Top-1 | Top-5 | Macro-F1 | Balanced acc |
|---|---|---|---|---|
| Words_200 clips | 0.817 ± 0.039 | 0.983 ± 0.002 | 0.830 ± 0.005 | 0.847 ± 0.002 |
| Sentence-cut signs | 0.845 ± 0.015 | 0.981 ± 0.002 | 0.851 ± 0.003 | 0.859 ± 0.004 |

Where the top-1 spread comes from (test Words_200, most frequent wrong pairs):

| Run | MƏN recall (399 clips, 31 % of test) | MƏN → MƏNİM | Other top confusions |
|---|---|---|---|
| 4a seed 1 | 0.699 | 115 | O → ONUN 26, MƏNİM → MƏN 20 |
| 4b seed 2 | 0.852 | 53 | MƏNİM → MƏN 24, SİZ → SİZİN 16 |
| 4c hands only | 0.895 | 31 | O → ONUN 33, MƏNİM → MƏN 27 |
| 4d no face | 0.987 | 1 | MƏNİM → MƏN 33, O → ONUN 16 |
| 4e 100 epochs | 0.925 | 15 | O → ONUN 30, MƏNİM → MƏN 28 |

Observations (run 4):
- **Top-1 is not a stable headline metric on this test set.** With the same setup, top-1 ranges
  0.775–0.853 over three seeds, while macro-F1 (±0.005) and balanced accuracy (±0.002) barely move.
  Almost all of the difference is one boundary: MƏN is 31 % of the test clips, and a seed that puts
  that boundary differently sends up to 115 of them to MƏNİM (same sign, confirmed family). Merged
  top-1 is 0.936–0.950 in every run. Report macro-F1 / balanced accuracy as the main numbers, and
  top-1 next to merged top-1.
- **No face (hands + body, 400 features) is the best run on every Words_200 metric**: macro-F1 0.863
  vs 0.830 ± 0.005 for the full model (+0.033, about 6 seed standard deviations), balanced 0.885 vs
  0.847 ± 0.002, merged macro-F1 0.906. On sentence-cut signs it equals the full model in macro-F1
  (0.852 vs 0.851 ± 0.003) and is higher in top-1 (0.868). It is one seed, so it needs seeds 1 and 2
  before it is a headline. A plausible reason (not tested): the 204 face coordinates and 52
  blendshapes describe the signer's face as much as the sign, which does not transfer to new signers.
- **The body points matter, the face does not (so far)**: hands only 0.833 macro-F1 W (inside the
  full-model spread) and 0.837 on S (−0.014); adding the 9 body points (no face) gives +0.030 W and
  +0.015 S over hands only.
- **100 epochs does not help**: best epoch 84, test macro-F1 0.825, inside the 60-epoch seed spread.
  60 epochs stays the default.
- **Mirror TTA is not a consistent gain** (−0.014 to +0.013 top-1, −0.009 to +0.017 macro-F1 over five
  runs). It stays off.
- For the browser, a model without face points could save the face tracker. It is **not face-free
  yet**: its 4 presence flags include "face detected", which was ≈ 1 in all training data. Switching
  the face off changes its logits by up to 0.34 on the synthetic fixture cases. On the 3 real signs in
  E5 the change is ≤ 0.002 in probability. Run 5 measures it (`*_noface` scores, `face_drop`).

### Word-form families (evaluation only)

AzSLD labels Azerbaijani word forms, so some classes are inflections of one sign. The 13 candidate
families in `ml/lemma_groups.csv` (30 forms → 13 classes) were **all confirmed as the same sign by
Nigar Alishzade on 2026-10-18**. Merged scores (`ml/analyze.py`) count a prediction of any form in a
family as correct. They are reported next to the plain 200-class scores, not instead of them.

### Deployment contract (from run 5 onward)

From the next batch on, every run also writes `manifest.json` (feature_version 1, labels, input layout,
seed / split_id, metrics) and reports test scores **without face points** (`*_noface`, privacy mode).
`face_drop` (training with the face randomly removed) is a new experiment variable. Runs 1–4 predate
this, so they have no manifests and no no-face scores.

| Run | Split | Status | Runs (each = run 3 setup with this change) |
|---|---|---|---|
| 5a–5d | v6 | done: notebook 04 v5, 4 × 28 min on a T4 | no face seed 1, no face seed 2, no face + `face_drop` 0.5, all features + `face_drop` 0.5 |

Run 5 was pushed before the ONNX export fix (E5), so its `model.onnx` files accept only 32 frames
and their export check fails. The checkpoints are fine; models for the browser are re-exported from
`best.pt` (`ml/make_manifest.py --export`).

### Run 5: no face over seeds, face dropout (split v6)

Test, best-on-val checkpoint. "Face off" = the same model scored with the face removed (privacy mode,
or no face tracker in the browser). Run 4d is the seed-0 run of the no-face setup.

| Run | Features | Best epoch | Val W macro-F1 | Test W top-1 / top-5 / macro-F1 / balanced | Test W, face off: top-1 / macro-F1 | Test W merged (183): top-1 / macro-F1 | Test S top-1 / macro-F1 |
|---|---|---|---|---|---|---|---|
| 4d no face, seed 0 | 400 | 45 | 0.861 | 0.878 / 0.986 / 0.863 / 0.885 | not scored | 0.950 / 0.906 | 0.868 / 0.852 |
| **5a no face, seed 1** | 400 | 55 | **0.873** | 0.854 / 0.985 / 0.849 / 0.867 | 0.854 / 0.846 | 0.948 / 0.892 | 0.870 / 0.856 |
| 5b no face, seed 2 | 400 | 44 | 0.861 | 0.852 / 0.986 / 0.830 / 0.856 | 0.852 / 0.829 | 0.940 / 0.882 | 0.863 / 0.846 |
| 5c no face + `face_drop` 0.5 | 400 | 38 | 0.861 | 0.788 / 0.982 / 0.802 / 0.825 | 0.789 / 0.804 | 0.933 / 0.854 | 0.839 / 0.833 |
| 5d all features + `face_drop` 0.5 | 656 | 48 | 0.861 | 0.851 / 0.983 / 0.848 / 0.863 | 0.848 / 0.847 | 0.940 / 0.892 | 0.863 / 0.850 |

Mean ± sample std over three seeds:

| Setup | Test W top-1 | Test W macro-F1 | Test W balanced | Test S top-1 | Test S macro-F1 |
|---|---|---|---|---|---|
| All features (runs 3, 4a, 4b) | 0.817 ± 0.039 | 0.830 ± 0.005 | 0.847 ± 0.002 | 0.845 ± 0.015 | 0.851 ± 0.003 |
| No face (runs 4d, 5a, 5b) | 0.861 ± 0.015 | 0.847 ± 0.016 | 0.869 ± 0.014 | 0.867 ± 0.003 | 0.851 ± 0.005 |

Ensembles (average of the softmax probabilities, from the saved test predictions):

| Ensemble | Test W top-1 / top-5 / macro-F1 / balanced | Test S top-1 / top-5 / macro-F1 / balanced |
|---|---|---|
| No face, 3 seeds (4d, 5a, 5b) | 0.880 / 0.987 / 0.860 / 0.881 | 0.882 / 0.988 / 0.862 / 0.872 |
| All features, 2 seeds (4a, 4b) | 0.800 / 0.986 / 0.853 / 0.869 | 0.846 / 0.985 / 0.857 / 0.865 |
| All 7 runs with saved predictions (4a, 4b, 4c, 4d, 5a, 5b, 5d) | 0.874 / 0.987 / 0.862 / 0.877 | 0.882 / 0.988 / 0.875 / 0.882 |

Observations (run 5):
- **Run 4d was the lucky seed.** Over three seeds, no face gives Words_200 macro-F1 0.847 ± 0.016, against
  0.830 ± 0.005 for all features. On sentence-cut signs both are 0.851. Without face is at least as good
  and needs one tracker less, but "the face hurts" is not supported: the difference is within the
  run-to-run spread.
- **The run-to-run spread is larger than the seed spread suggests.** 5c differs from 4d only in that the
  "face detected" flag is randomly zeroed in training, and its test macro-F1 is 0.061 lower, with the
  same val macro-F1 (0.861). With 5 test signers, single-run test differences below ~0.03 should not be
  read as real. Report means over seeds.
- **The face flag barely matters in practice.** Scored with the face removed, the no-face models lose
  0.003 / 0.001 test macro-F1 (val 0.0007 for 5a), so the browser can drop the face tracker (E6).
- **Face dropout gives a full model that works without the face**: 5d loses 0.001 without face (0.848 →
  0.847) and is as good as the full-feature seeds. Runs 3/4 have no face-off scores to compare with.
- **Ensembles help**: three no-face seeds reach 0.860 Words_200 macro-F1 (seed mean 0.847) and 0.862 on
  sentence-cut signs. All seven runs together reach 0.875 on sentence-cut signs. This is what the
  planned landmark server would run; the browser keeps one model.
- **Browser model = 5a, picked on validation** (highest val macro-F1, 0.873), not on test. 4d has the
  best test score, but choosing it by that would make the test number optimistic.


### Run 6: an "unknown sign" class (split v6)

Word mode on held-out sentences (E6) mostly fails on signs outside the 200 words: the model names them
as a known word. Run 6 adds one class, `<unk>`, made of the out-of-vocabulary sentence signs of the
train signers: 12,031 signs of 584 glosses. Another 59 glosses (1,030 signs) are left out because they
share their first 4 letters with a vocabulary word (ALMALIYAM, DEYİLƏM, QARABAQ, …), so they are
probably the same sign. The setup is otherwise run 5a (no face, seed 1). The variable is the
`<unk>` class's sampling weight: the usual n^-0.5, times 1, 4 or 8. The checkpoint is still chosen
on val Words_200 macro-F1, as in every run.

Out-of-vocabulary sentence signs of the val / test signers (2,067 / 2,652) are kept apart, so the
word and sign scores stay comparable with run 5a:
- **Unknown rejected:** the share of them predicted `<unk>`.
- **Known rejected:** the share of in-vocabulary sentence signs wrongly predicted `<unk>`.
- **Open-set accuracy:** over all sentence signs, known signs named right plus unknown ones rejected.
- **Known-only macro-F1:** the `<unk>` output is ignored.

| Run | Best epoch | Val W macro-F1 | Test W top-1 / macro-F1 | Test W macro-F1, known only | Test S top-1 | Unknown rejected, val / test | Known rejected, test S | Open-set accuracy, val / test |
|---|---|---|---|---|---|---|---|---|
| 5a (no `<unk>`) | 55 | 0.873 | 0.854 / 0.849 | | 0.870 | | | |
| 6a, weight 1 | 22 | 0.862 | 0.854 / 0.815 | 0.817 | 0.850 | 0.672 / 0.685 | 2.1 % | 0.809 / 0.790 |
| 6b, weight 4 | 24 | 0.850 | 0.793 / 0.812 | 0.820 | 0.822 | 0.820 / 0.830 | 3.9 % | 0.840 / 0.825 |
| 6c, weight 8 | 32 | 0.838 | 0.819 / 0.796 | 0.819 | 0.815 | 0.872 / 0.887 | 5.1 % | 0.855 / 0.841 |

Validation per epoch (Words_200 macro-F1 / unknown rejected / open-set accuracy):

| Epoch | 6a weight 1 | 6b weight 4 | 6c weight 8 | 5a (W macro-F1) |
|---|---|---|---|---|
| 10 | 0.823 / 0.610 / 0.777 | 0.798 / 0.725 / 0.803 | 0.768 / 0.835 / 0.804 | 0.803 |
| 20 | 0.842 / 0.678 / 0.802 | 0.805 / 0.830 / 0.843 | 0.803 / 0.861 / 0.841 | 0.825 |
| 30 | 0.850 / 0.715 / 0.826 | 0.839 / 0.870 / 0.863 | 0.807 / 0.867 / 0.849 | 0.846 |
| 40 | 0.850 / 0.818 / 0.840 | 0.825 / 0.878 / 0.864 | 0.817 / 0.886 / 0.867 | 0.869 |
| 50 | 0.844 / 0.849 / 0.868 | 0.819 / 0.896 / 0.878 | 0.816 / 0.913 / 0.864 | 0.863 |
| 60 | 0.842 / 0.855 / 0.859 | 0.824 / 0.902 / 0.875 | 0.809 / 0.914 / 0.872 | 0.861 |

Observations (run 6):
- **The `<unk>` class works:** 69–89 % of unknown signs on test are rejected, while 2–5 % of known
  signs are wrongly rejected. The weight moves along that trade-off.
- **It costs known-word accuracy:** test Words_200 macro-F1 drops from 0.849 to 0.796–0.815, also when
  the `<unk>` output is ignored (0.817–0.820). So it is not only false rejections: the shared layers
  fit the known words a little less well.
- **The checkpoint rule now works against the new class.** Rejection keeps improving until the end
  (weight 1: 0.672 at the chosen epoch 22, 0.855 at epoch 60), while Words_200 macro-F1 peaks early.
  So the saved models are early ones with weaker rejection. Next run: choose the checkpoint on val
  open-set accuracy.
- Which model is better for word mode is decided on the val sentences (E6, notebook 05 v3).

### Run 7: unknown class, checkpoint on open-set accuracy (split v6)

Run 6 with one change: the checkpoint is the epoch with the best val open-set accuracy
(`select='open'`), not the best val Words_200 macro-F1. Weights 1 and 4. Notebook 04 v7, 2 × ~42 min.

| Run | Checkpoint rule | Best epoch | Val W macro-F1 | Val unknown rejected | Val open-set acc. | Test W macro-F1 | Test W macro-F1, known only | Test unknown rejected | Known rejected, test S | Test open-set acc. |
|---|---|---|---|---|---|---|---|---|---|---|
| 6a, weight 1 | W macro-F1 | 22 | 0.862 | 0.672 | 0.809 | 0.815 | 0.817 | 0.685 | 2.1 % | 0.790 |
| 6b, weight 4 | W macro-F1 | 24 | 0.850 | 0.820 | 0.840 | 0.812 | 0.820 | 0.830 | 3.9 % | 0.825 |
| 6c, weight 8 | W macro-F1 | 32 | 0.838 | 0.872 | 0.855 | 0.796 | 0.819 | 0.887 | 5.1 % | 0.841 |
| **7a, weight 1** | open-set acc. | 54 | 0.853 | 0.848 | 0.869 | 0.827 | **0.847** | 0.863 | 3.1 % | 0.854 |
| **7b, weight 4** | open-set acc. | 53 | 0.812 | 0.896 | **0.875** | 0.813 | 0.846 | **0.911** | 5.0 % | **0.864** |

Observations (run 7):
- **The later checkpoints reject unknown signs much better at no cost to the known words.** At
  weight 1, rejection rises from 0.685 to 0.863 on test, and the known-only Words_200 macro-F1 goes
  back up to 0.847, against 0.849 for 5a, which has no unknown class.
- Run 6's checkpoints cannot be fetched any more: the Kaggle CLI serves only the latest version of a
  notebook's output and ignores a version suffix. Notebook 05 now saves the model it picks.

### Run 8: every learnable word (split v6)

Up to run 7 the vocabulary was the 200 words of Words_200, which cover 63 % of the signs annotated in
the sentences. AzSLD's sentences contain 841 glosses. Run 8 learns every gloss with at least 10 signs of
train signers: **768 words** (the 200 plus 568), covering **99.0 %** of the annotated signs. The median
gloss has 16 train signs from 15 different signers, and 382 of the 768 occur in only one sentence. The
remaining 53 rare glosses (231 train signs) form the unknown class, so its job changes: in AzSLD it is
now rare. Setup otherwise 7b (no face, unknown weight 4, checkpoint on val open-set accuracy), seeds 1
and 2. Notebook 04 v8, 2 × 44 min on a T4.

Test, best-on-val checkpoint. `S` = sentence-cut signs of the test signers: for 7b only the 200 words,
for run 8 all 768. "S, 200 words" = run 8 scored on the signs of the 200 words only (argmax over all
769 outputs), the number comparable with 7b. Merged = the 13 confirmed word-form families.

| Run | Classes | Best epoch | Val W macro-F1 | Test W top-1 / top-5 / macro-F1 / balanced | Test W merged top-1 / macro-F1 | Test S (all words) top-1 / top-5 / macro-F1 | Test S, 200 words: top-1 / macro-F1 | Test unknown rejected |
|---|---|---|---|---|---|---|---|---|
| 7b (reference) | 201 | 53 | 0.812 | 0.812 / — / 0.813 / — | — | (200 words only) | 0.838 / 0.827 | 0.911 of 2,652 |
| **8a, seed 1** | 769 | 50 | 0.851 | 0.851 / 0.985 / 0.835 / 0.835 | 0.928 / 0.873 | **0.833 / 0.970 / 0.786** | 0.830 / 0.827 | 0.353 of 51 |
| **8b, seed 2** | 769 | 58 | 0.840 | 0.823 / 0.984 / 0.831 / 0.829 | 0.916 / 0.874 | **0.831 / 0.975 / 0.790** | 0.824 / 0.830 | 0.490 of 51 |

Per word (8a, test sentence-cut signs): of the 597 words with at least 3 test signs, 410 reach recall
≥ 0.8 (8b: 417) and 6 have recall 0 (8b: 8); the median recall is 1.0.

Observations (run 8):
- **The model learns 3.8 × as many words at almost no cost to the 200.** On the 200 words' sentence
  signs it scores 0.827 / 0.830 macro-F1, the same as 7b (0.827). On Words_200 it is 0.833 on average,
  higher than 7b (0.813) and inside the spread of the 200-word models without an unknown class (no face,
  three seeds: 0.847 ± 0.016).
- **On all 768 words: test top-1 0.832, macro-F1 0.788** (mean of two seeds), on signers never seen in
  training. Top-5 is 0.97.
- **The remaining errors are mostly not real confusions.** The most-missed words are word forms
  (MƏNİM → MƏN, BİLƏR → BİLMƏK, İSTƏYİRƏM → İSTƏMƏK, GEDƏ → GETMƏK), synonyms that are probably one
  sign (YARDİM, YARDİMİ → KOMƏK), and one word annotated in two spellings (BİR DƏFƏ / BİRDƏFƏ).
- **The unknown class is weak now** (35–49 % of 51 test unknown signs rejected, against 91 % for 7b),
  because it has 231 training signs instead of 12,000. Almost every AzSLD sign now has its own class, so
  word mode shows whether this matters (E6).

### Spelling variants in the annotations

Some words are annotated in two spellings, typed with and without Azerbaijani letters: ÇOX / COX, KÖMƏK
/ KOMƏK, İL / IL, SAĞLAM / SAGLAM, DÖVLƏT / DOVLƏT, … and BİR DƏFƏ / BİRDƏFƏ (14 pairs,
`ml/gloss_spelling.csv`). Up to run 8 each pair was two classes of the same sign. Words_200 contains only
one spelling of each pair, so the benchmark does not change; the merged word takes the Words_200
spelling where there is one. Pairs that are different words stay apart (NECƏ "how" / NEÇƏ "how many",
SƏHƏR / ŞƏHƏR, fingerspelled letters such as S / Ş).

Run 8's test predictions with the pairs merged afterwards (no retraining): sentence-cut top-1 / macro-F1
0.833 / 0.786 → 0.839 / 0.792 (8a) and 0.831 / 0.790 → 0.837 / 0.796 (8b); with the word-form families
merged too, 0.870 / 0.802 and 0.873 / 0.804. From run 9 the pairs are merged in training (756 words), and
notebook 05 merges them in the references and in every model's labels.

### Run 9: spelling variants merged, and the side camera (split v6)

Run 8 setup with the 14 spelling pairs merged in training (756 words + unknown). 9a is the frontal camera
only. 9b and 9c add the side camera's view of the train signers' signs (9,463 aligned recordings, E1),
which doubles the training set; 60 epochs as before, so twice the steps. The checkpoint is still chosen
on the frontal val signers only. `Side` = the test signers' signs seen by the side camera (7,126),
never used for any choice. Notebook 04 v9: 47 + 89 + 91 min on a T4.

| Run | Side camera in training | Best epoch | Val W macro-F1 | Test W top-1 / macro-F1 / balanced | Test W merged top-1 / macro-F1 | Test S (756 words) top-1 / macro-F1 | Test S, 200 words: top-1 / macro-F1 | **Test side view** top-1 / macro-F1 | Test W macro-F1 without face |
|---|---|---|---|---|---|---|---|---|---|
| 9a, seed 1 | no | 53 | 0.852 | 0.830 / 0.827 / 0.831 | 0.921 / 0.863 | 0.837 / 0.800 | 0.835 / 0.845 | 0.451 / 0.405 | 0.838 |
| **9b, seed 1** | yes | 51 | 0.858 | 0.847 / **0.857** / 0.863 | 0.934 / 0.894 | **0.844 / 0.807** | 0.833 / 0.844 | **0.779 / 0.749** | 0.801 |
| **9c, seed 2** | yes | 60 | 0.856 | 0.852 / **0.862** / 0.872 | 0.935 / 0.897 | **0.846 / 0.808** | 0.840 / 0.853 | **0.788 / 0.750** | 0.799 |

Words with at least 3 test signs that reach recall ≥ 0.8: 395 of 587 (9a), 430 (9b), 416 (9c).

Observations (run 9):
- **The side camera improves recognition from the front too:** Words_200 macro-F1 0.827 → 0.857 / 0.862
  (+0.03, both seeds), merged 0.863 → 0.894 / 0.897, and all-word sentence signs 0.837 → 0.844 / 0.846
  top-1. The same signs from a second angle act as real (not synthetic) viewpoint augmentation.
- **It makes the model robust to the camera angle:** on the test signers seen from the side, top-1 rises
  from 0.451 to 0.779 / 0.788. A webcam is rarely exactly in front of the user.
- **But without face the side models lose 0.05–0.06** (Words_200 macro-F1 0.857 → 0.801; val 0.858 →
  0.753), while 9a loses nothing (0.827 → 0.838). The side views have no face points, so the "face
  detected" flag told the model which camera it was looking at; with the face tracker off (the browser's
  mode) every input looks like a side view to it. Run 10 removes the flag's information: the same side
  runs with `face_drop` 1.0 (no face in training or scoring).
- Merging the spelling variants (9a vs 8a): test S 0.837 / 0.800 on 756 words against 0.833 / 0.786 on
  768, about what merging run 8's predictions afterwards gave (0.839 / 0.792).

### Run 10: side camera without any face (split v6)

Runs 9b / 9c with `face_drop` 1.0: no face points in training, so the "face detected" flag is always 0,
as in the browser without the face tracker, and the flag can no longer tell the cameras apart. Such a
model is also scored without face (`train.fit`), and its manifest says `works_without_face`, so the
browser never loads the face tracker for it. Notebook 04 v10, 2 × 83 min on a T4.

All numbers without face (the browser's mode). For 9a this is its `*_noface` score; 8a is shown with
face, which it barely uses (E3 run 5).

| Run | Side camera | Best epoch | Val W macro-F1 | Test W top-1 / macro-F1 / balanced | Test W merged top-1 / macro-F1 | Test S (all words) top-1 / macro-F1 | Test S, 200 words: top-1 / macro-F1 | Test side view top-1 / macro-F1 |
|---|---|---|---|---|---|---|---|---|
| 8a (768 words) | no | 50 | 0.851 | 0.851 / 0.835 / 0.835 | 0.928 / 0.873 | 0.833 / 0.786 | 0.830 / 0.827 | — |
| 9a (756 words) | no | 53 | 0.850 | 0.831 / 0.838 / — | — | 0.836 / 0.797 | — | 0.451 / 0.405 (with face) |
| 9b, with face flag | yes | 51 | 0.753 | 0.816 / 0.801 / — | — | 0.801 / 0.753 | — | — |
| **10a, seed 1** | yes | 59 | **0.864** | 0.839 / **0.850** / 0.856 | 0.916 / 0.888 | **0.850 / 0.815** | 0.840 / 0.850 | **0.797 / 0.756** |
| **10b, seed 2** | yes | 51 | 0.851 | 0.858 / **0.846** / 0.851 | 0.929 / 0.878 | **0.851 / 0.812** | 0.844 / 0.855 | **0.789 / 0.755** |

Words with at least 3 test signs that reach recall ≥ 0.8: 428 of 587 (10a), 425 (10b).

Observations (run 10):
- **Without any face, the side camera's gain stays.** Against the frontal-only models in the browser's
  mode, Words_200 macro-F1 0.835–0.838 → 0.846–0.850 and all-word sentence signs 0.833–0.836 → 0.850 /
  0.851 top-1 (macro-F1 0.786–0.797 → 0.812–0.815). Side-view top-1 0.797 / 0.789.
- With face, 9b / 9c were 0.857 / 0.862 on Words_200: a little higher, but only with the face tracker,
  which the browser does not run. 10a / 10b are the best models for the browser so far.
- The two seeds agree within 0.004 on every test metric above except Words_200 top-1 (MƏN / MƏNİM, E3).

### Run 11: the final model, on train + val signers (split v6)

Everything up to here was chosen on the 7 val signers: the vocabulary rule, the side camera, no face,
seed 1, the checkpoint epoch (10a's best, 59), the word-mode settings (E6). With those fixed, run 11
trains 10a's recipe on the train **and** val signers, 34 instead of 27 (about 41,700 annotated frontal
signs instead of 34,800, plus their side views), and keeps epoch 59 without looking at any score. The 5 test
signers are still never seen, so its test scores stay signer-independent. It has no val scores, and its
word-mode settings are 10a's. Notebook 04 v11, 94 min on a T4 (the run ended in an error in the last,
plotting cell, which assumed val curves; the model and every result had been written).

| Run | Training signers | Test W top-1 / macro-F1 / balanced | Test W merged top-1 / macro-F1 | Test S (756 words) top-1 / top-5 / macro-F1 | Test S, 200 words: top-1 / macro-F1 | Test side view top-1 / macro-F1 |
|---|---|---|---|---|---|---|
| 10a | 27 | 0.839 / 0.850 / 0.856 | 0.916 / 0.888 | 0.850 / 0.977 / 0.815 | 0.840 / 0.850 | 0.797 / 0.756 |
| **11 (final)** | 34 | 0.840 / **0.862** / 0.865 | **0.938 / 0.903** | 0.850 / 0.979 / **0.826** | 0.837 / **0.865** | **0.810 / 0.778** |

- Seven more signers raise every macro-F1 by about 0.01–0.02 (Words_200 0.850 → 0.862, all words
  0.815 → 0.826, side view 0.756 → 0.778) at the same top-1. One run each, so the size of the gain is
  uncertain (seed differences are 0.004–0.02), but it is consistent across all test sets.
- **Run 11 is the browser model.** Test Words_200 macro-F1 0.862 (merged 0.903): the 200-word benchmark
  is as high as the best 200-word models while the model knows 756 words.

### Run 12: 10a without the held-out sentences (for E7)

The 49 sentences marked `heldout_sentence` are the unseen-sentence test of word mode (E6) and of the
continuous model (E7). But every run up to 11 trained on all signs of the train signers, including their
recordings of those sentences. Run 12 is 10a's recipe without them (notebook 04 v12, `EXCLUDE_HELDOUT`):
3,446 of the 34,812 frontal train signs (9.9 %) and their side views are left out; the vocabulary (756
words) stays. 86 min on a T4, best epoch 49.

| Run | Test W top-1 / macro-F1 / balanced | Test S top-1 / top-5 / macro-F1 | Test S, 200 words: top-1 / macro-F1 | Test side view top-1 / macro-F1 | Test open-set accuracy |
|---|---|---|---|---|---|
| 10a | 0.839 / 0.850 / 0.856 | 0.850 / 0.977 / 0.815 | 0.840 / 0.850 | 0.797 / 0.756 | 0.847 |
| 12 (no held-out sentences) | 0.846 / 0.811 / 0.815 | 0.826 / 0.954 / 0.746 | 0.832 / 0.806 | 0.761 / 0.688 | 0.822 |

- Top-1 changes little (S 0.850 → 0.826), macro-F1 drops by 0.04–0.07: the words that occur mostly in the
  held-out sentences lose most of their training signs. Run 12 is for the comparison in E7 only.

### Forms of one sign, found on val (after run 11)

AzSLD labels Azerbaijani word forms, so some classes are one sign. Nigar Alishzade confirmed 13 families
(30 forms). To find more, run 10a's predictions on the **val** signers were used (train signers never
took part in the decision, test signers were not looked at). For every pair of glosses that the model
confuses (≥ 3 confusions and ≥ 20 % of one gloss's val signs, ≥ 3 val signs each), the two-way balanced
accuracy says whether the model can tell them apart when only the two are considered (0.5 = not at all):

| Pair | Val signs | Two-way balanced accuracy | Merged? |
|---|---|---|---|
| HARA / HARDA | 8 / 37 | 0.552 | yes (new) |
| İSTƏMƏK / İSTƏYİRƏM | 145 / 44 | 0.607 | confirmed family |
| YOX / YOXDUR | 34 / 3 | 0.637 | confirmed family |
| KÖMƏK / YARDİM | 17 / 3 | 0.637 | no: different words (synonyms), to be confirmed |
| GEDƏ / GETMƏK | 14 / 57 | 0.671 | confirmed family |
| ORA / ORDA | 18 / 19 | 0.674 | confirmed family |
| TƏHSİL / ÖYRƏNMƏK | 15 / 17 | 0.690 | no: different words, to be confirmed |
| O / ONUN | 53 / 15 | 0.701 | confirmed family |
| YAZI / YAZMAQ | 13 / 6 | 0.712 | yes (new) |
| BİLMƏK / BİLİR | 27 / 14 | 0.714 | yes (new, joins BİLMƏK) |
| BURA / BURDA | 17 / 64 | 0.718 | confirmed family |
| BİZ / MƏN | 39 / 997 | 0.730 | **no**: different signs ("we" / "I"), confused because MƏN is a third of all signs |
| BİLİR / BİLƏR | 14 / 69 | 0.736 | yes (new) |
| YAZA / YAZMAQ | 14 / 6 | 0.738 | yes (new) |
| ALMALIYAM / ALMAQ | 7 / 66 | 0.748 | yes (new) |
| MƏN / MƏNİM | 997 / 9 | 0.758 | confirmed family |
| İŞ / İŞLƏMƏK | 43 / 16 | 0.770 | yes (new, joins İŞLƏMƏK) |
| ALMAQ / ALMIŞAM | 66 / 10 | 0.770 | yes (new) |
| KƏND / RAYON | 10 / 7 | 0.786 | no: different words, to be confirmed |
| SƏHƏR / ŞƏHƏR | 18 / 4 | 0.792 | **no**: different words ("morning" / "city") |
| VAXT / YAŞ | 25 / 34 | 0.802 | no |

Inseparability alone is not enough: the confirmed families score 0.61–0.77, but so do different words
that the model confuses for other reasons (BİZ / MƏN, SƏHƏR / ŞƏHƏR). **Rule:** a pair is merged when the
model cannot separate it on val (≤ 0.80) **and** the two are forms of one word (same first three letters,
or one is the start of the other). The 13 confirmed families stay. This adds HARA, YAZMAQ and ALMAQ, and
BİLİR and İŞ to their confirmed families: 24 glosses are now counted as their sign
(`ml/same_sign.csv` + `ml/lemma_groups.csv`). Synonym pairs (KÖMƏK / YARDİM, TƏHSİL / ÖYRƏNMƏK, KƏND / RAYON)
are listed for Nigar to confirm and are not merged.

From the continuous model on (E7), labels and evaluation use the merged signs; the word-mode numbers
it is compared with are re-scored the same way.

---

## E4 — Browser landmarks vs the training pipeline

Same recording (`AzSLD_Sentences/1/Cam2/2022-05-31 15-58-30.mp4`, 148 frames, 1280×960). Reference:
the Python pipeline (`azsl.landmarks.Extractor`, MediaPipe 1.0.1, CPU). Browser: `src/tercume/landmarks.js`
(@mediapipe/tasks-vision 0.10.14, GPU, in-app Chromium), with the same `.task` files, settings and
frame timestamps.

| | Browser vs Python |
|---|---|
| Hand present in the same slot and frame | 288 / 296 (97.3%); 3 frames only in Python, 5 only in the browser |
| Right/left slot swaps | 0 |
| Hand image x, y, mean / max abs difference | 0.0027 / 0.173 (fraction of frame; ≈ 3.4 px mean at 1280 px) |
| Hand world (metric) | 0.0019 / 0.091 |
| Pose x, y | 0.0037 / 0.031 |
| Face x, y | 0.0002 / 0.005 |
| Blendshapes | 0.0022 / 0.158 |
| Body world coordinates, 9 points (avatar field `pose_world`, not a model input) | 0.005 m / 0.053 m; all 148 frames; median shoulder width 0.33 m |
| Model input after `preprocess` (656 features), mean abs | 0.0107 (groups 0.002–0.013; max 1 = presence flags in the 8 frames above) |
| Speed, three models | 88 ms per frame (≈ 11 fps), load 0.43 s. Measured in the app's browser pane, so live-camera speed needs its own check |

The differences are far below the training augmentation (±10° rotation, ±15% scale, 0.003 jitter), and
the slot rule never disagrees. The reference used MediaPipe 1.0.1, while the training data was extracted
with 0.10.35; both use the same models.

---

## E5 — Word model in the browser (local recognizer)

Model: run 4d (no face, 400 features, test Words_200 macro-F1 0.863), re-exported from `best.pt`
(6.6 MB ONNX, opset 17), in `public/tercume/assets/word_model/` with its `manifest.json`.
Runtime: `src/tercume/recognizer.js`, onnxruntime-web 1.30.0, WASM, one thread.
Installed models since then:
- **5a** after run 5 (no face, seed 1, picked on validation; test Words_200 macro-F1 0.849, merged
  0.892). Check: max logit difference 4.5e-6, same top-5 on all 8 cases.
- **7b** after run 7: unknown class, weight 4, checkpoint on open-set accuracy. It was picked for word
  mode on the val sentences (E6), and its word-mode settings are in its manifest. Check: max logit
  difference 2.9e-6, same top-5 on all 8 cases. All 8 synthetic cases come out as `<unk>`.
- **Run 11** (final_side_noface): 756 words + unknown, side camera, no face (E3). The browser loads no
  face tracker for it (`works_without_face`). Check: max logit difference 3.3e-6 on all 8 cases.

The tables below are for 4d; E6 has 5a and 7b on the same recording.

**Same input → same output as PyTorch** (`node tools/verify_recognizer.mjs`): the synthetic fixture
cases go through features.js and onnxruntime-web, against `best.pt` on the training forward pass
(`ml/fixtures/word_model_ref.json`):

| Case | Frames | Max abs logit difference | Top-5 order |
|---|---|---|---|
| short, one hand lost for 3 frames (with / without face) | 12 | 1.9e-6 / 1.9e-6 | same |
| no body found (centre from the hands) | 20 | 5.5e-6 / 6.7e-6 | same |
| 70 frames resampled to 64, no face detected | 64 | 1.4e-6 / 1.4e-6 | same |
| privacy mode (face off) | 12 | 1.9e-6 / 1.9e-6 | same |

**A real recording, full chain in the browser.** This is the E4 recording (sentence "Sizin adınız
nədir?", signer p005, *train* split). It checks correctness, not accuracy. Browser = MediaPipe in the
page → `LandmarkClip.toRaw(start − 1, end)` → recognizer. Python = the reference landmarks → features.py
→ PyTorch.

| Sign (frames) | Python + PyTorch | Browser, face on | Browser, face off |
|---|---|---|---|
| SİZ (23–42) | SİZ 0.928 | SİZ 0.927 | SİZ 0.929 |
| AD (46–57) | AD 0.926 | AD 0.926 | AD 0.926 |
| NƏDİR (61–85) | NƏDİR 0.913 | NƏDİR 0.925 | NƏDİR 0.923 |

| Speed (in-app browser pane) | |
|---|---|
| Recognizer load (manifest + 6.6 MB model + 14.2 MB WASM, dev server) | 0.47 s |
| One sign, 12–25 frames | 5–8 ms (first call 26 ms) |
| Landmarks, three models | 60 ms per frame (88 ms in E4; same pane, so the live-camera check is still open) |

Two export bugs, found and fixed on the way:
- **The ONNX graph only took 32 frames.** `nn.MultiheadAttention` fixed the traced length (32) into a
  reshape, so any other clip length fails in onnxruntime (`{20,1,192}` → `{32,4,48}`). This affects every
  `model.onnx` of runs 2–5. Export now writes the same attention out with the same weights. Its outputs
  match the training forward pass to 5e-7 in PyTorch and 2e-6 in onnxruntime at T = 7, 32 and 64.
- **The export check compared against a model in training mode.** `torch.onnx.export` restores the
  wrapper module's mode afterwards, and a new wrapper is in training mode, so dropout and batch
  statistics were on in the comparison. The wrapper is now put in eval mode first.

---

## E6 — Word mode: cutting continuous signing into words (browser)

`src/tercume/s2w.js` (`SignToWords`) + `src/tercume/segment.js`, with the Python reference
`ml/azsl/segment.py`. In the app: Jest → Mətn, "Nə tanınsın: sözlər".

Method (no training; version 2 since the held-out evaluation below, which chose the numbers in
step 3 on val; version 1 used windows of 12, 18 and 26 frames, p ≥ 0.5, overlap ≤ 25 %):
1. **Activity.** A frame is active when a hand is seen with its wrist above the rest line: shoulder
   line + 1.0 shoulder width. In AzSLD the hands rest in the lap, 1.25–1.3 shoulder widths below the
   shoulders, and are mostly not detected there.
2. **Spans.** A span opens after 3 active frames and closes after 8 resting ones, with 8 frames of
   context on both sides (the training margin). Words appear when the hands go down.
3. **Words inside a span.** Continuous signing has no rest between signs, so the model chooses the cuts.
   Candidates are the whole span plus windows of 16, 24 and 32 frames every 3 frames, centred where the
   hands are up. They are scored by top-1 probability, then greedy non-maximum suppression runs (no
   overlap between kept windows, p ≥ 0.8), and neighbours with the same word merge. Isolated words
   (rest → sign → rest, like Words_200) usually win as the whole span. If no window reaches p ≥ 0.8, the
   app shows the most confident one as an unsure guess ("SİZ?", dashed). This is display only and is
   not counted in the evaluation.

**Python and browser give the same cuts** (`node tools/verify_segment.mjs` against
`ml/fixtures/segment_v<N>.json`, written by `ml/make_fixture.py`; equal for v1 and v2):

| Step | Equal |
|---|---|
| frame activity | 8 / 8 random cases (320 frames) |
| spans (online in JS, offline in Python) | 60 / 60 random sequences (135 spans) |
| candidate windows | 30 / 30 |
| choice + merge | 30 / 30 |

**On the E4 recording** ("Sizin adınız nədir?", *train* split: this checks the mechanism, not
accuracy), in the app, video file processed frame by frame:

| | SİZ (annotated 23–42) | AD (46–57) | NƏDİR (61–85) | Span split |
|---|---|---|---|---|
| Python reference, run 4d | SİZ 23–40, 0.932 | AD 44–61, 0.928 | NƏDİR 68–85, 0.925 | 53 model calls |
| Browser, run 4d, 3 trackers | SİZ 22–47, 0.937 | AD 46–57, 0.926 | NƏDİR 58–83, 0.930 | 155 ms |
| Browser, run 5a, no face tracker | SİZ 25–45, 0.923 | AD 46–57, 0.915 | NƏDİR 61–86, 0.919 | 164 ms |
| Browser, run 5a, v2 defaults | SİZ 22–37, 0.924 | AD 46–61, 0.908 | NƏDİR 67–90, 0.918 | 0.56–0.61 s (56 windows) |

The whole span as one sign gives SİZ 0.244, so cutting is needed for sentences. The first prototype,
without the "centre where the hands are up" rule and without merging, found the three words plus a
duplicate SİZ and a spurious AYAQ while the hands went down.

| Speed (in-app browser pane, this recording) | |
|---|---|
| Landmarks, hands + body (5a: no face tracker, see run 5) | 39.9 ms per frame (25 fps) |
| Landmarks, hands + body + face | 52.5 ms per frame (19 fps) |
| One window, 12–32 frames | 3–8 ms earlier in the session, 7–12 ms later (machine load) |
| Splitting one 70-frame span (~50 windows) | 0.16–0.6 s after the hands go down |

The face tracker is loaded only if the model needs it: when the manifest's validation macro-F1
without face is more than 0.01 below with face (`needsFace` in s2w.js). For 5a the gap is 0.0007.

A bug found on the way: MediaPipe's video mode needs increasing timestamps, and a second video (or a
video after the camera) restarted them at 1 ms and failed. Word mode now keeps one increasing clock.

### Held-out sentences (notebook 05, signers never seen in training)

Every val / test sentence recording runs through word mode as in the browser: run 5a, face off,
activity → spans → windows → non-maximum suppression (`ml/azsl/segment_eval.py`). The detected words
are matched with the annotated glosses: same word, frames overlap, one to one by largest overlap.

| | Val | Test |
|---|---|---|
| Recordings | 1,545 | 1,484 |
| Annotated signs | 6,891 | 7,577 |
| … in the 200-word vocabulary | 4,668 (68 %) | 4,663 (62 %) |

- **Recall:** the share of in-vocabulary annotated signs that were found as the right word.
- **Precision:** the share of all detections that are right. A word shown on an out-of-vocabulary sign
  still counts as wrong.
- **Precision, in-vocabulary:** the same, leaving out detections that only overlap out-of-vocabulary
  signs.
- **WER:** word error rate of the detected sequence against the in-vocabulary glosses.
- **Merged:** the confirmed word-form families count as one word.

All 270 configurations (`segment_eval.GRID`: rest line, window lengths, p threshold, overlap) were
compared **on val only**. Test was scored once, only with three configurations fixed beforehand:

| Configuration | Val P / R / F1 | **Test P / R / F1** | Test P, in-vocab. | Test WER (in-vocab.) | Test F1 merged | Boundary error, start / end |
|---|---|---|---|---|---|---|
| **Chosen on val = v2**: windows 16/24/32, p ≥ 0.8, no overlap, rest line 1.0 | 0.642 / 0.775 / 0.703 | **0.582 / 0.724 / 0.645** | 0.812 | 0.64 (0.33) | 0.677 | 4.4 / 5.0 frames |
| v1 defaults: windows 12/18/26, p ≥ 0.5, overlap ≤ 25 % | 0.457 / 0.903 / 0.607 | 0.413 / 0.859 / 0.558 | 0.649 | 1.23 (0.48) | 0.593 | 3.7 / 4.6 frames |
| Baseline: each span is one word (best on val) | 0.752 / 0.147 / 0.246 | 0.691 / 0.131 / 0.220 | 0.712 | 0.87 (0.87) | 0.227 | 44 / 38 frames |
| Oracle: annotated boundaries given (top-1) | recall 0.892 | recall 0.870 | | | merged 0.927 | |

On val, the window lengths matter most: best F1 is 0.703 with 16/24/32, against 0.682–0.686 with the
other sets. The p threshold comes next: best F1 rises from 0.663 at p ≥ 0.3 to 0.703 at p ≥ 0.8. The
rest line barely matters (best F1 0.698–0.703 for 0.8 / 1.0 / 1.2 shoulder widths).

Observations (held-out):
- **v1 found about two words per real sign** on unseen signers: 9,709 detections for 4,663
  in-vocabulary signs. v2 outputs 5,805 and raises test F1 from 0.558 to 0.645.
- **Most remaining errors are signs outside the vocabulary.** 32–38 % of the annotated signs in these
  sentences are not among the 200 words, and the model gives them a known word with high confidence.
  Leaving those detections out, precision is 0.81, and WER drops from 0.64 to 0.33. Next experiment:
  an "unknown sign" class, trained on the out-of-vocabulary sentence signs of the train signers.
- **Cutting costs about 15 points of recall:** 0.72 found against 0.87 when the boundaries are given.
  Boundaries of the found words are within 4–5 frames (0.15 s) of the annotation.
- **Per word (test, ≥ 10 signs):** 65 of 105 words have recall ≥ 0.8, none has 0. The lowest are
  word forms of a family: MƏNİM 0.02 (found as MƏN), ONUN 0.26 (O), BİLƏR 0.39 (BİLMƏK), ORDA 0.31
  (ORA), İSTƏYİRƏM 0.47 (İSTƏMƏK). Merged scoring recovers part of this (F1 0.645 → 0.677). Also
  ÜÇÜN 0.48 and "2" 0.47.
- Treating each span as one word is precise (0.69) but finds only 13 % of the signs: in AzSLD
  sentences the hands rarely rest between words.

### With the unknown-sign class (notebook 05 v3, run 6 models)

The three run 6 models (E3) went through the same held-out evaluation. To keep the run short, the grid
was narrowed to the window set and rest line that won before (16/24/32 frames, 1.0), with a wider
threshold range (p ≥ 0.2 … 0.9) and overlap 0 / 25 / 50 %. The model and the configuration were
chosen on val; test was scored once.

Best val F1 per model (over overlap), by threshold:

| min p | 6a weight 1 | 6b weight 4 | 6c weight 8 |
|---|---|---|---|
| 0.3 | 0.704 | 0.710 | 0.729 |
| 0.4 | 0.707 | 0.715 | 0.733 |
| 0.5 | 0.713 | 0.720 | **0.736** |
| 0.6 | 0.711 | 0.725 | 0.734 |
| 0.7 | 0.693 | 0.726 | 0.729 |
| 0.8 | 0.627 | 0.722 | 0.706 |
| 0.9 | 0.540 | 0.542 | 0.562 |

Chosen on val: **6c (weight 8), p ≥ 0.5, overlap ≤ 25 %**. Test, against the browser model so far:

| Model + settings | Val F1 | Test P / R / F1 | Test WER | Test F1 merged | Test P, in-vocab. |
|---|---|---|---|---|---|
| 5a + v2 (p ≥ 0.8, no overlap), browser so far | 0.703 | 0.582 / 0.724 / 0.645 | 0.640 | 0.677 | 0.812 |
| **6c + p ≥ 0.5, overlap ≤ 25 %** | **0.736** | **0.671 / 0.724 / 0.696** | **0.487** | **0.749** | 0.768 |
| 6c + v2 (p ≥ 0.8, no overlap) | 0.671 | 0.762 / 0.520 / 0.618 | 0.540 | 0.638 | 0.870 |

The oracle (annotated boundaries given) is lower for 6c than for 5a: test top-1 0.814 vs 0.870. That is
the known-word cost seen in E3, and 2–5 % of known signs are now rejected.

Observations:
- **The unknown class improves word mode on unseen signers**: test F1 0.645 → 0.696 and WER 0.640 →
  0.487 at the same recall (0.724). Precision rises from 0.58 to 0.67 because fewer
  out-of-vocabulary signs are shown as words.
- **The best threshold depends on the model.** With an unknown class, windows over unknown signs are
  already absorbed by `<unk>`, so a lower threshold (0.5) keeps more real words. The v2 threshold (0.8)
  costs 6c a fifth of its recall. So the word-mode settings now travel with the model: `manifest.json`
  → `segment` (written by `make_manifest.py --segment`), and the browser applies them.
- 6c was trained with run 6's checkpoint rule (val Words_200 macro-F1), which saved an early
  checkpoint. Run 7 chooses on open-set accuracy instead.

### Run 7 models in word mode (notebook 05 v4)

The same narrowed grid as v3, so val F1 can be compared with the run 6 models directly.

| min p | 7a weight 1 | 7b weight 4 |
|---|---|---|
| 0.3 | 0.755 | 0.766 |
| 0.5 | 0.762 | 0.775 |
| 0.6 | 0.764 | 0.779 |
| 0.7 | 0.767 | **0.782** |
| 0.8 | 0.765 | 0.772 |
| 0.9 | 0.698 | 0.670 |

Chosen on val: **7b, p ≥ 0.7, overlap ≤ 50 %** (val F1 0.782; best run 6 model 0.736, 5a 0.703). Test,
scored once:

| Model + settings | Val F1 | Test P / R / F1 | Test WER (in-vocab.) | Test F1 merged | Test P, in-vocab. | Oracle top-1, test |
|---|---|---|---|---|---|---|
| 5a + v2, browser until now | 0.703 | 0.582 / 0.724 / 0.645 | 0.640 (0.33) | 0.677 | 0.812 | 0.870 |
| 6c + p ≥ 0.5, overlap ≤ 25 % | 0.736 | 0.671 / 0.724 / 0.696 | 0.487 | 0.749 | 0.768 | 0.814 |
| **7b + p ≥ 0.7, overlap ≤ 50 %** | **0.782** | **0.709 / 0.763 / 0.735** | **0.445 (0.33)** | **0.765** | 0.807 | 0.838 |
| 7b + v2 (p ≥ 0.8, no overlap) | 0.723 | 0.768 / 0.611 / 0.680 | 0.465 | 0.710 | 0.860 | |

- **On unseen signers, word mode improves from F1 0.645 to 0.735** (WER 0.640 → 0.445). Precision
  and recall both rise: precision because unknown signs are rejected, recall because the later
  checkpoint names the known words better (oracle 0.814 → 0.838).
- **7b is the browser model now**, with its val settings in `manifest.json` → `segment`. In the app
  it reads the E4 recording as SİZ 0.93, AD 0.91, NƏDİR 0.93 (train split, mechanism check). A span
  whose best window is `<unk>` shows a "naməlum" chip.

### Every learnable word in word mode (notebook 05 v5, run 8 models)

Up to v4, recall and WER counted only the annotated signs of the 200 words, which is what a 200-word
model can know. A model with 768 words has to be compared on the same reference, so v5 adds metrics over
**all annotated signs**: `recall_all` = matched / all annotated signs, `f1_all` with the same precision,
`wer_all` against every annotated gloss. The model and its configuration are chosen on val `f1_all`;
test is scored once per model at its own val-best configuration. From v5 the spelling variants (E3)
count as one word in the references and in every model's labels, so 7b's numbers differ slightly from v4.

Best val `f1_all` per model (over overlap), by threshold:

| min p | 7b (200 words) | 8a (768, seed 1) | 8b (768, seed 2) |
|---|---|---|---|
| 0.3 | 0.632 | 0.754 | 0.742 |
| 0.5 | 0.639 | 0.770 | 0.758 |
| 0.6 | **0.641** | 0.775 | **0.765** |
| 0.7 | 0.641 | **0.779** | 0.764 |
| 0.8 | 0.628 | 0.765 | 0.755 |
| 0.9 | 0.527 | 0.637 | 0.627 |

Test (1,484 recordings of the 5 test signers, 7,577 annotated signs), each model at its val-best setting:

| Model + settings | Val f1_all | Test precision | Test recall_all | **Test f1_all** | **Test wer_all** | Matched signs | Test f1 / WER, own vocabulary | Test f1 merged |
|---|---|---|---|---|---|---|---|---|
| 7b, p ≥ 0.6, overlap ≤ 50 % | 0.641 | 0.699 | 0.488 | 0.575 | 0.567 | 3,697 | 0.737 / 0.451 | 0.769 |
| **8a, p ≥ 0.7, overlap ≤ 25 %** (chosen on val) | **0.779** | **0.785** | 0.745 | **0.765** | **0.319** | 5,646 | 0.768 / 0.317 | 0.789 |
| 8b, p ≥ 0.6, overlap ≤ 25 % | 0.765 | 0.752 | 0.767 | 0.759 | 0.331 | 5,813 | 0.763 / 0.330 | 0.790 |
| 8a + v2 defaults (p ≥ 0.8, no overlap) | 0.736 | 0.824 | 0.629 | 0.714 | 0.389 | | | |

Oracle (annotated boundaries given), test top-1 of all annotated signs: 7b 0.519, 8a 0.829, 8b 0.829.

Observations:
- **Learning every word changes word mode most:** on whole sentences of unseen signers, 8a finds
  5,646 of the 7,577 signs instead of 3,697 (recall 0.488 → 0.745). F1 over all signs goes from 0.575
  to 0.765, and the word error rate from 0.567 to 0.319.
- **Precision rises too** (0.699 → 0.785), although the unknown class is now weak (run 8). A sign that
  used to be "unknown" is now mostly a word the model knows, so it does not have to be rejected.
- Even counted on its own vocabulary, 8a is at least as good as 7b (F1 0.768 vs 0.737, WER 0.317 vs
  0.451), so the extra words do not cost the 200.
- The two seeds differ by 0.006 in test `f1_all`; val chose 8a.

### Spelling variants merged in training (notebook 05 v6, run 9a)

Same evaluation as v5. 8a was scored again as the reference and gave identical numbers.

| Model + settings | Val f1_all | Test precision | Test recall_all | Test f1_all | Test wer_all | Test f1 merged |
|---|---|---|---|---|---|---|
| 8a (768 words), p ≥ 0.7, overlap ≤ 25 % | **0.779** | 0.785 | 0.745 | **0.765** | **0.319** | 0.789 |
| 9a (756 words, spellings merged), p ≥ 0.6, overlap ≤ 25 % | 0.773 | 0.753 | 0.768 | 0.760 | 0.330 | 0.791 |

Merging the spelling variants makes no difference in word mode (−0.006 val, −0.005 test, one seed each,
inside the 8a / 8b seed difference). It stays, as a correction of the labels, not as a gain.

### The side camera in word mode (notebook 05 v7, run 10 models)

Same evaluation, no face (the browser's mode). Best val `f1_all` by threshold:

| min p | 8a (front only) | 10a (+ side, seed 1) | 10b (+ side, seed 2) |
|---|---|---|---|
| 0.5 | 0.770 | 0.757 | 0.753 |
| 0.6 | 0.775 | 0.763 | 0.759 |
| 0.7 | **0.779** | **0.767** | **0.759** |
| 0.8 | 0.765 | 0.753 | 0.735 |

| Model + settings | Val f1_all | Test precision | Test recall_all | Test f1_all | Test wer_all | Test f1 merged | Oracle top-1 of all signs, val / test |
|---|---|---|---|---|---|---|---|
| 8a, p ≥ 0.7, overlap ≤ 25 % | **0.779** | 0.785 | 0.745 | 0.765 | 0.319 | 0.789 | 0.850 / 0.829 |
| 10a, p ≥ 0.7, overlap ≤ 50 % | 0.767 | 0.750 | 0.795 | **0.772** | 0.345 | 0.793 | 0.847 / 0.842 |
| 10b, p ≥ 0.7, overlap ≤ 25 % | 0.759 | 0.776 | 0.763 | 0.769 | 0.320 | 0.797 | 0.847 / 0.843 |

- **On frontal sentence recordings the side camera neither helps nor hurts word mode.** Averaged over
  the two seeds of each recipe, it is −0.009 on val (0.772 → 0.763) and +0.008 on test (0.762 → 0.770);
  the seed-to-seed difference is 0.006–0.014. With the true boundaries (oracle) the picture is the same:
  val 0.850 vs 0.847, test 0.829 vs 0.842.
- Val alone, on this criterion, picks 8a. What frontal word mode cannot see is the camera angle: on the
  val signers seen from the side, single-sign top-1 is 0.841 for 10a against 0.550 for the frontal-only
  9a, and a webcam is rarely exactly in front of the user.
- **Choice for the browser: run 10a's recipe** (side camera, no face, seed 1, p ≥ 0.7, overlap ≤ 50 %),
  for equal frontal word mode and much better robustness to the angle. Both reasons come from val
  numbers; the test numbers were not used for the choice. Run 11 trains this recipe on train + val
  signers (E3).

### The final model in word mode (notebook 05 v9, run 11)

Run 11 was trained on the val signers too, so it cannot be tuned on them: its settings are 10a's val
choice (p ≥ 0.7, overlap ≤ 50 %), fixed before its test (`FIXED`). 10a was scored again in the same run
and gave the same numbers as v7. (v8 stopped at the start: run 11's notebook version ended in an error in
its plotting cell, and Kaggle attaches only complete versions as inputs, so the model went in as a private
dataset, `kaggle_run.py model-dataset`.)

| Model | Training signers | Test precision | Test recall_all | **Test f1_all** | **Test wer_all** | Test f1 merged | Oracle top-1 of all signs, test |
|---|---|---|---|---|---|---|---|
| 7b (browser until now, 200 words) | 27 | 0.699 | 0.488 | 0.575 | 0.567 | 0.769 | 0.519 |
| 10a | 27 | 0.750 | 0.795 | 0.772 | 0.345 | 0.793 | 0.842 |
| **11 (final, browser)** | 34 | 0.743 | 0.795 | **0.768** | **0.350** | 0.793 | 0.842 |

- In word mode the seven extra signers change nothing (−0.004 f1_all), even with the true boundaries
  (oracle 0.842 for both); their gain shows only in single-sign macro-F1 (E3, run 11).
- **Against the browser model before this work (7b):** on whole sentences of unseen signers, recall over
  all signs 0.488 → 0.795, F1 0.575 → 0.768, word error rate 0.567 → 0.350. The model now knows 756
  words, without the face tracker, and is robust to the camera angle.

**In the app** (dev server, the browser pane, run 11 installed with its word-mode settings): the E4
recording ("Sizin adınız nədir?", train split, a mechanism check) is read as SİZ 0.72 (frames 23–39),
AD 0.93 (41–57), NƏDİR 0.93 (65–81); annotated 23–42, 46–57, 61–85. No face tracker is loaded, 756 words
are listed, 148 frames took 13.9 s (94 ms per frame in the pane).

### Unseen sentences, fairly: run 12 in word mode (notebook 05 v10)

The "unseen sentences" rows above used models trained on the train signers' recordings of those
sentences. Run 12 (E3) is 10a without them. Notebook 05 v10 chose its settings on val as for 10a
(p ≥ 0.7, overlap ≤ 25 %, the same windows): val f1_all 0.750, test 0.740, WER 0.346 (spellings merged).
Re-scored with the same-sign merge (E7), on the test recordings:

| Word model | Seen sentences F1 / WER | Unseen, all signs F1 / WER | Unseen, learnable words only F1 / WER |
|---|---|---|---|
| 10a (trained on the held-out sentences) | 0.795 / 0.322 | 0.776 / 0.337 | 0.814 / 0.307 |
| 12 (not) | 0.795 / 0.290 | **0.572 / 0.526** | **0.702 / 0.423** |

- **The unseen-sentence numbers of word mode above were too high.** On sentences no training recording
  contains, F1 falls from 0.795 to 0.572, and to 0.702 even when only words with training signs count.
  A sign in a new sentence context looks different, and other signers' recordings of the same sentence
  were a large part of what made those sentences easy.
- On the seen sentences run 12 equals 10a (F1 0.795), so the loss is specific to the left-out sentences.

**Open:** a live-webcam test; live-camera speed (the pane is not a real camera).

---

## E7 — Continuous recognition: a sentence in one run (notebook 06)

Word mode (E6) cuts the stream into windows and asks the isolated-sign model about each; the words of a
sentence appear when the hands go down. The continuous model labels **every frame** instead: a word, or
`<blank>` (no sign). It is trained on whole sentence recordings, so it uses all frames, including the
49 % between signs that no model had used (1.05 M frontal frames + the side camera's), and both cameras.
In the browser the words come out while the sentence is being signed.

| | |
|---|---|
| Model | run 10a's network (Conv1D + Transformer, 1.75 M parameters, 400 features, no face) with a label per frame (`SeqNet`) |
| Labels | 734: `<blank>`, 732 words (run 10's vocabulary with the 24 same-sign forms merged, E3), `<unk>` |
| Boundaries | frames within 1 of an annotated boundary are not scored (the annotations are ±1–2 frames uncertain) |
| Train | 6,358 frontal recordings of train signers (1.39 M frames) + 5,775 aligned side views, random 48–160-frame windows, the isolated-sign augmentation; frames weighted by label frequency^−0.5 |
| Left out of training | the 49 sentences reserved as unseen (`heldout_sentence`): 717 train recordings |
| Val / test | 1,545 / 1,484 frontal recordings (166 / 165 of unseen sentences) + their side views |
| Checkpoint | best val F1 over all annotated signs (default decoding) |
| As in the browser | the model runs on the last 96 frames every 8 frames; a frame is fixed 24 frames (0.8 s) after it; decode settings chosen on val, test scored once |
| Word mode, same terms | 10a's test detections (E6 v9) re-scored with the same-sign merge: F1 0.793, WER 0.324; on the unseen sentences F1 0.776, WER 0.337 |

### Notebook 06 v2: from scratch vs from run 10a

Per epoch (seq_init, default decoding, whole recordings): val frame accuracy 0.810 → 0.905, val F1
0.755 → 0.843 (epoch 1 → 58). From scratch reaches the same by epoch 50 (F1 0.839). 60 epochs, 67–69 min.

| Run | Best epoch | Decoding (val) | Val F1 / WER | Test precision / recall | **Test F1 / WER** | Test frame accuracy | Test side view F1 | **Unseen sentences (test, 165)** F1 / WER |
|---|---|---|---|---|---|---|---|---|
| seq_scratch | 50 | smooth 9, p ≥ 0.3, ≥ 4 frames, gap 4 | 0.907 / 0.136 | 0.919 / 0.900 | **0.909 / 0.130** | 0.904 | 0.887 | 0.584 / 0.513 |
| seq_init (from 10a) | 58 | smooth 5, p ≥ 0.4, ≥ 8 frames, gap 4 | 0.909 / 0.132 | 0.925 / 0.892 | **0.908 / 0.130** | 0.906 | 0.892 | 0.609 / 0.482 |
| word mode (10a), for comparison | — | — | — | 0.770 / 0.816 | 0.793 / 0.324 | — | — | 0.776 / 0.337 |

Latency on val (seq_init): fixing a frame 12 frames after it gives F1 0.894, 24 frames 0.909, 40 frames
0.913; the whole recording at once 0.924.

Observations (v2):
- **On AzSLD's sentences the continuous model is far better than word mode:** test F1 0.908 against
  0.793, word error rate 0.130 against 0.324, on signers it never saw. The words come out 0.8 s after
  they are signed, with no pause between them.
- **On sentences it never trained on it is much worse** (F1 0.61 against 0.78). Two reasons, both
  measured: 19 % of the signs in those sentences are words with no training sign outside them (word mode
  had them, the continuous model could not), and that alone explains only part of the drop (frame accuracy
  would fall to about 0.82; it falls to 0.726). The rest is the model leaning on the word order of the 492
  training sentences: every test signer signs the same sentences as the train signers.
- So v2 is a sentence recognizer for AzSLD's sentences, not yet a general one. Real users sign new
  sentences, so the number that matters is the unseen-sentence one. v3 tries to fix that.
- Starting from 10a changes little in the end (test F1 0.908 vs 0.909; unseen 0.609 vs 0.584).
- **Corrected in v5:** the word-mode numbers here come from 10a, which had trained on the held-out
  sentences. A word model that has not (run 12) gets 0.572 on them, so seq_scratch (0.584) was not behind.

### Notebook 06 v3: spliced sentences and short context, chosen on unseen sentences

Two ways to stop the model leaning on the word order of the 492 sentences, both started from 10a and both
choosing the checkpoint on the val recordings of the unseen sentences (`select='f1_unseen'`, all signs):

- **seq_splice:** half the training samples are new sentences: 2–6 signs from different recordings of the
  same camera in random order, moved to the first sign's shoulder position, joined by a 3-frame cross-fade
  that is not scored.
- **seq_short:** 24–64-frame training windows (one or two signs of context), streamed with 48-frame
  windows and a 16-frame (0.53 s) delay.

| Run | Best epoch | Val F1 | Val unseen F1 | Test F1 / WER | Test side view F1 | **Test unseen F1 / WER** | Test unseen, learnable only (notebook) |
|---|---|---|---|---|---|---|---|
| seq_splice | 1 | 0.783 | 0.695 | 0.795 / 0.286 | 0.737 | 0.629 / 0.472 | 0.689 |
| seq_short | 1 | 0.789 | 0.695 | 0.791 / 0.302 | 0.722 | 0.635 / 0.471 | 0.705 |

Per epoch (default decoding), the val unseen F1 is highest at epoch 1 (0.583 / 0.589), falls to
0.46 / 0.42 by epochs 3–8 and climbs back to 0.53 / 0.52 by epoch 60, while the val F1 over all
recordings rises to 0.804 / 0.819 (v2: 0.843). So both runs kept epoch 1, which is 10a with one epoch of
training.

**Why, and what was wrong with the measurement.**
- **10a has seen the held-out sentences.** Notebook 04 trains on every sign of the train signers,
  including their recordings of the 49 held-out sentences. A sentence model started from 10a knows those
  sentences' words at epoch 1, also the 19 % of signs whose word occurs only there, and forgets them while
  training on sentences that never contain them. Word mode with 10a is not an unseen-sentence test either.
- **The selection counted unlearnable signs.** With 19 % of the unseen sentences' signs out of reach, the
  per-epoch score mostly measured that forgetting, not word order.
- **The "learnable only" filter was too strict for word mode:** it removed the other signs' annotations
  but kept the detections on them as errors. From v5 on, detections that overlap only removed signs are
  dropped (`continuous.score(keep=...)`).

Re-scored the same way (test, 165 recordings of unseen sentences, words with ≥ 10 train signs outside the
held-out sentences; all systems with the same-sign merge):

| System | Seen sentences F1 / WER | Unseen, all signs F1 / WER | **Unseen, learnable only F1 / WER** |
|---|---|---|---|
| word mode, 10a (has seen the held-out sentences) | 0.795 / 0.322 | 0.776 / 0.337 | 0.814 / 0.307 |
| seq_splice (epoch 1, from 10a) | 0.815 / 0.264 | 0.629 / 0.472 | 0.770 / 0.324 |
| seq_short (epoch 1, from 10a) | 0.809 / 0.281 | 0.635 / 0.471 | 0.773 / 0.330 |

**Sentence suggestion** (`ml/sentence_match.py`: nearest of the 492 sentences, sign sequences from train
signers' annotations; one test recording = one sentence). With the annotated signs as input (a perfect
recognizer) it is right for 97.4 % of the test recordings at the browser's threshold (distance ≤ 0.34),
97.0 % for unseen sentences. With seq_splice's detections: a suggestion for 72.8 % of the recordings,
95.7 % of them right (69.7 % of all; seen sentences 73.8 %, unseen 37.6 %). The threshold was set before
and is not tuned on test.

### Notebook 06 v5: a fair test on unseen sentences

Nothing in this comparison has seen the 49 held-out sentences: word mode uses run 12 (E3, scored in E6 by
notebook 05 v10), and the three continuous runs are trained from scratch. Each continuous run chooses its
checkpoint and its decoding on the val recordings of the unseen sentences, counting only words with
≥ 10 train signs outside them (`select='f1_unseen_learnable'`; detections on the other signs are then
neither right nor wrong). The three runs: v2's recipe (`seq_plain`), half the samples spliced
(`seq_splice`), 24–64-frame windows with a 48-frame stream (`seq_short`).

| Run | Best epoch | Minutes | Val F1 / WER | Val unseen F1 / WER | **Val unseen, learnable** F1 / WER | Test F1 / WER | Test side view F1 / WER |
|---|---|---|---|---|---|---|---|
| seq_plain | 48 | 88 | 0.901 / 0.140 | 0.618 / 0.477 | 0.747 / 0.340 | 0.905 / 0.132 | 0.886 / 0.157 |
| **seq_splice** | 59 | 97 | 0.886 / 0.158 | 0.668 / 0.408 | **0.811 / 0.247** | 0.893 / 0.143 | 0.859 / 0.189 |
| seq_short | 57 | 67 | 0.881 / 0.169 | 0.623 / 0.470 | 0.758 / 0.305 | 0.883 / 0.165 | 0.854 / 0.205 |

All three chose decoding with ≥ 10 frames per word, p ≥ 0.3, gap 2 (smoothing 3 / 3 / 1). Per epoch
(default decoding) every curve now rises to the end (seq_splice val unseen learnable 0.494 at epoch 10,
0.609 at 39, 0.625 at 59): with nothing seen before, there is nothing to forget.

Test, every system scored the same way (`same_sign` merge; seen = the 1,319 test recordings of the other
443 sentences, unseen = the 165 of the held-out ones):

| System | Seen sentences F1 / WER | Unseen, all signs F1 / WER | **Unseen, learnable words** F1 / WER |
|---|---|---|---|
| word mode, run 12 | 0.795 / 0.290 | 0.572 / 0.526 | 0.702 / 0.423 |
| seq_plain | **0.941 / 0.087** | 0.581 / 0.505 | 0.718 / 0.369 |
| **seq_splice** | 0.924 / 0.107 | **0.621 / 0.444** | **0.774 / 0.285** |
| seq_short | 0.916 / 0.126 | 0.595 / 0.490 | 0.747 / 0.340 |

Sentence suggestion on test (`sentence_match.py`, browser threshold 0.34):

| System | Suggested | Right of suggested | Right of all: seen / unseen sentences |
|---|---|---|---|
| seq_plain | 0.887 | 0.960 | 0.925 / 0.267 |
| seq_splice | 0.879 | 0.957 | 0.899 / 0.382 |
| seq_short | 0.867 | 0.962 | 0.895 / 0.339 |

Observations (v5):
- **The continuous model is better than word mode on every part of the test.** On sentences no model has
  seen, seq_splice gets F1 0.621 against 0.572 (all signs) and 0.774 against 0.702 (learnable words), with a
  word error rate of 0.285 against 0.423. On the other sentences it is far ahead (0.924 against 0.795).
- **Splicing helps on new sentences** (val unseen learnable 0.811 against 0.747 without it, test 0.774
  against 0.718), at a small cost on the known sentences (0.924 against 0.941): the model leans less on
  the 492 sentences' word order. Short context helps less (0.758 / 0.747) and is the weakest on the
  known sentences.
- **Every model is much weaker on new sentences**, word mode included (E6 v10). The v2 and v3 numbers that
  said otherwise compared with a word model that had trained on those sentences.
- The suggestion is right for 90 % of known-sentence recordings and rarely wrong when it is shown (96 %).
  The held-out sentences are in the list (only the model has not trained on them), and there it is right
  for 38 %, limited by the weaker recognition. A sentence that is not in AzSLD cannot be suggested.
- **Choice (on val): seq_splice's recipe.** The model in the browser is trained with it on all data (v6).

In the app (dev server, the browser pane, seq_splice installed): the E4 recording (train split, a mechanism
check) gives SİZ 0.58 (frames 22–42), AD 0.81 (42–59), NƏDİR 0.82 (59–88) in one run, annotated 23–42,
46–57, 61–85, and the suggestion "Sizin adınız nədir ?" (distance 0). `verify_cont_model.mjs`: logits
within 4.3e-6 of PyTorch, every frame's argmax equal. 148 frames took 12.9 s in the (hidden) pane.

### Notebook 06 v6: the final model, on all sentences and train + val signers

seq_splice's recipe with everything fixed on val before: 60 epochs, saved at epoch 59, decoding smooth 3,
p ≥ 0.3, ≥ 10 frames, gap 2. Trained on the train **and** val signers (34) and **every** sentence, the 49
held-out ones included: about 8,600 frontal recordings and their side views. The 5 test signers stay unseen, so
its test is still signer-independent, but no test sentence is new to it any more. 94 min on a T4.

| Model | Test precision / recall | **Test F1 / WER** | Test frame accuracy | Test side view F1 / WER | Suggestion right (of all / when shown) |
|---|---|---|---|---|---|
| seq_splice (v5: 27 signers, without the held-out sentences) | 0.909 / 0.877 | 0.893 / 0.143 | 0.894 | 0.859 / 0.189 | 0.842 / 0.957 |
| **final_splice** | 0.939 / 0.915 | **0.927 / 0.105** | 0.916 | **0.897 / 0.144** | **0.912 / 0.977** |
| word mode, run 11 (the browser's word model; E6 v9, spellings merged, not the same-sign forms) | | 0.768 / 0.350 | | | |

- **final_splice is the browser's sentence model** (`public/tercume/assets/cont_model/`). On AzSLD sentences
  signed by people it has never seen it finds the words with F1 0.927 and a word error rate of 0.105
  (word mode: 0.768 / 0.350), and names the right AzSLD sentence for 91 % of the recordings.
- For sentences outside AzSLD the honest estimate is v5's: F1 about 0.62 over all signs and 0.77 over the
  words it knows (word mode 0.57 / 0.70). The app says so under the sentence mode.
- `verify_cont_model.mjs`: logits within 4.3e-6 of PyTorch, argmax equal on every frame. In the app the E4
  recording gives SİZ 0.56 (22–42), AD 0.82 (42–59), NƏDİR 0.85 (59–88) and "Sizin adınız nədir ?".

### What the final model still gets wrong (test, frontal camera)

Words_200 clips are cut from the sentence recordings (same recording, same frames, 99 % match an annotation
within 2 frames), so the continuous model already uses all of AzSLD's sentence data of train and val
signers; only the 5 test signers are left out, on purpose. Of final_splice's 7,577 annotated test signs:

| Outcome | Share |
|---|---|
| right | 0.915 |
| missed (nothing detected there) | 0.041 |
| another word detected | 0.034 |
| not in the vocabulary | 0.010 |
| detections with no sign there (of the signs) | 0.005 |

- **Short signs are missed:** recall 0.336 for signs under 8 frames (211), 0.89–0.95 for longer ones.
  The weakest words are fingerspelled letters (E 0.53, N 0.66, İ 0.66, A 0.67, L 0.67; median recall of the
  97 words with ≥ 15 test signs 0.94). Letters and digits are 9.2 % of all signs, median 13 frames long
  (words 22), 28 % shorter than the 10 frames that decoding requires (`min_len` 10).
- **Confusions** are few and mostly between signs that look alike or are forms of one word: MƏN → BİZ (7),
  SİZ → SƏN, HARA → HANSI, İSTƏMƏK → İSTƏYİR, DOĞMAQ → DOĞULMAQ (3–4 each).

### Notebook 06 v7: a shorter minimum for letters (CPU, no training)

Decoding v2 (`CONTINUOUS_VERSION` 2, `continuous.js` and fixture `continuous_v2` with it) takes an optional
`min_len_short` for single-character labels: the 33 letters and digits in the vocabulary. It was chosen on
**all** val recordings with seq_splice (v5, never saw the val signers), v5's other settings kept; then
final_splice, the browser model, was scored on test with it. Both models came from datasets
(`kaggle_run.py model-dataset`), evaluated on Kaggle CPU (no GPU quota).

| min_len_short | 3 | 4 | 5 | **6** | 8 | 10 (= v5) |
|---|---|---|---|---|---|---|
| seq_splice val F1 | 0.8896 | 0.8899 | 0.8901 | **0.8901** | 0.8895 | 0.8862 |

| Model, test | F1 / WER before | **F1 / WER with min_len_short 6** | Side view F1 / WER |
|---|---|---|---|
| seq_splice (v5), all | 0.893 / 0.143 | 0.897 / 0.136 | 0.863 / 0.182 |
| seq_splice, unseen sentences / learnable words | 0.621 / 0.774 | 0.625 / 0.780 | |
| **final_splice (browser)** | 0.927 / 0.105 | **0.931 / 0.097** | 0.902 / 0.136 |

- final_splice: signs under 8 frames are found 0.559 of the time instead of 0.336, right 0.924 instead of
  0.915, missed 0.032 instead of 0.041, detections with no sign there 0.006 instead of 0.005. Letters: L
  0.667 → 0.857, Ə 0.714 → 0.837, A 0.667 → 0.772, Y 0.750 → 0.821; E, N, İ, R and 2 left the 15 weakest.
- Installed with `install_continuous.py --eval`: the manifest takes the new decoding and test scores and
  says `continuous_version` 2 (the browser refuses a model that needs a newer decoding). In the app the E4
  recording reads as before (SİZ AD NƏDİR); 33 single-character labels get the shorter minimum.

### Notebook 06 v8: more splicing, rarer words in the spliced sentences

Its first push was refused (the weekly GPU quota of 30 h was used up); it ran after the reset. v5's protocol (held-out sentences out of
training, from scratch, epoch chosen on val unseen sentences, learnable words), decoding chosen on val from
v5's grid with v7's `min_len_short` 6. Two changes to seq_splice's recipe:

- **splice_75:** three quarters of the samples spliced instead of half.
- **splice_bal:** half spliced, but the spliced signs drawn with weight (signs of their word)^−0.5
  (`splice_power`), as the loss weighs frames: MƏN is a third of all signs, and uniformly drawn signs
  repeat a few frequent words.

| Run | Best epoch | Minutes | Val F1 / WER | **Val unseen, learnable** F1 / WER | Test F1 / WER | Test unseen F1 / learnable F1 | Test side view F1 |
|---|---|---|---|---|---|---|---|
| seq_splice (v5, decoded as in v7) | 59 | 97 | **0.890** / 0.152 | **0.811** / 0.248 | **0.897** / 0.136 | 0.625 / 0.780 | 0.863 |
| splice_75 | 52 | 105 | 0.860 / 0.184 | 0.797 / 0.264 | 0.861 / 0.179 | 0.599 / 0.755 | 0.818 |
| splice_bal | 52 | 96 | 0.882 / 0.159 | 0.797 / 0.260 | 0.887 / 0.149 | 0.617 / 0.779 | 0.848 |

- **Neither helps.** On val unseen sentences both are 0.014 below seq_splice (one run each, so within
  what a seed could change, but not better), and both lose on the known sentences: three quarters spliced
  costs 0.03 F1 there, the balanced draw 0.008. Test agrees. Half of the samples spliced, signs drawn
  uniformly, stays the recipe; the browser model (final_splice) is unchanged.
- Per epoch (default decoding) the three runs reach the same val unseen learnable F1 by epoch 55 (0.62),
  while val F1 over all recordings ends at 0.769 / 0.804 / 0.812: more splicing mostly costs real-sentence
  context, without gaining on new sentences.

### Speed, and slower cameras (notebook 06 v12)

**Model speed:** `tools/bench_cont_model.mjs` runs the browser model as the app does (features.js →
onnxruntime-web WASM, one thread, this laptop): 10.7 ms per 96-frame window (p90 11.8 ms). At 30 fps the
model runs every 8 frames, which leaves 267 ms: the model uses 4 % of it. The landmark trackers (hands,
body) are the slow part; on a weak device they may deliver 10–20 frames a second, and the browser fills
the stream back to 30 fps by linear interpolation (`Resampler`).

**Simulated:** `continuous.camera_resample` gives a recording as a camera at a lower frame rate would
(frames at k/fps, the nearest recorded frame), filled back to 30 fps exactly as the browser does (checked
against `continuous.js` on the same frames: within 4.8e-7, missing points alike). Notebook 06 v12 scores
the models at 15 and 10 fps with the decoding chosen at 30, and trains one more run under v5's protocol:
`splice_fps`, seq_splice's recipe with half the training windows given at a random 8–30 fps
(`fps_aug` 0.5). (Kaggle versions 9 and 10 of this notebook were killed before writing any output, with no
message; a smoke run, version 11, completed, and version 12, the same as 10, ran through in 143 min.)

| Model | 30 fps F1 / WER | 15 fps | 10 fps |
|---|---|---|---|
| **final_splice (browser), test** | 0.931 / 0.097 | 0.927 / 0.102 | 0.923 / 0.109 |
| seq_splice (v5), val | 0.890 / 0.153 | 0.887 / 0.155 | 0.886 / 0.156 |
| splice_fps, val | 0.891 / 0.155 | 0.888 / 0.159 | 0.886 / 0.159 |
| seq_splice, test | 0.897 / 0.136 | 0.894 / 0.139 | 0.889 / 0.146 |
| splice_fps, test | 0.897 / 0.137 | 0.897 / 0.138 | 0.892 / 0.147 |

| Model | Best epoch | Val unseen learnable F1 / WER | Test unseen F1 / learnable F1 | Test side view F1 |
|---|---|---|---|---|
| seq_splice | 59 | 0.811 / 0.248 | 0.625 / 0.779 | 0.863 |
| splice_fps | 51 | 0.818 / 0.236 | 0.637 / 0.795 | 0.862 |

- **A slower camera costs little:** from 30 to 10 fps the browser model loses 0.008 F1 on test, the v5
  model 0.004 on val. The interpolated stream is close enough to what the model was trained on.
- **Training for it is not needed:** splice_fps is level with seq_splice at every frame rate on val. Its
  0.007 on the val unseen sentences is within what one seed changes (v8: 0.014 between runs of similar
  recipes). The browser model is unchanged.

### Fingerspelled letters in sentences (notebook 06 v14)

**AzSLD's fingerspelling set** (`fingerspelling_split.csv`, landmarks from notebook 01) is 959 phone photos
of 24 static letters (40 each, from 21–32 contributors per letter except A and B, one each) and 6,400 frames
of 8 moving letters sampled from clips (a median of 6 frames per clip over 34 frames, too sparse to rebuild
the movement). The photos are portrait close-ups: a hand in 94 %, a body in 30 % of the static ones, a face
almost never. They can teach hand shapes, from another camera and framing than the sentences.

**How the browser model loses letters** (final_splice, decoding v7, test; 759 letter and digit signs, 90.3 %
right): taken for another letter 4 (0.5 %), absorbed by a neighbouring detection 41 (5.4 %: 22 by another
letter in fast spelled runs such as A-D-A, O-N-L-A-Y-N, M-E-S-S-İ-N-İ-N, 10 by the same letter doubled, 9 by a
word), nothing detected 20 (2.6 %), taken for a word 9 (1.2 %, mostly names annotated as one gloss, e.g.
HƏLİMƏ). Hand shapes are not the problem, so the photos would not help here.

**Spelled sequences in training** (`spell`: a share of the samples are 3–8 letter signs of other recordings
in a row, letters drawn with weight n^−0.5, taken before the splice draw), v5's protocol. The `letters` score
counts only letter signs, on the recordings that have them.

| Run | Best epoch | Val F1 | Val unseen learnable F1 | **Val letters** F1 (P / R) | Test F1 | Test letters F1 (P / R) |
|---|---|---|---|---|---|---|
| seq_splice (v5) | 59 | **0.890** | 0.811 | **0.853** (0.871 / 0.836) | **0.897** | **0.875** (0.902 / 0.850) |
| splice_spell15 | 47 | 0.884 | 0.793 | 0.832 (0.853 / 0.812) | 0.889 | 0.857 (0.878 / 0.837) |
| splice_spell30 | 44 | 0.882 | 0.815 | 0.831 (0.863 / 0.801) | 0.892 | 0.867 (0.887 / 0.848) |

- **Spliced letter runs make letters worse,** on val by 0.02 F1, and the known sentences a little too.
  Letters joined from different recordings do not move like real fast fingerspelling, where the hand
  flows from shape to shape in one place.
- **Decoding is not the limit either:** on seq_splice's val grid, letters F1 is 0.855 without smoothing,
  0.853 with the chosen smoothing 3, 0.846 / 0.839 with 5 / 9.
- What is left is fast spelled runs; more real fingerspelled sentences would be the remedy.
- **Isolated letters are another matter:** run 10a's per-class test recall on letter signs cut from the
  sentences is 0.9–1.0 for most letters, the moving ones included (D 0.98, Y 0.96, K 1.00, Z 0.80, Ü 0.80).
  The app's letter mode uses an older model (`public/tercume/assets/model.json`: one hand, 20 frames,
  a dense network, 35 labels with backspace / enter / space), whose own evaluation on the AzSLD photos
  (`eval.json`) is 77.7 % on static letters and 1.9 % on the 8 moving letters.

**Open:** a live-webcam test of the sentence mode; sentences from outside AzSLD signed by a real user.


---

## E8 — Letter mode: fingerspelling on the landmark pipeline (notebook 07)

The app's default mode types a word letter by letter with the hand tracker alone. Its model until now
(`public/tercume/assets/model.json` + `model.bin`, `src/tercume/model.js`) is a dense network on 20 frames ×
the first hand's 21 raw image points, with 32 letters and three control gestures (backspace, enter, space;
the page also has buttons and keys for them). It types a letter only while the hand is still.

**Data** (`azsl/letters.py`): every AzSLD source of letters, the hand alone (body, face and blendshapes
removed, as the letter mode runs no body tracker and most photos show none):

| Source | What | Split | Train / val / test letters |
|---|---|---|---|
| sentences | letter signs annotated in the sentence recordings, frontal + side camera; "O" only next to another spelled letter (alone it is the pronoun "o": 279 of 672 kept) | signers | 2,408 / 415 / 588 frontal, side views alike |
| photos | AzSLD_Fingerspelling static letters, one image repeated 24 frames | contributor | 671 / 144 / 144 photos (143 / 135 val / test with a hand) |
| clips | its moving letters (8), frames put back on their frame numbers and filled in, cut where > 12 frames apart | clip run | from 380 / 52 / 48 runs: 110 / 102 val / test clips |
| `<none>` | gaps of ≥ 12 frames between annotated signs, as many as letter signs | signers | |

Each letter has training data (g, ğ, ö and x only from photos or clips). Slots: the hand present in more
frames of a window is slot 0 (`canonical`), so a lone hand, a right-handed and a left-handed letter look
alike to the model. Model: run 10a's Conv1D + Transformer with dim 128 (0.73 M parameters), 60 epochs,
classes balanced n^−0.5; checkpoint on val macro-F1 over the letters. The old model is scored on the same
samples through a numpy port (`letters.OldModel`, equal to `model.js` within 1.8e-7), its argmax among the
32 letters. Scores: top-1 / macro-F1 over the letters (a letter sample is never answered `<none>`).

### Notebook 07 v2: hand shape + movement, with or without the hand's place in the image

| Run | Features | Best epoch | Val top-1 / macro-F1 | Val photos | Test all | Test sentences | Test side view | Test photos | Test clips (moving letters) |
|---|---|---|---|---|---|---|---|---|---|
| **hand** | hand_shape + hand_vel (252) | 51 | 0.922 / 0.907 | **0.902** / 0.897 | **0.918** / 0.872 | 0.951 / 0.887 | 0.902 / 0.807 | 0.837 / 0.799 | 0.922 / 0.887 |
| hand_pos | + hands, flags (382) | 49 | 0.925 / 0.913 | 0.888 / 0.881 | 0.920 / 0.872 | 0.951 / 0.889 | 0.902 / 0.809 | 0.837 / 0.799 | 0.951 / 0.930 |
| old model | 20 × the first hand's image points | — | 0.309 / 0.294 | 0.832 / 0.764 | 0.214 / 0.278 | 0.167 / 0.177 | 0.121 / 0.139 | **0.830** / 0.809 | 0.196 / 0.166 |

- **The new model reads letters the old one could not:** 0.951 of the letters in the test signers' sentences
  against 0.167, the moving letters 0.922 against 0.196. On the photos both are near 0.84: the old model is
  as good as the new one only there, and the photos may have been its training data.
- The two feature sets are level on val (0.006); `hand` is better on the val photos, which are taken at
  another camera distance, and needs no image position (distance-independent): `hand` is chosen.
- Gaps between signs: 11 % of `<none>` samples get a letter as argmax, 2 % of letters get `<none>`.

### Notebook 07 v3: the final model, and the letter mode in the browser

`hand` on train + val (signers, contributors, clip runs), saved at epoch 51 (`final_hand`, 7 min on a T4).
Test, everything still unseen: **top-1 0.933, macro-F1 0.893** (sentences 0.963 / 0.923, side view 0.921 /
0.858, photos 0.852 / 0.810, clips 0.931 / 0.923). The weakest test letters: p 0.50 (4 signs), c 0.69 (13),
l 0.71 (49), j 0.79 (14), m 0.82 (38).

In the browser (`src/tercume/letters.js`, `SignToText` with `LetterModel`): the hand tracker's frames,
`strip` → `canonical` → `features.preprocess`, the last 24 frames, every `stride` frames, asynchronous.
Moving letters (ç, d, g, k, ö, ü, y, z) skip the "hand still" rule; a typed letter can be typed again when the
prediction changes, `<none>` comes, or the hand leaves. `verify_letters.mjs`: letters.js equals Python on
fixture `letters_v1` (within 1.1e-6), and the installed model equals PyTorch (within 1.8e-7). In the app the
E4 recording (no fingerspelling in it) types nothing: `<none>` keeps every letter's probability near 0.
`loadLetterModel` falls back to the old model if the new one is missing (checked); the NSosyal page uses it too.

### Typing rules, on spelled words (notebook 07 v4, `tools/letters_tune.mjs`)

Every spelled word (≥ 3 letters, ≤ 20 frames apart) of val (67 words, 415 letters) and test signers (104
words, 574 letters), run frame by frame through `SignToText` itself: at the sentences' speed (letters
~13 frames) and slowed 2.5× (linear in between, close to holding each letter ~1 s). Letter error = edit
distance between the typed and the annotated letters / annotated letters. The rules (window 12 / 16 / 24,
stride 2 / 4, dwell 2 / 3, still-hand limit 0.05 / 0.1 / 0.2 / none, confidence 0.5 / 0.6 / 0.7) were chosen
on val with v2's `hand` (it never saw the val signers): window 24, **stride 2, dwell 2, confidence ≥ 0.7**,
still-hand limit 0.05 (val mean 0.581 against 0.622 with the old rules). Test, once:

| Letter mode | At the sentences' speed | Slowed 2.5× |
|---|---|---|
| old model, its rules | 0.997 | 0.932 |
| final_hand, the old rules (stride 4, dwell 3, ≥ 0.5) | 0.730 | 0.389 |
| **final_hand, the rules chosen on val** | **0.643** | **0.368** |

- With deliberate spelling about two thirds of the letters are typed right, against almost none before.
- **Fast, natural spelling is beyond a letter-by-letter typing mode** whatever the rules (the best val
  setting still types 0.2 letters per letter): one window holds two or three letters, so short letters are
  covered by their neighbours. Inside fluent signing, the sentence model finds 90 % of letters (E7).
- Relaxing the still-hand limit does not help at either speed: transitions then become letters.

**Open:** a live-webcam test of the letter mode; the control gestures (backspace, enter, space) exist
only as buttons and keys with the new model.


---

## E9 — Text → sign: Azerbaijani word forms to the avatar's signs (no training)

The text-to-sign mode (`src/tercume/t2s.js`) shows a word as a whole sign only if its spelling is in the
avatar lexicon (`public/tercume/words/`, 292 AzSLD signs); every other word is fingerspelled. Azerbaijani is
agglutinative, so most words in a text are inflected: on AzSLD's own 492 sentence texts **47 % of the words
became signs and the rest were spelled letter by letter**, although 74 % of the signs annotated in those
sentences are in the lexicon ("evdə", "anam", "yaşayıram", "sənədləri", "bilərəm" were all spelled).

AzSLD signs a word in its dictionary form (evdə → EV, yaşayıram → YAŞAMAQ), but a negated verb is a sign
of its own (bilmirəm → BİLMİR, düşmürəm → DÜŞMƏMƏK, sevmirəm → SEVMİRƏM). `src/tercume/morph.js` therefore
maps a word to a key = root + negation:

- the word is cut from the right in suffix order (stem, negation, tense / infinitive / participle, plural,
  possessive, case, copula, person, question), and candidate roots are tried longest first against roots
  taken from the lexicon itself: infinitives give verb roots (yaşamaq → yaşa), an inflected verb entry gives
  its verb's key (bilmir → bil-, istəyir → istə), an entry that is a longer form of another (mənim ← mən)
  joins it;
- sound changes are undone: uşağ → uşaq, köynəy → köynək, istəy → istə, verbs ged → get, nouns oğl → oğul;
  pronouns by table (onun, ona → o; burda → bura);
- guards found on dev sentences: function words are not cut (ilə ≠ il, kimi ≠ kim), a bare short verb stem
  is not its verb ("it" is the dog, not itmək), d → t only in verbs (yadımda ≠ yatmaq), and a capitalised
  acronym in lower-case text is spelled (DOST, the agency, is not "dost", friend);
- among entries with one key: the one the word continues (istəyirsən → istəyir), else the dictionary form
  (olan → olmaq, not olar "may"), else the most similar. Phrases ("ad günü") match word by word.

`WordLexicon.segment` uses it after the exact spelling (`via: 'text' | 'lemma'`). Cases in
`tools/verify_words.mjs`.

**Evaluation** (`tools/eval_text_gloss.mjs`): for each of the 492 sentences, the reference is the sign
sequence most signers used (median agreement of the signers with it 0.90); fingerspelled letters are left
out of it. The predicted signs are compared with it in order (LCS): precision, recall, F1. "Same gloss" uses
the gloss merges of the word model (`gloss_spelling`, `same_sign`, confirmed `lemma_groups`); "same word"
also counts forms of one word as one sign (EDİB = ETMƏK, BALACADIR = BALACA; negated forms stay apart).
The rules were written looking only at the 443 dev sentences; the 49 held-out sentences (the word model's
unseen-sentence test) were scored at the end. "Before" is the code before this change.

| Lexicon | Text → signs | Sentences | Words as signs | Letters spelled | Same gloss P / R / F1 | Same word P / R / F1 |
|---|---|---|---|---|---|---|
| avatar (292 signs) | before | dev | 46.7 % | 8,126 | 0.910 / 0.438 / 0.591 | 0.933 / 0.449 / 0.606 |
| | **word forms** | dev | **74.6 %** | 3,844 | 0.883 / 0.675 / 0.765 | 0.919 / 0.702 / 0.796 |
| | before | test | 47.6 % | 849 | 0.916 / 0.464 / 0.616 | 0.925 / 0.469 / 0.623 |
| | **word forms** | test | **77.1 %** | 363 | 0.855 / 0.697 / 0.768 | 0.895 / **0.730** / **0.804** |
| every AzSLD gloss (740) | before | test | 55.5 % | 715 | 0.886 / 0.517 / 0.653 | 0.902 / 0.526 / 0.665 |
| | **word forms** | test | **89.0 %** | 150 | 0.862 / 0.796 / 0.828 | 0.897 / **0.829** / **0.862** |

- Recall goes from 0.47 to 0.73 on unseen sentences with the same 292 clips; letters spelled drop 57 %.
  Precision falls 0.03: some forms now reach a wrong sign (below).
- The last two rows assume a clip for every AzSLD gloss: the lexicon is the larger lever once word forms
  work (recall 0.83).
- What is left (dev): idioms (anadan olmaq → DOĞMAQ, rəhmətə getmək → ÖLMƏK, yerinə yetirmək), the
  pronoun "o" that signers point instead of signing, light verbs signed or not (müraciət etmək vs
  istirahət etmək), homonyms that only the full lexicon separates (tələbə → TƏLƏB "demand", Adası → AD).


---

## E10 — The avatar lexicon from every AzSLD sign (local, no training)

The full AzSLD is now downloaded locally (`tools/download_azsld.py data/azsld`, the four Zenodo zips,
46.9 GB, md5 equal to Zenodo's). Words_100 is a subset of Words_200 (all 7,248 clips), and Words_200 clips are cut from the
Sentences recordings (Cam2), so the Sentences zip is the only source; only UĞUR's 19 Words_200 clips have no
sentence annotation.

**Builder** (`tools/build_avatar_words.py`, reads single videos out of the zip with `tools/azsld_zip.py`):

- every gloss with ≥ 3 annotated signs; single letters are fingerspelling, "O" counts as the pronoun when
  no other letter is within 15 frames (395 signs); the annotators' spelling is fixed against the sentence
  texts when a label is not a known word form (İ for ı, g for ğ, c for ç…: 53 labels, e.g. YARDİM →
  yardım, QİRMİZİ → qırmızı, ALİM → alım "let me receive", İT / IT → it); signs that share a spelling merge;
- up to 8 candidates from different signers, facing the camera and of typical length; MediaPipe pose +
  hands + face in VIDEO mode (tracking), annotated range ± 3 frames, 15 fps;
- choice: the candidates with a quality (`build_words.trim_and_score`) ≥ 85 % of the best, and among them
  the medoid: the smallest mean DTW distance to all candidates (hand place relative to the shoulders +
  hand shape). An idiosyncratic or left-handed performance is not picked.

### Which pose model (40 signs, 37 signers, `tools/compare_pose_models.py`)

Wrist error: pixel distance between the pose wrist and the hand landmarker's wrist; jitter: mean |second
difference| of the world wrist and elbow.

| Pose model | Mode | Wrist error px, median / p90 | Jitter mm/frame² | ms/frame (8 in parallel) |
|---|---|---|---|---|
| lite | IMAGE (the old lexicon) | 18.2 / 40.0 | 36.3 | 41 |
| lite | VIDEO | 20.5 / 41.9 | **15.7** | 21 |
| full | IMAGE | 15.8 / 33.2 | 37.7 | 51 |
| full | VIDEO | 17.3 / 35.9 | 15.9 | 31 |
| heavy | IMAGE | **13.6 / 29.3** | 41.8 | 134 |
| heavy | VIDEO | 15.5 / 30.9 | 18.6 | 108 |

VIDEO mode halves the jitter. Heavy finds the wrist best in the image, so the first build used heavy VIDEO;
in the avatar it was worse (table below). The cause is depth: heavy puts the wrist **0.68 shoulder widths in
front of the shoulders (median; 10th percentile 0.21)**, lite 0.88 (0.64), and lower. The avatar's arm solver
(`vrm.js`) was tuned on lite, and with heavy the hands go into the body. The lexicon uses **lite in VIDEO
mode**. The side camera later showed that heavy's depth is the right one (E11).

### The avatar on the new lexicon (`node tools/measure_hands.mjs`)

| | Old (292, lite IMAGE, best of 6 clips) | Lite VIDEO, same 292 | Heavy VIDEO, same 292 | **New, all 786** |
|---|---|---|---|---|
| Palm from its target, median / p90 | 1.1 / 3.9 cm | 1.2 / **3.6** cm | 1.4 / 4.9 cm | 1.2 / 3.7 cm |
| IK reach error p90 | 2.0 cm | **1.8** cm | 3.9 cm | 1.9 cm |
| Words with the palm in the body (> 5 mm) | 110 (38 %) | **106 (36 %)** | 189 | 310 (39 %) |
| Words with the arm in the body | 107 | 119 | 240 | 385 (49 %) |
| Words with a hand out of the frame | 4 | 5 | 2 | 14 (1.8 %) |
| Words with the wrist > 5° past its limit | 119 | 144 | 199 | 413 |
| Words past the wrist's hard ceiling | 9 | **4** | 14 | 21 (2.7 %) |
| Hands through each other in playback | 4 | **2** | 3 | 12 |
| Palm jump per update in playback, p90 | 10.1 cm | **8.7** cm | 8.7 cm | 8.7 cm |

On the same words the new lexicon is as good or better than the old one except the mild wrist limit
(144 against 119 words), and the motion is smoother. The 786 signs behave like the 292.

**Text → sign** (E9's evaluation, the same word-form code, 786 signs instead of 292):

| Sentences | Words as signs | Letters spelled | Same gloss P / R / F1 | Same word P / R / F1 |
|---|---|---|---|---|
| dev (443) | 92.4 % | 1,168 | 0.866 / 0.825 / 0.845 | 0.893 / 0.851 / 0.872 |
| test (49 held out) | **92.6 %** | 103 | 0.873 / 0.844 / 0.858 | 0.902 / **0.872** / **0.887** |

Against the morning (exact spelling, 292 signs): words as signs 47.6 % → 92.6 %, letters spelled 849 → 103,
same-word F1 0.623 → 0.887 on the held-out sentences.

**Face.** Each frame also stores the 51 face blendshapes (0–100) and the head rotation (`f`). MediaPipe's
values are compressed (jawOpen reaches 16 in the top 1 % of frames), so the avatar scales each one between
its lexicon median (`faceNeutral`, the signers' resting face) and 99th percentile (`faceFull`) into the VRM
expressions: mouth shapes aa / ih / ou / ee / oh, blink, brows up (surprised) and down (angry), and adds the
sign's own head movement (rotation minus the word's median). The female avatar shows it; **the default
avatar (`avatar.vrm`) has no face morph targets at all** (its expressions are bound to nothing, it cannot
even blink), so it only gets the head movement.

Size: 786 word files, 23 MB (the 292 were 7.6 MB); coordinates are stored at 1 mm / 0.001.

**Open:** the avatar on heavy's depth (E11); the default avatar's face; sentence-level non-manuals (question
brows over the whole question, negation head shake); transitions and timing between signs.


---

## E11 — Which single-camera depth is right? The side camera decides (no training)

E10 found that pose heavy puts the wrists much closer to the shoulders' plane than pose lite, and that the
avatar looks better with lite. Which depth is true cannot be told from one camera. AzSLD films every
sentence a second time from the signer's right, above (Cam1), so `tools/stereo_depth.py` takes 12 random
sessions × 10 recordings (120 recordings, both cameras, pose lite and heavy + hands, VIDEO mode; frames
paired with `azsl/views.py`'s lag).

**Triangulation was tried first and does not work on this data:**

| Test | Result |
|---|---|
| Points fitting one fundamental matrix per recording (RANSAC, 4 px) | slow body points (nose, ears, shoulders) 56-84 %; hand landmarks 19-57 %; hands still in both views (< 3-6 px per frame) 57-100 % |
| Sub-frame shift of the hand tracks (−1.5 … +1.5 frames) under the slow points' geometry | hand points stay 17-79 px from their epipolar lines at every shift |
| Focal length per session (rigid hand bones as the check) | estimates 600-3,000 px, camera angle 16-110°; bone variation 0.07-0.10 with no minimum over 700-1,400 px |
| Audio sync / camera model | audio tracks are silent; the files name no camera |

The cameras are not frame-locked (a moving hand is 10-30 px off between the views), their focal lengths
are unknown and barely observable when both cameras aim at one spot, and the slow body points lie too close
together to fix the geometry where the hands are.

**Cross-view check instead (no calibration):** the same moment must give the same wrist position in a frame
built from the body itself (shoulder axis, "up" from the shoulders toward the ears, forward = axis × up). From
the side, the hands' distance in front of the body lies in the image plane, so a model that perceives depth
gives the same answer from both views.

| Forward depth, shoulder widths | Front view (Cam2) | Side view (Cam1) | \|front − side\| | Correlation front ↔ side |
|---|---|---|---|---|
| pose lite (45,484 wrist moments) | 0.81 [0.60, 1.03] | 0.87 [0.66, 1.05] | 0.14 | **0.21** |
| pose heavy (35,569) | 1.00 [0.74, 1.37] | 1.10 [0.80, 1.38] | 0.12 | **0.79** |

On the 34,983 moments all four estimates have (correlation of the forward depth):

| | lite front | lite side | heavy front | heavy side |
|---|---|---|---|---|
| lite front | 1 | 0.06 | −0.26 | −0.44 |
| lite side | 0.06 | 1 | −0.10 | 0.07 |
| heavy front | −0.26 | −0.10 | 1 | **0.79** |
| heavy side | −0.44 | 0.07 | **0.79** | 1 |

Height and the sideways position agree for both models (r 0.89-0.94). Per session heavy's front and side
medians are 0.00-0.19 apart.

- **Heavy perceives how far the hands are in front of the body; lite does not.** Lite's forward depth is
  close to a fixed guess plus noise: it does not follow its own side view (0.06) and runs against heavy's.
- Lite looked better in the avatar (E10) because the arm solver (`vrm.js`) was tuned on it: a near-constant
  depth keeps the hands about one shoulder width in front of the chest, so they never meet the body. With
  heavy, hands touch the chest as the signer's do, and the avatar's torso, with other proportions, takes
  them in.
- Next: the avatar maps chest contacts onto its own torso (as it does for the face), and the lexicon is
  rebuilt with heavy (E12).


---

## E12 — The avatar on heavy's depth: chest contacts (no training)

E11 showed that pose heavy sees how far the hands are in front of the body. With heavy, signers' hands come
close to their chest, and the avatar's arm solver (`vrm.js`), tuned on lite's near-constant depth, put hands
and forearms into the avatar's torso. Three changes:

- **The signers' chest line**, measured from the lexicon itself (`build_avatar_words.py` → `index.json`
  `chest`): hands stop at the body, so the 3rd percentile of the palm's distance in front of the shoulders
  at each height (palm in front of the torso) traces the chest; a line through it. Heavy: forward =
  0.616 + 0.424 × height (shoulder widths): it slants because seated signers lean toward the camera.
  (Lite: 1.036 + 0.636 × height, about a third of a shoulder width further forward.)
- **Depth from the chest** (`#signerToAvatar`): in front of the torso the palm's distance from the signer's
  chest line is placed the same (scaled) distance in front of the avatar's measured torso surface, at that
  height and sideways position; above the shoulders and beside the torso the old shoulder-relative placement
  stays. When a fingertip or palm edge is within 4-10 cm of the chest (MƏN: the finger on the chest), that
  point goes onto the avatar's chest (plus the finger's thickness) and the palm follows it.
- **Elbow targets out of the torso** (`#elbowOut`): seated signers keep their elbows near the body, and
  29 % of heavy's elbow targets fell inside the avatar's torso (lite: 3 %); they are moved out by the upper
  arm's thickness.

**Where it fails** (every third word, per hand and frame; lite against heavy with the chest mapping):

| | lite | heavy + chest |
|---|---|---|
| Hand in the body (> 5 mm) | 3.2 % | 7.6 % |
| Arm in the body | 6.4 % | 13.4 % |
| … with the hand at upper-chest height (0-0.4 shoulder widths below the shoulders) | 2.9 % | 29.5 % |
| Wrist > 5° past its limit | 7.0 % | 12.5 % |
| IK misses its target by > 3 cm | 4.2 % | 12.4 % |

**All 786 signs** (`node tools/measure_hands.mjs`):

| | lite | lite + chest | heavy | **heavy + chest + elbows** |
|---|---|---|---|---|
| Palm from its target, median / p90 | 1.2 / 3.7 cm | 1.4 / 4.5 cm | 1.5 / 4.9 cm | 1.3 / 4.6 cm |
| IK reach error p90 | 1.9 cm | 2.4 cm | 3.9 cm | 3.5 cm |
| Words with the palm in the body (> 5 mm) / deepest | 310 / 5.8 cm | 474 / 4.3 cm | 522 / 7.6 cm | 442 / 6.8 cm |
| Words with the arm in the body / deepest | 385 / 5.6 cm | 640 / 4.8 cm | 651 / 8.0 cm | 501 / 5.5 cm |
| Words with a hand out of the frame | 14 | 19 | 9 | 13 |
| Words with the wrist > 5° past its limit / past the hard ceiling | 413 / 21 | 368 / 19 | 540 / 36 | 579 / 39 |
| Hands through each other in playback | 12 | 19 | 8 | 9 |
| Palm jump per update in playback, p90 | 8.7 cm | 9.1 cm | 8.7 cm | 8.8 cm |

- The chest mapping and the elbow fix recover part of heavy's loss (palm in the body 522 → 442 words, arm
  651 → 501, deepest arm 8.0 → 5.5 cm), but heavy stays behind lite on every count of the body and the wrist.
- Lite with the chest mapping is also worse than plain lite (474 against 310 words): anything that brings
  the hands to the body, the true depth or a chest-relative placement, makes the current solver push hands
  and forearms into the avatar more often, though less deeply. Lite's clean numbers come from hands that
  never reach the body: MƏN's finger stays in front of the chest, and no measure counts a missed contact.
- Side by side (MƏN, EV, the middle frame) both look plausible; heavy puts the hands nearer the body. The
  lexicons pick different signers for some words, so frames are not one-to-one.

**The lexicon goes back to lite** (`build_avatar_words.py` default, no chest line; the word files are
byte-identical to E10's). The elbow fix stays, as it helps lite a little: palm in the body 304 against 310
words, arm 380 against 385, wrist past its limit 409 against 413, hands through each other 10 against 12
(a hand out of the frame 16 against 14). Heavy with the chest line stays one command away:
`--pose-model data/models/pose_landmarker_heavy.task --chest`. **Next:** the arm solver for real depth: the forearm at upper-chest height (most of the arm
penetrations), and the avatar's arm proportions against the signers' (IK misses tripled).


---

## E13 — Hands that touch each other: contact signs (no training)

In some signs the two hands' fingers pass between each other or one hand lies on the other. The avatar
treated every overlap of the two hands' capsules as an error: the two-hand fix (`#fixTwoHanded`) pushed the
hands apart until 2 mm separated them (with up to 8 cm of movement), the playback guard (`#guardHands`)
did the same on every update, and the step that restores the signer's palm-to-palm vector was skipped when
a hand had to move more than 4 cm (7 cm if the data shows the hands further apart).

**Data.** For each of the 556 two-handed words and each of its candidate signers: the share of frames in
which a finger of one hand is within 1.6 cm (bone axes) of a finger of the other. Most signers agree on
MƏSƏLƏ (8 of 8 signers), FİLM (7/8), BİRLİKDƏ (4/5), BİTKİLƏRİ, GÖSTƏRMƏK, TƏZYİQ, … The signer's video
frame next to the avatar's at the moment the signer's hands are closest: BİRLİKDƏ clasped vs side by side,
TƏZYİQ one palm on the other hand vs ~10 cm apart, KİTAB palms together vs a roof, GÖSTƏRMƏK fingers on
the other hand vs apart; MƏSƏLƏ, FİLM and BALIQ (crossed, overlapping hands) roughly right.

**Changes.**
- `build_avatar_words.py`: `contact` on a two-handed word when at least half of its signers have the
  fingers closer than 1.6 cm in more than a quarter of the frames (38 words); a single signer's depth error
  does not count.
- `vrm.js`, contact words only: in a frame where the signer's own hands overlap, the two-hand fix and the
  playback guard allow the same overlap (at most 2.5 cm) instead of pushing the hands apart; the palm-to-palm
  vector is restored even when a hand has to move up to 10 cm.
- `measure_hands.js`: `handInHandBeyond`, words whose hands overlap more than 5 mm deeper than the
  signer's own (overlap in a contact sign is the sign, not an error).

**Result** (all 786 words; the other 748 are unchanged by construction):

| | Before | After |
|---|---|---|
| Hands overlapping > 5 mm (words) | 1 | 23 |
| … deeper than the signer's own hands by > 5 mm | 1 | 3 |
| … during playback | 10 | 29 (19 contact words) |
| A hand in the other forearm | 3 | 12 |
| Palm in the body / arm in the body | 304 / 380 | 302 / 381 |
| Wrist past its hard ceiling | 21 | 20 |
| Palm from its target median / p90 | 1.2 / 3.7 cm | 1.2 / 3.7 cm |

The closest the two hands come, avatar before → after (signer): BİRLİKDƏ 0.3 → −0.9 cm (−1.1), TƏZYİQ 0.3 →
−2.1 (−2.1), MƏSƏLƏ 0.1 → −1.5 (−1.6), GÖSTƏRMƏK 0.9 → −0.4 (−0.6). In the frames: TƏZYİQ now has one hand
on the other and GÖSTƏRMƏK the fingers on the other hand. **Open:** BİRLİKDƏ's hands touch but are not
clasped, and KİTAB's palms face down in a roof instead of facing each other: the hand orientation, not the
distance.

---

## E14 — New default avatar with a face rig (no training)

The team's new `avatar.vrm` is the same model on the same skeleton (bone positions equal, torso slices
within 3 mm) with a face: a Rigify face rig (87 bones under the head: cheeks, lips, brows, lids, eyes),
29 morph targets bound to the VRM expressions (aa / ih / ou / ee / oh, blink, happy, angry, sad, relaxed,
surprised) and eye bones. The feet meshes are gone (never in frame) and the textures are WebP. Two versions
came the same day: the first (8.2 MB) and an optimized one with about half the vertices in the hair,
lashes, shirt and torso (6.1 MB, shipped; the old model was 17.5 MB).

**Fix.** `vrm.js #measureSolid` measured the head from vertices skinned to the head and neck bones only.
On the new model the face is skinned to the face-rig bones, so the face was missing: the "nose" became a
brow (6 cm higher, 1.7 cm back) and the head centre moved 6 cm back. Every bone under the head now counts.
Nose: old model 1.679 m / 16.0 cm forward, new 1.682 / 15.9. Head centre and radius (vertex centroid, 85th
percentile): old 5.6 cm forward / 13.9 cm, first version 2.9 / 12.4, shipped 4.1 / 13.1; the old model's
dense eyelashes pulled its centroid forward.

**Face.** The word's face now shows on the default avatar (headless render: SALAM brows down and eyes
narrowed, NƏ mouth shape), so both avatars have it (E10).

**Hands** (all 786 words, `node tools/measure_hands.mjs`; the old model re-measured on the same code gives
the E13 numbers exactly):

| | Old model | Face, first | Face, optimized (shipped) |
|---|---|---|---|
| Palm in the body > 5 mm (words) | 302 | 312 | 321 |
| Arm in the body (words) | 381 | 375 | 400 |
| Hands overlapping > 5 mm / deeper than the signer's | 23 / 3 | 26 / 4 | 27 / 4 |
| Hands through each other in playback | 29 | 29 | 35 |
| Wrist past its hard ceiling | 20 | 20 | 19 |
| Palm from its target median / p90 | 1.2 / 3.7 cm | 1.2 / 3.7 cm | 1.2 / 3.7 cm |
| Out of frame | 16 | 15 | 16 |

Shipped vs old, per word: 83 words have the palm more than 1 cm further from the body (mostly signs at the
face: GÖZ, BAŞ, HƏKİM, FİKİR, ANASI; the old head sphere was too large and pushed hands near the face down
to the chest), 25 more than 1 cm deeper (8 +3.9 cm, ƏRZAQ +3.3, HÖRMƏT +2.4, KÖNÜLLÜ +2.4). The optimized
mesh is coarser: its lower torso measures 5 mm deeper and the forearm 1 mm thicker than the old model's, so
the arm touches the body in 25 more words than on the first version. **Open:** if that shows, the solver's body margin can grow
by the same few millimetres.

---

## E15 — Word forms that are one sign: a clip test, the merge in the browser, a review sheet (no training)

AzSLD labels Azerbaijani word forms, so several labels can be one sign. The sentence model (final_splice)
was trained with the 24 merges of the E8 rule (the word model confuses them on val + forms of one word);
the word model (final_side_noface, 757 labels) has none. To find the rest without a model, the hands of
different signers are compared directly.

**Test** (`tools/same_sign/`, the avatar lexicon's candidate clips: up to 8 signers per gloss, lite pose,
VIDEO mode, `data/azsld/lexicon_cache`): per frame the wrists relative to the shoulders and the hand shapes
(`build_avatar_words.features`), DTW between clips. For two glosses: the 1-NN leave-one-out balanced accuracy
over their clips (0.5: a clip's nearest clip is as often the other gloss as its own; 1.0: always its own),
and the mean cross-gloss distance over the mean within-gloss distance.

| Pairs | n | 1-NN balanced accuracy, median (p10–p90) | Distance ratio, median (p10–p90) |
|---|---|---|---|
| random different words | 300 | 1.00 (0.94–1.00) | 1.61 (1.33–2.24) |
| confirmed families (`lemma_groups.csv`) | 22 | 0.75 (0.57–0.99) | 1.13 (0.99–1.44) |
| morph.js families among the sentence model's labels | 110 | 0.94 (0.50–1.00) | 1.28 (1.05–1.65) |

**Rule:** one sign when balanced accuracy ≤ 0.82 **and** ratio ≤ 1.20 **and** the two are forms of one word
(morph.js key; negated forms have their own key, so a merge never drops a negation); inside a family,
complete linkage (every pair of a group passes). 2 of the 300 random pairs pass (SÖHBƏT / VİDEO,
ALERGİYA / BURADA), which is why the family condition is needed; 13 of the 22 confirmed pairs pass.

**Result: 26 groups, 54 labels** (29 rows added to `ml/same_sign.csv`; a group that meets a family takes its
name): ACAM = ACMİŞAM · BAHALAŞMAQ = BAHALAŞİB · BİLMƏK += BİLƏRSİNİZMİ · BİTMƏK = BİTİB · CİXİB = CİXİRİQ ·
DEYİL = DEYİLƏM · DİL = DİLİNİ · DOST = DOSTLARİM · EDİB = EDİRƏM · EDƏCƏM = EDƏCƏYİK = EDƏCƏYƏM ·
EŞİTMƏ = EŞİTMƏNİ · GETMƏK += GEDİR, GEDƏCƏM · GƏLİR = GƏLƏ · HARA += HARADA · İSTƏMƏK += İSTƏYİR ·
İTİRMƏK = İTİRMİŞƏM · OLMAQ += OLAN · QALIB = QALDIQ · QIZ = QIZIM · RAZI = RAZ = RAZIYAM ·
SEVMƏK = SEVİR · SEÇİM = SEÇİMİNİZ · VAR = VARMİ · YARDİM = YARDİMİ · ÖLMƏK = ÖLƏN · ƏLİL = ƏLİLLƏR.

- **Confirmed families the hands dispute** (kept, sent for review): UŞAQLAR / UŞAQ 1.00 / 1.45, OLACAQ / OLMAQ
  1.00 / 1.35, EDİR / ETMƏK 0.88 / 1.38, OLUR / OLMAQ 0.75 / 1.26, İŞLƏMİR / İŞLƏMƏK 0.94 / 1.24 (this merge also
  turns "işləmir" into İŞLƏMƏK).
- **The hands are the same, not merged:** BİLMİR / BİLMƏK 0.81 / 1.09 (a negation: the face may carry it),
  KÖMƏK / YARDİM 0.56 / 0.99 and KƏND / RAYON 0.38 / 1.02 (different words, maybe one sign), GƏZMƏYƏ / GƏZMƏK
  0.50 / 1.04 (morph.js read "gəzməyə" as a negation), EDİB / ETMƏK (its group partner EDİRƏM differs).
- "mənim" is signed as MƏN: in the 1,746 recordings of sentences with "mənim" the sign is labelled MƏN 1,523
  times and MƏNİM 217 times (MƏN / MƏNİM 0.62 / 1.02). So MƏN ANA EŞİTMİR is both "Mənim anam eşitmir" and
  "Mən anamı eşitmirəm"; the text side has to choose.

**In the browser** (both models, no retraining): `tools/build_sign_merge.py` writes
`public/tercume/assets/sign_merge.json` from the three CSVs with the rules of `build_notebooks.sign_merge()`
(14 spelling variants; 53 glosses → 37 signs: the 24 earlier merges and the 29 new rows). `recognizer.js`
`signGroups` sums the softmax probabilities of a sign's labels; word and sentence modes load it, and the
sentence mode maps the AzSLD sentences' glosses the same way for the nearest-sentence match. Word model 757
labels → 704 classes (703 words without `<unk>`), sentence model 734 → 705. `tools/verify_sign_merge.mjs`:
merged probability = sum of its labels (largest difference 4.7e-10 over 246 frames), every distribution sums
to 1, `<blank>` stays class 0; the earlier verify scripts pass unchanged. Accuracy is not measured here (no
test landmarks on this PC); the retrained sentence model will give test numbers.

**Text → sign scoring** (`eval_text_gloss.mjs`, which counts `same_sign.csv` forms as one sign; the predicted
signs do not change): same-gloss F1 test 0.858 → 0.882, dev 0.845 → 0.878.

**Review sheet** `ml/review/word_forms_review.csv` (88 rows, UTF-8 with BOM for Excel): one question per row
with an example sentence for each label, the clip evidence and a proposal. Categories: 29 new merges, 7 merges
of the E8 rule (never confirmed by signers), 5 confirmed families the hands dispute, 2 same-looking forms not
merged, 33 forms that look different, 9 negated forms, 3 different words that may be one sign. Answers go
back as: yes → `lemma_groups.csv` (confirmed), no → the row leaves `same_sign.csv`.

Rebuild: `node tools/same_sign/families.mjs` → `.venv/Scripts/python.exe -I tools/same_sign/same_sign_dtw.py` →
`tools/same_sign/merge_groups.py` → `write_same_sign.py` → `python -I tools/build_sign_merge.py`; the sheet:
`families_all.mjs` → `build_review.py` (intermediates in `data/azsld/same_sign/`).

### The signers' review (88 questions)

The answer column asks "same sign?" (the Azerbaijani question of the "keep apart" and negation rows was worded
the other way round, "ayrı işarələrdir?"; the reviewers' comments show they answered the column). 42 bəli,
35 xeyr, 11 maybe or not understood (nothing changes for those). `tools/same_sign/apply_review.py` writes the
answers: every merge is now a confirmed row of `ml/lemma_groups.csv` (69 rows added, note = the answer and the
comment), `ml/same_sign.csv` is empty (every row was reviewed), and no group name is a member of another group.

| Question | bəli | xeyr | unclear |
|---|---|---|---|
| new merges (clip test) | 27 | 2: EDİB / EDİRƏM, GƏLƏ / GƏLİR | 0 |
| E8 merges by model confusion | 6 | 1: YAZA / YAZMAQ | 0 |
| confirmed families the hands dispute | 0 | 4: OLACAQ, OLUR (OLMAQ), EDİR (ETMƏK), İŞLƏMİR (İŞLƏMƏK) | 1: UŞAQLAR |
| hands the same, not merged | 1: GƏZMƏYƏ | 1: EDİB / ETMƏK | 0 |
| hands look different | 6: GETMİŞƏM, İŞLƏYİR, BAXMIŞAM, GÖRMÜŞƏM, RƏNGLƏR, RAYONLARDA | 19 | 8 |
| negated forms | 0 | 8 | 1: ÇATMAMAQ |
| different words | 2: KÖMƏK / YARDİM, KƏND / RAYON | 0 | 1: TƏHSİL / ÖYRƏNMƏK |

- Four families that were merged before are their own signs again; İŞLƏMİR no longer loses its negation.
- The six "look different" forms the reviewers merged are past or plural forms they judged as the same word
  ("ikisində də getmək var"); their hands differ, possibly by a tense or plural marker inside the clip.
- Synonyms get a joint name: KÖMƏK/YARDİM (with YARDİMİ), KƏND/RAYON (with RAYONLARDA).
- Notes from the comments, for later: ALMAQ and BİLMƏK are each two meanings (almaq / təhsil almaq; bilmək /
  bacarmaq); the -malı forms may hold a LAZIM sign; the "AC" clips may come from "ac deyiləm"; "görə" (because
  of) is not GÖRMƏK; a few sentences (dərsinə gecikəcək, Rusiyada yaşayırdım) may be cut wrongly.

Result: **57 labels → 39 signs** (14 spelling variants as before). Browser merge (old models): word model 757 →
702 classes (701 words), sentence model 734 → 698 (696 words); `verify_sign_merge.mjs` passes. The browser
cannot split what a model was trained to merge: final_splice still answers OLMAQ for OLACAQ and OLUR, ETMƏK for
EDİR and İŞLƏMƏK for İŞLƏMİR, so the sentence model is retrained. Text → sign same-gloss F1 (scoring only):
test 0.877, dev 0.878.

The three CSV readers (`load_groups`, `sign_merge`, `spelling`) moved to `ml/groups.py` (standard library):
`build_notebooks.py`, `analyze.py`, `install_continuous.py` and `tools/build_sign_merge.py` all use it, and
the notebooks' MERGE equals the browser's `sign_merge.json`.

**Notebook 06 v15** (GPU): `final_merged` = final_splice's recipe (v6: train + val signers, every sentence,
splice 0.5, epoch 59) with v7's decoding (smooth 3, p ≥ 0.3, min_len 10, gap 2, min_len_short 6); only the
labels differ. Compared with final_splice by `tools/same_sign/compare_cont.py`, which scores saved test
detections as the notebook does (it reproduces final_splice's test F1 0.9306 / WER 0.0973) in each model's own
labels and in one label space where the old and the new merges both hold.

**Result** (test signers, all 1,484 test recordings, frontal camera; v15 trained 87 min, 703 labels = 701 words):

| Model | Labels | Own labels F1 / WER | Common label space F1 / WER | Side camera F1 / WER (own) |
|---|---|---|---|---|
| final_splice (browser until now) | 734 | 0.9306 / 0.0973 | 0.9326 / 0.0952 | 0.9018 / 0.1355 |
| **final_merged** (v15) | 703 | **0.9346 / 0.0907** | **0.9350 / 0.0903** | 0.9020 / 0.1345 |

- On equal terms the merged labels help a little: F1 +0.002, WER −0.005 (5 % fewer word errors).
- The forms the signers split off are now recognised as themselves (test signs, what each model output):
  İŞLƏMİR 11 → final_splice İŞLƏMƏK 11 (the negation lost every time), final_merged İŞLƏMİR 11; OLUR 11 → OLMAQ 11
  / OLUR 11; OLACAQ 23 → OLMAQ 17 / OLACAQ 18; EDİR 5 → 1 / 2 right (MƏŞĞUL twice for both).
- **final_merged is the browser's sentence model** (`ml/install_continuous.py ml/results/cont_v15/final_merged
  --install`: fixture reference, sentences.json in the new labels). `verify_cont_model`, `verify_continuous`,
  `verify_sign_merge` (the merge leaves its labels unchanged), `verify_recognizer` and `verify_words` pass; the
  sentence mode loads it ("701 söz"). The word model keeps the browser merge (757 → 702) until it is retrained.

## E16 — The NLP layer, both directions: negation and suffixes in text → sign, sentences from signs (no training)

**Why.** Text → sign showed the positive sign for a negated verb when the lexicon has no negated sign
("oxumadım" played OXUMAQ: a wrong parse oxu + m + a + dı + m won over the negated one), and spelled
"6-dan", "2018-ci", "TSEK-ə" letter by letter. Sign → text printed the labels (MƏN BAKI YAŞAMAQ) and only
a known AzSLD sentence became Azerbaijani text: read as a sentence, the label string is 66 % WER from the
text even with perfect recognition.

### Text → sign (`morph.js`, `words.js`)

What AzSLD signers do (492 sentences, `scratch/nlp/neg_data.mjs`, `dropped.mjs`): a negated verb is its own
sign in 26 of 29 cases (BİLMİR, DÜŞMƏMƏK, GÖRMƏMƏK), never "verb + YOX"; "ilə" is signed 0 of 6 times,
"idi" 0 of 4, "ki" 0 of 2; after a hyphen only the stem is signed (6-dan → 6, TSEK-ə → T S E K).

Changes:
- `Lemmatizer.key`: a negated verb whose root is a known verb keeps the negated key ("oxu-") even without a
  negated sign; a verb-only sound change must reach a verb (kar-dır ≠ kart from kard + ır); no one-letter
  root (iyun ≠ i).
- `WordLexicon.lookup` / `segment`: a negated verb without its own sign → the verb's sign + YOX (`via: 'neg'`);
  a hyphenated token drops a suffix-only tail (`suffixOnly`: case, possessive, ordinal -cı) or splits into
  words (yazıb-oxuya); "ilə", "idi", "ki" (no sign) are `kind: 'drop'`, not spelled. Phrase signs prefer the
  dictionary form of their last word (başa düşməmək).

| Negated forms of the lexicon's 151 verbs × 6 tenses (906) | own negated sign | verb + YOX | POSITIVE sign | spelled |
|---|---|---|---|---|
| before | 90 | – | **313** | 503 |
| after | 102 | 804 | **0** | 0 |

`tools/eval_text_gloss.mjs` (lexicon 786 signs): words shown as signs dev 92.4 → 93.5 %, test 92.6 → 93.8 %;
letters spelled dev 1,168 → 1,083; same-gloss F1 dev 0.878 → 0.882, test 0.877 → 0.880. 31 of 492 sentences
change, all toward the signers' sequence (numbers, hyphenated names, İyun spelled as the signers do, the three
dropped words), and one old error is gone: positive "başa düşürsüz" had played the negated phrase sign
BAŞA DÜŞMƏDİM. The verb + YOX fallback is the usual manual negation; the signers' own choice for verbs
without a negated sign is not in AzSLD (to confirm with the team's signers). `verify_words.mjs`: 11 new cases.

### Sign → text (`inflect.js`, `gloss2text.js`, new)

AzSLD keeps the text's word order (99.4 % of sentences), so each label becomes one word: root + features.
- `inflect.js` builds word forms (vowel harmony I/A/K/G, buffer y/n/s, kömək → köməyə, get → gedir): nouns
  (plural, possessive 1-5, 6 cases, predicate, question) and verbs (14 tenses/moods, person incl. colloquial
  -sIz, negation, question). 34 checked forms right.
- `gloss2text.js` training: each label is aligned to a text word with the same root (morph.js keys over the
  label's merged forms, typo-tolerant: OLMUSAM ~ olmuşam), the word's features found by synthesis (which
  generated form it is), counted in contexts: the label (neighbour classes, next label, alone) and its kind
  (next label = the case a verb takes: BAKI YAŞAMAQ → Bakıda; neighbour classes). Agreement is a rule: a
  finite verb and a predicate take the subject's person; a pronoun is genitive when the next noun takes its
  possessive (MƏN ATA → mənim atam; MƏN BAKI → Mən Bakıda); possessive person is learned as "agrees with the
  pronoun before". Unseen labels are analysed from their own name (OLACAQ → ol + future). Fingerspelled
  letters join into one word. Weights tuned on dev (leave-one-out): lc 8, ln 4, l 2, cn 2, cc 1, cr 1, c 0.
- `tools/eval_gloss_text.mjs`: dev 443 sentences leave-one-out, test = the 49 held-out sentences with a
  dev-trained model; recognized glosses = the sentence model's `detections_test.csv` (final_merged, 1,484 test
  recordings), "new sentence" = the sentence removed from the model and from the AzSLD list.

| WER (lower is better) | gloss string | gloss2text |
|---|---|---|
| annotated glosses, dev (LOO) | 62.7 % | **49.7 %** |
| annotated glosses, test (49 held-out sentences) | 68.6 % | **50.2 %** |
| recognized, new sentence | 66.1 % | **53.0 %** (nearest AzSLD sentence, else gloss2text: 54.0 %) |
| recognized, known sentence (browser policy: nearest AzSLD sentence, else gloss2text) | 66.1 % | **4.9 %** (nearest alone 6.0 %) |

The nearest-sentence threshold trades the two: maxDist 0.20 → new 53.1 % / known 9.6 %, 0.34 (kept) →
54.1 % / 5.0 % (`--sweep`). Dev error classes (2,150 reference words, `scratch/nlp/g2t_errors.mjs`): same root
other form 28 % (mən → mənim/mənə, siz → sizin, question -mı), other word 13 % (synonyms the signers chose,
label typos, number suffixes), missing 8 % (words with no sign: ilə, implied possessors), extra 0.7 %.

Browser: sentence mode loads `assets/gloss_text.json` (274 KB, 51 KB gzip; `tools/build_gloss_text.mjs`, all
492 sentences) and shows "Mətn (işarələrdən qurulub): …" when no AzSLD sentence is near. Checked on a real AzSLD
video (folder 10, Cam2) with the AzSLD list switched off: MƏN ORA DÜNƏN OLMUSAM → "Mən orda dünən olmuşam"
(= the text). `verify_gloss_text.mjs` (forms, toy training with agreement, the browser model on every
sentence) and all other `verify_*.mjs` pass. Plan for the next steps: `docs/NLP_PLAN.md`.

## E17 — NLP hygiene before the signer interview: morphology fixes, one label spelling table, a round-trip check, chrF (no training)

**Why.** Before the plan's next steps wait on a signer interview (`docs/SIGNER_INTERVIEW.md`), the shared
morphology had gaps that both directions inherit: an everyday-word check for the interview material found
"bilmərəm" spelled letter by letter, and morph.js inferred verb roots from nouns (fikir → "fik", azdır → "azd").
Label typos lived in a Python dict (`tools/build_words.py` ALIAS) that gloss2text could not read.

Changes:
- **Negative aorist, 1st person** (gəlmərəm, bilmərik): morph.js strips -mAr like -mAz; inflect.js builds
  -mAr for persons 1 and 4 (was gəlməzəm). Text → sign: bilmərəm → BİLMİR, gəlmərəm → GƏLMƏK YOX (were spelled).
- **Key chains**: a lexicon word keyed to another lexicon word takes that word's key (bilərsinizmi → bilər →
  bil), so word forms pick the least-marked clip of one sign (bilərəm → BİLƏR, not BİLƏRSİNİZMİ; the signers
  confirmed both are BİLMƏK). 38 of 492 AzSLD sentences change clips.
- **`ml/label_text.csv`** (label, text, note): the 33 ALIAS entries + 22 typos found by gloss2text's alignment
  (OLMUSAM, CİXİB, BAGLIDIR, NÖMRE, MEYVE, ŞEXS, ASHAG, KONDİSONER, …). Read by `build_words.py` (ALIAS, used
  by the avatar and sentence-word builders), `eval_text_gloss.mjs` (was a regex over the Python file) and
  gloss2text (`prepare(…, text)`: the corrected spelling is one more form of the label and the source of its
  guessed root). Seven avatar clips renamed to the spelling the builder now gives (ashag → aşağı, havalimanı →
  hava limanı, ichəri → içəri, kondisoner → kondisioner, rəsimə → rəsmə, göndəri → göndərib, gələcaksiniz →
  gələcəksiniz; ids kept); İŞARƏT stays, "işarə" has its own clip and the next build merges them.
- **Verb roots inferred from lexicon words** (no infinitive in the lexicon): 67 → 32. A copula word (ucuzdur,
  yoxdur) is not a verb; a new root has ≥ 3 letters and its suffix follows vowel harmony (a vowel-final stem
  takes a consonant: oxu-yur), so fikir, uğur, şeir, təşəkkür are not verbs; present -Ir is never followed by
  a possessive or case (işt-ir-a-k, end-ir-im, tədb-ir-inə). Fixed: işdir → İŞ (was the junk root of
  iştirak), azda → AZ, xatırladım → xatırla (was "xat").
- **Predicate keys, text → sign only** (`new Lemmatizer(words, { predicates: true })` in words.js): ucuzdur →
  ucuz, so ucuz, rahat, pulsuz, faydalı, halal, baha, ağır reach the signers' UCUZDUR, RAHATDIR, … clips. Off
  in gloss2text: there it taught "sentence-final noun takes a copula" (idmanam, covidəm) and cost
  0.4 dev / 0.9 test WER.
- Pronoun forms bununla, onlarla.
- **gloss2text output**: proper nouns keep the capitals of `label_text.csv` (Mən Bakıda yaşayıram, Abşeron);
  after a sentence-initial pronoun a possessive noun in another case is not the subject, so the pronoun stays
  the subject (MƏN EV GETMƏK → "Mən evimə gedirəm", was "Mənim evimə gedir"). AzSLD has both readings (7 "mən
  … çantamı / bacıma" with a 1st-person verb, 6 "mənim … evimə" with another subject); WER unchanged.
- **Round-trip check** (`verify_gloss_text.mjs` §4): every form inflect.js builds for the lexicon's 116 verb and
  467 noun roots (171,950 forms, questions aside) must analyse back to its root in morph.js: **99.4 %** (gate
  99 %). The rest are homographs (adam = ad-ım / adam, bağla = bağ-a / bağla, günü); bare imperatives (al, bax)
  are not analysed by design (al, it, at are nouns too).
- **chrF** in `eval_gloss_text.mjs` (character 1–6-grams without spaces, β = 2, mean over orders as in
  sacrebleu 2): partial credit for a right root in the wrong form.

| Sign → text, annotated glosses (WER) | dev (LOO) | test |
|---|---|---|
| E16 | 49.7 % | 50.2 % |
| + key chains | 49.5 % | 50.2 % |
| + `label_text.csv` | 48.7 % | 50.7 % |
| + root filter, predicate keys in gloss2text too | 49.0 % | 50.2 % |
| root filter, predicate keys only in text → sign (kept) | **48.6 %** | **49.3 %** |
| + present tense morphotactics, pronoun forms | 48.6 % | 49.3 % |

The +0.5 test step for the label table is one word: *hava limanı* (two words, the right spelling) in an
AzSLD pair whose text does not match its glosses (MƏN HAVALİMANI KÖMƏK/YARDİM LAZIM OLACAQ ↔ "Məhdudiyyətli
şəxslərin müxtəlif istedadları olur").

| | E16 | E17 |
|---|---|---|
| text → sign, dev: words as signs / letters / same-gloss F1 | 93.5 % / 1,083 / 0.882 | 93.7 % / 1,058 / **0.887** |
| text → sign, test | 93.8 % / 96 / 0.880 | 93.8 % / 96 / **0.885** |
| sign → text, dev WER / chrF | 49.7 % | **48.6 %** / 61.1 |
| sign → text, test WER / chrF | 50.2 % | **49.3 %** / 60.2 |
| recognized, new sentence: gloss2text (nearest AzSLD sentence, else gloss2text) | 53.0 % (54.0 %) | **51.8 %** / 58.3 (52.9 %) |
| recognized, known sentence | 4.9 % | **4.8 %** / 95.8 |

One loss: "bitirmək" no longer reaches BİTMƏK; it did only through the blocked nonsense chain bit-ir-m-ə-k.
Whether a causative verb shows its base verb's sign (bitirmək → BİTMƏK, but öldürmək → ÖLMƏK?) is now an
interview question (31). Interview material: 124 of 173 everyday words reach a sign; the 49 without one, the
unclear review signs and 13 avatar sentences that test negation, questions, possession, names and numbers are
in `docs/SIGNER_INTERVIEW.md`. `gloss_text.json` 281 KB (51 KB gzip). All `verify_*.mjs` pass
(`verify_words.mjs` +9 cases, `verify_gloss_text.mjs` +3 forms, +2 toy sentences, the round trip).

## E18 — Text → sign: derived words, numbers, idioms (plan T1); a web corpus for sign → text (plan S2) (no training)

**Why.** The two steps of `docs/NLP_PLAN.md` that do not wait on the signer interview: T1 (fewer words spelled
letter by letter) and S2 (more examples than AzSLD's 492 sentences for choosing word forms in sign → text).

### Text → sign (T1)

Where the spelled letters went (E17, dev + test: 1,154 letters in 117 words, `eval_text_gloss.mjs` segments
against the signers' sequences): about 40 % were derived forms of a word that has a sign, and the signers
showed the root (əlillik, əlilliyi → ƏLİL ×11; sağlamlıq → SAĞLAM ×5; verilir, olunub, edilir → VERMƏK,
OLMAQ, ETMƏK; salamlayıram → SALAM). The rest: names and acronyms, compounds (birdəfəlik → BİR DƏFƏ ×4),
idioms (rəhmətə getdi → ÖLÜB), synonyms (maşın → AVTOMOBİL, qəşəng → GÖZƏL), a missing space (saatı,qrafiki).

The plan's "spell only the stem of a name" (Messinin → M E S S İ) is dropped: AzSLD's signers spell suffixed
names whole (M E S S İ N İ N, Q Ə B Ə L Ə Y Ə, N Ə V Ə S İ N İ N); the only stem-only case, TSEK-ə, is already
the hyphen rule of E16.

Changes:
- **Derived words** (`Lemmatizer.derived`, used by `WordLexicon.lookup` only when nothing else matches, `via:
  'derived'`): strips up to three derivational suffixes until a lexicon root is reached; a verb suffix needs a
  verb root, a noun suffix a noun root (≥ 3 letters). Passive -Il, -n, -nIl and -In after l (verilir, alınır,
  ödənilir, keçiriləcək; after other consonants -In is a reflexive that often means something else: düşünmək
  ≠ DÜŞMƏK, sevinmək ≠ SEVMƏK); noun → verb -lA, -lAş, -lAn (salamlayıram, fikirləşim, xırdalaya); -lI, -lIK
  (küləkli, əlillik); verbal nouns -mA + suffix (ölməsi, doğulmasına; a bare -mA is the negative imperative)
  and -(y)Iş (yaşayış). Negation is kept (verilmir → VERMƏK YOX, yazılmadı → YAZMAQ YOX). Not derived: -sIz
  (evsiz is not EV), a stop list of verbs whose root means something else (başla ≠ BAŞ, gözlə ≠ GÖZ, yoxla ≠
  YOX, evlən, topla, …), and **causatives**: in AzSLD the signers show the base verb in 2 of 5 (bitirmək →
  BİTMƏK, hesablatdırmaq → HESABLAMAQ; təmir etdirmək → SİFARİŞ, köçürmək → ÖTÜRMƏK, vaksin vurdurmaq →
  OLMAQ), so this waits on interview question 31. Of 55 derived matches in AzSLD's sentences 48 are the
  signers' sign; the 7 others are light verbs (təyin olunması → OLMAQ, signers VERMƏK), -malı (olunmalısınız,
  signers LAZIM), yaxınlaşmaq → YAXIN (signers MÜRACİƏT) and DOĞULMAQ, a sign of its own, for DOĞMAQ.
- **Aorist -r after a vowel** only in istə-r (istərdim → İSTƏMƏK); Azerbaijani has -yAr elsewhere (oxuyar).
  A general -r turned yerdə into YEMƏK and işlər into İŞLƏMƏK (test F1 0.883 → 0.893 when narrowed).
- **Noun + -sIz is "without"**, not "you are": evsiz, pulsuz, işsiz no longer reach EV, PUL, İŞ (AzSLD:
  işsizdir and pulsuzdur have their own signs, müddətsiz → ÖMÜRLÜK); after a verb -sIz stays the person
  (işləyirsiz → İŞLƏMƏK).
- **Phrase keys**: a word in a phrase reduces to the shortest stem of its key, so every form with one key
  matches the phrase (həyat yoldaşım ~ həyat yoldaşı, where "yoldaşım" is a lexicon word; Abşeron rayon ~
  Abşeron rayonu).
- **`ml/text_alt.csv`** (text, alt, note) replaces the ALT dict of `build_words.py`: other texts for one sign —
  colloquial forms (burda), idioms with the same meaning (rəhmətə getmək, vəfat etmək, dünyasını dəyişmək →
  ölmək; yerinə yetirmək → tamamlamaq), a compound written as one word (birdəfəlik → bir dəfə).
  `build_avatar_words.py --alt-only` writes the alt fields into the built lexicon (frames unchanged).
  Single-word synonyms wait for the signers (maşın → AVTOMOBİL, but maşın is also "machine"). These idioms
  came from the dev list of spelled words, so their dev gain is optimistic; no test sentence has one.
- **Numbers**: a number without its own clip is shown digit by digit with the number signs (25 → 2 5); the
  digits without a sign (0, 7, 9) are spelled by name (Y E D D İ) until the signers record them (interview
  question 28). Before, digits had no pose and the avatar showed nothing. Number words and ordinals go to the
  number's sign when it exists (beş → 5, üçüncü → 3), Roman numerals too (III → 3, as the signers did).
- **Separators inside a token**: , : ; / split it (saatı,qrafiki → SAAT QRAFİK; 11:15 → 11 15, as AzSLD).

| Text → sign: words as signs / letters / same-gloss F1 | dev | test |
|---|---|---|
| E17 | 93.7 % / 1,058 / 0.887 | 93.8 % / 96 / 0.885 |
| + derived words (with causatives), aorist -r after any vowel | 96.4 % / 549 / 0.896 | 95.6 % / 60 / 0.881 |
| − causatives | 96.3 % / 596 / 0.897 | 95.2 % / 68 / 0.883 |
| aorist -r only in istə-r | 96.3 % / 596 / 0.898 | 95.2 % / 68 / 0.893 |
| + idioms, phrase keys | 96.6 % / 532 / 0.900 | 95.2 % / 68 / 0.893 |
| + numbers, separators, -sIz | **96.7 % / 517 / 0.901** | **95.2 % / 68 / 0.893** |

T1's exit criterion (words as signs ≥ 96 %, letters −30 %, F1 ≥ 0.89): dev met (−51 % letters); test 95.2 % and
−29 %. Negation check (E16): of the 696 negated forms of the lexicon's 116 verbs, 96 reach the verb's own
negated sign and 600 the verb + YOX, **0** the positive sign. Sign → text is unchanged by the morphology
(48.6 % / 49.3 %, recognized new sentence 51.8 %); `gloss_text.json` rebuilt (istərdim now aligns with
İSTƏMƏK). Checked in the browser: "Mənim 25 yaşım var, atam rəhmətə getdi" plays MƏNİM 2 5 YAŞ VAR ATA ÖLMƏK.
Round trip morph.js ↔ inflect.js 99.5 % (gate 99 %). `verify_words.mjs` +23 cases, `verify_gloss_text.mjs` +1 (the prior). Seen in the corpus and left for later: "yardım" reads as the verb yar-dı-m (so
yarım → YARDIM), qazan → QAZ, "xoşum gəlmir" misses the phrase XOŞU GƏLMƏK.

### Sign → text: a web corpus as extra examples (S2)

- **Corpus**: HPLT 2.0 cleaned, Azerbaijani (`azj_Latn`), the first of 54 shards (275 MB, CC0;
  https://huggingface.co/datasets/HPLT/HPLT2.0_cleaned). allmalab/aze-books needs a Hugging Face account to
  accept its terms, not used. `tools/corpus_sentences.py`: 120,091 documents → 927,034 distinct sentences
  (3–12 words, Azerbaijani letters, digits and plain punctuation, at least one of ə ı ö ü ğ ş ç, capital start,
  . ! ? end). In `data/corpus/` (not in git).
- **Pseudo-glosses** (`tools/build_pseudo_gloss.mjs`): the text → sign path above turns each sentence into
  signs (recognizer labels through `sign_merge.json`, spelled words as letters); kept when ≥ 80 % of its words
  are signs the recognizer knows and it has ≥ 2: **62,010 pairs** (6.7 %). 10 AzSLD sentences were in the
  corpus word for word and are removed.
- **gloss2text**: `fit(prep, keep, prior, alpha)` adds a model counted once on the corpus pairs, scaled by α,
  to the counts of the AzSLD sentences, so leave-one-out does not recount 62k sentences 443 times; pairs can
  carry a weight `w`. `eval_gloss_text.mjs --pseudo FILE --pw 0.03,0.1,0.3` (several weights: section 1 only).

| Sign → text, annotated glosses: WER / chrF | dev (LOO) | test |
|---|---|---|
| AzSLD only (E17 and this run) | 48.6 % / 61.1 | 49.3 % / 60.2 |
| + 10,000 pairs, α 0.1 / 0.3 | 47.7 % / 61.4 · 47.8 % / 61.4 | 50.2 % / 59.3 · 48.0 % / 61.7 |
| + 13,820 pairs with MƏN / SƏN / BİZ / SİZ, α 0.1 / 0.3 | 47.7 % / 61.6 · 47.6 % / 61.7 | 50.7 % / 58.7 · 47.6 % / 61.2 |
| + 62,010 pairs, α 0.03 (best on dev) | **47.0 %** / 62.0 | 49.8 % / 59.1 |
| + 62,010 pairs, α 0.1 | 47.3 % / 62.0 | 48.9 % / 61.2 |
| + 62,010 pairs, α 0.3 | 48.0 % / 61.8 | 46.3 % / 62.8 |

Recognized signs (sentence model v15, 1,484 test recordings; "new sentence" leaves the sentence out of the
model), α 0.03: gloss2text **51.8 → 50.7 %** / 58.3 → 58.8; nearest AzSLD sentence, else gloss2text 52.9 →
**51.1 %** / 57.0 → 57.8; known sentence 4.8 → 5.1 %. This set covers far more sentences than the 49 of test,
and it agrees with dev.

The corpus helps by 1.6 points on dev and 1.1–1.8 on recognized new sentences; the 49 test sentences alone
cannot confirm it (the three weights rank in the opposite order on dev and test, about ±2 points of noise),
and the plan's S2 target (≤ 42 %) is far. Counting more contexts is not what limits gloss2text; the pairs are the training data for
S3, a small model that predicts each sign's form features, where 62k examples (and 53 more shards) matter
more than for counts. The browser model stays AzSLD-only for now: with the corpus it is several MB before
pruning, and known sentences lose 0.3 points. The eval keeps one model at a time in section 2 (one per
sentence held all 492 in memory, which with the corpus ran out of heap).

## E19 — Default avatar, second version (no training)

The team's new `avatar.vrm` ("Chevir Avatar", 5.5 MB, was 6.1 MB): the same skeleton (every humanoid bone in
the same rest position, 0.0 mm apart), the same 18 VRM expressions and morph targets (13 on the head, 8 on brows
and lashes), lookAt by bone; new meshes and textures for the head, hair (dark brown), eyes (dark brown iris),
brows and shirt, materials with clearcoat and specular. `tools/measure_hands.mjs` over all 786 words gives
exactly the E14 numbers on both models (hands overlapping > 5 mm 27, deeper than the signer's 4, palm in the
body 321 words, arm in the body 400 → identical keys in the report), so the solver needs no change. Headless
renders (SALAM, KİTAB, NƏ VAXT) show the face expression and touching hands as before, on the new page layout
(PR #13). Pushed to main as c719073.

## E20 — AzSLD Words 500: what it adds (no training)

`AzSLD_Words_500.zip` (8.9 GB, from the team's Drive; not in the public Zenodo record 14222948, which has Words 100,
Words 200, Fingerspelling and Sentences) holds 44,316 front-camera clips in 500 label folders, median 40 clips per
label (MƏN 5,581). The file name is `<original gloss>_<annotation key>_Cam2.mp4`: **44,226 of the 44,316 keys are
annotation keys of `ml/splits/glosses_split.csv`**, so Words 500 is the Sentences recordings cut at their annotated
signs, the same signs our models and the avatar builder already use. It adds no new video. What it adds is a
**grouping**: 41 folders hold more than one original gloss (ACAM + ACMİŞAM, DOVLƏT + DÖVLƏT, ETMƏK + EDE, …).

- 19 of the 41 groups are already one sign in `sign_merge.json` (E15).
- 2 differ only in spelling and are not unified yet: SEHER → SƏHƏR, IT → İT.
- 20 group forms we keep apart. Our reviewers decided two of them in E15: GƏZMƏYƏ = GƏZMƏK (merged), GƏLİB ≠ GƏLMƏK
  (kept apart; Words 500 disagrees). The E15 hand test (`tools/same_sign/same_sign_dtw.py`, 8 iştirakçı per gloss,
  1-NN balanced accuracy / distance ratio; one sign: median 0.69 / 1.09, different words: 1.00 / 1.62) says one
  sign for EDƏ / ETMƏK (0.31 / 0.99), GÜNÜ / GÜN (0.38 / 0.98), GÖSTƏRİLƏN / GÖSTƏRMƏK (0.56 / 1.05), GÖRMƏYƏ /
  GÖRÜŞMƏK (0.63 / 1.03), GƏZİNTİSİNDƏ / GƏZMƏK (0.69 / 1.08), MARAĞI / MARAQLI and ÇIXIB / ÇIXMAQ (0.81); different
  for AZDIR / AZ, DEYƏ / DEMƏK, ÇANTAM / ÇANTA, İŞSİZDİR / İŞSİZ, İŞTİRAK ETMƏK / İŞTİRAK and 7 more.
  `ml/review/word_forms_review_w500.csv`: 22 rows for the next review round (10 "decide", 12 "keep apart").
- Seen on the way: `ml/lemma_groups.csv` merges İŞSİZ into İŞLƏMƏK ("unemployed" read as "work"; the word model
  never told them apart, 0/5). Sign → text then turns "unemployed" into "works", a meaning flip; for the review.

Not done, and not needed: uploading Words 500 to Kaggle (the landmarks of these recordings are already there).

## E21 — Interview with a native AzSL user: what it changes (no training)

Five recorded sessions (2026-10-30/31, ~3 h) with a native AzSL user, transcribed locally (faster-whisper large-v3 on
the GPU; recordings, transcripts and notes stay in `data/interview/`, outside git). Only facts about the language and
the dataset are logged here.

**Confirmed (no change needed)**
- Negation is the verb + YOX ("mən gəlmirəm" = GƏLMƏK YOX): the E16 fallback is right.
- Questions are on the face (raised brows, head tilt or dip); a question sign at the end is rare. So a yes/no question
  in AzSLD has no question sign, as found in E16; the S1 question rule needs face features (T2, S5).
- Verbs do not inflect; who does what to whom is the direction of movement (VERMƏK, ZƏNG ETMƏK); no suffixes at all.
- Only proper names are fingerspelled (well-known names and countries have signs); suffixed names are spelled whole
  in AzSLD (E18).
- AzSLD's sentences were given as written text and signed word by word, partly by copying; glosses were named without
  a rule; face, head and mouth were not annotated (the tool could not); "mənim" was annotated MƏN.
- AzSL is the sign language shared by the former Soviet countries (95–97 % the same as Russian Sign Language; local
  are new words and names). RSL dictionaries and datasets apply; there is no written grammar of AzSL.

**Changed in this run**
- Possessive pronouns play the pronoun's sign (mənim → MƏN, sənin → SƏN, onun → O, sizin → SİZ, …): AzSLD glosses
  "mənim" as MƏN in 83 of 83 sentences (onun 11/11, sizin 11/11, never MƏNİM, ONUN, SİZİN); the interview says the
  MƏNİM sign exists but is rarely used. Same-gloss F1 unchanged (E15 already merges MƏNİM with MƏN), the avatar now
  plays the MƏN clip. `verify_words.mjs` +1.

**Where the interview and AzSLD disagree (decisions, not applied)**

| Rule (interview) | AzSLD | Today |
|---|---|---|
| "ilə" is BİRLİKDƏ (MƏN ANA BİRLİKDƏ BAZAR GETMƏK) | not signed, 0 of 6 | dropped (E16) |
| a dropped subject is signed ("gəldim" = MƏN GƏLMƏK) | not added, 0 of 25 | not added |
| past = verb + OLMAQ, future = verb + OLACAQ, "always" | 4 of 65 past, 5 of 21 future sentences | not shown |
| "-malı" = verb + MÜTLƏQ (no clip; LAZIM is the closest) | LAZIM 1 of 12 | dropped: "gəlməliyəm" plays GƏLMƏK |

**Leads**
- Every number has its own sign (systematic; years as number + İL, 12:30 = 12 YARIM, phone numbers in spoken groups):
  digit by digit (E18) is a stopgap until the numbers are recorded.
- One meaning can have several signs with nuances (EŞİTMƏK: hear / listen to someone / overhear); no homonymous signs.
- JestDili.az has a ~3,000-word sign dataset (the app shows ~300); access was offered, the licence is to be confirmed.
- Where interpreting is needed most: medicine, then banks and state services (DOST, notary, ASAN): topics for set C.

## E22 — Text → sign follows the native rules (no training)

Decision after E21: where the native AzSL user and AzSLD disagree, the avatar follows the native user (AzSLD's
sentences were signed word by word from written text). `WordLexicon` (`src/tercume/words.js`) now has
`{ native: true }` (the app) and `{ native: false }` (AzSLD style: the evaluation's second line and the pseudo-gloss
corpus of E18, which has to look like what the recognizer sees). Native rules:

- **Tense** after a finite verb (form from `inflect.js`'s paradigm of the verb's root): past, perfect, evidential →
  OLMAQ; future → OLACAQ; "-malı" → LAZIM (the native MÜTLƏQ has no clip). Not after OLMAQ itself, except LAZIM.
  After a negated verb the order is verb + YOX + tense (not asked in the interview; to confirm).
- **Subject**: a sentence whose first finite verb is 1st or 2nd person (-am, -san, -ıq, -sınız, -sız) and has no
  matching pronoun gets MƏN / SƏN / BİZ / SİZ at its start ("Gəldim." = MƏN GƏLMƏK OLMAQ). 3rd person is left alone
  (the subject is usually a noun already there).
- **"ilə" with a person** is BİRLİKDƏ, after the person: a -lA / -ylA word whose root is a pronoun or a person or
  kinship noun (a list in `words.js`: ana, dost, uşaq, həkim, …), a separate "ilə" after one, or a capitalized name
  not at the sentence start ("Anamla bazara getdim" = MƏN ANA BİRLİKDƏ BAZAR GETMƏK OLMAQ). Not with things (qatarla)
  and not "ilə bağlı" (regarding), which stays BAĞLI.

On AzSLD's 492 sentences the rules add 142 signs: OLMAQ 71, OLACAQ 16, LAZIM 11, MƏN 26, SİZ 9, SƏN 1, BİZ 1,
BİRLİKDƏ 7; the participants signed the same sign in only 4 of those sentences. So agreement with AzSLD drops, by
design, and recall stays:

| Text → sign, same-gloss P / R / F1 | dev | test |
|---|---|---|
| AzSLD style (E18 + possessive pronouns) | 0.907 / 0.896 / 0.901 | 0.899 / 0.886 / 0.893 |
| native rules (the app) | 0.855 / 0.897 / 0.875 | 0.827 / 0.886 / 0.856 |

`eval_text_gloss.mjs` prints both and no longer counts added signs (YOX, tense, subject, BİRLİKDƏ) as words of the
text in "words as signs". `isAdded(seg)` (words.js) marks them; NSosyal's text markup skips them (their span is their
verb's or person's). `verify_words.mjs` +10 native cases; the old cases run in AzSLD style. Checked in the browser:
translation page plans, NSosyal post markup in order, no console errors. A native user's review of the output (set
D) is the measure that counts now; AzSLD F1 is kept as a regression check for each mode.

## E23 — Sign → text reads the native grammar (roadmap N1; no training)

The inverse of E22, so both directions follow one grammar. `GlossToText` (`src/tercume/gloss2text.js`) has
`{ native: true }` (default; `false` = counts only) and a pass after each sign's form is chosen:
- a verb + **YOX** is the negated verb (MƏN GƏLMƏK YOX → "Mən gəlmirəm"; was "Mən gəlmək yoxam");
- a verb + **OLMAQ / OLACAQ** is its past / future (MƏN DÜNƏN GƏLMƏK OLMAQ → "Mən dünən gəldim", SİZ İŞLƏMƏK
  OLACAQ → "Siz işləyəcəksiniz"; were "gələ oluram", "iş olacaqsınız"); after verb + YOX too ("Mən kitab oxumadım");
- a verb + **LAZIM** is "-malı" only in a sentence with a personal pronoun ("Mən gəlməliyəm"); impersonal sentences
  keep "içmək lazımdır" (AzSLD's texts do: the first version turned 9 of them into "-malıdır", +2 words each);
- a person + **BİRLİKDƏ** takes "-la" ("Mən anamla birlikdə …"; the person list is shared with words.js);
- a noun + OLMAQ / YOX is left alone (xəstə olmaq, vaxtım yoxdur). A sign read as a noun by the counts becomes the
  verb only if its own name is an infinitive (İŞLƏMƏK: iş / işləmək); two-letter verb roots must be real ones (al,
  et, de, …): the counts had analysed "kömək" as kö-mək, which turned KÖMƏK + OLACAQ into "köyəcək".

| Sign → text, WER / chrF | dev (LOO) | test | recognized new sentence | known sentence |
|---|---|---|---|---|
| E18 | 48.6 % / 61.1 | 49.3 % / 60.2 | 51.8 % / 58.3 | 4.8 % |
| native grammar | **48.5 %** / 61.1 | 49.3 % / 60.2 | 51.8 % / 58.3 | 4.8 % |

On AzSLD (which rarely has these signs) the change is neutral: with the browser model, 3 of 492 sentences change,
1 better, 2 equal. `verify_gloss_text.mjs` +8 cases on the browser model. CI gates (`tools/ci_gates.mjs`, `ml/gates.json`,
`.github/workflows/verify.yml`, roadmap V5) hold these numbers: F1 may fall by at most 0.005, WER rise by at most 1 point.

## E24 — JestDili.az: 2,404 new avatar signs and a guard against false matches (roadmap D2; no training)

**Data** (permission granted to the team, `docs/DATA.md`): the JestDili.az dictionary, fetched with
`tools/fetch_jestdili.py` (the API address is not stored in the repo): 2,766 words in 45 categories, each with one
studio video (one person standing, front camera, 1080p, 30 fps, ~2.7 s, rest → sign → rest), and 500 sentences with
video and Azerbaijani text (26 of them also in AzSLD). 3,266 files, 21.5 GB, in `data/jestdili/` (outside git).
Against our lexicon: 305 words have the same text, 117 reach one of our signs as a word form, **2,344 are new** (verbs,
animals, food, jobs, medicine, places and countries, the numbers, weekdays, …). Names carry a sense note or a variant:
"bel (alət)", "almanya (variant 2)".

**Avatar signs** (`tools/build_jestdili_words.py`): the avatar builder's processing per video (MediaPipe Pose lite +
Hands + Face, VIDEO mode, every 2nd frame, rest frames trimmed; `build_avatar_words.process` now reads plain files and
streams frames, it held whole 1080p clips in memory). One person per word, so a quality threshold instead of "most
typical of 8": **2,404 signs** for 2,260 distinct words, none below the threshold; 1,789 two-handed, 612 right, 3 left;
median 33 frames (2.2 s). 149 MB (the AzSLD lexicon: 24 MB for 786). Renders on the default avatar look right (ABİDƏ,
ABİTURİYENT, ABONENT); in `data/jestdili/avatar/` for now, not shipped.

**Words as signs** (AzSLD style, 150k web sentences ranked by use):

| Lexicon | AzSLD | JestDili.az sentences | web text |
|---|---|---|---|
| ours (786) | 96.6 % | 85.7 % | 45.8 % |
| + 500 most used JestDili.az signs | 97.1 % | 89.9 % | 58.9 % |
| + 1,000 most used | 97.3 % | 91.6 % | 61.6 % |
| + all 2,387 (first variant of each) | 97.4 % | 92.4 % | 63.0 % |

**False matches.** The morphology reduced common words to the new short roots: "onu, ona, ondan" (him, her) → ON (ten),
"üzərində, üzü" (on, face) → ÜZMƏK (swim), "qarşı" (against) → QAR (snow), "əsrin" (century's) → ƏSİR (captive),
"alınır" (is taken) → ALIN (forehead), "alır" → JestDili's AL instead of our ALMAQ. Two guards in `WordLexicon.lookup`:
a pronoun's forms go to the pronoun (onu → O), and a sign of the added lexicon (id `jd-`) matches only its own forms
(the word itself or a form `inflect.js` builds for it). The AzSLD lexicon keeps its looser matching. Afterwards the
most used matches are real (həyat, ölkə, dövr, qadın, xalq, ərazi …). The guard sits on the lookup key, so a derived
form can still reach an AzSLD sign when the added sign is filtered out ("alınır" → ALMAQ, not ALIN). Two words that
look like forms of a shorter one are their own words: "xanım" (lady, not xan + ım) is spelled with letters instead of
XAN, and "hazırda" (currently) is an alternate text of İNDİ in `ml/text_alt.csv` instead of HAZIR (ready).
`tools/verify_words.mjs` has the cases.

**Hand checks** (`tools/measure_hands.js` on all 2,404 against the AzSLD lexicon's 786, default avatar):

| | JestDili.az | AzSLD lexicon |
|---|---|---|
| placement median / p90 | 1.2 / 3.8 cm | 1.2 / 3.7 cm |
| hand in the other hand | 5.2 % | 3.4 % |
| hand in the arm | 3.2 % | 1.5 % |
| hand in the body / arm in the body | 52.2 / 59.7 % | 40.8 / 50.9 % |
| a hand outside the camera frame | 15.6 % | 2.0 % |
| wrist past its limit (> 5°) | 76.2 % | 51.7 % |

Placement is as good as ours. Out of frame is marginal (median 3 % past the frame edge, p90 9 %): the person stands,
so hands at rest hang lower than in the seated AzSLD recordings. The wrist overshoots are clamped by the player's hard
ceiling. More body contact: the standing signer signs closer to the body; worth a look on the avatar before shipping.

**Gates** (`node tools/ci_gates.mjs`) still pass with the guards: text → sign same-gloss F1 0.893 AzSLD style, 0.856
native; sign → text WER 48.5 dev, 49.3 test.

**Shipped** (decision: all of them): `tools/build_jestdili_words.py --install` copies the first variant of every word,
**2,387 signs (148 MB)**, into `public/tercume/words/`; the lexicon now has **3,173**. 128 of them are a second sign
for the same spelling (two senses, or the dictionary lists the name twice), so text reaches 2,259 new words; the
text goes to the best quality one, the lexicon sheet shows each with its sense note ("alkolik (içki aludəçisi)") or a
number ("abonent 1", "abonent 2") and plays that exact sign. The index gets a `sources` entry for the `jd-` prefix with
this person's own face range (median and 99th percentile of the 51 blendshapes over all frames); `words.js` gives it
to `jd-` signs instead of the AzSLD range. Both lexicon builders keep the added source's files and entries when the
AzSLD lexicon is rebuilt. Credit on the lexicon sheet and in `docs/DATA.md`.

**The gates caught a regression** in the first merge: same-gloss F1 0.893 → 0.873 (native 0.856 → 0.837). The new
short roots changed how the lemmatizer cut common words: atam → AT (horse), ayında → AYI (bear), qızdır → QIZDIRMAQ,
deyin → DEYİNMƏK, damır → DAMAQ, tuta → TUT (mulberry), and phrases matched loosely: həkim olmaq → HƏLAK OLMAQ,
idman edirəm → İDARƏ ETMƏK. Fix in `WordLexicon`: the added source is a separate inner lexicon with its own roots,
and the order is (1) AzSLD: the word or its form, exactly as before, (2) JestDili.az: the word itself or one of its
own forms, a phrase only with its first words as written (tanış oldum ~ tanış olmaq), (3) AzSLD: the root of a
derived word (azərbaycanlı → AZƏRBAYCANLI before AZƏRBAYCAN). One exception to (1): when JestDili.az has a sign for
exactly this spelling, AzSLD's analysis stays only if the word really is a form of the AzSLD word by `inflect.js`
(ayı → AY, alın → ALMAQ); otherwise the analysis was accidental and the word's own sign wins (işıq → İŞIQ, not İŞ;
kömür, idarə, məna, əlli, addım, aydın). Of 2,259 JestDili.az spellings typed alone, 24 still go to an AzSLD sign,
all real homographs (ayı, dilim, çaydan, yemiş, keçmiş). Native tense marks use the inner lexicon's verbs for its
signs (Pəncərəni açdım → MƏN PƏNCƏRƏ AÇMAQ OLMAQ). "ali" joins xanım and hazırda as a word of its own (ali ≠ ALMAQ).

| | AzSLD only | shipped |
|---|---|---|
| words as signs: AzSLD / JestDili.az sentences / web text | 96.5 / 85.7 / 45.8 % | 97.3 / 91.3 / **59.4 %** |
| AzSLD test same-gloss F1, AzSLD style / native | 0.893 / 0.856 | 0.890 / 0.853 |
| AzSLD test words as signs | 95.2 % | 95.6 % |

The web text figure is lower than the 63.0 % above because the false matches no longer count. The small F1 loss
comes from right signs that the AzSLD signers did not use: MAVİ (they signed GÖY), DƏRƏCƏ (QRUP), SAHİL and
ƏDƏBİYYAT (spelled), MOBİL TELEFON and TANIŞ OLMAQ as one sign (two in AzSLD). All gates pass; the thresholds stay.

## E25 — Phase 0 tools: native review page, recording page, set C, whole numbers, grammar on the face (no training)

**Review page `/rey/`** (roadmap V2, set D; `rey/index.html`, `src/rey/main.js`, items from `tools/build_review_items.mjs`
→ `public/rey/items.json`). 70 items per release: 50 text → sign (the interview's 13 avatar sentences, 20 AzSLD test
sentences, 17 from set C's dev half) and 20 sign → text (one recording per AzSLD test sentence: the avatar replays the
participants' signs, below it the text gloss2text builds from what the sentence model recognized in that recording,
with that sentence left out of gloss2text's counts). Text → sign: the reviewer first writes what the avatar said
without seeing the text, then sees it and rates comprehension and naturalness 1–5. Sign → text: meaning and language
1–5, an optional corrected text. A reviewer code instead of a name; answers stay in the browser (per release and
code) and are downloaded as CSV; `tools/review_summary.mjs` averages several files by direction and source, shows
agreement between reviewers and the lowest-rated items. No videos of people on the page (the repo is public).

**Recording page `/qeyd/`** (D4; `qeyd/index.html`, `src/qeyd/main.js`, prompts from `tools/build_record_prompts.mjs`
→ `public/qeyd/prompts.json`): a consent text (what is kept, who gets it, that models trained on it ship but videos and
names do not, withdrawal), a participant code, main hand, front or back camera, video on or off. Each take: 3-2-1
countdown, MediaPipe hands + pose + face on the device (the recognizer's `landmarks.js`), MediaRecorder video, both in
IndexedDB; quality line (body, hands, face seen; frame rate, with a note that a slow device's points are re-extracted
from the video later); ZIP export (stored, no library: consent, per take a `chevir-qeyd-1` landmark JSON in
`LandmarkClip.toRaw` layout and the video). 201 prompts: 28 numbers still without a sign of their own (0, 7, 9, 13,
16–20, tens, hundreds, thousands, years, time, a phone number, money, ordinals), 15 everyday words of the interview
list still without a sign after JestDili.az, the direction sign DOĞRU, 7 places, and set C's 150 sentences. Checked
end to end in headless Chrome with a fake camera fed from a JestDili.az clip (consent, take, ZIP with consent, JSON
and video). On software rendering the landmarks come at ~3 frames/s, hence the frame-rate note.

**Set C draft** (V1; `ml/setc/sentences.txt` → `tools/build_setc.mjs` → `ml/setc/setc.csv`): 150 sentences written
for the product's domains (social services / DOST and ASAN 40, health 35, bank and money 30, daily life 45), first and
second person, questions, negation, tenses, numbers and names. A first try picked web sentences (HPLT) by domain
keywords: they read as news ("Offşorlarda qeydiyyatdan keçən şirkətlərin pulu…") and the keywords were loose
("hesab edirəm", "növbəti"), so it was dropped. Within each domain alternately dev / test (76 / 74). Tags from our own
analysis: dropped subject 40, wh-question 27, yes/no question 22, past 21, negation 14, numbers 11, future 8, -malı 7.
Three sentences that were word-level near copies of AzSLD sentences were replaced. A draft for the team and the native
users to edit; frozen once recorded.

**Whole numbers** (N7, `WordLexicon #number`): with JestDili.az's number signs (YEDDİ, DOQQUZ, the tens from ON to DOXSAN
except İYİRMİ, YÜZ, MİN, MİLYON) a number without a sign of its own is signed in the spoken parts when every part has
a sign: 1990 → MİN DOQQUZ YÜZ DOXSAN, 35 → 30 5, 99 → DOXSAN DOQQUZ, 300 → 3 YÜZ; 7 and 9 now have signs. Otherwise
digit by digit as before (25 → 2 5: no İYİRMİ; long numbers and leading zeros). The native user said every number has
its own systematic sign, so this stays a stopgap until the numbers are recorded (/qeyd/).

**Grammar on the face** (N6; `t2s.js grammar()`, `VrmAvatar.setGrammar`): every step of a question sentence carries
its type: a question word (nə, harada, necə, neçə, kim, hansı, …) → brows down and the head slightly tilted, otherwise
a yes/no question → brows up and the head slightly forward; the face is held 0.45 s after the question ends.
Negation (the added YOX, the YOX sign, DEYİL) shakes the head (±10°, 2.2 Hz), from the negated verb on. Layered on
each sign's own face (max) and head motion. "Gəldim. Gəlmədin?" → MƏN GƏLMƏK OLMAQ | SƏN GƏLMƏK~ YOX~ OLMAQ, the
second sentence with raised brows. Cases in `tools/verify_words.mjs`; to be judged by native users on /rey/.

## E26 — All signers, a first test outside AzSLD (JestDili.az), sign → text rules

**Landmarks of JestDili.az** (`tools/extract_jestdili.py`, the Kaggle extraction's code and md5-pinned models, run on
this PC with 22 processes, ~110 frames/s): 2,765 word clips (one file unreadable) and the 500 sentence videos, with the
sentences' Azerbaijani text. Stores in `D:/chevir/landmarks/` (outside the repo). The AzSLD landmark stores came down
from the Kaggle notebook outputs (01, 02 ×4, 02c1 ×4, 03: 10,189 front and 9,571 side recordings), checked complete;
the downloaded splits equal `ml/splits/`.

**Local training** (`ml/run_local.py`): runs a notebook's code cells as they are, with the downloaded outputs as input
and the GPU of this PC (RTX 4070 Laptop, CUDA PyTorch in a Python 3.12 venv on D:, pandas < 3 like Kaggle). On Windows
the DataLoader spawns its workers, which would each get a pickled copy of the 4–5 GB training bank; the banks now go
to `.npy` files once and are opened memory-mapped (`SeqBank.to_disk`, `Bank.to_disk`), so 6 workers share them:
an epoch of the sentence model 170 s → 52 s (GPU 13 % busy before).

**The current models on a new person** (`ml/eval_jestdili.py`, `tools/score_jestdili.mjs`). The JestDili.az person
signs standing in a studio, filmed at 1080p; nobody like that is in AzSLD.
- Word model (run 11), 340 clips of words in its vocabulary: top-1 0.374, top-5 0.568 (AzSLD test signers ~0.86).
  Part of the misses are forms of the same word, which the word model keeps apart (ALMAQ ↔ ALMALIYAM, AZ ↔ AZDIR,
  AY ↔ BU AY), part may be other signs for the same word.
- Sentence model (final_merged), 500 natively signed sentences, no glosses: the recognized signs and the text are
  compared by morph.js root, order ignored. 3.7 signs per sentence; 60 % of them are in the text (the added subject
  pronoun counts as wrong); 73 % of the text's words that the model knows are found (81 % of the words); F1 0.658.
  Sign → text (gloss2text on the recognized signs): word error rate 66.7 % (AzSLD recognized new sentences: 51.8 %).

**Trained on all AzSLD signers** (`TRAIN_ON_ALL`, notebooks 04 v13 and 06 v16 on Kaggle, the recipes of the installed
models): the test signers' recordings become training data; their "test" scores are then seen data (04: 0.878 top-1,
06: F1 0.975) and only show that the run worked. The fair check is the JestDili.az person:

| | before | all signers |
|---|---|---|
| word model, top-1 / top-5 | 0.374 / 0.568 | **0.400** / 0.568 |
| sentence model: precision / recall / F1 | 0.601 / 0.727 / 0.658 | 0.604 / **0.743** / **0.666** |
| sign → text WER (same gloss2text) | 66.7 % | **66.0 %** |

Both installed (word model run 13 `final_all_words`, sentence model `final_all`); the JS ports reproduce PyTorch
(word model max logit difference 3e-6), `verify_cont_model`, `verify_continuous` and the gates pass. The word model's
word-mode settings are run 11's (same recipe, chosen on val), with no test score in the manifest.

**Sign → text rules** (gloss2text, from the JestDili.az errors; every change measured on AzSLD dev / test, recognized
new sentences, and JestDili.az; word error rates):

| | dev | test | recognized new | JestDili.az |
|---|---|---|---|---|
| before | 48.5 | 49.3 | 51.8 | 66.0 |
| a sign is dropped only if seen ≥ 3 times and wordless > 70 % (`DROP`; was: seen once, > 50 %) | 47.5 | 48.9 | 50.9 | 66.2 |
| have-sentences (pronoun + (number) + noun + VAR / YOX → possessive), noun + LAZIM → dative + lazımdır | 46.9 | 47.6 | 50.4 | 65.6 |
| second pronoun's case from the verb (GOVERN: dative / accusative), light verb before modals (kömək edə bilərəm), kinship nouns after a pronoun are possessive, ONLAR's possessive is III person | 46.7 | 47.2 | 50.3 | 65.5 |
| stem vowel elision before vowel suffixes (oğul → oğlum, ağız → ağzı, şəkil → şəkli; inflect.js `ELIDE`) | **46.5** | **47.2** | **50.1** | **65.3** |

The drop threshold was chosen on dev (other settings: 2/0.5 → 47.8, 5/0.7 → 47.6, never → 47.6); the old rule dropped
signs whose AzSLD text did not align (ƏLİL 13/14, VERMƏK 7/13, ÖDƏMƏK, GƏTİRMƏK), so "MƏN SU VERMƏK BİLMƏK" lost the
verb ("Mən su bilərəm" → "Mən su verə bilərəm"). Gates raised: s2t dev ≤ 47.9, test ≤ 48.6. Cases in
`tools/verify_gloss_text.mjs`.

## E27 — Training on this PC, more data, sign → text grammar

**Local baseline** (`ml/run_local.py 06`, the v5 protocol: train signers only, held-out sentences left out, epoch and
decoding chosen on val unseen sentences, learnable words): `seq_splice_local`, best epoch 53, 69 minutes on the RTX
4070 Laptop. Test F1 0.899 (WER 0.134), test unseen sentences 0.651, unseen learnable 0.805, val unseen learnable
0.788, in line with Kaggle's v5 `seq_splice`. On the JestDili.az sentences: F1 0.625, sign → text WER 69.6 %
(the all-signer model in the app: 0.666 / 66.0 %, so more signers help with a new person).

**JestDili.az signs as training data** (`JESTDILI = True`: the person's 331 isolated clips of vocabulary words, blank
outside the active span, its label inside). Same protocol and seed:

| | val unseen learnable | test F1 | test unseen | test unseen learnable | JestDili.az F1 / WER |
|---|---|---|---|---|---|
| baseline | 0.788 | **0.899** | **0.651** | **0.805** | **0.625** / **69.6 %** |
| + JestDili.az clips | 0.827 | 0.895 | 0.641 | 0.789 | 0.613 / 71.3 % (same decoding) |

The val gain is the selection metric; every held-out number is lower, also on the person's own sentences. Isolated
citation forms of one person do not teach the model continuous signing; not used.

**Weight averaging** (`ema=0.999`: an exponential moving average of the weights, ≈ the last 1,000 steps, is scored and
saved; option added to `continuous.fit` and `train.fit`, default off). Same protocol and seed:

| | val unseen learnable | test F1 | test unseen | test unseen learnable | test letters | JestDili.az F1 / WER |
|---|---|---|---|---|---|---|
| baseline | 0.788 | 0.899 | 0.651 | **0.805** | **0.865** | 0.625 / **68.7 %** |
| EMA | **0.811** | **0.901** | **0.653** | 0.801 | 0.860 | **0.626** / 69.3 % (baseline decoding) |

Ahead early (epoch 20: 0.62 against 0.55 per-epoch val), level at the end; the val gain does not reach test. Not
adopted. (JestDili.az WERs here use the E27 gloss2text, so the baseline's 69.6 % became 68.7 %.)

**Spliced sentences in corpus word order** (roadmap R1; `corpus=0.5`: half of the spliced sentences take 2–6
consecutive signs of a corpus sentence instead of random signs; 60,198 sign sequences from E18's pseudo-glosses of
HPLT, fingerspelled runs removed, `tools/corpus_sign_seqs.mjs`; notebook 06 `CORPUS`):

| | val unseen learnable | test F1 | test unseen | test unseen learnable | test letters | test side | JestDili.az F1 / WER |
|---|---|---|---|---|---|---|---|
| baseline | 0.788 | 0.899 | **0.651** | **0.805** | 0.865 | 0.864 | 0.625 / 68.2 % |
| corpus order | **0.819** | **0.900** | 0.642 | 0.800 | **0.871** | **0.869** | **0.627** / **67.2 %** (baseline decoding) |

(Sign → text WER now with the latest gloss2text.) Again the val gain mostly does not reach AzSLD's unseen test
sentences; the new person improves a little. The final all-signer model with it (`final_all_corpus`: the installed
model's recipe, `TRAIN_ON_ALL`, `corpus=0.5`) on all 500 JestDili.az sentences: F1 0.663, WER 64.2 %, against the
installed model's 0.666 / 62.3 % (the WER favours the installed model a little: some gloss2text rules came from its
JestDili.az output). Not installed.

**JestDili.az signs in the word model** (`final_all_words_jd`: the installed word model's recipe, run 13, plus the
person's clips of half of the vocabulary words; the other half, by label md5, stays out: `JESTDILI_HOLDOUT = 0.5`).
On the 172 held-out clips (150 words):

| | top-1 | top-5 |
|---|---|---|
| installed (run 13) | 0.378 | 0.564 |
| + JestDili.az clips | 0.390 | 0.593 |

Clip by clip, top-1 is right for 12 clips only with the installed model and for 14 only with the new one (top-5: 8
and 13): not a clear gain. Installed model unchanged. (Testing a word model on this PC crashed on Windows: a large
test bank was pickled into each DataLoader worker. `train.predict` now reads such banks in the main process.)

**Slovo (roadmap D3, R2).** 20,400 clips (1,000 signs + "no_event", 194 people) through our landmark pipeline
(`tools/extract_slovo.py`, 2.7 h with 14 processes; 329 clips failed when RAM ran out and were redone). A draft map
of shared signs, `ml/slovo_azsld.csv`: 172 Russian glosses with an AzSLD word-model label of the same meaning (167
labels; numbers, pronouns, time words, family, common verbs and adjectives). It is not confirmed by a native user.
Pretraining (`ml/pretrain_slovo.py --map`): the word model's network on Slovo, mapped signs under their AzSLD label,
Slovo's own split (new people in val), 40 epochs in 10 minutes: val top-1 0.744, macro-F1 0.734 (996 classes;
train 0.985).

A check of the map without any AzSL training: the pretrained model alone on JestDili.az's clips of mapped words
(128 clips): top-1 0.203, top-5 0.383 among 996 classes. Right on 26 words (ANA, AİLƏ, BİLMƏK, BƏLİ, EV, GÖZ, SU,
YEMƏK, İÇMƏK, ŞƏNBƏ, …); several misses are the RSL sign of a related word (UŞAQ → детский, QIZ → дочь, BÜTÜN →
целый, BİZ → нас, İŞLƏMƏK → делать). So many AzSL signs are recognizable from Russian signers alone.

The word model from the pretrained weights (`slovo_init_s1`: run 10a's recipe, train signers only, `init=` the
Slovo checkpoint: every layer, and the head rows of the 167 mapped labels):

| | test words top-1 | test signs top-1 | test signs macro-F1 | test side macro-F1 | test open acc | JestDili.az top-1 / top-5 (340 clips) |
|---|---|---|---|---|---|---|
| 10a (Kaggle, seeds 1 / 2) | 0.839 / 0.858 | 0.850 / 0.851 | 0.815 / 0.812 | 0.756 / 0.755 | 0.848 / 0.849 | |
| run 11 (10a's recipe, train + val signers) | | | | | | 0.374 / 0.568 |
| run 13 (installed: all signers) | | | | | | 0.400 / 0.568 |
| Slovo init | 0.840 | 0.849 | 0.815 | 0.751 | 0.847 | 0.385 / 0.556 |

Ahead early (epoch 25: signs macro-F1 0.797 against 10a's 0.778 at epoch 20), level at the end, on AzSLD's test
signers and on the new person. Initialization alone does not carry Slovo's 194 people into the model.

**Slovo clips as training signs** (`slovo_clips_s1`: 10a's recipe, notebook 04 `SLOVO = 'slovo_azsld.csv'`: 3,438
Slovo clips of the 167 mapped words join the train signers' 65,939 signs). AzSLD test level with 10a (words top-1
0.851, words macro-F1 0.855, signs macro-F1 0.817, side macro-F1 0.759, open 0.847). On JestDili.az, by whether the
word is in the map:

| JestDili.az top-1 / top-5 | mapped words (128 clips) | other words (212) | all (340) |
|---|---|---|---|
| run 11 (train + val signers) | 0.422 / 0.641 | 0.344 / 0.524 | 0.374 / 0.568 |
| run 13 (installed: all signers) | 0.453 / 0.633 | 0.368 / 0.528 | 0.400 / 0.568 |
| Slovo init (train signers) | 0.438 / 0.609 | 0.354 / 0.524 | 0.385 / 0.556 |
| Slovo clips (train signers) | **0.531** / **0.727** | 0.321 / 0.481 | **0.400** / **0.574** |

Slovo's 194 people make the mapped words +8 to +11 points top-1 for the new person (against run 13: right only with
Slovo clips on 19 mapped clips, only with run 13 on 9), so the draft map is mostly right. The other words lose: the
mapped classes now have many more samples (the sampler weights count^-0.5, so a class's share grows with its count)
and draw predictions. Not installed: the map is unconfirmed, and the next run weighs the Slovo clips down
(`train.fit(source_weight={'slovo': w})`: those samples are drawn w times as often).

With `source_weight={'slovo': 0.3}` (`slovo_w03_s1`): mapped 0.523 / 0.734, other 0.297 / 0.500, all 0.382 / 0.588;
AzSLD test words top-1 0.862, signs macro-F1 0.813. The other words do not recover: it is not the sampling. Their
wrong answers go to a mapped label more often with Slovo clips (51 % and 48 % of them, against 34 % with Slovo init
and 40 % for run 13): Slovo's 194 people widen the mapped classes, and some mapped RSL signs may not be AzSL's.

**The map, sign by sign** (`ml/slovo_map_check.py`): the Slovo-only model on AzSLD's Words_200 clips of the mapped
signs (cut from sentences; train split only, so the test signers and JestDili.az stay out of the decision): 76
mapped signs, 3,806 clips. Recognized well: ANA, AD, KÖMƏK (top-5 1.00), SOYUQ, UNUTMUŞAM, YEMƏK, İŞLƏMƏK, BİTMƏK,
DÜNƏN, EV (≥ 0.84), and most family words, numbers and common verbs. Never in the top 5: GETMƏK, GƏLMƏK, SALAM,
OXUMAQ, BALACA, YOL, ÖYRƏNMƏK, MƏNƏ, and pointing signs (MƏN 0.01 over 1,764 clips, BİZ, BU, BURDA, HAMI). Some
AzSL signs come out as another, related RSL sign: UŞAQ → детский, HAVA → воздух, BİLMƏK → мочь, İSTƏMƏK → желание,
LAZIM → нуждаться, SƏN → тебя, YEMƏK → ланч / прием пищи, GUN → днем, İNDİ → немедленный, BU → который. Map v2
(`ml/slovo_azsld.csv`, column `basis`): the 14 unrecognized signs out (GETMƏK, MƏNƏ, GƏLMƏK, SALAM, OXUMAQ, BALACA,
YOL, ÖYRƏNMƏK, MƏN, BİZ, HAMI, BURDA, ÇANTA, SAAT), the related RSL signs in (теперь, это, этот replaced): 168 rows,
153 labels. v1 is commit 43e7042's file. This is evidence for the native review (D3), not a replacement for it.

Slovo clips with map v2 (`slovo_v2_s1`, same recipe: 3,357 clips of 153 words). AzSLD test level (words top-1
0.853, words macro-F1 0.861, signs macro-F1 0.816, side 0.754, open 0.850). JestDili.az (untouched by the map
decisions), split by map v2's labels:

| JestDili.az top-1 / top-5 | mapped (112 clips) | other (228) | all (340) |
|---|---|---|---|
| run 13 (installed: all signers) | 0.464 / 0.652 | 0.368 / 0.526 | 0.400 / 0.568 |
| Slovo init (train signers) | 0.455 / 0.634 | 0.351 / 0.518 | 0.385 / 0.556 |
| Slovo clips, map v1 | 0.554 / 0.759 | 0.325 / 0.482 | 0.400 / 0.574 |
| Slovo clips, map v1, weight 0.3 | 0.554 / 0.768 | 0.298 / 0.500 | 0.382 / 0.588 |
| Slovo clips, map v2 | **0.607** / **0.804** | 0.338 / 0.500 | **0.426** / **0.600** |

With the train signers only, the best word model so far on the new person (against run 13, trained on all 27
signers: top-1 right only here on 33 clips, only there on 24, p = 0.29; top-5 26 / 15, p = 0.12). The other words
still lose a little (−0.03 top-1).

**The installed word model's recipe with Slovo v2** (`final_all_words_slovo`: run 13, all 27 signers, saved at epoch
59, plus the 3,357 Slovo clips; 97,507 signs):

| JestDili.az top-1 / top-5 | mapped (112 clips) | other (228) | all (340) |
|---|---|---|---|
| run 13 (installed) | 0.464 / 0.652 | 0.368 / 0.526 | 0.400 / 0.568 |
| run 13 + Slovo v2 | **0.598** / **0.777** | 0.351 / **0.539** | **0.432** / **0.618** |

Clip by clip against run 13: top-5 right only here on 33 clips, only there on 16 (sign test p = 0.021); top-1 34
against 23 (p = 0.19). The other words are now level. AzSLD test (seen by both) words top-1 0.897 against 0.878.
It rests on the map (not yet confirmed by a native user) and on Slovo's licence, so it waited for the team's decision.

**Installed (2026-11-11, approved by the team):** `final_all_words_slovo` as the browser's word model
(`ml/make_manifest.py --install`). Word-mode settings kept from run 11 / 13 (`segment` in the manifest), with a
`note` and `sources` entry for Slovo. The 12 `verify_*` scripts pass (`verify_recognizer`: the browser reproduces the
PyTorch logits), gates pass. The previous model is kept outside git (D:/chevir/backup/word_model_before_slovo).
Slovo's licence (`license/en_us.pdf` in its repository) is not a Creative Commons licence but a reworking of CC BY-SA
4.0: commercial use allowed, attribution with a link to the licence, adapted material under the same or a
BY-SA-compatible licence. Credited in the README's sources, in `docs/DATA.md` and in the manifest; whether trained
weights count as adapted material stays open (the repo has no licence file).

**Letters on all signers** (notebook 07 `TRAIN_ON_ALL`, the installed `final_hand` recipe: hand shape and movement,
seed 1, saved at epoch 51; 3,411 letter signs of the sentences, 879 gaps, the fingerspelling photos and clips of
every contributor): 60 epochs in 6 minutes. Nothing is left to test it on, and no other person's fingerspelling is
in our data: not installed. JestDili.az's alphabet (32 letters, a photo or two each, another person) would be that
test; it is not downloaded yet.

**JestDili.az sentences without frame labels (CTC).** The person's 500 sentences have text but no glosses or sign
boundaries. `tools/jestdili_sentence_glosses.mjs` turns the text into the sentence model's labels (text → sign path
in AzSLD style, sign_merge; words with no sign or a sign the model does not know become `<unk>`); half of the
sentences (md5 of the id) stay out for testing. The other 254 (933 signs) train through a CTC loss next to the
frame loss (`continuous.fit(weak=)`: weight 0.3, a batch of 4 whole recordings every 4th step; notebook 06
`JESTDILI_CTC`). `final_all_ctc` = the installed model's recipe (all signers) with it, scored on the 246 held-out
sentences:

| | precision | recall (known words) | F1 | sign → text WER |
|---|---|---|---|---|
| installed (final_all) | 0.605 | 0.736 | 0.664 | 60.9 % |
| + CTC on 254 other sentences | 0.627 | 0.782 | **0.696** | **59.8 %** |

Paired bootstrap over sentences (`tools/compare_jestdili.mjs`, 2,000 resamples): F1 difference 95 % interval [+0.012,
+0.053]; 82 sentences better, 53 worse. The first clear gain on the new person. (The WER favours the installed model:
some gloss2text rules came from its JestDili.az output.) On AzSLD's test recordings, seen by both, F1 0.977 against
0.979.

Does it cost AzSLD's new sentences? The same CTC under the v5 protocol (`seq_splice_ctc`: train signers only,
held-out sentences out, epoch and decoding chosen on val unseen learnable), against the local baseline:

| | val unseen learnable | test F1 | test unseen | test unseen learnable | test letters | test side | JestDili.az held-out F1 / WER |
|---|---|---|---|---|---|---|---|
| baseline | 0.788 | 0.899 | 0.650 | **0.804** | **0.865** | **0.864** | 0.619 / 68.1 % |
| + CTC | **0.838** | **0.900** | **0.653** | 0.799 | 0.853 | 0.859 | **0.689** / **62.2 %** |

Ahead from the first epochs on val (epoch 14: 0.687 against 0.540 per-epoch unseen learnable), level on test: as with
EMA and corpus order, the val gain does not reach AzSLD's test sentences, and nothing there is lost beyond noise
(letters −0.012). On the new person: F1 +0.070, 95 % interval [+0.045, +0.091], 108 sentences better, 39 worse.
Leakage check: two of the 49 held-out AzSLD sentences have the text of a CTC training sentence ("Mən Bakıda
yaşayıram", "Bu mənim atamdır"); test unseen learnable without them: 0.809 baseline, 0.799 CTC (they did not help).
The decoding this run chose (min_p 0.4, min_len 8, gap 4) on `final_all_ctc`: F1 0.698 against 0.696, WER 60.7 %
against 59.8 %; the installed decoding stays.

**Installed:** `final_all_ctc500`, the same recipe with all 500 JestDili.az sentences (1,849 signs) in the CTC loss
(`jestdili_sentence_glosses_all.json`, `--holdout 0`), 60 epochs on this PC. JestDili.az is now training data, so it
has no new-person score of its own; the evidence is `final_all_ctc` (half held out) above. AzSLD test (seen) F1 0.975
(was 0.979). `ml/install_continuous.py --install`: the 12 `verify_*` scripts pass (the browser port reproduces
PyTorch), gates pass (s2t dev 42.0, test 44.1). The previous model is kept outside git (D:/chevir/backup).

**Sign → text grammar** (gloss2text; each rule kept only if it did not hurt AzSLD dev (leave-one-out), test, the
recognized new sentences and the JestDili.az sentences; sentence-by-sentence diffs with `eval_gloss_text.mjs --dump`).
Word error rates:

| | dev | test | recognized new | JestDili.az |
|---|---|---|---|---|
| E26 | 46.5 | 47.2 | 50.1 | 65.3 |
| past tense after DÜNƏN / ƏVVƏL / ÖNCƏ / a year until İNDİ (`-ib`, I/II person `-mış`), year + İL → ordinal (1979-cu ildə) | 46.3 | 46.3 | 49.9 | |
| nominal predicate gets the copula (Mən subayam, Bu mənim atamdır) unless the word already carries one; a final action noun gets "et-" (idman edirəm) | 46.1 | 45.9 | 49.7 | |
| kin owner in have-sentences (Mənim anamın 67 yaşı var) | 46.0 | 45.4 | 49.7 | |
| place case from the verb (yaşamaq, işləmək → -da; getmək, köçmək → -a), Azerbaijani place names as proper nouns | 45.7 | 45.0 | 49.5 | |
| year + İL before a verb → ildə; ONLAR as possessor | 45.5 | 45.0 | 49.4 | |
| have-sentences with adjuncts (Mənim evdə 2 pişiyim var, Mənim bir sualım var); the genitive they set is kept | 44.6 | 45.0 | 48.8 | |
| bare number before counters (3 ədəd, 6 yaş), ablative before SONRA (6-dan sonra); numbers skipped when choosing the possessor | 44.3 | 45.0 | 48.6 | 64.2 |
| XOŞU GƏLMƏK (Mənim xoşum gəlir; xoşuma when the liked thing comes first), possessive across VƏ, a sign recognized twice in a row is one word, İNDİ → present | 43.8 | 45.0 | 48.1 | 64.0 |
| negation in the sign's name (BAŞA DÜŞMƏMƏK, GÖRMƏMƏK), kin across VƏ in have-sentences, no copula after a case-marked noun or a time word, no accusative in a verbless sentence (Sizin adınız nədir) | 43.4 | 45.0 | 47.8 | 63.8 |
| a possessed thing's own state (Mənim ayağım ağrıyır, Mənim mobil telefonum işləmir), body parts possessive before such verbs, more kin words, III person perfect → -ib | 42.8 | 45.0 | 47.5 | 63.8 |
| BİLMƏK / İSTƏMƏK with no subject → I person (AzSLD: 10 of 15 such sentences; Harda gözləyə bilərəm?); a genitive I/II pronoun before them becomes the subject unless a kin word or a name follows | 42.3 | 44.1 | 46.9 | 63.6 |
| requests: MƏN + KÖMƏK / VERMƏK / DEMƏK / GÖSTƏRMƏK + BİLMƏK and no other pronoun or verb → Mənə ... bilərsinizmi? (AzSLD 3 / 3; JestDili.az "Mənə su verə bilərsən"); analysis fix: no verb root under 3 letters outside the short-verb list (KÖMƏK was read as kö-mək), the sign's own word is a root (browser model `gloss_text.json` rebuilt) | 42.0 | 44.1 | 46.5 | 63.1 |
| xəbər / cavab take a dative object; a kin word's name or age (from the JestDili.az errors): MƏN QARDAŞ AD → Mənim qardaşımın adı | **42.0** | **44.1** | **46.5** | **62.3** |

Tried and dropped: a separate verb-person table for sentences with no subject pronoun (AzSLD's subjectless
sentences are 73 % III person: no change); body parts possessive before any verb (JestDili.az 63.8 → 64.1: "Mənim
gözüm bilmir"); MÜƏLLİM as a kin word ("Mən müəllim işləyirəm"); the verb overriding a learned place case
(evdə gəlmək → evə: no change). Gates: s2t dev ≤ 43.0, test ≤ 45.1. Cases in
`tools/verify_gloss_text.mjs`.

**Text → sign coverage** (set C's 150 draft sentences, words the avatar would spell letter by letter; set C is not
used to choose rules, only counted):
- 80 JestDili.az entries named several words ("xəstə, xəstəlik", "gün, gündüz, günorta", "banket (qonaqlıq,
  ziyafət") matched none of them: the first word is now the text and the rest `alt`; a single word in brackets is
  the sense ("dolu (təbiət hadisəsi)"). `build_jestdili_words.py --install` does it; index and 80 word files updated.
- "da", "də", "isə" are dropped like ilə / idi / ki (AzSLD signers: da / də 0 of 2).
- Set C words as signs 90.9 % → 92.4 %; AzSLD test 95.6 % → 96.4 % (gate ≥ 95.5), same-gloss F1 unchanged. What
  is left is mostly words with no sign at all (yorğun, ürək, hesab, maaş, şikayət, bankomat, kommunal: D4).
- Tried and dropped: derivation into JestDili.az words (açılır → AÇMAQ, xoşlayıram → XOŞ): 5 right matches in set C
  and AzSLD, but in 20k HPLT sentences 1,386 new matches with many false ones (qarşı → QAR, adlı → AT, ərinin →
  ƏRİMƏK, qəbilələri → QƏBİR); the inner lexicon keeps E24's own-forms rule.

## E28 — Signing live, the avatar's elbow, a bigger vocabulary from Slovo (R4)

**Signing live: `/danis/`** (from the team's test of the app: signing worked only in steps, sign, then lower the
hands for the text to appear). A page that opens straight into signing: the sentence model and the trackers load,
the camera starts (the browser asks once), and the person just signs. Text appears as captions over the video.
- `SentenceStream.peek()` decodes the fixed frames plus the window's not yet fixed frames (the 24-frame lookahead)
  without changing the stream: the sign being made shows at once in grey, and turns white when the Python-verified
  rules make it final (~1 s later). On a JestDili.az video ("Mənim vaxtım yoxdur"): MƏN VAXT pending at frame 32,
  MƏN final at 48, VAXT at 64, YOX at the end. `s2s.js onLive` sends final + pending words and the text built from
  all of them (gloss2text; the AzSLD sentence's own text only when the signs are within distance 0.2 of it). The old
  panel took the nearest AzSLD sentence within 0.34, which can show another sentence; on the recognized test recordings
  (`eval_gloss_text.mjs --sweep`) WER for new sentences / known sentences is 50.3 % / 9.3 % at 0.34, 48.8 % / 14.5 % at
  0.2, 48.8 % / 21.5 % at 0 (exact). People sign new sentences, so 0.2, in both the new page and the translator.
- No need to lower the hands: two seconds without a new word moves the sentence into the conversation list. Hints
  when the body is out of frame; `?video=<url>` runs a video through the same path (demo and test without a camera).
- Linked from the translator's header ("Canlı danış"); `/danis` in vite and vercel redirects.

**New default avatar file** (from the team, 2026-11-15): the same "Chevir Avatar" (VRM 1.0, same 54 humanoid bones,
every bone in the same rest position 0.0 mm apart, same 18 expressions and 13 morph targets), 3.1 MB instead of
5.5 MB: the duplicate sclera meshes are gone, 11 textures instead of 15. Installed as `public/tercume/assets/avatar.vrm`
(old file kept outside git). Its VRM metadata (as in the old file) says `allowRedistribution: false`,
`commercialUsage: personalNonProfit`, `modification: prohibited`; the README says the team's own model may be
redistributed and used commercially, so the metadata should be updated by its author.

**Avatar file, 2026-11-20** (from the team, "final 99, optimized"): the metadata now says `allowRedistribution: true`;
`commercialUsage: personalNonProfit`, `modification: prohibited` and `creditNotation: required` are unchanged, so the
README now states these terms instead of commercial use. Same 54 bones at the same rest positions (0.0 mm), same 18
expressions and morph targets, same 11 textures (a little smaller); the meshes are thinned: 24,914 vertices instead
of 31,005 (body 3,468 → 2,546, hair 9,219 → 5,751, shirt 4,008 → 3,051, head 3,159 → 2,717), 2.6 MB instead of 3.1 MB.
The body and hand collision shapes are fitted from mesh vertices, so `tools/measure_hands.mjs --avatar <file>` (new
option: the file is served in place of `avatar.vrm`, nothing installed) on the same 500 words, same code: hands
entering each other 26 → 30 words (worst −2.6 → −2.7 cm), palm in body 238 → 241, arm in body 328 → 327, wrist over
the limit 389 → 392, over the hard ceiling 83 → 87, placement p90 4.1 cm both; the 32 words that moved by more than
3 mm went both ways. Contact sheets (`tools/avatar_sheet.mjs --avatar`) look the same. Installed; the previous file is
kept outside git (D:/chevir/backup/avatar_before_2026-11-20).

**The raised elbow** (team feedback: "the avatar putting the right hand up looks weird most of the time"). Headless
contact sheets (`tools/avatar_sheet.mjs`) showed it: in SABAH, SƏN, NƏ the right upper arm went out sideways almost
to shoulder height while the hand worked at the chin or chest. Measured over 300 words (13,352 arm frames,
`tools/measure_elbows.mjs`): the avatar's right elbow was within 15 cm of shoulder height and over 12 cm out in 9.0 % of
frames (the signers' own elbows, mapped to the avatar: 3.0 %), in 23 % of words for ≥ 3 frames. Two sources: the IK
of word frames allowed the elbow up to shoulder height (the zone was wide because some signs do raise it), and the body
fix (`#fixBody`) swept the elbow around the shoulder-wrist axis and took any candidate that cleared a few millimetres
of contact with the chest, the elbow's distance from the signer's barely counting. Fix (`retarget.js elbowRaise`): every
cm of elbow above max(17 cm below the shoulder, the signer's elbow + 3 cm) or out beyond max(9 cm, the signer's + 3 cm)
costs, in the word IK and in the body fix's choice (there 5 cm of raise weighs like 1 cm of body contact). Same 500
sampled words before and after (`tools/measure_hands.mjs --words`):

| | right elbow raised (frames) | words with ≥ 3 raised frames (right / left) | palm in body (words) | arm in body | wrist > 5° over the limit | over the hard ceiling | hands overlapping |
|---|---|---|---|---|---|---|---|
| before | 9.0 % | 23.4 % / 17.0 % | 248 | 309 | 339 | 64 | 30 |
| weight 400, 14 / 12 cm | 6.1 % | 14.4 % / 9.4 % | 237 | 325 | 368 | 72 | 27 |
| **weight 600, 17 / 9 cm** | **4.2 %** | **9.0 % / 4.9 %** | 238 | 328 | 389 | 83 | 26 |
| weight 1200, 18 / 8 cm | 3.6 % | 7.4 % / 3.6 % | 231 | 332 | 396 | 97 | 27 |

The middle setting is kept: the strongest one gains little and bends wrists past their limit in more words. Hands
are placed a little less exactly (p90 placement error 3.6 → 4.1 cm). The sheets after the change: SƏN keeps the elbow
down by the body, SABAH and NƏ lower but still a little open.

**R4: new recognizer classes from Slovo, checked on JestDili.az.** AzSLD gives the word model 757 labels; Slovo has
1,000 RSL signs with ~20 people each, and AzSL shares most signs with RSL. Of the 797 Slovo glosses not yet mapped, I
translated the ones with a clear Azerbaijani word (`D:/chevir/slovo/r4/ru_az.txt`, outside git): 55 are AzSLD labels
already (left for the native review of the map), 208 are JestDili.az words with no AzSLD sign. Is the Slovo sign the
AzSL one? The Slovo-only model (E27 pretraining, never saw AzSL) on JestDili.az's clip of each of those words, among
996 classes: rank 1 for 26 % of the clips, top 5 43 %, top 10 47 % (chance 0.5 %), median rank 13. TİMSAH, KƏPƏNƏK,
CANAVAR, AÇAR, QADIN, DOQQUZ, DOXSAN, NOYABR, ÇƏRŞƏNBƏ AXŞAMI, AŞPAZ are rank 1. `ml/slovo_new.csv`: 207 rows
(Russian gloss, new label, `basis` = that rank), 199 labels; notebook 04 `SLOVO_NEW` adds them as classes trained on
Slovo's clips, `SLOVO_NEW_MAX_RANK` keeps only the checked ones. Run 10a's recipe (train signers), JestDili.az clips:

| | old words (340 clips) top-1 / top-5 | new words, rank ≤ 10 (102) | new words, rank > 10 (101) | AzSLD test words top-1 / signs macro-F1 |
|---|---|---|---|---|
| Slovo map v2, no new classes | **0.426** / **0.600** | – | – | 0.853 / 0.816 |
| + all 199 new classes | 0.397 / 0.550 | 0.549 / 0.853 | 0.089 / 0.218 | 0.854 / 0.824 |
| + the 101 checked ones | 0.412 / 0.588 | 0.578 / 0.843 | – | 0.847 / 0.815 |

With all 199, the new words reach top-1 0.32 / top-5 0.54 on a person the model never saw and no AzSL example of
those classes: an unbiased estimate for adding Slovo signs blindly. The unchecked half is mostly wrong (0.09): those
Slovo signs are not the person's signs (another sign for the word, or the translation is off), and they cost the old
words 3 points. The checked half's numbers are optimistic (the same clips chose them). With the 101 checked classes the
old words lose 1.4 points top-1, within noise of the 340-clip set; the vocabulary grows 757 → 858.

**Installed: `final_all_words_r4`** (the installed word model's recipe, all 27 signers, Slovo v2 clips, the 101 checked
new classes; 858 labels, 802 words in the browser after same-sign merges). JestDili.az, against the installed
`final_all_words_slovo`: old words top-1 0.426 / top-5 0.603 against 0.432 / 0.618 (clip by clip 26 against 28 right
only in one, p = 0.89; top-5 14 / 19, p = 0.49: no difference), new words 0.553 / 0.796 on 103 clips (somewhat
optimistic: the Slovo-only model chose these classes on the same clips, though this model never saw them).
`make_manifest.py --install` with the word-mode settings kept and a `note`; the 12 `verify_*` scripts and the gates
pass; the app's word mode loads it ("Hazır · 802 söz"). The previous model is kept outside git
(D:/chevir/backup/word_model_before_r4). Roadmap R4 target for phase 1 was 1,000 classes: 858 now; the next ones need
the native review of the 55 Slovo glosses that match AzSLD labels and of the 106 unchecked ones.

## E29 — The sentence model and the 101 new signs from Slovo (R4)

E28 gave the word model 101 new classes from Slovo (`ml/slovo_new.csv`, `SLOVO_NEW_MAX_RANK = 10`) and Slovo clips of
the mapped words (`ml/slovo_azsld.csv`, map v2). The installed sentence model (`final_all_ctc500`) knew 701 words.

**Notebook 06 with Slovo** (`SLOVO`, `SLOVO_NEW`, `SLOVO_NEW_MAX_RANK`, as in notebook 04): the new labels are appended
(701 → 802 words; 804 labels with `<blank>` and `<unk>`). Slovo's clips of 252 labels (151 mapped words of map v2 and the
101 new ones) become recordings labelled with their sign over the whole clip, 2 frames at each end ignored: 5,383 clips
(17 too short or without hands), 251k frames (+10 % on the train signers' 2.63 M). A Slovo clip has no rest around the
sign, so it is never a training sample on its own: it only enters spliced sentences (`extra.slovo_recordings`,
`extra.add_pool`, `SeqBank.pool_from`; the epoch keeps its 758 steps). About 16 % of the frontal camera's splice units
are then Slovo signs.

A fix on the way: Slovo is filmed on upright phones (width/height 0.56), AzSLD at 4:3 (1.33), and a spliced sign kept
its own image coordinates, so a Slovo sign inside an AzSLD sentence would have been squeezed 2.4 times sideways.
`continuous._spliced` now converts x (and hand z) to the first sign's camera shape (`_reshaped`): a spliced Slovo sign
keeps its body proportions (nose-to-shoulder height over shoulder width 0.58 in the sentence, 0.59 in its own clip).
Signs of the same camera shape are untouched, so AzSLD-only splicing is unchanged. E27's `JESTDILI = True` run
(JestDili.az 16:9 spliced into 4:3, stretched 1.33 times) had this distortion; its negative result is not clean.

**JestDili.az sentence labels with the new vocabulary** (`tools/jestdili_sentence_glosses.mjs --labels <vocab.json>`; a
lexicon word whose label is written differently, JestDili.az's I for İ as in TIMSAH, is found by its text). With the old
labels the output is identical to E27's file; with the new ones only `<unk>` signs change, into new words: 17 in the
254 training sentences (NİYƏ 3, NƏ 3, ZƏİF, ƏSƏBİ, TƏCİLİ 2 each, ...), 31 in all 500 (`<unk>` 308 → 277). The
person's sentences rarely use the new words.

**Fair test, v5 protocol** (train signers, held-out sentences out, epoch and decoding chosen on val unseen learnable,
JestDili.az CTC on 254 sentences: `seq_splice_ctc`'s recipe; `e29_v5_slovo`, 90 minutes):

| | val unseen learnable | test F1 | test unseen | test unseen learnable | test letters | test side | JestDili.az held-out F1 / WER |
|---|---|---|---|---|---|---|---|
| `seq_splice_ctc` | **0.838** | **0.900** | 0.653 | 0.799 | 0.853 | **0.859** | **0.689** / 62.2 % |
| + Slovo | 0.836 | 0.895 | **0.656** | **0.806** | **0.854** | 0.838 | 0.687 / **60.1 %** |

Per epoch (default decoding) the Slovo run was behind on val to the end (recall 0.75 against 0.81 at the same precision
0.93, last 10 epochs); the decoding chosen on val (smooth 5 instead of 3) brought it level. Best epoch 44 (baseline 60).
AzSLD's new sentences are level or a little better, all test recordings −0.005, the side camera −0.021 (Slovo signs only
enter frontal splices; the earlier epoch may count too). Of 7,380 detections on AzSLD's test recordings 8 are new
labels. JestDili.az, the 246 held-out sentences: F1 difference 95 % interval [−0.019, +0.018], 61 sentences better,
70 worse.

**The installed recipe with half of JestDili.az held out** (`final_all_ctc_slovo`: `final_all_ctc` + Slovo, all signers,
saved at epoch 59, the installed decoding; 64 minutes). The 246 held-out sentences:

| | precision | recall (known words) | F1 | sign → text WER |
|---|---|---|---|---|
| installed recipe (`final_all_ctc`) | **0.627** | **0.782** | **0.696** | **59.8 %** |
| + Slovo | 0.618 | 0.769 | 0.685 | 60.3 % |
| + Slovo, the v5 run's decoding (smooth 5) | 0.622 | 0.773 | 0.689 | 60.4 % |

Paired bootstrap: F1 difference [−0.030, +0.008] (P(better) 0.12; 58 sentences better, 65 worse); with the v5 run's
decoding [−0.025, +0.011]. Over the new vocabulary (`compare_jestdili.mjs --labels`, recall then also counts the new
words the old model cannot know) the same: 0.690 → 0.680, [−0.029, +0.008]. Every point estimate is a little lower, none
clearly. AzSLD test (seen by both) F1 0.971 against 0.972, side 0.965 against 0.968.

**The new words where they occur** (`score_jestdili.mjs --focus`): in the 246 held-out sentences their stems occur 19
times (NƏ 4, BOŞ 3, ƏLA, DƏQİQ, TƏCİLİ 2 each, İLAN, ƏSƏBİ, AYI, CANAVAR, SATMAQ, HƏYAT 1 each). Recognized: once
(TƏCİLİ) by `final_all_ctc_slovo`, twice (NƏ, TƏCİLİ) by the v5 run; shown where the text does not have them: 1 and 4
times. KAĞIZ, RƏSM, XATIRLAMAQ and YAZ are not counted: their stem is another label's (see below).

Did the sentence model learn the signs at all? On JestDili.az's isolated clips of the words, streamed and decoded like a
sentence (`D:/chevir/eval/e29/isolated_new.py`, outside git):

| JestDili.az isolated clips | label among the decoded signs | mean probability over the hands' frames, top-1 / top-5 |
|---|---|---|
| new words (103 clips), `final_all_ctc_slovo` | 0.505 | 0.485 / 0.864 |
| old words (331), `final_all_ctc_slovo` | 0.498 | 0.459 / 0.686 |
| old words (331), `final_all_ctc` | 0.520 | 0.480 / 0.677 |

(As in E28, the new words' numbers are optimistic: the same clips chose those classes.) The sentence model learns the
new signs about as well as AzSLD's words, and the old words lose about 2 points, as in the word model. The person's
sentences contain the new words too rarely for that to show.

**Decision on these numbers: not installed.** Level within noise on AzSLD and in the fair test, but below the installed
recipe in every JestDili.az number of the held-out test (not significantly), and the new words are recognized once in 19
in the person's sentences. The stopped `v5_slovo` init run was not resumed (the same idea gave nothing for words, E27). A
sentence test of the new words needs sentences that use them (set C, the recording page); 19 occurrences cannot show a
gain. The stem count is also strict: some detections of new labels in the held-out sentences are right in meaning but not
counted, e.g. "Siz məni xatırladız" → SİZ MƏN ... XATIRLAMAQ (XATIRLAMAQ is left out of the count), "Mən bu gün çox
əsəbiləşmişəm" → ... ÇOX ACIQLI, "Mənim anamın 47 yaşı var" → MƏN ANA 4 YEDDİ YAŞ VAR (the v5 run).

**Installed afterwards (2026-11-19, the team's decision, for the vocabulary): `final_all_ctc500_slovo`**, the installed
model's recipe (all signers, CTC on all 500 JestDili.az sentences with `jestdili_sentence_glosses_r4_all.json`, saved at
epoch 59, the installed decoding) plus Slovo; 77 minutes. JestDili.az is training data now, so its held-out evidence is
`final_all_ctc_slovo` above. AzSLD test (seen by both) F1 0.969 against 0.970 for `final_all_ctc500`, side 0.968
against 0.967. The manifest has a `note` with the held-out numbers and Slovo's licence in `sources` (as the word
model's). `ml/install_continuous.py --install`; `sentences.json` changes in one sentence (NƏ is a label now: "Əlilliyin
təyin olunması üçün nə etmək lazımdır"); `gloss_text.json` rebuilt. The 12 `verify_*` scripts and the gates pass (s2t dev
42.0, test 44.1, unchanged). The translator's sentence mode loads it (804 labels, no console errors); `/danis/?video=` on
two JestDili.az sentence videos (training data for this model, so only a check of the path): "Təcili danışmaq lazımdır"
(TƏCİLİ DANIŞMAQ LAZIM) and "Sən nə istəyirsən" (SƏN NƏ İSTƏMƏK). The live page's hint now says "~800 söz". The previous
model, its reference and `gloss_text.json` are kept outside git (D:/chevir/backup/cont_model_before_r4).

The first `gloss_text.json` rebuild with the new labels raised s2t test WER 44.1 → 44.5 (dev 42.0 → 42.1): the new
labels' words entered the lemmatizer that reads every label and every text word, and changed old words (AYI: "bu ay" lost
AY; YAZ: "Yazda" → "Yaz"; ON ALTI: "altında" → "altı"; KAĞIZ: "kağızlar" → "kağız"). The dictionary-form labels now
get their own lemmatizer, used only for their keys and roots (`prepare`: `lem` from the other labels, `lemAll` for
them); text for old labels is as before except the NƏ sentence ("Vermək üçün nə etmək lazımdır", one word closer to the
reference). Cases in `tools/verify_gloss_text.mjs`.

Four new classes may be AzSLD signs under another label: their word is an AzSLD label in another form or spelling that
`slovo_new.csv`'s exact-label filter missed: XATIRLAMAQ (вспомнить) and AzSLD's XATIRLADIM, YAZ (весна) and YAZDA, KAĞIZ
(бумага) and KAGİZLAR, RƏSM (картина) and RƏSİM. They are in the installed word model too (E28); for the native review
(session 8).

**gloss2text for the new labels** (written before the install above). A label that is not in
AzSLD's sentences gets its part of speech from its name, and the analysis read some dictionary forms as inflected verbs:
YEDDİ as ye-di ("ate"), DİMDİK, AĞIR, YAZ, so MƏN YEDDİ YAŞ → "Mən yeddim yaş". The labels of `ml/slovo_new.csv` are
dictionary forms: an analysis as a finite verb is dropped for them (`train(..., lemmas)`, read by `build_gloss_text.mjs`
and `eval_gloss_text.mjs`), leaving 8 verbs (ANLAMAQ, DİNLƏMƏK, EŞİTMƏK, QOYMAQ, SATMAQ, TİTRƏMƏK, UZANMAQ, XATIRLAMAQ;
AXMAQ "foolish" stays a noun) and 93 nouns and adjectives. With the new vocabulary: "Mən yeddi yaşam" (as with digits:
MƏN 6 YAŞ → "Mən 6 yaşam"), "Sən niyə gəlmirsən", "Mən dinləyirəm", "Mən əsəbiyəm", "O xəsisdir", "Mən eşitmirəm",
"Təcili həkim lazımdır", "Sənin ümidin var". With the old model's labels `gloss_text.json` rebuilds identically; gates and
`verify_gloss_text`, `verify_continuous`, `verify_s2t` pass (s2t dev 42.0, test 44.1).

Tools: `score_jestdili.mjs` takes a `vocab.json` for `--labels`, `--focus <labels.json>` (chosen labels where the text
has them, and where it does not), `--g2t <gloss_text.json>`; `compare_jestdili.mjs --labels`. Runs in
`D:/chevir/runs/e29_*`, scores in `D:/chevir/eval/e29_*` and `D:/chevir/eval/e29/` (the r4 label files in
`D:/chevir/kaggle/jestdili_ctc_r4*`). Commands:

    python ml/run_local.py 06 --input D:/chevir/kaggle --out D:/chevir/runs/e29_v5_slovo --workers 4 \
      --set "EXCLUDE_HELDOUT = True" --set "TRAIN_ON_VAL = False" --set "JESTDILI_CTC = 'jestdili_sentence_glosses_r4.json'" \
      --set "SLOVO = 'slovo_azsld.csv'" --set "SLOVO_NEW = 'slovo_new.csv'" --set "SLOVO_NEW_MAX_RANK = 10" \
      --set "RUNS = {'seq_splice_ctc_slovo': dict(BASE, splice=0.5, weak=0.3, weak_batch=4, weak_every=4, select='f1_unseen_learnable')}"
    # final_all_ctc_slovo: the same Slovo and JESTDILI_CTC settings with TRAIN_ON_VAL = TRAIN_ON_ALL = True and
    # dict(BASE, splice=0.5, weak=0.3, weak_batch=4, weak_every=4, save_epoch=59, decode=<the installed decoding>);
    # final_all_ctc500_slovo (installed): the same with JESTDILI_CTC = 'jestdili_sentence_glosses_r4_all.json'

## E30 — Fingerspelling: the letters model on all signers, names spelled inside sentences (R6)

Two parts: the letters model trained on every AzSLD signer (`final_hand_all`, E27) waited for a test on someone
outside AzSLD; and in sentence mode a run of recognized letters became one lowercase word, so names and
abbreviations came out as "dost", "messinin", "tsek".

### Letters model: JestDili.az's alphabet as the new-person test

**Data.** JestDili.az's alphabet list (`data/jestdili/alphabets.json`, 32 letters) links two photos per letter. The 32
cover photos downloaded (2.0 MB, 1080 × 1080, a hand on white with the letter printed; a moving letter is drawn as two
hands and an arrow); all 32 second photos (`image1Url`) answer 404, the stored list is older than the server (a fresh
list needs the API address; the user chose to go on with 32). `tools/fetch_jestdili.py --alphabet DIR` downloads them
from the stored list without the API; the photos stay outside the repo (`D:/chevir/jestdili_alphabet`).

**Method** (`ml/eval_letters_photos.py`, run with `-I`): landmarks with the same MediaPipe hand model in IMAGE mode as
AzSLD's own photos (`landmarks.Extractor.image`; all 32 photos have a hand, 3 two-hand drawings of moving letters
have two), each photo a still clip of 24 frames as in `letters.load_photos`, then `letters.preprocess`. Scores among
the 32 letters. With so few photos, two finer paired measures: the probability given to the right letter, and
"jittered" = the share right over 30 copies of each photo through the training augmentation (mirror, rotation,
scale, shear, point noise, a hand missing for a stretch; the same copies for every model), compared with a paired
bootstrap over photos (10,000 resamples).

| Model | top-1 (32) | top-3 | static letters (24) | moving (8) | mirrored top-1 | jittered top-1 | p(right letter) |
|---|---|---|---|---|---|---|---|
| v2 `hand` (train signers only, E8) | 0.531 | 0.688 | 17 | 0 | 0.531 | 0.552 | 0.495 |
| `final_hand` (installed until now, train + val) | 0.594 | 0.719 | 19 | 0 | 0.562 | 0.569 | 0.516 |
| **`final_hand_all`** (all signers) | 0.594 | **0.781** | 19 | 0 | **0.625** | **0.622** | **0.541** |

- `final_hand_all` − `final_hand`: photos only one of them gets right 1 / 1 (as is), 3 / 1 (mirrored); jittered
  +0.053 [−0.028, +0.144]; p(right) +0.025 [−0.035, +0.099] as is, +0.066 [−0.017, +0.165] mirrored. Level on the
  main score, ahead on every finer one, none of it significant on 32 photos. More signers, better on the new person,
  in order: v2 < `final_hand` < `final_hand_all` (all − v2 on static letters, jittered: +0.097 [+0.003, +0.215]).
- The 8 moving letters (ç d g k ö ü y z) are 0 for every model: a still photo has no movement, and the model reads
  them by their movement (clips 0.93 in E8). A limit of the test, not of the model.
- **False letters on another person's signing:** JestDili.az's 500 sentence videos (29.7 min, no spelling expected,
  resampled to 30 fps) through the letter mode's own browser path and rules (`tools/letters_tune.mjs` with
  `letters: []`, `LETTERS_SPEEDS=1`; `ml/eval_letters_photos.py export-sentences`): `final_hand` types 31 letters in
  26 videos (1.04 per minute), `final_hand_all` 26 in 23 (0.88 per minute).

**Installed (commit 690932e):** at least level on the new person (the shared install rule) and ahead on every finer
measure. AzSLD's test cannot score it (it trained on those signers); the held-out run of the same recipe is
`final_hand` (test top-1 0.933, E8). The previous model is in `D:/chevir/backup/letter_model_before_all`.
`ml/install_letters.py --recipe-of ml/results/letters2/final_hand --jestdili <scores.json>` puts `final_hand`'s
held-out metrics into the manifest (`metrics_from`) and the photo result (`jestdili`); the model page says whose
numbers the table shows and adds the photo line (`app.js renderAboutLetters`). `verify_letters.mjs`, all 13
`verify_*` and the gates pass; `/tercume/` loads it (33 labels) and its model page shows the note (dev server).

### R6: a spelled name inside a sentence becomes one name in the text

**Before.** The sentence model finds letters (E7). `gloss2text` joined a run (D O S T → "dost"), capitalized only
after AD (E27: "Mənim adım Samirdir"). The translator's sentence mode and `/danis/` write their text line with
`generate()` (`s2s.js textOf`, when no AzSLD sentence is near), so a change there reaches both pages; their sign row
keeps one chip per letter, as it shows signs. AzSLD has 27 of 492 sentences with a spelled run (≥ 2 letters), 4 of
them held-out test sentences: names (Sahil, Asif Məhərrəmov, Messinin, Qəbələyə, Dolu, Abşeron), abbreviations (DOST
in 9 sentences, TSEK, ÜDSY, DSMF, ADA), common words with no sign (manat, may, iyun, ədəbiyyat, onlayn, icbari,
ofisiniz, nəvəsinin) and Jestdili.az.

**Rules** (`src/tercume/spelled.js`, used by `gloss2text.generate`; `names: false` gives the old behaviour):
1. The spelling AzSLD's text uses for these letters, learned in `fit` per kept sentence (`model.spelled`, so the
   leave-one-out measure stays fair): DOST, Messinin, ofisiniz. A sentence's first word counts only if all capitals.
2. Two familiar parts, one of them learned: A B Ş E R O N D O S T → "Abşeron DOST". A leading O whose rest is a word
   is the pronoun: O N Ə V Ə S İ N İ N → "Onun nəvəsinin" (genitive before a third-person possessive).
3. Letters never seen, one letter away from a spelling learned at least twice: D S T → DOST.
4. Otherwise: a place or proper name (PLACE_NAMES, AzSLD's capitalized signs) is a name; short and unreadable (no
   vowel, three consonants together, two at the start: DSMF, ÜDSY, TSEK) is an abbreviation in capitals; a common
   word stays lowercase; anything else is a name with a capital. Followed by a word that takes a name (METRO, FİLM,
   UNİVERSİTET, KÜÇƏ, MƏRKƏZ...), a common word is a name too: "Sahil metroya", "Dolu filminə".
   Common words: the model's own words plus `ml/common_words.txt` (`tools/build_common_words.mjs`): HPLT 2.0's
   927,034 sentences (CC0, already used for the pseudo-glosses), words written lowercase after the first word at
   least 10 times and not more often capitalized, with a vowel, reduced to their shortest attested stem: 13,701
   stems, 133 KB. They ride in `gloss_text.json` as `common` (294 → 434 KB).
5. Case from the next sign when it governs one (the existing tables: GETMƏK → dative, YAŞAMAQ → locative, MÜRACİƏT
   ETMƏK → dative, SEVMƏK → accusative), not for the sentence's first word (the subject: "Samir gəldi") and not
   when the letters already end in that suffix (Qəbələyə). Names take it directly (Messini, Bakıya, İraqa: no
   k / q softening), abbreviations after a hyphen by how they are read: as a word if readable (TSEK-ə, DOST-a),
   else by the last letter's name (DSMF-ə, BMT-yə, ÜDSY-yə).

Also: the sentence model has no I, so a known word gets its ı back (B A K İ Y A → "Bakıya"); a dot between letters
joins (J E S T D İ L İ . A Z → "Jestdili.az"); a lone letter stays as it was (usually a recognition slip).

**Results** (`tools/eval_gloss_text.mjs`, new lines "spelled ..."; `--no-names` for before; "with capitals" = WER on
case-sensitive words; "spelled words right" = the word built from letters appears exactly in the text):

| AzSLD | before | R6 |
|---|---|---|
| annotated glosses, dev, 23 sentences with spelled words: WER / with capitals / spelled words right | 41.7 / 54.3 / 8 of 24 | **41.0 / 43.5 / 21 of 23** |
| annotated glosses, test, 4 sentences | 50.0 / 61.5 / 0 of 4 | **38.5 / 46.2 / 4 of 5** |
| recognized glosses (`detections_test.csv`), 96 test recordings of those sentences, as new sentences | 49.8 / 60.3 | **47.5 / 50.7** |
| all sentences: dev 443 / test 49 / recognized new 1,484 (WER) | 42.0 / 44.1 / 46.5 | 41.9 / **42.8** / 46.3 |

- What is still wrong: "Asif Məhərrəmov" comes out "Asifməhərrəmov" (no list of first names to split a name from a
  surname); ADA, seen in no other sentence, becomes "Ada" (a common word before UNİVERSİTET); "DSMF-ə" where the
  text puts "(DSMF)" after "Fonduna". Recognition slips stay slips with a capital ("Mesi", "MNT"); a letter recognized
  twice (H H E Y D Ə R) is kept, as real names have double letters (Messi, ədəbiyyat).
- JestDili.az, the 246 held-out sentences (the E29 hold-out run's outputs, `tools/score_jestdili.mjs`, new
  `--no-names`): WER 60.3 % before and after; 5 outputs have spelled runs (ADA now right; Samir and Arzu were already
  right after AD; Sadıqov and Heydər were misrecognized).
- Gates tightened as `ml/gates.json` asks (current + 1 point): s2t dev 42.9, test 43.8. E31's text table
  (`tools/eval_nonmanual_text.mjs`) was measured before R6; rerun, its baselines move with these numbers.
- `tools/verify_gloss_text.mjs`: 23 new checks (the browser's model: TSEK-ə, Messini, Qubada, Bakıya, BMT-yə, DSMF-ə,
  ÜDSY-yə, Abşeron DOST, D S T → DOST, Jestdili.az, manat, kitab, Sahil metroya, Dolu filminə, ADA, Onun nəvəsinin,
  Leylanı, Qəbələyə, Samir gəldi, a lone letter, `names: false`; the learned spelling; the case suffixes). All 13
  `verify_*` and the gates pass. Checked in the browser (dev server, the app's `gloss_text.json`): the same sentences.

Files: `src/tercume/spelled.js` (new), `src/tercume/gloss2text.js` (`runEnd`, `spelled` in `prepare` / `fit`,
`#spelledItems`, `names` option), `tools/build_common_words.mjs` + `ml/common_words.txt` (new),
`tools/build_gloss_text.mjs`, `public/tercume/assets/gloss_text.json` (rebuilt: earlier tables unchanged, plus
`spelled` and `common`), `tools/eval_gloss_text.mjs`, `tools/score_jestdili.mjs`, `tools/verify_gloss_text.mjs`,
`ml/gates.json`; part 1: `ml/eval_letters_photos.py`, `ml/install_letters.py`, `tools/fetch_jestdili.py`,
`tools/letters_tune.mjs`, `src/tercume/app.js`, `public/tercume/assets/letter_model/`,
`ml/fixtures/letters_model_ref.json`. Local only: `D:/chevir/jestdili_alphabet`, `D:/chevir/eval/letters_jestdili`
(landmarks, scores, false letters), `D:/chevir/eval/r6`. No GPU used.

## E31 — The face channel: questions and negation from the face (R3)

The sign recognizers read hands, body and face points, but nothing says whether a sentence is a question or
negated: the installed sentence model works without the face, and `gloss2text` never writes "?". R3 asks for a
sentence-level detector from the face relative to the person's own neutral face plus head pose. Target (phase 1):
question detection ≥ 0.80 on AzSLD's test signers, measured on JestDili.az too; if it holds, "?", "-mı" and negation
in `gloss2text`, behind a switch.

**Data and weak labels.** AzSLD's front camera (Cam2), all 10,104 sentence recordings, AzSLD's signer split (train
7,075 / val 1,545 / test 1,484; 27 / 7 / 5 signers). The side camera has no face (face rate 0) and is not used. Labels
from the sentence text (`ml/azsl/nonmanual.py weak_labels`, per sentence in `ml/nonmanual_labels.csv`): question =
"?" in the text (112 of 492 sentences, 2,273 recordings), `wh` if it has a question word, else `yn` (58 wh, 54 yes/no
sentences); 2 sentences without "?" that read as questions (441, 444) are left out. Negation = a negative word or
verb form in the text, or YOX / DEYİL / a negative verb in the glosses (55 sentences). JestDili.az's 500 sentence
texts have no "?" at all, so its labels are the rules plus a hand check of every second-person and question-word
sentence (kept outside the repo, `D:/chevir/eval/nonmanual/jestdili_labels.csv`): 94 questions (45 yes/no, 49 wh),
7 left undecided ("Sən ət yemirsən" can be either), 60 negated. JestDili.az's face is visible in 74 % of its clips
(103 clips have none); a clip with the face in < 50 % of its signing frames gets no face decision.

**Features** (`ml/azsl/nonmanual.py`, 30 fps; JestDili.az's 50 fps resampled). Per frame, from the recognition
contract's face points (x, y), blendshapes and pose: 8 head values (roll from the eye line; yaw and pitch from the
nose tip against the eyes, cheeks and chin; head position and size against the shoulders), brow heights over each
eye (inner, middle, outer), eye and mouth opening, mouth width and corners (all in the head's own axes, in
inter-eye units), plus the 51 blendshapes: 70 values. Neutral face: the median of the frames with the hands down (no
hand, or the wrist more than a shoulder width below the shoulders), else the clip's median; subtracted from every
frame. Sentence vector (427 values): over the frames from the first raised hand to the last, mean, std, max, min, mean
of the last and of the first third, mean head speed and direction changes (yaw, pitch, roll), face rate.

**What carries the signal** (train signers, relative to the neutral face): yes/no questions end with the head
lowered and forward (pitch +0.07 against +0.03 for statements in the last third, the head ~0.03 shoulder widths
lower) and without the frown statements show at their end (browDown +0.00 against +0.03); the brow raise known from
other sign languages (browInnerUp) hardly differs. Wh questions lie between the two.

**Models tried** (logistic regression unless said; AUC for question vs statement; choices on val):

| | AzSLD test AUC | JestDili.az AUC |
|---|---|---|
| all questions, no neutral / the signer's neutral (all their recordings) | 0.78 / 0.78 | 0.75-0.77 / 0.76-0.80 |
| all questions, neutral = hands-down frames / clip median | 0.78 / 0.79 | 0.81-0.84 / 0.81-0.86 |
| feature groups (clip neutral): head / upper face / mouth / head + upper / all | 0.76 / 0.75 / 0.76 / 0.77 / 0.79 | 0.73 / 0.80 / 0.72 / 0.84 / 0.84 |
| 3 classes (statement, yes/no, wh): softmax / MLP / temporal CNN on frames | 0.79 / 0.79 / 0.68 | 0.86 / 0.81 / 0.74 |
| by type (softmax): yes/no vs statement, wh vs statement | 0.91, 0.70 | 0.81, 0.89 |
| **trained on yes/no questions vs statements only** | **yes/no 0.91** | **yes/no 0.92** |

The face tells yes/no questions well, on new people too; wh questions much less (on AzSLD). Wh questions carry a
manual question sign (NƏ, HARA, HANSI, NECƏ, NEÇƏ, KİM, NİYƏ, NƏ VAXT…) that the sentence model recognizes. So the
detector is: **a question sign among the recognized signs, or the face's yes/no score ≥ t**.

**Final model** (`ml/nonmanual.py fit`, `public/tercume/assets/nonmanual.json`, 11 KB): two logistic heads on the 427
values, trained on AzSLD's train signers: yn (λ 0.03; threshold 0.725, chosen on val for the detector's F1 with the
question sign taken from val's annotation) and neg (λ 0.1; threshold 0.51 on val).

| Question detection | AzSLD test signers (1,476 recordings, 338 questions) | JestDili.az held-out sentences (240, 43 questions) |
|---|---|---|
| face only (all questions), F1 / AUC | 0.465 / 0.736 | 0.424 / 0.819 (all 366 clips with a face) |
| face, yes/no vs statements, F1 / AUC | 0.640 / 0.909 | 0.500 / 0.919 (all 366) |
| recognized question sign only, F1 (P / R) | 0.618 (0.95 / 0.46) | 0.533 (0.94 / 0.37) |
| **sign or face, F1 (P / R)** | **0.769** (0.755 / 0.784), balanced accuracy 0.854 | 0.523 (0.773 / 0.395) |
| sign or face: statements marked as questions | 7.6 % | 2.5 % |
| sign from the annotation (a perfect recognizer) or face, F1 (P / R) | 0.811 (0.776 / 0.849) | — |
| AzSLD test recordings of the 49 held-out sentences (165, 13 questions) | sign 0.353 → sign or face 0.552 | |

Recognized signs: AzSLD test from `v5_ctc` (trained without the test signers), JestDili.az from `final_ctc_hold`
(trained without those 246 sentences). On AzSLD the face adds 0.15 F1 (yes/no recall 0.73, wh 0.83). On JestDili.az
it adds nothing at this threshold: the yes/no ranking is as good as on AzSLD (AUC 0.92), but the threshold set on
AzSLD's signers is too high for these signers (yes/no recall 0.42); the 173 held-out clips with a face go 0.585 →
0.565.

Negation from the face (head shake): AUC 0.78 on AzSLD test (F1 0.43), 0.76 on JestDili.az (F1 0.28). Head features
alone reach 0.82 on AzSLD but 0.66-0.68 on JestDili.az. AzSLD's negated sentences almost always have a manual
negation (YOX, DEYİL, BİLMİR…), which `gloss2text` already reads.

**In the text** (`tools/eval_nonmanual_text.mjs`: annotated glosses → `gloss2text`, WER without punctuation):

| | oracle labels: dev / test WER | face model per recording (3,019 val + test-signer recordings): dev / test WER |
|---|---|---|
| no face channel | 41.95 / 44.10 | 40.71 / 39.92 |
| "?" only | 41.95 / 44.10 ("?" always right) | 40.71 / 39.92 ("?" P 0.82, R 0.76) |
| "?" + "-mı" on yes/no questions | 41.67 / 43.23 | 41.04 / 39.92 |
| negation (only when there is no manual negation) | 41.95 / 44.10 (never fires) | 41.56 / 40.94 |

With perfect labels "-mı" helps a little (AzSLD writes it in ~60 % of its yes/no questions); with the model it costs
0.3 points on dev. With perfect labels face negation never fires (every negated AzSLD sentence already has a
manual negation sign); with the model it only adds errors (+0.9 dev, +1.0 test).

**Browser.** `src/tercume/nonmanual.js` ports the features, the neutral face, the sentence vector and the heads
(`predict`), plus `marks()` (question sign or face → `{question: 'wh' | 'yn' | null, neg}`) and a `NonManualTracker`
for the live stream (frames in, a sentence's probabilities out). `gloss2text.generate(labels, { nonmanual })` takes
`{question, neg, mi}`: a question gets "?", `mi` adds "-mı" to a yes/no question, `neg` makes the last verb negative
when there is no manual negation. Without the option nothing changes (gates: s2t dev 42.0, test 44.1, as before).
`tools/verify_nonmanual.mjs` with `ml/fixtures/nonmanual_v1` (7 synthetic clips: face shape and blendshape levels are
averages over many AzSLD train frames, no real person; head shake, nod, 16:9, face gaps, hands up throughout, no
face, a 50 fps camera): JS = Python to 1e-7 in the frame values, the neutral face, the sentence vector and the
probabilities; and 7 `gloss2text` cases (no option: the same text; "?", "-mı", negation; a manual negation is left
alone). 40 real clips (20 AzSLD test, 20 JestDili.az; not committed) agree to 1.1e-7. All 13 `verify_*`
scripts and `ci_gates` pass.

**Decision: not turned on.** The target (≥ 0.80) is not met by what the app would see: F1 0.769 on AzSLD's test
signers with recognized signs (0.811 only with a perfect recognizer) and 0.52-0.57 on JestDili.az, where one fixed
threshold does not fit new signers. A wrong "?" or "-mı" on 7.6 % of statements, or wrong negation, would be visible
errors, and "-mı" and negation do not lower WER with the model. So the model, the port and the `gloss2text` option
are in, but the translator and `/danis/` do not call them (no switch is wired into `s2s.js`; `NonManualTracker` is
ready for it). What would change the decision: a threshold that adapts to the person (the yes/no ranking already
transfers, AUC 0.91-0.92), set C's face labels from native signers (V1) instead of text-derived ones, and a native
user's check of whether AzSL marks yes/no questions with the head as found here. A smaller step, independent of the
face: "?" whenever a question sign is recognized (precision 0.95 on AzSLD test, 0.94 on JestDili.az; recall 0.46 /
0.37), a punctuation-only change to decide with session 4, which owns `s2s.js`.

Files: `ml/azsl/nonmanual.py` (features, labels), `ml/nonmanual.py` (`cache`, `train` grid, `fit`, `fixture`),
`ml/nonmanual_labels.csv`, `public/tercume/assets/nonmanual.json`, `src/tercume/nonmanual.js`,
`src/tercume/gloss2text.js` (`#nonmanual`, `generate(labels, { nonmanual })`), `tools/verify_nonmanual.mjs`,
`tools/eval_nonmanual_text.mjs`, `ml/fixtures/nonmanual_v1.{json,bin}`. Local only: `D:/chevir/eval/nonmanual/`
(frame cache, JestDili.az labels, `final/report.json`, per-recording scores), exploration scripts in
`D:/chevir/scripts/e31/`. No long GPU job: the logistic heads fit on the CPU in seconds; the temporal CNN ran ~2 min.

## E32 — Decoding with a sign language model, alternatives and correction (N3, N4; no training)

The sentence model's `decode()` takes each run of a label as a word if its mean probability passes `min_p`, one run at a
time. N3 adds a sign-sequence language model, so a word is chosen given the words before it; N4 shows the sentence's 2–3
alternatives with their share and lets the person pick one or type the right text, kept on the device.

**The sign LM** (`tools/build_sign_lm.mjs` → `public/tercume/assets/sign_lm.json`, 347 KB, 140 KB gzipped): the E18 corpus
pseudo-glosses (`pseudo_gloss.jsonl` + `pseudo_dialog.jsonl`, 75,830 pairs) mapped to the sentence model's labels
(`sign_merge.json`), signs the model does not know dropped (the recognizer drops `<unk>` too), fingerspelled letters one
class `<L>` (the frames say which letter): 61,196 distinct sequences, 852,744 signs, 780 tokens. Interpolated
Kneser-Ney, the lowest order mixed with 5 % uniform (a label the corpus never shows, like most Slovo labels, keeps a
probability), stored ARPA-like (ln-probability of seen n-grams, backoff of contexts), so Python and the browser look up
the same numbers. Bigram (28,044 entries); a trigram (count ≥ 2, 1.5 MB) was not better on val. AzSLD's sentences are
not in it: with them (×3 or ×10, the 49 held-out sentences left out) val and test rose only on the sentences in the LM,
not on unseen ones (val unseen learnable F1 0.848 → 0.846), and the evaluation stays clean.

**The decoder** (`continuous.py` `lm_segments` / `decode_lm` / `nbest` / `alternatives`, `continuous.js` twins,
`CONTINUOUS_VERSION` 3). Segments are `decode()`'s runs before the probability threshold (smoothing, joining across
`gap`, `min_len` / `min_len_short`, `<unk>` runs dropped); each has candidates, the 4 labels with the highest mean
probability over its frames (≥ 0.05). A candidate scores ln(mean probability) + α · ln P_LM(label | previous words) + β;
no word scores ln(`min_p`), so α = β = 0 is `decode()`. `decode_lm` chooses left to right given the words already chosen:
exactly what the browser's `SentenceStream` fixes while the sentence is signed (a fixed word never changes), and what
`peek()` shows. `nbest` is a beam search (8) over the same segments with the end of the sentence scored;
`alternatives` = `decode_lm`'s sentence first, then the beam's best other sequences (3 in all), `confidences` their
softmax shares (temperature 0.4). `SentenceStream({ lm, lp })` returns `alternatives` (with `conf`) when a sentence closes.
The settings live in `sign_lm.json` (`decode`), so the browser reads them with the LM.

**Measured on the models' own streaming probabilities**, saved once (`ml/dump_cont_probs.py`: the browser's schedule,
window 96 / stride 8 / lookahead 24; float16) for `e29_v5_slovo` (the installed recipe's fair twin: test signers and
held-out sentences unseen; AzSLD val 1,545 and test 1,484 recordings), `cont_v15/final_merged` (the recognizer
`eval_gloss_text.mjs` uses by default; test 1,484) and `final_all_ctc_slovo` (the 246 held-out JestDili.az sentences).
The saved probabilities reproduce the runs' scores (val F1 0.8842 / WER 15.86 %, test 0.895 / 13.91 % for
`e29_v5_slovo`). Settings chosen on val as the v5 models are (`f1_unseen_learnable` on val's held-out sentences, val F1
not below `decode()`), over bigram / trigram × norm {0, 0.5, 1} (norm 1 = the word's unigram taken back) × α {0.05 … 0.3}
× β {0 … 1.5}: **bigram, α 0.1, β 0.5, norm 0**. On all val recordings the best F1 wanted a smaller α (0.075); on unseen
sentences and on the new person a larger one: the LM matters where the recognizer is unsure.

| AzSLD, `e29_v5_slovo`, word F1 / WER | val | val unseen sentences, learnable words | test | test unseen sentences, learnable words |
|---|---|---|---|---|
| `decode()` (installed) | 0.884 / 15.9 % | 0.836 / 21.8 % | 0.895 / 13.9 % | 0.806 / 25.6 % |
| + sign LM, left to right (shipped) | 0.887 / 15.8 % | 0.848 / 20.8 % | 0.899 / 14.0 % | **0.822 / 24.0 %** |
| + sign LM, beam's best | 0.889 / 15.5 % | 0.850 / 19.9 % | 0.900 / 13.7 % | 0.826 / 23.6 % |

**JestDili.az, the 246 held-out sentences** (a new person and camera; `final_all_ctc_slovo`, the installed decoding;
`score_jestdili.mjs`, `compare_jestdili.mjs`):

| | precision | recall (known words) | F1 | sign → text WER |
|---|---|---|---|---|
| `decode()` | 0.618 | 0.755 | 0.680 | 60.3 % |
| + sign LM, left to right (shipped) | **0.659** | 0.754 | **0.703** | **57.5 %** |
| + sign LM, beam's best | 0.652 | 0.752 | 0.698 | 58.3 % |

Paired bootstrap, left to right against `decode()`: F1 difference 95 % interval **[+0.014, +0.032]**, P(better) 1.000,
56 sentences better, 9 worse. The beam's best is not better than left to right here ([−0.012, +0.002]) and only slightly
better on AzSLD, so the shipped sentence is the left-to-right one: it is what the person saw while signing, and it does
not change when the sentence closes. (E29's 0.685 for this model was scored before the labels' text changed; its own
`sentences.json` scores 0.680 with today's scorer, the same as the greedy decode here.)

**Sign → text on AzSLD's recognized new sentences** (the N3 target; `tools/eval_nbest_text.mjs`: every test recording,
also the ones where nothing is recognized, gloss2text learned without the sentence, as section 2 of
`eval_gloss_text.mjs`):

| text WER, new sentence | `decode()` | + sign LM (shipped) | the best of the 3 alternatives | annotated glosses (no recognition errors) |
|---|---|---|---|---|
| `cont_v15/final_merged` (the eval's default) | 46.3 % | 46.2 % | 43.1 % | 41.3 % |
| `e29_v5_slovo` | 49.0 % | 48.8 % (beam's best 48.4 %) | 45.0 % | 41.3 % |

**The target (−5 points) is not reached and cannot be reached by decoding:** with perfect recognition the same
recordings give 41.3 %, 5.0 points below `cont_v15`'s 46.3 %; the rest of the error is gloss2text's word forms (session
5, N2). The LM recovers 0.1–0.2 points of that recognition share on AzSLD, whose recognizer already knows these signers'
sentences well; on the new person it recovers 2.8 points (60.3 → 57.5 %). The alternatives are worth more: a person
picking the best of the three would be at 43.1 % (−3.2 points); on val the sign sequence is exactly right in the first
alternative 57.3 % of the time and among the three 66.0 %.

**Word-level rerank** (the N-best sign sequences → gloss2text → a word bigram of the HPLT corpus, 8.3 M tokens, the 10
AzSLD sentences in it left out; `eval_nbest_text.mjs --wordlm`): it does not help. Alone it prefers short texts (γ 0.05:
46.3 → 50.6 %); with a per-word bonus the best setting, chosen on test itself, gives 46.3 → 46.1 % (`cont_v15`) and
48.4 → 48.3 % (`e29_v5_slovo`). A sentence's alternatives differ in which signs they keep, and each text is fluent,
because gloss2text makes each one grammatical. Not shipped (it would also need a word LM of several MB).

**Confidence.** The shares are a softmax over the shown alternatives' scores; the temperature 0.4 was chosen on val so
that the first alternative's share matches how often it is exactly right (expected calibration error 0.099; temperature
1 gives 0.168, mostly 40–50 % shares for sentences right 55–80 % of the time).

**Python ↔ browser.** `ml/make_fixture.py` writes `ml/fixtures/continuous_v3` (v2's cases unchanged + 4 cases with a
synthetic bigram / trigram LM, a label the LM does not know and letters: segments, `decode_lm`, `nbest`, `alternatives`,
shares, and ln P(w | h) for every order-3 history); `tools/verify_continuous.mjs` checks them to 1e-9 and runs the LM
`SentenceStream` window by window (its words = `decode_lm`, `peek()` = the rest, the alternatives when it closes =
Python's). On real data: JS `decodeLM` with the shipped LM gives the same signs as Python for all 246 held-out JestDili.az
sentences, 1.0 ms per sentence in Node. `cont_model_ref.json` now points at fixture v3 (the features part is identical).

**The live page** (`tools/sim_danis.mjs --lm`: JestDili.az's 500 sentence recordings through the browser's path with the
installed model; they are its CTC training data, so this measures display, not accuracy). The first run showed that the
LM, by leaving out weak words, lengthens the pauses between shown words, and 3.0 % of sentences were split at the
60-frame gap (2.4 % without the LM with today's model; E35's 0.6 % was the model before E29's install). The stream now
counts the pause from the last segment `decode()` would have shown, a word the LM left out included; the words themselves
are unchanged. Then:

| replay, installed model | final words | false grey words per minute (browser rule) | grey: frames from the sign's start (median / p90) | white: frames after its end (median) | sentences split at gap 60 |
|---|---|---|---|---|---|
| `decode()` | 1,916 | 3.6 | 22 / 33 | 31 | 12 (2.4 %) |
| + sign LM | 1,800 | 3.3 | 21 / 33 | 31 | 9 (1.8 %) |

**In the app (N4).** `s2s.js` loads `sign_lm.json` (`useLM`, `/danis/?nolm=1` for a comparison), passes it to the
`SentenceStream`, and when a sentence closes gives `onSentence` its `alternatives`: each variant's words filtered by the
hands rule like the shown words (`MIN_HANDS`), its text by `textOf` (nearest AzSLD sentence, else gloss2text), variants
with the same text merged. The pause bar uses the stream's `quietFrom`. `src/tercume/correct.js` (+ `correct.css`)
renders a sentence with its share and the other variants as buttons, and "Düzəlt" (type the text); a tap or an edit
replaces the sentence and is saved in `localStorage` (`chevir.duzelisler.v1`: shown and chosen text, sign names, shares,
page; no video, no landmarks; the last 1,000). A bar under the conversation shows how many corrections are on the
device, "Yüklə (JSON)" downloads them only when pressed, "Sil" deletes them. Used by `/danis/` (the conversation) and
the translator's sentence mode (its history); the page's hint says where corrections are kept. `/danis/?video=` on three
clips glued from JestDili.az's single-word videos (a check of the path, not of accuracy: the words were not signed as
one sentence): BU GÜN HAVA SOYUQ → "İndi hava soyuqdur" 52 %, alternatives "Hava soyuqdur" 30 % and "Bu gün hava
soyuqdur" 18 % (the right one); MƏNİM QARDAŞ MƏKTƏB GETMƏK → "Mən edirəm qardaş" 39 %, "Mən edirəm" 38 %, "Mənim
qardaşım" 23 %. A tap on an alternative and an edit were saved, the export file was built (not downloaded), then the
test entries were deleted. The translator's sentence mode loads (802 words) with the bar. No console errors.

**Checks.** The 13 committed `node tools/verify_*.mjs` (and session 5's uncommitted `verify_formtag.mjs`), `node tools/ci_gates.mjs` (s2t dev 41.9, test 42.8: gloss2text is unchanged)
and `python ml/make_fixture.py --check` pass; `npm run build` passes.

Files: `tools/build_sign_lm.mjs`, `public/tercume/assets/sign_lm.json`, `ml/azsl/continuous.py`, `src/tercume/continuous.js`,
`ml/make_fixture.py`, `ml/fixtures/continuous_v3.{json,bin}` (v2 removed; `bench_cont_model.mjs`, `verify_sign_merge.mjs`
read v3), `ml/fixtures/cont_model_ref.json`, `tools/verify_continuous.mjs`, `ml/dump_cont_probs.py`,
`tools/eval_nbest_text.mjs`, `src/tercume/s2s.js`, `src/tercume/paths.js`, `src/tercume/correct.{js,css}`,
`src/danis/main.js`, `danis/index.html`, `src/tercume/app.js`, `tercume/index.html`, `tools/sim_danis.mjs` (`--lm`).
`gloss2text.js` is unchanged. Local only: `D:/chevir/eval/e32/` (probabilities, LM variants, grids, detections, N-best
lists, JestDili.az scores, replays), scripts `D:/chevir/scripts/e32/`, test videos in `scratch/e32/` (git-ignored). The
GPU was used only to save the probabilities (about 10 minutes). Commands:

    D:/chevir/venv/Scripts/python ml/dump_cont_probs.py --ckpt D:/chevir/runs/e29_v5_slovo/cont/seq_splice_ctc_slovo/best.pt \
      --input D:/chevir/kaggle --splits val,test --out D:/chevir/eval/e32/probs_v5slovo
    D:/chevir/venv/Scripts/python ml/dump_cont_probs.py --ckpt D:/chevir/runs/e29_final_ctc_slovo/cont/final_all_ctc_slovo/best.pt \
      --jestdili D:/chevir/landmarks --sentences D:/chevir/kaggle/jestdili_ctc_r4/jestdili_sentence_glosses_r4.json \
      --out D:/chevir/eval/e32/probs_jd_hold
    node tools/build_sign_lm.mjs                      # sign_lm.json (bigram, the corpus only)
    node tools/eval_nbest_text.mjs --nbest <alternatives.jsonl> --k 3 [--wordlm data/corpus/hplt_sentences.txt --gamma 0.02 --mu 8]
    node tools/sim_danis.mjs D:/chevir/eval/danis_sim/jestdili --lm

## E33 — A learned word-form model under the sign → text rules (N2, S3)

**Why.** gloss2text picks each sign's word form (case, possessive, plural, predicate suffix, tense, question) from
context counts over AzSLD's 492 sentences; the rules then fix agreement, possession, tense words and so on. Choosing the
form was the main weakness (E16: 28 % of the errors are the right root in the wrong form). How much is there to gain:
if the counts' choice were perfect (the aligned word's own features, rules kept on top), WER would be dev **22.0 %** /
test **23.6 %** instead of 41.9 / 42.8 %. Roadmap N2 / NLP plan S3: a small sequence model trained on the corpus
pseudo-glosses in both styles and AzSLD, run in the browser, with the rules as the fallback behind a switch.

**Data.**
- Pseudo-glosses rebuilt with today's lexicon and recognizer labels (802 words; E18's file was from before E29): the 927,034
  HPLT sentences through text → sign, in **both styles**: AzSLD style (73,885 pairs) and native (`--native`, new option of
  `tools/build_pseudo_gloss.mjs`: dropped subject MƏN / SƏN signed, verb + YOX + OLMAQ / OLACAQ, BİRLİKDƏ; 74,234 pairs,
  23,881 of them differ from the AzSLD style). Local in `data/corpus/pseudo_{azsld,native}_e33.jsonl`.
- Targets (`tools/build_form_data.mjs`): gloss2text's own alignment (`prepare`) gives each sign's word and its features,
  written in the space the counts use (`fit`: verb person left to the subject rules, predicate suffix as true, possessive
  agreeing with the pronoun before it as "P"). 148,611 sentences, **659,000 signs with a target** (1,937 from AzSLD).
- One bug found on the way: in the corpus an inflected label such as HAQQINDA was matched to many words (haqqınızda) and
  its target was relative to a shorter root (haqq + locative + possessive, 613 times), while gloss2text uses the whole
  word "haqqında" as the root, so the model's suffix landed on top of it ("haqqındanda", "münasibətiləsilə",
  "anasisi"). A target is now kept only when its root is one gloss2text can use for that label (its roots in AzSLD's
  dev sentences or the root guessed from its name): 25,324 targets dropped. Dev 38.1 → 37.8, test 40.2 → 39.3 (λ 0.6).
- AzSLD dev in 10 folds (dev order, k mod 10); every evaluated sentence is predicted by a model that never saw it: dev
  sentences by their fold's model (f0–f9), test sentences and the recognized test recordings of test sentences by "dev"
  (all 443 dev sentences), recognized recordings of dev sentences by their fold's model; the counts stay leave-one-out
  as before. The browser model ("all") sees all 492.

**Model** (`ml/formtag.py`, `src/tercume/formtag.js`). Per sign: the label (embedding 48; numbers, years and spelled
letters as one token each, an unknown label as <UNK>, learned by dropping 10 % of labels in training), its part of speech
guessed from its name (4) and the last 3 letters of its name (24) → 2-layer bidirectional GRU (96 per direction) →
softmax over 168 feature bundles. 361,676 parameters, float16. Training: a base model on the corpus pairs (4 epochs,
80 s on the RTX 4070 laptop), then each of the 12 models continues from it on AzSLD (weight 10) + 20,000 corpus
sentences (6 epochs, ~15 s). Its own JS forward (no ONNX, so `generate()` stays synchronous): `tools/verify_formtag.mjs`
against PyTorch, max difference 1e-6 (fixture `ml/fixtures/formtag_v1.json`, 13 sentences incl. an unknown label).

**In gloss2text** (`#feats`, behind a switch): score = (1 − λ) · the counts' distribution + λ · the model's probabilities
for the sign's part of speech (the model alone when the sign has no counts). The rules run after it as before. Two
guards: **negation never comes from the model** (the counts' choice, then the label's own negation as before; without
the guard the browser model turned MƏN BU AY PENSİYA ALMAMIŞAM into "almışam"), and a pronoun's genitive chosen by the model stays even when
the next noun has no possessive (the reset rule cancelled right choices: dev −0.3 / test −0.8). λ = 0.6 chosen on dev
(0.5: 38.1, 0.6: **37.8**, 0.7: 38.0; before the negation guard, which moves dev to 37.9). The switch: `gloss_text.json` carries the model as `formTagger` with `on` and
`lambda` (`tools/build_gloss_text.mjs` embeds `ml/form_tagger.json`; `--off` keeps it off, `--tagger none` leaves it
out); `new GlossToText(model, { tagger: false })` is rules only.

| sign → text WER (chrF) | rules (E30, E32) | + form model | difference, paired bootstrap 95 % |
|---|---|---|---|
| annotated glosses, dev 443 (counts leave-one-out, model 10-fold) | 41.9 % (66.6) | **37.9 %** (69.3) | −4.0 [−5.4, −2.8]; 101 sentences better, 36 worse |
| annotated glosses, test 49 | 42.8 % (66.2) | **39.3 %** (70.0) | −3.5 [−6.9, −0.4]; 10 better, 3 worse |
| recognized glosses, new sentence, 1,484 test recordings | 46.3 % (62.8) | **42.5 %** (65.5) | −3.8 [−4.5, −3.2]*; 315 better, 88 worse |
| recognized, nearest AzSLD sentence else gloss2text (new / known) | 48.1 / 4.7 % | 44.2 / 4.9 % | |
| R6: spelled sentences dev 23 / test 4 / recognized 96 | 41.0 / 38.5 / 47.5 % | 33.8 / 38.5 / 44.0 % | spelled words right 21/23, 4/5 (same) |
| JestDili.az held-out 246 (new person), installed decoding (E32) | 57.5 % | **57.5 %** | 0.0 [−1.8, +1.8]; 25 better, 24 worse |
| JestDili.az held-out, greedy decoding | 60.3 % | 60.2 % | −0.1 [−2.0, +1.7] |

\* recordings of one sentence share it, so this interval is somewhat narrow. Targets: test ≤ 40 % met (39.3), recognized
new sentence ≤ 45 % met (42.5), JestDili.az not worse (level). The gain is in the form choice itself: of the 1,734 dev
signs with a target, the counts pick the right features for 64.6 %, the model alone 74.2 %, the installed mix 73.2 %
(pronouns 59.9 → 76.6 %, verbs 74.4 → 78.5 %); wrong-form words on dev 540 → 449. Known sentences lose 0.2 points: the "all" model is
mixed into sentences the counts had memorized.

Variants (dev / test / recognized new, λ 0.5–0.7; on the data before the root fix unless marked):

| | dev | test | new |
|---|---|---|---|
| base + 3 epochs on AzSLD | 39.0 | 41.5 | 43.7 |
| base + 6 epochs (chosen recipe) | 38.3–38.8 | 41.0–41.5 | 43.3–43.7 |
| AzSLD weight 30 | 38.8 | 41.0 | 43.6 |
| joint training from scratch, 6 epochs | 38.7–38.9 | 41.0 | 43.7 |
| GRU 128 | 38.7–39.0 | 40.2–41.9 | 43.7–44.0 |
| average of the 4 models above | 38.3–39.0 | 40.2–41.0 | 43.0–43.8 |
| + pronoun genitive kept (λ 0.6) | 38.1 | 40.2 | 42.9 |
| + root fix, seed 0 (installed) / seed 1 | **37.8** / 38.0 | **39.3** / 39.7 | **42.5** / 42.6 |

The model's size and the training recipe hardly matter; the data (the root fix) and the interplay with the rules do.
Rules ablation with the model on (an earlier run, λ 0.5): every rule still helps or is neutral (`#have` +2.0 dev, `#time` +0.3 dev / +0.9 test,
`#native` ±0.1 on AzSLD), so they stay on top. A log-linear mix, a separate λ for labels without counts and the
replace-when-confident variant were no better.

**What is left** (dev, with the model): 359 nouns and 90 verbs in the wrong form (pronouns still 67 of the nouns;
BİLMƏK's person and question: bilərəm / bilərsinizmi, as the model does not predict person), 172 signs whose word the text
does not have (İŞLƏMƏK, VERMƏK, SİZ...), 322 text words with no sign (ilə, idi, light verbs: the plan's "insert after"
list), 120 other words (synonyms, multi-word signs). JestDili.az gains nothing: its errors are mostly recognition (F1 0.70).

**Browser.** `gloss_text.json` 434 → 1,398 KB (100 → 829 KB gzip; the sentence model it comes with is 7 MB; int8 weights
would halve it if needed); the model is built in 67 ms when the page loads it, and a sentence takes 1.7 ms instead of
0.2 ms. Checked in the dev server's page: the embedded model loads, outputs match Node, `tagger: false` gives the rules.

**Decision: on.** It wins on all three AzSLD measures, clear of zero, keeps the new person level, R6 and negation are
unchanged by construction and checked, and the rules stay as the fallback (`tagger: false`, `--off`).

Checks: `tools/verify_gloss_text.mjs` runs every case on both paths: the rules path gives exactly the old outputs; the
model path the same text except 12 cases where it picks another correct form (`MODEL_FORMS`: "gedirəm" instead of the
AzSLD text's "getmişəm" when no time sign is there, "ADA universitetində", "eşitmə məhdudiyyətlidir"), plus new checks:
negation identical on both paths in 532 sequences (the 492 sentences and MƏN / O + every label with negation in its
name), spelled words identical, MƏN SƏN GÖZLƏMƏK → "səni" (rules: "səndə"), the switch. `tools/ci_gates.mjs`: the old
gates measure the rules path and are unchanged (dev 41.9, test 42.8); a new gate `s2t_tagger` (dev 38.8, test 40.3,
new 43.5) runs when the fold models are given (`--tagger D:/chevir/e33/r2` or `FORM_TAGGER_FOLDS`; 12 × 1 MB, not in
the repo). All 14 `verify_*` scripts, the gates and `npm run build` pass.

Files: `src/tercume/formtag.js` (new: tokens + GRU forward), `src/tercume/gloss2text.js` (`tagger`, `lambda`, `#feats`
mix, negation guard, `LAMBDA`), `ml/formtag.py` (train / install / fixture), `ml/form_tagger.json` (installed model, 730
of 2,223 tokens kept: labels the recognizer can output), `tools/build_form_data.mjs` (targets, folds, `--part k/n` for
parallel runs), `tools/build_pseudo_gloss.mjs --native`, `tools/eval_gloss_text.mjs --tagger <dir> [--lambda]`,
`tools/score_jestdili.mjs --tagger / --no-tagger`, `tools/build_gloss_text.mjs` (embeds the model), `tools/verify_formtag.mjs`,
`tools/verify_gloss_text.mjs`, `tools/ci_gates.mjs`, `ml/gates.json`. Local: `D:/chevir/e33/` (data, runs, fold models
`r2/`, dumps), scripts `D:/chevir/scripts/e33/` (oracle, ablation, error breakdown, bootstrap). No GPU job ran alongside
another session's.

    node tools/build_pseudo_gloss.mjs data/corpus/hplt_sentences.txt data/corpus/pseudo_native_e33.jsonl --native
    node tools/build_form_data.mjs --out D:/chevir/e33/form_data2.jsonl --pseudo data/corpus/pseudo_azsld_e33.jsonl,data/corpus/pseudo_native_e33.jsonl --names hplt,native [--part k/12]
    D:/chevir/venv/Scripts/python ml/formtag.py train --data D:/chevir/e33/form_data2.jsonl --out D:/chevir/e33/r2 --epochs 4 --ft-epochs 6
    node tools/eval_gloss_text.mjs --tagger D:/chevir/e33/r2
    D:/chevir/venv/Scripts/python ml/formtag.py install --model D:/chevir/e33/r2/all.json && node tools/build_gloss_text.mjs
    node tools/ci_gates.mjs --tagger D:/chevir/e33/r2

## E34 — The avatar: a back-translation score (V3), timing (A4), movement between signs (A1) (no training)

**V3, back-translation** (`tools/backtranslate.mjs` + the page part `tools/backtranslate.js`). Text → the app's own
`TextToSign` plan and player (native rules, the same lexicon) → the VRM avatar in headless Chrome on a virtual clock (as
`tools/render_avatar_clips.mjs`, so the timing is the app's, not the PC's) → every 1/30 s a MediaPipe-shaped frame built
from the avatar's bones, a "perfect tracker": pose (nose, shoulders, elbows, wrists, hips) and both hands' 21 points
projected through a fixed virtual camera placed like AzSLD's front camera (Cam2 median: shoulders' midpoint at y 0.566,
shoulder width 0.316 of the frame height, 4:3), hand z scaled like MediaPipe's (0.46 of x, measured on AzSLD), hand world
landmarks at MediaPipe's median hand size (wrist → middle knuckle 9 cm); a hand whose palm is below y 0.97 counts as not
detected (AzSLD hands on the lap: 24 % detected); no face (the sentence model drops it). → the installed sentence model
(`final_all_ctc500_slovo`, windows and plain `decode()` as in the app) → detections matched to the signs the player
showed, by class and overlapping frames (`segment_eval.Tally`). Main number: sign F1 over the intended signs the model
knows (90 % of them; the others are JestDili.az words outside the recognizer), letters separately. Fixed set: the 49 AzSLD
test sentences (heldout_sentence) + the 150 set C draft sentences (`ml/setc/setc.csv`). ~5 minutes on this laptop, CPU
only. `--mode source` runs the signer's own lexicon clips through the same camera and timing (no avatar): what the clips
alone give. `tools/compare_v3.mjs a.json b.json` compares two reports sentence by sentence (paired bootstrap). Each
sentence starts at the same phase of the virtual clock: the player's 16 ms waits against the 60 Hz updates move frames
slightly, and when the phase depended on the sentences before, the same settings scored 0.539 or 0.530. `--phases 3`
pools three phase offsets per sentence (gave the same numbers as one phase here). The hand checks run on every frame of
the sentences too: hands in each other or in the body (> 5 mm), E28's raised right elbow, the palm's largest move in 1/30 s.

| before E34 (old player) | sentences | sign F1 | P / R | WER | letters F1 | s / sentence |
|---|---|---|---|---|---|---|
| avatar, all | 199 | **0.543** | 0.484 / 0.619 | 76.0 % | 0.468 | 10.5 |
| avatar, AzSLD test | 49 | 0.643 | 0.608 / 0.682 | 54.7 % | 0.356 | 10.1 |
| avatar, set C | 150 | 0.507 | 0.443 / 0.593 | 84.5 % | 0.489 | 10.6 |
| signer's clips, all | 199 | 0.699 | 0.602 / 0.835 | 58.9 % | – | 10.5 |

The avatar loses 0.16 F1 against the clips it is built from, nearly all in recall: two-handed signs 0.52 (clips 0.83),
one-handed 0.74 (0.84); the first sign of a sentence 0.76, later signs 0.57 (clips 0.88 / 0.82). Precision is low in both
(extra detections during fingerspelled words, a sign detected twice). Typical misses: İSTƏMƏK, SƏN, OLACAQ, BİZ, ALMAQ,
NƏ VAXT; BAKI (hand at the chin) reads as YEMƏK. The roadmap's exit test (V3 tracks V2 on 20 items) waits for the first
native review answers.

**A4, timing measured on AzSLD** (10,104 front-camera recordings, 49,280 annotated signs, 39,158 sign pairs; scripts
outside git): the gap between two annotated signs is 3.5 + 4.7 d frames at 30 fps (median; d = the palm's travel in
shoulder widths), 120 ms + 160 ms × d. The last sign of a sentence is 1.6× as long as the same sign in the middle (+11
frames), the first 1.23×; question-final signs are not longer than statement-final ones (1.63× vs 1.59×). Between two
signs the palm goes nearly straight (largest sideways deviation 8 % of the distance, median of 21,391 transitions), leaving
slowly and arriving fast: progress at t = 0, 0.1, … 1 is 0, .04, .09, .16, .25, .35, .47, .60, .73, .87, 1 (minimum jerk
would be 0, .01, .06, .16, .32, .50, …). Per-sign speed: the AzSLD clips already have their sign's typical length (own
annotation / the sign's median in the middle of sentences: median 1.00, p10–p90 0.83–1.23), so no per-clip correction.
JestDili.az clips are citation forms, 2.1× as long as the AzSLD in-sentence form for the 11 words both have; the same
person's 500 sentence videos give no clean estimate. Playing them 1.3× faster changes V3 by +0.002 [−0.004, +0.007]; the
default stays 1 (`jdSpeed`) until a native review says otherwise.

The old player waited ~590 ms after every sign (last frame 67 + hold 150 + transition 120 + space 250) with the arm parked
at the sign's end, then gave the next sign's first frame and the spring needed ~250 ms to get there while that sign's
frames already played; after the sentence the signing hand rose to the fingerspelling "ready" pose by the face for
0.9 s before dropping. New `timing: 'natural'` (`src/tercume/t2s.js`): the gap is 120 + 160 d ms (at least 200 ms: the
arm's spring needs that much) and the arm travels to the next sign's start during it; the sentence's last sign is held
370 ms (questions the same; the question face stays during it) and then both hands go to rest (`VrmAvatar.toRest`).
Holding the next sign's first frame for longer instead (old ~520 ms gap, early move) is worse: F1 −0.027 [−0.042, −0.007];
clip starts carry a few frames of the source sentence's movement.

**A1, movement between signs** (`VrmAvatar.setTransition`, `transitions: true`): during the gap the palm follows the
measured progress profile along a straight line from one sign's last frame to the next one's first, the hand rotation
and fingers are slerped, and the arm is solved at 11 points by the word IK (body avoidance, the signer's elbow, E28's
`elbowRaise` cost), each next to the previous point's elbow; between the points the joints are slerped. A hand that only
the next sign uses rises at once, one that only the last sign used goes to rest. Not learned: the profile and the
straight path are fitted statistics; a learned model can replace the path later.

| V3, 3 clock phases, 199 sentences | sign F1 | WER | AzSLD test F1 | set C F1 | s / sentence | hands in hands / body | right elbow raised | palm step median / max |
|---|---|---|---|---|---|---|---|---|
| old player (`timing: 'fixed'`) | 0.543 | 76.0 % | 0.643 | 0.507 | 10.5 | 0.2 / 2.9 % | 0.6 % | 17.0 / 24.5 cm |
| natural timing, spring only | 0.530 | 76.7 % | 0.644 | 0.489 | 9.7 | 0.1 / 2.6 % | 0.6 % | 14.1 / 24.5 cm |
| **natural timing + A1 (new default)** | **0.539** | **74.4 %** | **0.657** | 0.496 | **9.7** | 0.2 / 2.7 % | **0.5 %** | **14.1** / 24.5 cm |

New default against the old player: F1 −0.004 [−0.020, +0.017], WER −1.6 [−5.6, +1.7] points (56 sentences better, 53
worse): level. A1 against the spring alone: F1 +0.009 [−0.006, +0.022], WER −2.3 [−4.2, 0.0] (36 better, 20 worse), so A1
stays. Sentences are 0.8 s shorter. The hand checks do not get worse: on the per-word checks the word solution is
untouched (`measure_hands.mjs` on every 6th word, 529 words, totals identical before and after: hands in hands 21, hand
in body 248 words, placement p90 4.2 cm; `measure_elbows.mjs --n 300`: right elbow raised 4.2 % of frames, 9.0 % / 4.9 %
of words with ≥ 3 raised frames right / left, as in E28), and on the sentence frames above. The largest palm move per
frame drops (17.0 → 14.1 cm median per sentence) because the "ready" rise at the end is gone. The source reference under
the new timing: 0.671 (the clips' own starts are now reached and shown, including their transition frames). V3 does not
show a gain from timing alone; what it does show is that the avatar's loss is in two-handed signs and in later signs,
which is placement and retargeting work (the two-hand fix, face-near mapping), not timing.

`timing: 'fixed', transitions: false` gives the old player. Contact sheets of whole sentences, one row per setting:
`node tools/avatar_sheet.mjs --text "…" --variants '[{"timing":"fixed","transitions":false},{}]' --every 3`
(D:/chevir/eval/v3/sheet_*.jpg, local). Translator checked in the browser (dev server): sentences play, the avatar ends at
rest, no console errors. 14 `verify_*` scripts and `ci_gates.mjs` pass (gates unchanged).

    node tools/backtranslate.mjs [--phases 3] [--set azsld|setc] [--opts '{"timing":"fixed","transitions":false}'] --out x.json
    node tools/backtranslate.mjs --mode both --out x.json            # + the signer's clips through the same camera
    node tools/compare_v3.mjs before.json after.json [--show 5]

## E35 — The live page with a real camera, speed (R5, A5; no training)

`/danis/` (E28) had only seen videos through `?video=`. This time it ran with the laptop's webcam (1280×720) in
the user's Chrome, with the user signing. The tester is not a signer: they copied JestDili.az clips, so how many words
come out right says little about the model (YOX in particular was often missed or read as another word). The
timings, the false words and the page's behaviour do not depend on who signs.

**How it was measured.** Claude in Chrome was not connected, so the page measures itself: `/danis/?debug=1` shows
fps, MediaPipe and model time over the video and, for every word, logs when its frames arrived (start and end of
the segment), when it turned grey and when white; grey words that disappeared without becoming final ("false grey"),
hints and hand visibility. In the dev server the lines are also posted to `/__danis` and printed in the server's
console (`vite.config.js`, dev only; the production bundle has no trace of it), so a phone or a tab nobody can
inspect still reports. Then an offline replay: `ml/export_stream_clips.py` writes the landmarks of JestDili.az's 500
sentence videos (49.5 min) and `tools/sim_danis.mjs` runs them frame by frame through the browser's own code
(`WindowStream`, `recognizer.frameProbs`, `SentenceStream.add/peek`, the display rules), so display rules and the
sentence gap could be compared on 1,894 words instead of by eye. Caveat: the installed sentence model
(`final_all_ctc500`) was trained on these 500 sentences, so its probabilities there are cleaner than on a new person;
the replay's false-grey rate (9.5 per minute with the E28 rule) is close to the live one while signing (~8 per minute), though.

**Round 1, the E28 page (two sittings, ~8 min).**

| | Measured |
|---|---|
| Camera | 22-37 fps, mostly ~30 |
| MediaPipe (hands + pose, GPU), per camera frame | 24-42 ms, ~31 ms typical: ~90 % of the main thread at 30 fps |
| Sentence model per 96-frame window (every 8 frames) | 8-14 ms |
| From a window's last frame to its result | 32-51 ms |
| Grey word, after its sign starts (median of 44) | 0.51 s |
| White word, after its sign ends | 0.97-1.21 s (the 24-frame lookahead + 4 frames of decode lag + up to one stride) |
| Sentence moves to the list, after the last sign ends | 2.9-3.1 s, not the 2 s the page promised: the 60-frame gap is counted on fixed frames, 24 frames behind |

What went wrong:
- **False grey words:** 25 in the first 6 minutes (much of it idle), 15 in the next 2 minutes of steady signing
  (~8 per minute, about one for every three real words): ALMAQ, SURƏT, DÜNƏN seven times in 5 s, …, most visible for
  one window (0.27 s). Distracting while signing.
- **Retries merged into one sentence:** the tester repeated a sentence 2-2.5 s after the last attempt, inside the
  3 s gap, so MƏN VAXT MƏN VAXT YOX UŞAQ … grew until cleared. Nothing on the screen showed when a sentence would
  close.
- **Words with no hand in view:** after a sentence, with the hands lowered below the frame or reaching for the mouse,
  words came from the arms alone (YANDIRMAQ, AY, BURA, GETMƏK at p 0.31-0.46; in round 2 BEL and GƏLİB with a hand in
  0 % of their frames). SU held for 5 s with the hands still.
- Smaller: "Köçürüldü" stayed in the status pill for good after copying; copy was disabled until the first sentence
  closed; the hint pill was 509 px wide on a 375 px phone (cut off on both sides); a window still queued when
  "Təmizlə" was pressed went into the new, empty stream.
- Fine: the "raise your hands" hint came after ~10 s without hands and went away with them; the body hint never
  fired (the tester never left the frame completely).

**Replay: which grey words to show** (500 JestDili.az sentences, 1,894 final words; frames at 30 fps):

| Show a pending word when | False grey words shown (per min) | Real words that were grey first | Grey after the sign starts, median / p90 | Delay the rule adds, mean |
|---|---|---|---|---|
| always (E28) | 472 (9.5) | 1,888 | 0.53 / 0.87 s | 0 |
| seen in 2 windows in a row | 124 (2.5) | 1,859 | 0.80 / 1.13 s | 0.28 s |
| p ≥ 0.4 | 350 (7.1) | 1,840 | 0.53 / 0.87 s | 0.01 s |
| p ≥ 0.5 | 226 (4.6) | 1,600 | 0.53 / 0.97 s | 0.06 s |
| segment ≥ 14 frames | 259 (5.2) | 1,839 | 0.63 / 0.90 s | 0.09 s |
| 2 windows, or at once if p ≥ 0.6 | 210 (4.2) | 1,862 | 0.63 / 1.07 s | 0.12 s |
| **2 windows, or at once if p ≥ 0.7** | **158 (3.2)** | **1,859** | **0.70 / 1.10 s** | **0.16 s** |
| 2 windows, or at once if p ≥ 0.8 | 133 (2.7) | 1,859 | 0.73 / 1.13 s | 0.21 s |

A probability floor alone hides real words (p ≥ 0.5 loses the grey stage for 294 of them) and barely helps; the
false words are short-lived, not weak. Two windows in a row removes three quarters of them; letting confident
words through at once keeps most of the speed. Chosen: 2 windows or p ≥ 0.7 (−66 % false greys, +0.16 s).

**Replay: when to close a sentence.** Gaps between consecutive words inside a JestDili.az sentence: median 3
frames, p90 12, p99 44, max 107. With the sentence gap at 36 fixed frames (closing ~2.0 s after the last sign) 12.2 %
of the sentences are cut in two; 42: 8.0 %; 48 (~2.4 s): 3.6 %; 60 (~2.8 s, as now): 0.6 %. A split sentence gets
its text written in two halves, which is worse than waiting; so the gap stays at 60 and the page now shows it.

**Changes** (all in the page and the `s2s.js` glue; `decode()`, `SentenceStream` and the Python side are
untouched, `verify_continuous.mjs` passes):
- `src/tercume/live.js` (new): the display rules in one place. `PENDING_RULE` (2 windows or p ≥ 0.7);
  `MIN_HANDS = 0.25`: a word, grey or final, is shown only if at least one hand is in 25 % of its frames (live false
  words had 0 %, the tester's real words at least 42 %; of the replay's 1,894 words none is below 33 % and one below
  70 %, so the rule removes none of them); `SENTENCE_GAP = 60` with the numbers above.
- `s2s.js`: pending words carry their position and frames and pass through `#shown()` (consecutive windows per
  position and label); hands per frame are kept for the last 4,096 frames; `onPause({progress})` each window (fixed
  frames since the last final word / sentence gap); a generation counter drops windows queued before
  `clear()`; the open sentence closes when the page is hidden or frames stop for over a second (round 3); `onTrace`
  and `stats` for the debug mode. Final words with no hands are dropped before they reach the sentence and its text.
- `/danis/`: a thin bar under the caption fills while the sentence is about to close (it is full when the sentence
  moves to the list); the help text says "about three seconds" and to wait for the bar; copy includes the sentence
  still on screen and the status goes back after 1.5 s; the hint wraps inside the frame; `?debug=1`.
- Phone: `npm run dev:https` (`tools/dev_https.mjs`) makes a self-signed certificate for this PC's addresses with
  openssl (`.cert/`, ignored by git; remade when the Wi-Fi address changes) and serves Vite over HTTPS on the LAN
  (port 5174), so a phone's browser may open the camera. The 375 px layout was checked in the browser pane; a real
  phone was not tried.

**Round 2, the tuned page** (~2.5 min, before the hand rule):

| | Round 1 | Round 2 |
|---|---|---|
| False grey words | ~8 per minute | ~4 per minute |
| Grey after the sign starts, median | 0.51 s | 0.81 s |
| White after the sign ends | 0.97-1.21 s | 0.95-1.24 s |
| Sentence closes after the last sign ends | 2.9-3.1 s | 2.84-3.04 s |
| Camera / MediaPipe | ~30 fps / ~31 ms | 34-51 fps / 19-28 ms (the GPU had no training job this time) |

Live, the grey stage costs +0.3 s rather than the replay's +0.16 s: the tester's signs were less confident (MƏN
mostly at p 0.42-0.52), so they waited for the second window.

**Round 3, with the hand rule** (~2 min of signing in four stretches): the hand rule dropped BEL (a hand in 0 % of
its frames) while the arms moved below the frame; the body hint ("Bədəniniz görünmür…") came when the tester left the
frame and went away when they came back; copy took two lines both times; 5 false grey words (~2.5 per minute);
grey after the sign starts 0.40-1.56 s, white after the end 0.98-1.29 s, sentence closed 2.85-3.09 s after the last
sign. The bar under the caption, checked on a JestDili.az video with 5 s of rest after the last sign, fills in eight
steps of one window and empties when the sentence moves to the list. The model took 12-25 ms here (a training job of
session 1 was running).

One more problem: whenever the tester switched to another window, Chrome stopped giving frames (0 fps for 30 s at a
time; a covered or hidden page gets none). The open sentence stayed open and closed only when frames came back, 39 s
after its last sign ("Mən vaxt evdə kart"), and anything signed right after would have joined it. Now
(`live.js FRAME_GAP_MS`, `s2s.js #closeSentence`) the open sentence is closed at once when the page is hidden
(`visibilitychange`) and, if frames simply stop, when they come back after more than a second; the stream then
starts fresh.

**Speed (R5, A5).**
- Sentence model: `tools/bench_cont_model.mjs` (Node, onnxruntime-web WASM, one thread) 15.9 ms median per window,
  p90 16.8 ms, 6 % of the 267 ms between windows; in the page 8-14 ms.
- MediaPipe in the page, a 1280×720 frame: hand landmarker 27.6 ms, pose (lite) 8.5 ms, median. The frame size
  hardly matters (median of hands + pose: 35.5 ms at 1280×720, 34.4 ms at 960×540, 33.7 ms at 640×360): the cost is
  the models, not the pixels, so a smaller camera request would not speed it up. Landmarks, not the sentence model,
  limit the frame rate.
- Avatar (text → sign): one frame of motion update + render, in sign mode, 0.4 ms median (update 0.2 ms) at
  444×338, 0.6 ms at 1280×720, 0.4 ms (p90 0.8 ms) at 1280×720 with pixel ratio 2. It runs at the screen's rate
  with room to spare.
- A mid-range phone: if its GPU runs the two MediaPipe models 2-3 times slower than this laptop (~70-100 ms per
  frame), landmarks come at 10-15 fps. E7 measured what that costs the sentence model: 30 → 10 fps loses 0.008 F1 on
  AzSLD test (the stream is filled back to 30 fps, `Resampler`), so recognition survives. What would suffer is the
  page: MediaPipe and the model both run on the main thread (onnxruntime-web, one WASM thread), and a phone 3-5 times
  slower spends 40-80 ms per window four times a second on top. Needed before phones are a target: the model in a
  Web Worker, landmarks capped at ~15 fps when frames take longer than ~50 ms, and a test on a real phone with
  `npm run dev:https`.

Not done here: a real phone; a native signer at the camera (the accuracy part of this test needs one). Seen but
left to the sessions that own it: MƏN VAXT without YOX became "Mən vaxtam" (`gloss2text`, session 5); the tester's
YOX was often read as UŞAQ, AC, EV, BOĞAZ or ƏL, and SU came from hands held still (the model, sessions 1 and 4).

## E36 — A review package for a native AzSL user (no training)

Many roadmap items wait on a native AzSL user's judgement: whether Slovo's RSL signs are AzSL's (D3, R4), the word
forms of Words 500 (D5), the first V2 review, the open native rules (N9), synonyms (N8). They are now one local
folder of short video questions that works offline, and one script turns the answers into data changes.

**The package** (`tools/build_native_review.py` → `D:/chevir/native_review/` and `D:/chevir/native_review.zip`, 58 MB;
outside git, no clip enters the repo). `index.html` + `data.js` + `review.js`, a plain script with no modules and no
fetch, so the page opens by double click from `file://` in Chrome, Edge or Firefox, with no server and no install;
the videos are in `clips/`. The reviewer gives a code, not a name; answers stay in the browser (localStorage, per
release and code) and download as one CSV. Keyboard: 1–4 answers and moves on, Enter / → next, ← back, space
replays. `OXU.txt`: instructions in Azerbaijani, the team's commands in English. Checked in headless Chrome from
`file://`: every video decodes, the answers and the CSV are right, no console errors (two fixes on the way: a CSS
`display` rule showed the hidden "which word?" field everywhere; focus left in that field swallowed the next key).

| Section | Questions | From | Videos |
|---|---|---|---|
| Slovo classes already in the word model (flagged RSL) | 102 (101 labels) | `ml/slovo_new.csv`, rank ≤ 10 | Slovo ×2, JestDili.az |
| Slovo map v2 | 168 | `ml/slovo_azsld.csv` | Slovo ×2, AzSLD ×2, JestDili.az |
| D5 word forms | 23 | `ml/review/word_forms_review_w500.csv` (22 pairs + İŞSİZ / İŞLƏMƏK) | AzSLD ×2 per form, the sheet's example sentences |
| N9 grammar rules | 13 | verb + YOX + tense (past, future), BİRLİKDƏ with görüşmək and razı olmaq, third person, and E22's rules for a second native user (dropped I person, OLACAQ after SABAH, ilə → BİRLİKDƏ, -malı → LAZIM or JestDili.az's MÜTLƏQ, mənim → MƏN), question faces, the negation head shake | avatar, its gloss line |
| N8 synonyms | 13 | the 9 rows of `ml/text_alt.csv`, maşın → AVTOMOBİL, polysemy of almaq, bilmək, eşitmək | avatar; AzSLD, JestDili.az |
| Multi-word signs: native or word by word (D5) | 21 | the word model's multi-word AzSLD labels with a Words 500 clip (21 of 33), e.g. ANADAN OLMAQ | AzSLD ×3 |
| Slovo glosses matching AzSLD labels | 55 | E28's `ru_az.txt` matches (`D:/chevir/slovo/r4/matches.json`) | Slovo ×2, AzSLD ×2, JestDili.az |
| Slovo new classes not checked | 105 | `ml/slovo_new.csv`, rank > 10 (E28's 106 counted the 208 JestDili.az matches; one has no row) | Slovo ×2, JestDili.az |
| V2 | 50 | `public/rey/items.json` (release 2026-11-09 cc1612c): 13 interview, 12 AzSLD test, 10 set C (text → sign), 15 sign → text | avatar |

550 questions, 1,599 clips and 73 avatar videos. Slovo's clips come from its zip, already cut to the sign (two people
per gloss, at least 12 frames); AzSLD's from Words 500, which is the Sentences recordings cut at the annotated signs
(E20; two participants per label); JestDili.az's from the local word videos (E28's `verify.json` clip for the new
classes; JestDili.az's video addresses are not read, the package has no URL at all). All re-encoded to small H.264.
The avatar videos (`tools/render_avatar_clips.mjs`) are the app's avatar in headless Chrome with a virtual clock:
`performance.now` and `setTimeout` advance one frame at a time, so a video has the app's timing however slowly the PC
renders (about 10 s per sentence on swiftshader); frames are piped to ffmpeg. V2's texts and recognized signs are
those of `items.json`, the avatar's signing is this commit's. With 1–4 and autoplaying loops a Slovo question takes a
few seconds: the two Slovo sections that change the installed model (270 questions) are about 25 minutes, the
grammar, synonym and word-form sections (70) about 10.

**Applying the answers** (`tools/apply_native_review.py <answers.csv> … [--dry-run]`; several reviewers' files at
once, an item they disagree on is skipped and listed):

| Section | yes | no | other (a word given) |
|---|---|---|---|
| Slovo map | `native = yes` (a new last column of `ml/slovo_azsld.csv`) | the row leaves the map | a word-model label: the row takes it; otherwise the row leaves (logged as a candidate) |
| Slovo new classes | `native = yes`, `basis` + "native yes = rank 0", so notebook 04's `SLOVO_NEW_MAX_RANK` keeps it | the row leaves `ml/slovo_new.csv` | an AzSLD label: the row moves to the map; another word: the class is renamed to it |
| 55 matches | a new map row (`native = yes`) | nothing | a word-model label: a new map row with it |
| D5 | the sheet's answer column (bəli / xeyr / bilmirəm, reviewer code, comment) → `tools/same_sign/apply_review.py` → `ml/lemma_groups.csv` → `tools/build_sign_merge.py` → `sign_merge.json` | | |
| Multi-word signs | the flag goes | flag `literal` in `ml/label_flags.csv`, the native sign in its note | |
| N8 | `text_alt.csv` note "native yes"; a proposal is added | the row leaves `text_alt.csv` | |
| N8 polysemy, N9 | logged and printed for the team (the rules are code: `words.js`, `gloss2text.js`) | | |
| V2 | not applied: `node tools/review_summary.mjs <answers.csv>` (now keeps only the V2 rows of such a file) | | |

After a `text_alt.csv` change only the affected avatar lexicon entries get new `alt` fields; JestDili.az's own
alternates stay. Every applied answer goes to `ml/review/native_decisions.csv` (date, reviewer code, answer,
correction, comment, what changed). `ml/label_flags.csv` (new): the 101 installed Slovo classes flagged `rsl`,
recomputed from `slovo_new.csv` on every apply (all rows confirmed → no flag, no row left → `rsl-rejected`: the
installed word model keeps the class until retrained), and ANADAN OLMAQ flagged `literal` (E21). Nothing reads the
flags yet; they are for the next training and the app.

**Test with made-up answers** (27 rows covering every branch, two reviewers disagreeing on one item, one V2 row),
applied to the real files and then restored from a backup (git status identical before and after): map 168 → 170 rows,
`slovo_new.csv` 207 → 204, flags rsl 97 / rsl-rejected 3 / literal 1, İŞSİZ split from İŞLƏMƏK in `lemma_groups.csv`
and `sign_merge.json`, EDE joined ETMƏK, burda left `text_alt.csv` (and `burada.json`'s alt), maşın joined avtomobil;
on that state `verify_sign_merge`, `verify_words` and every CI gate passed. After the restore all 12 `verify_*`
scripts and the gates pass.

**Found on the way**
- `tools/same_sign/apply_review.py` renamed the KÖMƏK/YARDİM and KƏND/RAYON groups to KÖMƏK and KƏND when run again
  on a sheet without synonym rows (a family name without its own row was not kept), which would have changed the
  browser's merge names. Fixed: an existing family keeps its name, and a family name that is not a gloss gets no row;
  on the unanswered sheet it now changes nothing. `--tag` sets the note's prefix.
- `tools/build_avatar_words.py --alt-only` drops the alternates of the 80 JestDili.az entries from E27 (it removes every
  entry's `alt` and sets only `text_alt.csv`'s). Not changed here; the apply script merges instead. Fixed in "E36
  follow-up" below.
- Text → sign, seen while writing the N9 and N8 questions: "Sabah gələcək" plays GƏLƏCƏK (the noun "future") + OLACAQ;
  "Bu işi yerinə yetirdim" spells "yetirdim" (the idiom matches only some forms); "eşitmə məhdudiyyətiniz" is spelled
  letter by letter although EŞİTMƏ MƏHDÜDİYYƏTLİ is a sign (these three: "E36 follow-up" below); MÜTLƏQ now has a JestDili.az sign (E21: no clip), so
  -malı could use it (asked in N9).
- After applying: map or new-class changes need the word model retrained (notebook 04 `SLOVO`, `SLOVO_NEW`) and the
  sentence model (notebook 06's Slovo options, E29); D5 changes need both for merges the models were trained with.

## E36 follow-up — Four text → sign fixes found in E36 (no training)

The four problems E36 listed under "Found on the way" (`src/tercume/words.js`, `morph.js`, `ml/text_alt.csv`,
`tools/text_alt.py`; cases in `tools/verify_words.mjs`).

**"Sabah gələcək" → SABAH GƏLMƏK OLACAQ** (was GƏLƏCƏK OLACAQ). The lexicon's GƏLƏCƏK is a bare third-person future
form, which Azerbaijani also uses as a noun ("gələcəkdə") and a participle ("gələcək il"). In native mode a finite
tensed form that lands on such an entry (bare -AcAK or -mIş of the same verb) now plays the verb's infinitive sign when the
lexicon has it, and the tense sign follows as before; forms with a person ending are always verbs ("Sən gələcəksən" →
SƏN GƏLMƏK OLACAQ). The bare form is a verb only at the end of a clause (sentence end, comma, end of text, or before idi,
ki, mi, isə, amma, ...); elsewhere it is a noun or participle and gets no tense sign: "Gələcək il gələcək" → GƏLƏCƏK İL
GƏLMƏK OLACAQ (was GƏLƏCƏK OLACAQ İL GƏLƏCƏK OLACAQ), "Gələcək gözəl olacaq" → GƏLƏCƏK GÖZƏL OLACAQ. OLACAQ itself
stays. AzSLD style is unchanged on purpose: AzSLD's annotators wrote GƏLƏCƏK for this verb in all three sentences that
have it (20 of 20, 18 of 20 and 20 of 21 recordings). On the AzSLD sentences the switch changes GƏLƏCƏK, GECİKƏCƏK and
EDƏCƏK (→ GƏLMƏK, GECİKMƏK, ETMƏK; 6 sentences, all dev).

**"Bu işi yerinə yetirdim" → (MƏN) BU İŞ TAMAMLAMAQ (OLMAQ)** (was "yetirdim" spelled). A phrase's last word was keyed by
its shortest suffix-free stem, which cut "yetirdim" to "yet" (-ir read as present tense) but "yetirmək" only to "yetir".
The stems of phrase-final infinitives in the lexicon are now known to the phrase key, so every form of "yerinə
yetirmək" matches (yetirdim, yetirəcəyik, yetir, ...). In native mode the idiom's verb gets the tense sign and the
dropped subject like any verb ("rəhmətə getdi" already did; "razı qaldıq" now too): 9 of the 20 AzSLD recordings of
"yerinə yetirib" also sign OLMAQ after TAMAMLAMAQ. A negative phrase now gets YOX: "yerinə yetirmədim" was TAMAMLAMAQ alone (the negation was lost),
now MƏN TAMAMLAMAQ YOX OLMAQ. Only in the AzSLD lexicon: with JestDili.az phrases matching every form, "təbrik edirəm"
became TƏBRİK ETMƏK, "zəng edə bilərəm" ZƏNG ETMƏK BİLƏR and "cavab verməyib" CAVAB VERMƏK YOX, taking words from
AzSLD's own signs (E24), and the test same-gloss F1 fell below both gates (AzSLD 0.890 → 0.882, native 0.853 → 0.846).
A verify case guards it.

**"eşitmə məhdudiyyətiniz" → EŞİTMƏ MƏHDUDİYYƏTLİ** (was EŞİTMƏ + spelled). A new `text_alt.csv` row, "eşitmə
məhdudiyyəti", so the noun phrase in any form reaches the sign. AzSLD supports it: in "Eşitmə məhdudiyyəti olduğuna
görə ..." 20 of 21 recordings sign EŞİTMƏ MƏHDUDİYYƏTLİ, in "Mənim eşitmə məhdudiyyətim ..." 7 of 22 (the rest EŞİTMƏ
alone or EŞİTMƏ ƏLİL). The review package's N8 section asks only about the 9 earlier rows; this one is for the next
native review.

**`build_avatar_words.py --alt-only` keeps JestDili.az's alternates.** The merge is now one function,
`tools/text_alt.py` `sync_alt`, used by `--alt-only` and `apply_native_review.py`: an AzSLD entry's `alt` comes only
from `text_alt.csv` (the full build gives it nothing else), so it is replaced; an entry from an added source keeps its
own alternates and gets the table's on top; the apply script passes the table before its changes, so a removed row
also leaves a JestDili.az entry. `--alt-only` has no such record, so it cannot remove a removed row from a JestDili.az
entry (no row targets one today). Only changed entries are rewritten. Tested on a copy of the lexicon: with the table
unchanged, `index.json` stays byte-identical (the old code rewrote every entry and dropped the 80 JestDili.az
alternates); removing a row, adding and removing one on a JestDili.az entry, and the new row all came out right. On the
real lexicon the new row changed only `alt` in `index.json` and `esitme-mehdudiyyetli.json`.

| `tools/eval_text_gloss.mjs`, same-gloss F1 | dev before | dev after | test before | test after |
|---|---|---|---|---|
| AzSLD style | 0.892 | 0.893 | 0.890 | 0.890 |
| native rules | 0.866 | 0.865 | 0.853 | 0.853 |

Words as signs on dev 97.7 → 97.8 % (letters 375 → 350, all from the new row). The native dev drop is the gələcək
sentences (AzSLD's annotation keeps the written GƏLƏCƏK) and OLMAQ after "yerinə yetirib" and "razı qaldıq"; nothing on
test changes. All 12
`verify_*` scripts and `ci_gates.mjs` pass with the same numbers as before; the translator page (dev server) shows
SABAH GƏLMƏK OLACAQ, MƏN BU İŞ TAMAMLAMAQ OLMAQ, SİZ EŞİTMƏ MƏHDUDİYYƏTLİ VAR with no console errors.

Two more in the same code, fixed after the four:
- **The future of olmaq plays OLACAQ** (both modes): "həkim olacam" was HƏKİM OLMAQ (the lemma fell back to the infinitive
  and olmaq gets no tense sign), now HƏKİM OLACAQ, as AzSLD signs it ("burda olacaqsınızmı", 23 of 23 recordings
  OLACAQ). A sign that is itself a future form stays (OLACAQ, AzSLD's OLACAĞIQ). In native mode a negative or a phrase
  gets OLACAQ as its tense sign: "olmayacağam" → OLMAMAQ OLACAQ (was OLMAMAQ), "tanış olacağıq" → BİZ TANIŞ OLMAQ OLACAQ.
  The past stays OLMAQ alone ("oldu").
- **-ib in mid-clause is a converb**, so native mode adds no OLMAQ: "O gəlib sizə kömək edəcək" → O GƏLMƏK SİZ KÖMƏK ETMƏK
  OLACAQ (was O GƏLMƏK OLMAQ ...), "bazara gedib çörək aldım" → ... GETMƏK ÇÖRƏK ALMAQ OLMAQ. AzSLD has no OLMAQ after
  them ("çıxıb" 0 of 22, "yazıb-oxuya" 0 of 20, "tutub" 0 of 17 recordings). At a clause end -ib stays a predicate
  ("vaxtı bitib." → BİTİB OLMAQ). It also removes a false OLMAQ after "kasıb" (read as kas- + -ıb). -ib entries (BİTİB,
  İTİB) are signs of their own and are not switched.

Native dev same-gloss F1 0.865 → 0.866 (back to its value before the four fixes), AzSLD style and test unchanged; all 12
`verify_*` scripts and the gates pass, the translator page shows MƏN GƏLƏCƏK HƏKİM OLACAQ and O GƏLİB SİZ KÖMƏK ETMƏK
OLACAQ. Still as before: entries with a person ending (GƏLƏCƏKSİNİZ) keep their own sign.

## E37 — The avatar's hands: orientation from MediaPipe's compressed image depth and the knuckle line (V3 follow-up; no training)

**Question.** E34's V3 score gave the avatar sign F1 0.539 against 0.699 for the signer's own lexicon clips through the
same synthetic camera, with two-handed signs worst (recall 0.52 vs 0.83). Is the loss in placement (`#wordPalm`,
`#fixTwoHanded`, `#fixBody`), in the second hand going to rest (`place.height < -1.05`), or in the camera?

**Swap test** (`tools/v3_swap.mjs`, new). Each V3 sentence is played once with the avatar and the signer's clips
followed at the same time (`tools/backtranslate.js`, `dual`), so every frame exists twice; the two are then mixed and
each mix goes through the installed sentence model. Recall of the intended signs (199 sentences, one clock phase,
E34 code):

| mix | all | two-handed | one-handed | first sign | later signs |
|---|---|---|---|---|---|
| avatar | 0.600 | 0.527 | 0.709 | 0.772 | 0.539 |
| signer's clips | 0.837 | 0.810 | 0.877 | 0.878 | 0.823 |
| avatar, clip's hand shape and orientation at the avatar's wrist | **0.835** | **0.824** | 0.851 | 0.888 | 0.816 |
| avatar's hand shape at the clip's wrist | 0.576 | 0.518 | 0.662 | 0.746 | 0.515 |
| avatar, clip's pose points (shoulders, elbows, wrists, nose) | 0.549 | 0.480 | 0.652 | 0.695 | 0.497 |
| avatar, clip's right / left hand (everything) | 0.796 / 0.691 | 0.748 / 0.683 | 0.868 / 0.702 | 0.878 / 0.812 | 0.767 / 0.647 |
| avatar, the clip's hand detection pattern | 0.620 | 0.538 | 0.742 | 0.797 | 0.557 |
| avatar, the clip's image z only | 0.621 | 0.554 | 0.722 | 0.787 | 0.562 |

Placement is not the loss (palms differ by 0.22 shoulder widths, the avatar's ~0.1 higher, and moving them to the
clip's places gains nothing), nor the second hand's detection (left hand seen in 67 % of two-handed sign frames vs 74 %
in the clips; copying the clips' pattern gives +0.02), nor the camera's body points (the avatar's pose with its own
hands is better than the clip's). Nearly all of it is the hand's shape and orientation. Missed signs are not found
elsewhere in the sentence either (5 of 306): not timing.

**Cause 1: MediaPipe's image depth is compressed.** `tools/hand_orient.mjs` (new) compares, frame by frame, the hand
orientation the word solve aims at (from the image landmarks: x, y and MediaPipe's z), the signer's world landmarks and
what the avatar's bones reach. The avatar reaches its target within 3-11° (finger direction), but on the failing signs
the target is 15-33° off the world landmarks (YAXŞI, recognized: 3-5°). MediaPipe's image z is about 2.2 times smaller
than x for the same distance (E34 measured 0.46), so the orientation built from it tips into the image plane: SƏN's
index points up instead of at the viewer (read as MƏN), İSTƏMƏK's claw at the chest opens flat to the side (read as
TƏŞƏKKÜR 13 of 15 times). Image vs world orientation over 21,964 hand frames (every 7th lexicon word), median angle of
the finger direction / palm normal, with image z scaled by k:

| k | 1 (before) | 1.5 | 2 | 2.17 (1/0.46) | 2.5 | 3 | 4 |
|---|---|---|---|---|---|---|---|
| finger direction | 22.8° | 15.7° | 11.4° | 10.6° | 9.8° | 9.7° | 11.2° |
| palm normal | 23.0° | 16.2° | 13.8° | 13.5° | 13.5° | 14.1° | 16.0° |

Fix: `retarget.handTarget(..., { zScale })`, word signs use `VrmAvatar.wordDepth = 1 / 0.46` (letters unchanged).

**Cause 2: the avatar's knuckle line.** The rig assumed the T-pose palm normal (0, −1, 0), but this avatar's knuckle line
(index → little finger base) is tilted 9.8° (right) / 12.2° (left) from it, so every hand was twisted that much
against the landmarks' own palm frame (measured: −10.6° / +12.8° median, all frames). `rig.nk0` (the normal from the
knuckle line) and `handTarget(..., { knuckles })`, on for word signs (`VrmAvatar.wordKnuckles`): the achieved palm
normal is now 1-9° from the target instead of 10-16°.

**Side effects and guards.** Stretching z also stretches MediaPipe's z noise: some frames got unreachable wrist targets
(single frames 44-49° past the limit), more arms into the body, a few raised elbows. The guards fall back to the
pre-E37 ("flat") orientation of that frame only: (a) when the wrist cannot reach the target (`hard` > 0.03) the flat
target is tried; (b) a single-frame spike is replaced by the mean of its neighbours only if that does not bend the wrist
far past its limit (else the previous frame is held; this also applies with `wordDepth` 1); (c) a frame whose arm still
goes through the body after `#fixBody` is fixed again from the flat orientation and kept if the gap opens more than
3 mm without the wrist going past its ceiling (`#fixBodyFrame`; in the 529-word sample 752 of 1,869 such frames);
(d) the same for hands still in each other (`#flatTwoHanded`, 17 of 66 frames); (e) a frame whose elbow is raised in
E28's sense (less than 15 cm below the shoulder, more than 12 cm out) takes the flat orientation if that keeps the
elbow down without a worse wrist. E28's `elbowRaise` cost is unchanged.

**V3** (`node tools/backtranslate.mjs --phases 3`, 199 sentences). The team's new `avatar.vrm` (thinner meshes,
commit 1a20edd) arrived during this work; the first and last rows are both on the new file, the pre-E37 code re-run
from a detached worktree at that commit (the file alone moves V3 by 0.001: 0.537 → 0.536). Tuning rows are before
guards (b)-(e); "depth 2.17" alone ran on the old file.

| V3 | sign F1 | WER | AzSLD test F1 | set C F1 | two-handed R | one-handed R | first / later R |
|---|---|---|---|---|---|---|---|
| before E37 (new file) | 0.536 | 75.1 % | 0.654 | 0.493 | 0.522 | 0.712 | 0.765 / 0.544 |
| depth 2.17 | 0.616 | 66.3 % | 0.722 | 0.579 | 0.667 | 0.762 | 0.850 / 0.657 |
| depth 2.6 | 0.601 | 69.2 % | | | 0.634 | 0.762 | 0.861 / 0.627 |
| depth 1.8 + knuckles | 0.626 | 67.1 % | | | 0.685 | 0.781 | 0.845 / 0.684 |
| depth 2.17 + knuckles | 0.632 | 65.3 % | 0.724 | 0.599 | 0.688 | 0.785 | 0.850 / 0.686 |
| **E37 (2.17 + knuckles + guards), new default** | **0.624** | **66.5 %** | **0.717** | **0.591** | **0.670** | **0.778** | **0.840 / 0.671** |
| signer's clips, same camera | 0.676 | 66.4 % | 0.720 | 0.660 | 0.808 | 0.871 | 0.877 / 0.819 |

E37 against before: F1 +0.087 [+0.059, +0.112], WER −8.5 [−13.1, −4.0] points (85 sentences better, 44 worse); exact
sentences 5 → 12 %. Depth alone +0.079 [+0.041, +0.101]; knuckles on top +0.016 [−0.003, +0.037]; 1.8 and 2.6 are not
better than the measured 1/0.46. The guards cost −0.006 [−0.012, +0.001] (with only (a) and a flat candidate in
`#fixBody`'s turns: 0.630). Two-handed signs whose second hand is up for only part of the sign: recall 0.446 → 0.620
(clips 0.868); the rest 0.551 → 0.686 (0.785). The signs E34 named: OLACAQ 2 → 16 of 16, LAZIM 0 → 12 of 12, SƏN 0 → 8
of 10, PUL 2 → 5 of 7, İSTƏMƏK 0 → 3 of 15, NƏ VAXT 0 → 3 of 7 (read as NƏ ZAMAN), KART 0 → 2 of 9; ALMAQ (0 of 6),
BAKI (0 of 2: the chin is higher on the avatar's head, reads as YEMƏK), BURADA, SİZ unchanged; BİZ 4 → 2 of 7. Letters
are not touched (letters F1 0.499 → 0.490: the words around them change). Sentence-frame checks: hand in body 2.7 →
2.0 % of raised frames, hands in each other 0.2 → 0.2 %, right elbow raised 0.5 → 0.5 %.

**Hand checks** (new file, the same two code states; `measure_hands.mjs --words` on E34's 529 words,
`measure_elbows.mjs --n 300`):

| | before E37 | E37 |
|---|---|---|
| hands in each other > 5 mm (words) / deeper than the signer's own | 20 / 4 | 24 / 5 |
| … > 1 cm / during playback | 16 / 30 | 15 / 28 |
| hand in body (words) / mean depth | 255 / 0.85 cm | **224 / 0.66 cm** |
| arm in body (words > 5 mm): 0.5-2 / 2-3 / > 3 cm | 247 / 77 / 34 | 295 / 58 / 27 |
| arm in body: mean depth / max | 1.17 / 4.8 cm | 1.14 / 4.5 cm |
| wrist > 5° past its limit / past the hard ceiling (words) / max | 413 / 91 / 37.7° | **366 / 48** / 35.9° |
| placement p90 / reach p90 | 4.2 / 2.9 cm | 4.0 / 2.5 cm |
| out of frame (words) | 86 | 80 |
| right elbow raised (frames) / words with ≥ 3 raised frames | 4.2 % / 9.4 % | 4.2 % / 8.4 % |
| left elbow raised (frames) / words with ≥ 3 raised frames | 2.5 % / 4.5 % | 2.6 % / 4.9 % |

Most checks get better, wrists clearly (a hand pointed at the body no longer needs the wrist bent past its limit).
Not level: three new words with hands in each other beyond the signer's own (SÜMÜK, SÜRÜ, SƏHRA: the thumb bases touch;
ARXİV and BİBLİYA no longer do), more words where the forearm touches the body by 0.5-2 cm (the deep ones are fewer),
and the left elbow a little more often raised (+5 frames, +1 word). Contact sheets (`avatar_sheet.mjs --words ...
--set '{"wordDepth":1,"wordKnuckles":false}'` against the default): İSTƏMƏK's claw at the chest, SƏN pointing forward.

**What is left.** The swap on the fixed avatar (depth + knuckles, new file): avatar 0.724, clips 0.837; the clip's world
landmarks alone 0.828, the clip's image shape alone 0.704, its detection pattern 0.715. The rest of the gap is in the
metric hand shape the model reads (`hand_world`: the avatar's finger proportions and articulation, ~10° of
orientation), not placement, detection or the image. The translator plays sentences with the new defaults, the avatar
ends at rest, no console errors; 14 `verify_*` scripts and `ci_gates.mjs` pass (gates unchanged).

    node tools/v3_swap.mjs [--mixes avatar,source,shape,place,pose,left,right,detect,world,image] [--avatar '{...}'] --out x.json
    node tools/v3_swap.mjs --text "Mən yaxşıyam, sən necəsən?" --frames --out x.json     # frames of one sentence
    node tools/hand_orient.mjs --words isteyirem,sen [--avatar '{"wordDepth":1,"wordKnuckles":false}']
    node tools/measure_hands.mjs --set '{"wordDepth":1,"wordKnuckles":false}'          # also measure_elbows, avatar_sheet

Local only: D:/chevir/eval/v3hands (reports, sheets), scripts D:/chevir/scripts/e37.

## E38 — New people: where the new person loses, and models that hold up on them (R1, V4)

The weakest number in `docs/ROADMAP.md` §1: on JestDili.az's 246 held-out sentences (a new person and camera) the
sentence model scores F1 0.703 against ~0.90 on AzSLD's test people, and the word model's top-1 on JestDili.az's clips
of AzSLD words is 0.426 against 0.85. Diagnosis first, then one change at a time on E29's fair protocols.

### Diagnosis

**Landmark statistics per recording** (`D:/chevir/scripts/e38/diag_stats.py`, outside git; every measure in shoulder
widths of square space, speeds per second): AzSLD's 10,104 frontal sentence recordings (39 signer IDs), its 8,538
Words_200 clips, JestDili.az's 500 sentences and 2,764 word clips, 3,997 Slovo clips. Per AzSLD signer the median over
their recordings; the new person's median and its rank among the 39 AzSLD signers:

| sentences | AzSLD signers min / median / max | AzSLD test people | JestDili.az | rank |
|---|---|---|---|---|
| frame rate (fps) | 30 / 30 / 30 | 30 | **50** | above all |
| wrist speed, median (sw/s) | 0.15 / 0.61 / 1.14 | 0.53 | **1.01** | 36 / 39 |
| wrist speed, 90th percentile (sw/s) | 1.56 / 2.18 / 2.86 | 2.08 | **3.68** | above all |
| signing time per sentence (s, hands up) | 2.0 / 4.8 / 10.3 | 5.1 | 2.7 | 1 / 39 |
| a hand detected (share of frames) | 0.40 / 0.75 / 1.00 | 0.99 | 0.80 | 20 / 39 |
| both hands detected | 0.17 / 0.42 / 0.97 | 0.65 | 0.36 | 17 / 39 |
| face detected | 0.96 / 1.00 / 1.00 | 1.00 | 0.98 | 1 / 39 |
| shoulder width (of frame height) | 0.27 / 0.31 / 0.36 | 0.31 | 0.33 | 32 / 39 |
| shoulder centre x / y (of frame) | 0.43–0.56 / 0.49–0.61 | 0.50 / 0.54 | 0.52 / 0.57 | 25, 28 / 39 |
| nose above the shoulder line | 0.37 / 0.52 / 0.69 | 0.53 | 0.57 | 33 / 39 |
| shoulder tilt (°) / body yaw (°) | −1.7…3.6 / −4.8…1.9 | 0.6 / −2.8 | −0.9 / −1.2 | 5, 33 / 39 |
| hips inside the frame | 0.00 / 0.98 / 1.00 | 1.00 | **0.04** | 2 / 39 |
| hand size (wrist to middle knuckle, image) | 0.18 / 0.23 / 0.27 | 0.21 | 0.23 | 20 / 39 |
| wrist depth before the shoulders (m, pose world) | −0.30 / −0.27 / −0.14 | −0.25 | −0.29 | 3 / 39 |
| signing space width (\|x\| of the hands, 90th pct.) | 0.31 / 0.42 / 0.62 | 0.41 | 0.52 | 33 / 39 |
| right hand's share of hand movement | 0.41 / 0.63 / 0.87 | 0.61 | 0.68 | 29 / 39 |

The person is inside AzSLD's range of signers in everything about the body and the camera (size and place in the
frame, tilt, yaw, hand size, depth, handedness, detection rates) except three: **the frame rate** (50 fps, every
sentence), **speed** (the fastest signer: 90th-percentile wrist speed 1.3 times AzSLD's fastest, 1.7 times its median;
a sentence's signing lasts 2.7 s against a median 4.8 s, with shorter sentences too) and **the framing** (standing, hips and hands at rest
outside the frame). The word clips (JestDili.az's dictionary) differ from AzSLD's Words_200 clips in their cut: 2.9 s
per clip against 0.67 s, hands detected in 62 % of frames against 100 %, the hands rise from outside the frame and
drop back (activity span 1.8 s against 0.67 s).

**The frame rate was a measuring error.** JestDili.az's sentences (and 603 of the 2,765 word clips) are 50 fps;
`ml/eval_jestdili.py` and the CTC training (`continuous.load_weak`, E27) gave them to the model frame by frame as if
they were 30 fps, so the person was seen in slow motion (1.7 times). The browser never does that: its `Resampler`
(continuous.js) fills every camera onto the 30 fps grid by frame time. `continuous.refill` is that Resampler in Python;
`eval_jestdili.py` now refills by default (`--native-fps` gives the numbers of E26 to E37), `load_weak(fps=)` and notebook
06 `JESTDILI_FPS` do it for training. The 246 held-out sentences, same models, same decoding:

| | as stored (50 fps as 30) | as the browser gives it (30 fps) |
|---|---|---|
| `seq_splice_local` (E27, v5 protocol, no JestDili.az): P / R / F1, WER | 0.562 / 0.677 / 0.614, 68.7 % | 0.636 / 0.670 / **0.652**, **60.6 %** |
| `e29_v5_slovo` (E29, CTC on the other 254 sentences at 50 fps) | 0.640 / 0.730 / 0.682, 59.8 % | 0.695 / 0.670 / 0.682, 59.0 % |

At 50 fps the decoder's minimum lengths (in frames) let short transitions through as signs: at 30 fps precision rises
and the model that never saw the person gains 0.038 F1. The CTC model learned the person in slow motion: level.
The word clips barely change (the whole clip is resampled to 64 frames anyway): top-1 0.412 → 0.409 (`w_r4_v10`).

**The sentence gap is mostly new sentences and the scoring, not the person.** The ~0.90 is AzSLD's test recordings
scored against their glosses, and 89 % of them are sentences whose text the model trained on (by other signers).
JestDili.az is scored against the text by morph.js stem, every sentence new to the model. AzSLD's test recordings
scored exactly like JestDili.az (`tools/score_jestdili.mjs` on their Azerbaijani text, the run's own test detections,
`D:/chevir/scripts/e38/azsld_textscore.py`):

| sign F1 (text stems, order ignored) | AzSLD test people, seen sentences (1,319) | AzSLD test people, unseen sentences (165) | JestDili.az held out (246), 30 fps |
|---|---|---|---|
| `seq_splice_local` (no JestDili.az) | 0.791 (WER 32.5 %) | **0.606** (WER 58.4 %) | **0.652** (WER 60.6 %) |
| `e29_v5_slovo` (CTC on 254 JestDili.az sentences) | 0.789 (33.4 %) | 0.623 (57.1 %) | 0.682 (59.0 %) |

On new sentences, measured the same way, the new person is level with AzSLD's own test people (a little above: the
person's sentences are shorter, 3.7 signs against 4.5). The 0.90 → 0.70 "new person" gap is the unseen-sentence
problem of R1 (0.79 → 0.61 for AzSLD's own people) plus the scoring. Within the person's sentences, speed costs
recall: the slowest third of sentences (median wrist speed 0.66 sw/s) 0.74, the fastest third (1.48) 0.63
(`e29_v5_slovo`; the base model 0.72 → 0.64). Per sign (`persign_sent.py`), signs AzSLD's test people find in ≥ 95 % of
their occurrences are found in 71 % of the person's (315 occurrences); misses that repeat: GÜN 0/10, ETMƏLİDİR 2/14,
SƏN 19/45 (AzSLD 0.59 too), GETMƏK 5/12, the digits 1 and 2 (7/19), İNDİ 3/8, İL 1/4.

**Words: the clip and the signs.** On the 340 clips of AzSLD words (`w_r4_v10`, E28: run 10a's recipe, train
signers, 858 labels) top-1 is 0.412. Per sign, against the same model's recall on AzSLD's test signers
(`perclass_words.py`): signs AzSLD's test people get right ≥ 95 % of the time (176 clips) are right for the person in
45 %; signs at 0.8–0.95 in 55 %; below 0.5 in 29 %. Test-time changes to the person's clips (`eval_words.py`), top-1 / top-5:

| JestDili.az, 340 clips of AzSLD words | `w_r4_v10` | installed `final_all_words_r4` |
|---|---|---|
| whole clip (eval_jestdili.py) | 0.412 / 0.588 | 0.426 / 0.603 |
| 50 fps clips at 30 fps | 0.409 / 0.588 | |
| only the word-mode segmenter's activity span | 0.432 / 0.624 | 0.450 / 0.626 |
| the segmenter's most confident window (the app's word mode) | 0.450 / 0.603 | 0.471 / 0.644 |
| span, mirrored / mirrored + plain averaged | 0.418 / 0.621, 0.421 / 0.624 | |
| span, hips moved to where AzSLD's seated signers have them | 0.432 / 0.621 | |
| span, hands 15 % smaller / bigger about the wrist | 0.438 / 0.629, 0.421 / 0.621 | |
| span, 1.3 / 1.6 times slower, 1.3 times faster | 0.421 / 0.618, 0.406 / 0.624, 0.424 / 0.629 | |

Body geometry, handedness, hand size and speed move top-1 by at most 1.5 points: the word model is not sensitive to
them. Same-sign merges (sign_merge.json: MASA/STOL-like pairs, forms of one verb) would add ~2 points to each line. Per
clip, nothing about the body or camera separates right from wrong clips (thirds by speed, hand size, position, tilt,
yaw, framing: within ±0.05), but longer clips do: activity span 1.37 s → top-1 0.50, 2.04 s → 0.35.

The same signs in the person's sentences: of 124 vocabulary words with a dictionary clip and occurrences in the held-out
sentences, those whose clip the word model gets wrong are still found in the sentences in 70 % of 184 occurrences
(`seq_splice_local`; 77 % for those it gets right): VAR 23/24, BACI 5/5, RUSİYA 4/4, DOST 6/7, DİL 6/7 have wrong
clips. The person's signs are recognizable in their sentences, so part of the problem is the dictionary clip. Its
sign is signed on its own: the
activity core (hands above the rest line) lasts a median 40 frames at 30 fps, while the same signs in the person's
sentences are detected over 18 frames and AzSLD's annotated signs last 21 (Words_200 clips: 20). Hands rising from rest
and dropping back fill the rest. The model never saw that: AzSLD's training signs are cut from sentences with 8 frames
of the neighbouring signs, and Words_200 clips are cut to the sign. A check on AzSLD's own test people
(`test_entry.py`): their 1,290 Words_200 test clips with hands rising from rest before the sign and dropping after it
(`features.entry_exit`, below): top-1 0.847 → **0.770**; with longer rest and slower rise (15–30 still frames, 10–20
moving) → **0.664**. So part of the word gap (0.85 → 0.41) may be the way a single word is signed and cut, which is
also how a user signs in the app's word mode (tested below: 2–3 points of it).

**Not the cause**: the face (neither model reads it: `NO_FACE` groups, face_drop 1.0), detection rates, hand size,
depth, handedness, camera height and angle. A signer-adversarial loss or per-person normalization addresses differences
between people's bodies and styles; the numbers above give it little to work on (the person is level with AzSLD's test
people on new sentences, and the word model ignores body geometry), so it was not tried.

### Runs (one change at a time; JestDili.az held out; scored at the browser's 30 fps)

Code (defaults unchanged for every earlier recipe): `features.augment(speed=)` and train/continuous cfg `speed` (the
speed range, default (0.8, 1.25)); `features.entry_exit()` and word cfg `entry` (the share of training signs that get
hands rising from rest before them and dropping after them: 5–14 moving frames after 0–10 still ones, straight down to
1.4–2.0 shoulder widths under the shoulders, the pose wrist with it and the elbow half as far, undetected below
1.1–1.5); `continuous.refill`, `load_weak(fps=)`, notebook 06 `JESTDILI_FPS`.

**Words, run 10a's protocol** (`w_r4_v10` of E28: train signers, Slovo map v2 and the 101 checked new classes, 858
labels, seed 1). `e38_w1_entry`: the same with `entry=0.5` (75 minutes, best epoch 55).

| | AzSLD test words top-1 / macro-F1 | signs top-1 / macro-F1 | side macro-F1 | open acc | JestDili.az old words (340): whole clip | span | app's window | new words (103): whole |
|---|---|---|---|---|---|---|---|---|
| `w_r4_v10` | **0.847** / 0.851 | 0.848 / 0.815 | **0.758** | 0.845 | 0.412 / 0.588 | 0.432 / 0.624 | 0.450 / 0.603 | 0.583 / 0.845 |
| + rise and drop (`entry=0.5`) | 0.843 / **0.867** | 0.848 / 0.816 | 0.748 | 0.846 | **0.438 / 0.629** | 0.435 / 0.624 | 0.462 / 0.606 | 0.592 / 0.854 |

On the person's whole clips top-1 +0.026 (95 % interval [−0.012, +0.065]; right only with it on 26 clips, only without
on 17, p = 0.22), top-5 +0.041 ([+0.003, +0.079]; 28 / 14, p = 0.044). On the activity span and the app's window it is
level: the gain is what cropping the clip already gave. AzSLD's test people: level (words macro-F1 +0.015, top-1
−0.004, side −0.010). The rise and drop no longer cost AzSLD's test clips anything: 0.843 → 0.832, longer 0.829 (the
baseline 0.847 → 0.770 / 0.664). So the clip's rise and drop explain about 2–3 points of the person's word gap; the rest
is in the signs themselves. The sentence model (`seq_splice_local`, never saw JestDili.az) on the same 111 signs: found
in the person's sentences in 71 % of 347 occurrences, in the person's dictionary clips in 58 % (weighted the same way):
the isolated dictionary form is harder than the person's signing in sentences for both models, by about 13 points.

**Sentences, E29's v5 protocol** (`e29_v5_slovo` = `seq_splice_ctc` + Slovo: train signers, held-out sentences out,
epoch and decoding chosen on val unseen learnable, CTC on the other 254 JestDili.az sentences, seed 1):

| | val unseen learnable | test F1 | test unseen | test unseen learnable | test letters | test side | decoding chosen on val | JestDili.az held out F1 / WER |
|---|---|---|---|---|---|---|---|---|
| `e29_v5_slovo` (CTC on 50 fps as 30) | 0.836 | 0.895 | 0.656 | 0.806 | 0.854 | 0.838 | smooth 5, min_len 10 | 0.682 / 59.0 % |
| S1: CTC on the sentences at 30 fps (`JESTDILI_FPS = 30`) | 0.841 | 0.894 | 0.653 | 0.807 | 0.837 | 0.852 | smooth 1, min_len 10, gap 4 | **0.438** / 82.3 % |
| S2: S1 + speed 0.8–1.8 | **0.846** | **0.902** | **0.669** | **0.822** | **0.858** | **0.862** | smooth 5, min_p 0.4, min_len 4 | 0.692 / 60.8 % |
| S3: speed 0.8–1.8 alone (CTC as stored) | 0.830 | 0.885 | 0.649 | 0.789 | 0.846 | 0.829 | smooth 1, min_p 0.4, min_len 10 | 0.666 / 63.2 % |

S1 breaks on the person: recall 0.317, 1.4 signs per sentence. The CTC loss lets the model answer the person's
sentences with short peaks (median run of the same label 4 frames, 73 % of frames blank, against 12 frames and 44 % for
`e29_v5_slovo`), which the decoder's minimum length (10 frames) throws away; under every other run's decoding it stays
below 0.64. At 50 fps the same CTC had 1.7 times as many frames per sign and the peaks were wide enough. So the CTC
sentences stay as stored; only the measuring changes. S2 (the same CTC with the wider speed range) is level on the
person (+0.010, 95 % interval [−0.010, +0.029], 77 sentences better, 68 worse; runs median 8 frames) and better on
every AzSLD number (scored as text like the person, AzSLD's unseen test sentences 0.623 → 0.628). S3, the speed range
alone with the CTC as stored, is behind on AzSLD (test −0.010, unseen learnable −0.017, side −0.009; best epoch 32) and
on the person (−0.016, [−0.040, +0.007], 77 / 80; with S2's decoding 0.704). The wider speed range helps only together
with the 30 fps CTC (they fit: both show the model faster signing); each alone loses. One seed each: S2 is the
candidate, to be checked on the installed recipe.

The decoder's minimum length is in frames chosen on AzSLD's people; the fast person would gain from a shorter one
(the installed recipe with half of JestDili.az held out, `final_all_ctc_slovo`, at 30 fps: min_len 10 / 8 / 6 / 4 →
F1 0.707 / 0.715 / 0.718 / 0.716, WER 55.2 / 54.2 / 54.1 / 55.2 %). Chosen on the test person, so information only.

### Install decisions

**Word model: installed** (`final_all_words_entry`: the installed recipe `final_all_words_r4` of E28, all AzSLD signers,
Slovo map v2 and the 101 new classes, saved at epoch 59, plus `entry=0.5`; 62 minutes). JestDili.az against the installed
model (clip by clip, sign test; 95 % bootstrap interval of the difference):

| JestDili.az, top-1 / top-5 | installed `final_all_words_r4` | `final_all_words_entry` | top-1: only old / only new, p | top-5: p |
|---|---|---|---|---|
| old words (340), whole clip | 0.426 / 0.603 | **0.453 / 0.641** | 17 / 26, 0.22 | 12 / 25, **0.047** |
| old words, activity span | 0.450 / 0.626 | 0.441 / 0.656 | 23 / 20, 0.76 | 10 / 20, 0.10 |
| old words, the app's word-mode window | 0.471 / 0.644 | 0.468 / 0.638 | 19 / 18, 1.0 | 21 / 19, 0.88 |
| new words (103), whole clip | 0.553 / 0.796 | **0.660** / 0.845 | 4 / 15, **0.019** | 7 / 12, 0.36 |

Level or better on every JestDili.az number; AzSLD level on the fair protocol (W1 above). The seen AzSLD test clips
(a check only) 0.903 → 0.886 top-1, macro-F1 0.954 → 0.951. Word-mode settings (`segment`), `sources` and a new `note`
kept in the manifest; `ml/make_manifest.py --install`; the previous model and its reference in
`D:/chevir/backup/word_model_before_e38`. All 14 `verify_*` scripts pass (`verify_recognizer`: the browser reproduces
the PyTorch logits), `ci_gates` and `ci_gates --tagger D:/chevir/e33/r2` pass.

**Sentence model: the installed recipe with S2's two changes, checked with half of JestDili.az held out first**
(`final_all_ctc_slovo_e38`: E29's `final_all_ctc_slovo`, all AzSLD signers, Slovo, CTC on the 254 other JestDili.az
sentences, saved at epoch 59, plus `JESTDILI_FPS = 30` and speed 0.8–1.8, with S2's decoding chosen on val: smooth 5,
min_p 0.4, min_len 4, gap 2; 68 minutes). The 246 held-out sentences at 30 fps, against the installed recipe's same
twin (`final_all_ctc_slovo`, its decoding smooth 3, min_p 0.3, min_len 10):

| JestDili.az held out (246) | precision | recall | F1 | sign → text WER | paired bootstrap of F1 |
|---|---|---|---|---|---|
| installed recipe, `decode()` | 0.692 | 0.723 | 0.707 | 55.2 % | |
| E38 recipe, `decode()` | 0.715 | 0.746 | **0.730** | **54.2 %** | [+0.004, +0.043], 72 better / 46 worse |
| installed recipe + sign LM (the browser, E32) | 0.725 | 0.714 | 0.720 | 55.3 % | |
| E38 recipe + sign LM | 0.751 | 0.722 | **0.736** | 54.8 % | [−0.002, +0.035], P(better) 0.965, 67 / 45 |
| E38 recipe with the installed decoding | 0.689 | 0.752 | 0.719 | 53.8 % | |

AzSLD's test recordings (seen by both, a check only): F1 0.969 against 0.971, side 0.966 against 0.965. Better on the
person with plain decoding, at least level with the browser's LM decoding, level on AzSLD: the recipe holds.

**Installed: `final_all_ctc500_slovo_e38`** (the same with all 500 JestDili.az sentences in the CTC loss,
`jestdili_sentence_glosses_r4_all.json`; 64 minutes). JestDili.az is training data now, so its held-out evidence is the
twin above. AzSLD test (seen by both, a check only): F1 0.969 against 0.969, side 0.966 against 0.968. Same 804 labels,
so `gloss_text.json`, `sign_lm.json` and the form model's folds stay as they are; `sentences.json` comes out identical.
The manifest carries the new decoding (smooth 5, min_p 0.4, min_len 4, gap 2; the sign LM's settings in `sign_lm.json`
are unchanged), a `note` and Slovo's licence in `sources`. `ml/install_continuous.py --install`; the previous model and
its reference in `D:/chevir/backup/cont_model_before_e38`. All 14 `verify_*` scripts (`verify_cont_model`: the browser
reproduces PyTorch; `verify_continuous`), `ci_gates` and `ci_gates --tagger D:/chevir/e33/r2` pass.

The live page with the new decoding (`tools/sim_danis.mjs --lm`, new `--model <dir>` to replay another model; the 500
JestDili.az sentences, now exported at 30 fps: `ml/export_stream_clips.py` refills like the browser, `--native-fps` as
before; both models trained on these sentences, so this checks the live behaviour, not accuracy). The browser's rule,
old → new model: wrong grey words 3.3 → 4.0 a minute, final words shown grey first 1,642 → 1,579 (of 1,664 → 1,597 final
words), grey from the sign's start median 19 → 18 frames, white after its end 30 → 31, sentences split by the 60-frame
pause 0.2 % both. Level, a few more short grey guesses. (E28's and E35's replays read these sentences at 50 fps as
30: their frame counts for JestDili.az are 1.7 times real time; at 30 fps the 24-frame pause splits 10 % of the
sentences, not 21 %.)

### What changed for the new person, and what is left

| JestDili.az (new person and camera) | before E38 (as measured) | before E38, at the browser's 30 fps | after E38 |
|---|---|---|---|
| word model, old words top-1 / top-5 (340 clips, whole clip) | 0.426 / 0.603 | 0.426 / 0.603 | **0.453 / 0.641** |
| word model, new words (103) | 0.553 / 0.796 | 0.553 / 0.796 | **0.660 / 0.845** |
| sentence model, held-out twin of the installed recipe, sign LM: F1 / WER | 0.703 / 57.5 % | 0.720 / 55.3 % | **0.736 / 54.8 %** |
| AzSLD unseen test sentences, v5 protocol: F1 all / known words (R1) | 0.656 / 0.806 | | **0.669 / 0.822** (S2) |

- The sentence "gap" was mostly not the person: a frame-rate error in the measuring (fixed), and new sentences scored
  against their text, where AzSLD's own test people score lower than the person (0.61 against 0.65). R1 (unseen
  sentences) is the real limit for both, and session 11's pretraining is the next attempt at it.
- Speed is the person's one real difference; the wider speed range helps only with the 30 fps CTC. The decoder's
  minimum length (frames) is tuned to AzSLD's speed; a speed-aware decoder is a lead.
- Words: the rise and drop of a word signed on its own explain 2–3 points, now trained in; the rest of the gap sits in
  the signs themselves (the person's dictionary forms; signs AzSLD's test people get ≥ 95 % of the time are right for
  the person in 45 %). More people signing the same AzSL signs (recordings, set C, roadmap decision 1) is what would close it;
  the person's own clips as training data (E27) and Slovo's mapped signs (E27, E28) are already tried or in.
- Not tried, on these numbers: a signer-adversarial loss, per-person normalization (the body and camera measures are
  inside AzSLD's range, and the word model ignores them), more Slovo classes (they need the native review first).

Scripts and per-run outputs outside git: `D:/chevir/scripts/e38` (diag_stats, eval_words, eval_sent, redecode,
persent.mjs, cmp_words, azsld_textscore, test_entry, the queue), `D:/chevir/eval/e38`, runs `D:/chevir/runs/e38_*`.
Commands:

    # words, run 10a's protocol; the installed final adds TRAIN_ON_VAL = TRAIN_ON_ALL = True and save_epoch=59
    python ml/run_local.py 04 --input D:/chevir/kaggle --out D:/chevir/runs/e38_w1_entry --workers 4 \
      --set "EXCLUDE_HELDOUT = False" --set "SLOVO = 'slovo_azsld.csv'" --set "SLOVO_NEW = 'slovo_new.csv'" \
      --set "SLOVO_NEW_MAX_RANK = 10" --set "RUNS = {'w1_entry': dict(BASE, seed=1, side=True, face_drop=1.0, entry=0.5)}"
    # sentences, v5 protocol (S2); the installed final: TRAIN_ON_VAL = TRAIN_ON_ALL = True, EXCLUDE_HELDOUT = False,
    # jestdili_sentence_glosses_r4_all.json, save_epoch=59, decode=dict(smooth=5, min_p=0.4, min_len=4, gap=2, min_len_short=6)
    python ml/run_local.py 06 --input D:/chevir/kaggle --out D:/chevir/runs/e38_s2_speed --workers 4 \
      --set "EXCLUDE_HELDOUT = True" --set "TRAIN_ON_VAL = False" --set "JESTDILI_CTC = 'jestdili_sentence_glosses_r4.json'" \
      --set "JESTDILI_FPS = 30.0" --set "SLOVO = 'slovo_azsld.csv'" --set "SLOVO_NEW = 'slovo_new.csv'" --set "SLOVO_NEW_MAX_RANK = 10" \
      --set "RUNS = {'s2_speed': dict(BASE, splice=0.5, weak=0.3, weak_batch=4, weak_every=4, select='f1_unseen_learnable', speed=(0.8, 1.8))}"
    python ml/eval_jestdili.py --landmarks D:/chevir/landmarks --out D:/chevir/eval/<name> --word "" --cont <best.pt> \
      --sentences D:/chevir/kaggle/jestdili_ctc_r4/jestdili_sentence_glosses_r4.json     # 30 fps by default now

## E39 — Self-supervised pretraining of the landmark encoder on all our landmarks (R2)

Roadmap R2: the encoder learns from every landmark sequence without labels, then the word and sentence models start
from it. E27's supervised start (the word model's network trained on Slovo's 1,000 signs) was ahead early and level at
the end; this is the unlabelled version, on more data, compared with session 10's recipes (E38, both installed) on the
same protocols and seed. Logos (D1) was refused, so it is not in the corpus.

### Setup

Code (new, defaults of every earlier recipe unchanged): `ml/azsl/pretrain.py` (corpus, windows, the two tasks, the
training loop) and `ml/pretrain_ssl.py` (`corpus` / `train`). The encoder is `train.Net` without its head (stem, 3 conv
+ 1 transformer block twice, final norm; 1.61 M parameters), on the models' own input (`NO_FACE`: hands, hand shape,
hand velocity, flags, pose; 400 features). Its checkpoint (`best.pt`, `vocab` empty) loads through the existing
`cfg['init']` of `train.fit` and `continuous.fit` (every layer of the same shape, 114 of 116 tensors; no head rows);
notebook 06 finds it through `INIT_RUN` = the run folder's full path.

**Corpus `fair`** (`pretrain_ssl.py corpus --set fair`, 52 s, memory-mapped float16, 2.3 GB): nothing any evaluation
uses. AzSLD's train and val signers without the 49 held-out sentences' recordings: 7,737 frontal and 7,185 side-camera
sentence recordings, 6,422 Words_200 clips; Slovo's 20,354 clips (194 people; 46 shorter than 8 frames dropped). 41,698
sequences, 4.33 M frames (sentences 73 %, Slovo 23 %). No JestDili.az and no AzSLD test signer, so the new-person and
unseen-sentence numbers stay clean. (Corpus `all` adds them, for a shipped model; not built, see the decision.)

**Windows**: 24–128 frames of a sequence drawn with weight ∝ its length clipped to 32–256 frames, augmented exactly like
the supervised windows (`features.augment`: crop jitter, speed 0.7–1.8, frame drop, mirror, rotation / scale / shear,
hand dropout), face dropped. 2 % of the sequences (by an id hash) give a fixed loss curve.

**P1, masked frames**: spans of 4–16 frames until 60 % of a window is covered enter the encoder as one learned vector
after its input layer; a 2-layer head predicts their 400 features (standardized), a hand's columns only where that hand
is detected, flags and pose always. The velocity of the first visible frame after a span (which would give the span's
last position away) is zeroed in the input. 40 epochs × 48,000 windows of 128 (375 steps), AdamW 1e-3, cosine, dropout
0.1, the last epoch kept: 42 minutes (38 s an epoch alone; other sessions' CPU jobs ran alongside for a while). Val
masked loss (1.0 = predicting the mean) 0.600 after epoch 1, 0.458 after epoch 40.

**P2, masked + contrastive**: P1 plus a second view of each window (shifted by up to a quarter of its length, augmented
apart), the masked mean of the encoder output through a projector, NT-Xent (temperature 0.1) among the batch's 256
views, weight 0.5. 63 minutes. Val masked loss 0.468; the contrastive task is easy (val retrieval of the other view 0.99
after one epoch, 1.00 at the end).

**A linear probe** (`D:/chevir/scripts/e39/probe.py`: the frozen encoder's mean-pooled output → logistic regression,
AzSLD's Words_200 clips of train signers (6,009) → val signers (1,254), 200 words):

| encoder | val top-1 | val macro-F1 |
|---|---|---|
| random initialization | 0.714 | 0.607 |
| P1 after 3 epochs | 0.705 | 0.607 |
| P1 (masked frames) | 0.726 | 0.647 |
| P2 (masked + contrastive) | **0.762** | **0.684** |

Both tasks learn something a linear classifier can use (P2 +0.08 macro-F1 over random), far below what the supervised
model reaches on the same clips (val Words_200 macro-F1 ~0.85).

### Fine-tuning (one change: the start; recipe, data, seed and epochs as E38)

**Words, run 10a's protocol + entry** (E38's `e38_w1_entry`: train signers, Slovo map v2 and the 101 new classes, 858
labels, `entry=0.5`, seed 1), plus `init=` the encoder:

| | best epoch | AzSLD test words top-1 / macro-F1 | signs top-1 / macro-F1 | side macro-F1 | open acc | JestDili.az old words (340): whole clip top-1 / top-5 | span | app's window | new words (103), whole |
|---|---|---|---|---|---|---|---|---|---|
| E38 W1 (random start) | 55 | 0.843 / **0.867** | 0.848 / 0.816 | 0.748 | 0.846 | 0.438 / 0.629 | 0.435 / 0.624 | **0.462** / 0.606 | 0.592 / 0.854 |
| from P1 (`e39_w1_p1`) | 60 | 0.847 / 0.841 | **0.852** / 0.816 | 0.754 | 0.849 | 0.441 / 0.609 | 0.426 / 0.612 | **0.462** / 0.606 | **0.650** / 0.845 |
| from P2 (`e39_w2_p2`) | 59 | 0.853 / 0.856 | 0.851 / 0.816 | **0.757** | **0.849** | 0.441 / **0.650** | **0.450 / 0.641** | 0.447 / 0.612 | 0.592 / 0.845 |
| from P2, pretrained layers at 0.3 × lr (`e39_w3_p2lr`) | 36 | **0.867** / 0.852 | 0.843 / 0.800 | 0.745 | 0.840 | 0.403 / 0.615 | 0.421 / 0.609 | 0.453 / **0.629** | 0.553 / **0.864** |

JestDili.az against E38 W1, clip by clip (sign test; 95 % bootstrap interval of the difference): P1 whole top-1 18 / 19
clips (p = 1.0), top-5 22 / 15 (p = 0.32), new words top-1 6 / 12 (p = 0.24, [−0.019, +0.136]); P2 whole top-1 19 / 20
(p = 1.0), top-5 14 / 21 (p = 0.31, [−0.012, +0.056]), span top-1 18 / 23 (p = 0.53), new words 10 / 10. Nothing is
outside chance. The val curves (`history.csv`) show E27's pattern again: from P1, val signs macro-F1 +0.02 to +0.05 and
open accuracy +0.01 to +0.03 in epochs 2–13, the gap gone by epoch 20 (0.754 against 0.755), at epoch 60 0.831 against
0.818. With the pretrained layers at 0.3 times the learning rate (new `train` / `continuous` cfg `body_lr`, default 1.0;
the head at the full rate) the model learns faster (val signs macro-F1 0.757 at epoch 10 against 0.718), peaks at epoch 36
level with E38 on val (open accuracy 0.851 against 0.853) and is behind on the test signs (macro-F1 0.800) and on the
person (whole-clip top-1 −0.035, 24 / 12 clips, p = 0.065): the slower start keeps too much of the unlabelled encoder.
Rare words do not gain either (`rare.py`, test signs by the word's train-sign count): 1–30 signs (527 words)
macro-F1 0.837 / 0.838 / 0.836, 31–100 0.897 / 0.902 / 0.901, more than 100 0.841 / 0.836 / 0.837 (E38 / P1 / P2).

**Sentences, E29's v5 protocol, E38's S2 recipe** (`e38_s2_speed`: train signers, held-out sentences out, Slovo, CTC on
JestDili.az's other 254 sentences at 30 fps, speed 0.8–1.8 for the CTC recordings, epoch and decoding chosen on val
unseen learnable), plus `INIT_RUN` = the encoder:

| | best epoch | val unseen learnable | test F1 | test unseen | test unseen learnable | letters | side | decoding chosen on val | JestDili.az held out (246) F1 / WER |
|---|---|---|---|---|---|---|---|---|---|
| E38 S2 (random start) | 48 | 0.846 | **0.902** | **0.669** | **0.822** | **0.858** | 0.862 | smooth 5, min_p 0.4, min_len 4, gap 2 | **0.692** / 60.8 % |
| from P1 (`e39_s1_p1`) | 48 | **0.847** | 0.898 | 0.648 | 0.802 | 0.847 | **0.863** | smooth 5, min_p 0.3, min_len 10, gap 4 | 0.579 / 71.7 % |
| from P2 (`e39_s2_p2`) | 58 | 0.846 | **0.902** | 0.664 | 0.816 | 0.852 | 0.861 | smooth 3, min_p 0.4, min_len 8, gap 4 | 0.669 / 65.3 % |

From P1 the person loses 0.113 (95 % interval [−0.141, −0.085], 48 sentences better, 139 worse): recall 0.493, 2.2 signs
per sentence. That is the decoding: on val the top decodings lie within 0.003 F1 of each other, and this run's pick
(minimum length 10 frames) drops the fast person's short signs, as in E38's S1. With S2's decoding (information only:
chosen on the other run's val) the same model gives 0.706 / 58.2 % (P 0.724, R 0.688; [−0.007, +0.035], 83 / 71), with
min_p 0.3, min_len 6, gap 4 0.684. The model's frames are not worse for the person; the val-chosen decoder is fragile.
From P2 the same happens, smaller: its val pick (min_len 8) gives the person 0.669 ([−0.046, −0.001], 70 / 92).

**The same three sentence models with one decoding** (an evaluation-only notebook 06 run, `ckpt=` each model,
`fixed_decode` = E38 S2's choice, which the browser ships: smooth 5, min_p 0.4, min_len 4, gap 2). AzSLD's test as in
the protocol, and AzSLD's test people scored as text like JestDili.az (`D:/chevir/scripts/e38/azsld_textscore.py` on
each run's test detections, `tools/compare_jestdili.mjs` for the paired bootstrap against E38 S2):

| one decoding (S2's) | test F1 | test unseen | unseen learnable | letters | side | AzSLD unseen as text (165) | AzSLD seen as text (1,319) | JestDili.az held out (246) |
|---|---|---|---|---|---|---|---|---|
| E38 S2 | **0.902** | **0.669** | **0.822** | **0.858** | **0.862** | 0.628 | 0.791 | 0.692 / 60.8 % |
| from P1 | 0.896 | 0.643 | 0.789 | 0.843 | 0.859 | 0.612 [−0.036, +0.003] | 0.790 [−0.006, +0.002] | 0.706 / 58.2 % [−0.007, +0.035] |
| from P2 | 0.901 | 0.665 | 0.813 | 0.848 | 0.860 | **0.633** [−0.017, +0.025] | **0.794** [−0.002, +0.006] | **0.723 / 56.9 %** [+0.010, +0.053], 88 / 61 |

(E38 S2's own row reproduces its protocol numbers exactly.) With the decoding held fixed, P1's start is behind on AzSLD's
unseen sentences (−0.026 by gloss) and P2's start is level on AzSLD (−0.004 by gloss, +0.005 as text, both inside
chance) and better on the new person: +0.031, the only interval of the session that excludes zero. That is the shared
rules' case for an install test, so the installed recipe was checked with half of JestDili.az held out.

**The installed recipe's twin from P2** (`e39_sf_hold_p2`, `final_all_ctc_slovo_e39`: E38's `final_all_ctc_slovo_e38`,
all AzSLD signers, Slovo, CTC on the other 254 JestDili.az sentences at 30 fps, speed 0.8–1.8, saved at epoch 59, the
installed decoding; plus `INIT_RUN` = P2; 62 minutes). The 246 held-out sentences at 30 fps, against E38's twin:

| JestDili.az held out (246) | precision | recall | F1 | sign → text WER | paired bootstrap of F1 |
|---|---|---|---|---|---|
| E38 twin, `decode()` | 0.715 | 0.746 | **0.730** | **54.2 %** | |
| P2 twin, `decode()` | 0.693 | 0.736 | 0.714 | 56.7 % | [−0.034, +0.001], P(better) 0.03, 53 better / 66 worse |
| E38 twin + sign LM (the browser) | 0.751 | 0.722 | **0.736** | **54.8 %** | |
| P2 twin + sign LM | 0.746 | 0.710 | 0.728 | 57.0 % | [−0.025, +0.008], P(better) 0.15, 46 / 59 |

AzSLD's test recordings (seen by both, a check only): F1 0.966 against 0.969, side 0.964 against 0.966. With all of
AzSLD's signers and the person's other sentences in training, the pretrained start no longer helps the person: the v5
gain does not carry over to the recipe that ships.

### Decision

**Nothing installed.** Against the targets: words macro-F1 on AzSLD's test −0.026 (P1), −0.011 (P2), −0.015 (P2 with the
slower body), target +0.03; unseen-sentence F1 −0.021 (P1) and −0.005 (P2) under the protocol, −0.004 with one
decoding, target +0.05; the person's drop is not smaller for words (old words top-1 0.438 → 0.441 / 0.441 / 0.403) and,
for sentences, smaller only in the v5 model at a fixed decoding (+0.031), not in the installed recipe's twin (−0.016
plain, −0.008 with the sign LM). The installed word model (`final_all_words_entry`) and sentence model
(`final_all_ctc500_slovo_e38`) stay; no backup or `verify_*` run was needed. Corpus `all` (with JestDili.az and AzSLD's
test signers) was not built: it could only be judged on the person it would contain, and the clean version already
gave nothing to ship.

What the runs say:
- Unlabelled pretraining on 4.3 M frames (Slovo's 194 people included) teaches the encoder features a linear probe can
  use (P2 +0.08 macro-F1 over random), and a pretrained start learns faster, but 71,000 labelled signs and 12,000
  labelled sentence recordings reach the same place from a random start within 20 epochs. Like E27's supervised start,
  initialization does not carry the extra people into the model; E27's Slovo clips as training data (mapped signs) did.
  Rare words (1–30 training signs) gain nothing either.
- The sentence numbers for the fast person move more with the decoding than with the start: the val grid is flat (its
  top four within 0.003) and a pick of minimum length 8–10 frames instead of 4 costs the person 0.02–0.11. E38's lead (a
  decoder whose minimum lengths follow the signer's speed, or decoding chosen with fast signing in val) is the bigger
  lever than any encoder change here.
- A side finding about E38's recipe: in `continuous.fit` the speed range `cfg['speed']` reaches only the CTC recordings
  (`WeakDataset`); the AzSLD and spliced training windows (`SeqDataset`) keep the default 0.8–1.25. E38's "speed
  0.8–1.8" runs (S2, S3, the installed model) widened the speed of the JestDili.az CTC sentences only. The installed
  model is what was measured, so nothing changes, but a wider speed range for AzSLD's own windows was never tried.

Not tried: JestDili.az in the pretraining corpus (it cannot be scored on the person afterwards), a low-label regime
(pretraining usually helps most when labels are few: e.g. the word model on a tenth of the signs), longer pretraining
or a bigger encoder (the browser's 1.7 M-parameter budget was kept), contrastive views from two different signers of
the same sentence.

Scripts and per-run outputs outside git: `D:/chevir/scripts/e39` (probe.py, rare.py, eval_w.sh, eval_s.sh, the queue
scripts, patch_body_lr.py), `D:/chevir/eval/e39`, runs `D:/chevir/runs/e39_*` (their `_train_bank` copies deleted),
corpus `D:/chevir/e39/corpus_fair`. Commands:

    # corpus and pretraining (P2 adds contrast=0.5)
    python ml/pretrain_ssl.py corpus --kaggle D:/chevir/kaggle --landmarks D:/chevir/landmarks --set fair --out D:/chevir/e39/corpus_fair
    python ml/pretrain_ssl.py train --corpus D:/chevir/e39/corpus_fair --out D:/chevir/runs/e39_p1 --workers 6 --cfg "dict(epochs=40)"
    # words: E38's W1 command with the encoder (W3 also body_lr=0.3)
    python ml/run_local.py 04 ... --set "RUNS = {'w2_p2': dict(BASE, seed=1, side=True, face_drop=1.0, entry=0.5, init='D:/chevir/runs/e39_p2/best.pt')}"
    # sentences: E38's S2 command plus the encoder (notebook 06 globs INIT_RUN/best.pt; a full path works)
    python ml/run_local.py 06 ... --set "INIT_RUN = 'D:/chevir/runs/e39_p2'" \
      --set "RUNS = {'s2_p2': dict(BASE, splice=0.5, weak=0.3, weak_batch=4, weak_every=4, select='f1_unseen_learnable', speed=(0.8, 1.8), init=True)}"
    # one decoding for saved models: an input folder with junctions to the Kaggle inputs and the run folders, then
    python ml/run_local.py 06 --input <that folder> ... --set "RUNS = {n + '_fix': dict(ckpt=n, fixed_decode=DEC) for n in (...)}"

## E40 — Questions from the face to the 0.80 target: a threshold that adapts to the person, the face with the signs (R3; small fits on the CPU)

E31 built the face channel and left it off: question detection ("a question sign among the recognized signs, or the
face's yes/no score ≥ 0.725") reached F1 0.769 on AzSLD's test people (target 0.80) and 0.52 on JestDili.az's held-out
sentences, where one fixed threshold did not fit the new person although the yes/no ranking transferred (AUC 0.92).
This tries E31's leads: a threshold that adapts to the person, head-pose dynamics, a sequence model, the question signs
combined with the face, JestDili.az sentences as weak labels (half held out).

**Protocol.** E31's frame cache, features (427 values per sentence, neutral face from the hands-down frames), labels
(AzSLD: "?" in the text; JestDili.az: the hand-checked list) and AzSLD's signer split. Signs on AzSLD's test people
from two recognizers trained without them: E31's `v5_ctc` (to compare with E31) and `e29_v5_slovo` with the shipped
sign-LM decoding (left to right, α 0.1, β 0.5, decoded here with today's `sign_lm.json`): the installed sentence
model's fair twin (E29, E32). On JestDili.az's 246 held-out sentences: `final_ctc_hold` (E31) and
`e29_final_ctc_slovo_hold_dec` (the installed recipe's twin). Tables give both, "E31's recognizer / installed twin".
E31 chose on the 7 val signers; here every variant scored about the same there (val F1 0.737-0.751), so choices were
made by 6-fold cross-validation over the 34 train + val signers (signer groups, out-of-fold scores, question signs from
the annotation) together with JestDili.az's other half (the 254 sentences the sentence model trained on; signs from
their glosses): the selection score is the mean of the two F1s. AzSLD's test people and JestDili.az's held-out half were
only measured. AzSLD's test set has 5 signers, but p037 has 1 recording and p038 21: p001 (746) and p002 (471) are 82 %
of it. A bug from E31: Python's `upper()` maps i to I, not İ, so lowercase annotation glosses (Kim, niyə, siz) missed
the question and pronoun lists; `ml/nonmanual.py` now uses Azerbaijani case (recognized labels were not affected).

**What was tried** (question F1, "a question sign or the decision below"; AzSLD test with E31's recognizer / the
installed twin, JestDili.az held-out the same):

| | selection score | AzSLD test | JestDili.az held-out |
|---|---|---|---|
| E31 (installed until now): face yes/no ≥ 0.725 | | 0.769 / 0.788 | 0.523 / 0.588 |
| E31's model, threshold on the logit minus the person's offset (online, k0 10) | | 0.804 / 0.828 | 0.568 / 0.625 |
| yes/no head trained on the 34 train + val signers, fixed threshold | 0.761 | 0.787 / 0.815 | 0.548 / 0.594 |
| + the person's offset (online, k0 10) | 0.759 | 0.811 / 0.836 | 0.561 / 0.622 |
| + a combiner with the signs (question word, SƏN / SİZ), fitted on AzSLD | 0.808 | 0.799 / 0.824 | 0.708 / 0.747 |
| + JestDili.az's other half in the combiner (**shipped**) | **0.823** | **0.803 / 0.828** | **0.660 / 0.712** |

- *The person's offset.* The yes/no logit minus the median of the person's own earlier sentences (those with the face
  seen), mixed with the population median m0 as if it were k0 sentences: offset = (k0·m0 + n·median) / (k0 + n). In the
  app the earlier sentences are the ones signed since the page opened, unlabelled; on AzSLD each signer's recordings in
  time order, on JestDili.az the held-out half in 10 random orders (one person). k0 3 or 10, with or without a window
  of the last 30 sentences, gave selection scores 0.813-0.823; k0 10 without a window was the best. Dividing by the
  person's spread (MAD) was worse. With all of a person's sentences known in advance (not possible live) it was no better.
- *The signs.* The recognizer gives SƏN / SİZ in 60-65 % of yes/no questions and 6-8 % of statements, on AzSLD's test
  people and JestDili.az alike (annotation: 68 % / 5 %): in these corpora a sentence addressed to "you" is most often
  a question. The combiner is a logistic regression on [the face logit minus the offset (0 without a face), face seen,
  question sign, SƏN / SİZ, face × SƏN / SİZ]: weights 0.86, 0.32, 5.00, 2.49, 0.23, bias -2.12, threshold 0.80. A
  question sign alone decides (as in E31); with a recognized SƏN / SİZ the face needs ~0.1 above the person's median,
  without one ~3.0. It mainly helps where the face says less: on JestDili.az (held-out yes/no AUC 0.81-0.85 against
  0.92 on AzSLD's test people), +0.09-0.15 F1.
- *JestDili.az as weak labels.* In the combiner (weight 0.3 of AzSLD's) it raised the selection score (0.808 → 0.823)
  and lowered JestDili.az's held-out F1 (0.708 → 0.660; that half has 43 questions); the variant chosen by the selection
  score was kept. In the face model itself (weights 0.05-0.5) it did not help: 5-fold AUC on JestDili.az's training half
  0.943 without, 0.927-0.936 with; held-out AUC 0.85 → 0.84-0.87.
- *Head-pose dynamics* (out-of-fold yes/no AUC on the 34 signers; the 427 values: 0.811): + 4 time bins of all 70 frame
  values 0.819, + the last 0.5 s 0.820, + up to 1 s after the hands drop 0.812, + slope and signed speed of the head
  values in the last third 0.819, all of them 0.830; a neutral face from the frames before the signing only 0.810, with
  all of them 0.836. Through the shipped recipe all of them give 0.814 / 0.833 and 0.674 / 0.703 (selection 0.824),
  with the pre-signing neutral 0.798 / 0.818 and 0.674 / 0.719 (best variant, selection 0.827), against 0.823 for the
  427 values: not adopted (no real gain in the selection, and a new feature port).
- *Face model at a lower rate* (for the live page): every 2nd or 3rd frame with the last result held in between gives
  the same F1 (0.801 / 0.825 and JestDili.az 0.670-0.679 / 0.724-0.727, against 0.801 / 0.824 and 0.662 / 0.715 at every
  frame, with the λ 0.03 head); leaving the skipped frames without a face falls to 0.758 / 0.789 (the face rate drops
  under 0.5).
- *Sequence model* (`D:/chevir/scripts/e40/s6_seq.py`: per-frame values minus the neutral face over the signing and
  0.5 s after it, the last 8 s, a small TCN + BiGRU with attention and last-frame pooling, time-stretch and noise
  augmentation, yes/no vs statement, the same 6 signer folds, each fold's epoch chosen on another fold; ~11 min on the
  GPU after session 10's job): out-of-fold yes/no AUC 0.746 (logistic regression 0.811); on the test people the 6 fold
  models' mean reaches 0.921 (0.918) but JestDili.az held-out 0.789 (0.805). Through the shipped recipe it gives
  0.764 / 0.791 and 0.668 / 0.696, selection 0.788. Averaged with the logistic regression's logit (weight 0.3 / 0.5):
  test 0.813 / 0.837 and 0.815 / 0.838, JestDili.az 0.657 / 0.730 and 0.668 / 0.720, but selection 0.815 / 0.799
  against 0.823 alone. Not adopted: worse on new people in the cross-validation, slightly better only on AzSLD's test
  people, and a GRU port for the browser. Trained on AzSLD's train signers alone (val for the epoch): val AUC 0.779
  against 0.863 for the logistic regression.

**The shipped detector** (`ml/nonmanual.py fit2`, yes/no head λ 0.1 by out-of-fold AUC on 34 signers):

| | AzSLD test people (1,476 recordings, 338 questions) | JestDili.az held-out (240, 43 questions) |
|---|---|---|
| F1 (P / R), E31's recognizer | **0.803** (0.875 / 0.743); E31 0.769 (0.755 / 0.784) | **0.660** (0.808 / 0.558); E31 0.523 (0.773 / 0.395) |
| F1 (P / R), installed twin | **0.828** (0.880 / 0.781); E31 0.788 (0.759 / 0.820) | **0.712** (0.823 / 0.628); E31 0.588 |
| statements marked as questions | 3.2 % (E31 7.6 %) | 2.9 % (E31 2.5 %) |
| yes/no / wh recall, E31's recognizer | 0.66 / 0.81 (E31 0.73 / 0.83) | |
| paired bootstrap against E31, ΔF1 95 % | [+0.001, +0.069] / [+0.008, +0.070] | [+0.038, +0.256] / [+0.021, +0.241] |
| F1 95 % (recordings resampled), P(F1 ≥ 0.80) | [0.769, 0.835], 0.57 / [0.794, 0.858], 0.95 | |
| per test signer, E31 → shipped (installed twin) | p001 0.847 → 0.862, p002 0.818 → 0.804, p021 0.599 → 0.762, p038 0.73 → 0.83 | |

The target is met on the point estimate with both recognizers; with the installed one by a margin the bootstrap
supports (P 0.95), with E31's it sits on the line (P 0.57). The gain over E31 is significant on both sets. It comes as
precision: half as many AzSLD statements get a "?", at some yes/no recall. With E38's sentence models (installed after this
was fitted; the face model unchanged): AzSLD test with `e38_s2_speed` (v5 protocol, `decode()`) 0.825 (P 0.885 / R
0.772, 3.0 % of statements marked), JestDili.az held-out with `e38_sf_hold` + sign LM at 30 fps 0.687 (P 0.839 / R
0.581; E31's rule with the same signs 0.523).

**In the text** (`tools/eval_nonmanual_text.mjs`, annotated glosses through `gloss2text`, the shipped decisions per
recording, WER without punctuation, 3,019 val and test-signer recordings): "?" P 0.90 R 0.79 (E31 0.82 / 0.76);
"?" + "-mı" on yes/no questions dev 40.75 → 40.73 %, test 38.90 → 38.56 % (E31's "-mı" cost 0.3 on dev); negation from
the face still adds errors (dev +0.85, test +1.02) and stays off.

**In the app.** `public/tercume/assets/nonmanual.json`: the yes/no head from the 34 signers, E31's negation head, and
`question` (m0, k0, weights, threshold) with `p2_labels`. `src/tercume/nonmanual.js`: `predict` also gives the logits;
`personOffset`, `questionScore`, `cues`; `marks(model, labels, p, offset)` (E31's rule when the model has no
`question`); `NonManualTracker` keeps the person's logits (`forget()` clears them) and `sentence(end)` takes only the
frames before an absolute frame number. `src/tercume/s2s.js` `useFace` (default on): loads `nonmanual.json` and
MediaPipe's face model (the installed sentence model works without the face, so the face model was not loaded before),
runs the face model on every 3rd camera frame and holds the last result in between (`live.js NONMANUAL.faceEvery`),
passes each 30 fps frame to the tracker, and when a sentence closes takes its frames up to 30 after the last sign,
decides (`marks`) and builds the sentence's text and alternatives with `{question, mi: true, neg: false}`. A sentence
matched to an AzSLD text keeps that text (it has its own "?"). The person's offset lasts for the page session
("Təmizlə" keeps it, a reload starts again); nothing is stored or sent. `/danis/?noface` turns it off, `?debug=1` logs
a face line per sentence. `detectFrame(..., { face })` can skip the face model on a frame.

**Checks.** `tools/verify_nonmanual.mjs` with the regenerated `ml/fixtures/nonmanual_v1` (the same 7 synthetic clips,
new probabilities): clips JS = Python to 1e-7; E31's rule (4 cases); a 30-sentence session from Python's `fixture`
(offsets and scores to 1e-9, every decision the same); the tracker cutting two clips pushed back to back, with the
offset moving after the first. All 14 `verify_*` pass; `ci_gates` (s2t dev 41.9 / test 42.8) and
`ci_gates --tagger D:/chevir/e33/r2` (37.9 / 39.3, new sentence 42.5) pass. Browser: `/danis/?debug=1&video=` on three
clips glued from JestDili.az word videos (SİZ QƏLƏM VAR; SİZ SU İSTƏMƏK; ANA YEMƏK SEVMƏK; a path check, not
accuracy): face seen in 95-100 % of the frames, a face line per sentence, the offset m0 = -0.671 for the first sentence
and -0.783 after one (as `personOffset` gives), no question from the face on word clips (yes/no 0.13-0.20); the first
two matched AzSLD texts ("Sizdə qələm varmı ?", "Siz su istəyirsiniz ?"), the third gave "Ana yeyir" and "Sevir"; no
console errors. Speed: MediaPipe per frame here ~49 ms without the face and ~61 ms with the face on every 2nd frame,
but with the page hidden and a training job on the GPU, so not a clean number; every 3rd frame was chosen to keep the
added cost at a third of the face model's. A camera measurement on a quiet machine (E35's way) is still to do.

**Decision: on** (`useFace` default, `?noface` off): "?" and "-mı" for yes/no questions, negation from the face off.
The target is reached on AzSLD's test people with the installed recognizer (0.828; 0.803 with E31's) and JestDili.az
improves from 0.52-0.59 to 0.66-0.71, with fewer false "?" on AzSLD's statements. Caveats: the labels come from the
sentence texts, not from signers' judgments; AzSLD's test is mostly two people; the SƏN / SİZ cue is a corpus
regularity (in these dialogue sentences "you" mostly asks), so a statement such as "Sən gözəlsən" with a slightly
raised face can get a "?"; whether AzSL marks yes/no questions with the head as found in E31 still needs a native user
(set C, V1); the live cost of the face model needs the camera measurement above.

Files: `ml/nonmanual.py` (`fit2`, `person_offset`, `question_score`, `marks`, Azerbaijani case in `_wh` / `_p2`,
`fixture` with the session), `public/tercume/assets/nonmanual.json`, `ml/fixtures/nonmanual_v1.json`,
`src/tercume/nonmanual.js`, `src/tercume/s2s.js`, `src/tercume/live.js` (`NONMANUAL`), `src/tercume/landmarks.js`
(`detectFrame` face option), `src/tercume/paths.js`, `src/danis/main.js`, `tools/verify_nonmanual.mjs`,
`tools/eval_nonmanual_text.mjs` (reads the logit and offset). Local only: `D:/chevir/eval/nonmanual/e40/` (detections,
feature caches, out-of-fold scores, `final/report.json`, `final/face_azsld.csv`, logs), scripts `D:/chevir/scripts/e40/`,
E31's model and fixture in `D:/chevir/backup/nonmanual_e31`.

    D:/chevir/venv/Scripts/python ml/nonmanual.py fit2 --lam 0.01,0.03,0.1 --run D:/chevir/eval/nonmanual/e40/final \
        --det2 D:/chevir/eval/nonmanual/e40/det_v5slovo_test/A.csv \
        --jd-det2 D:/chevir/eval/e29_final_ctc_slovo_hold_dec/sentences.json
    cp D:/chevir/eval/nonmanual/e40/final/nonmanual.json public/tercume/assets/
    D:/chevir/venv/Scripts/python ml/nonmanual.py fixture
    node tools/verify_nonmanual.mjs
    node tools/eval_nonmanual_text.mjs --face D:/chevir/eval/nonmanual/e40/final/face_azsld.csv

## E41 — The avatar's later and two-handed signs, a learned transition model (A1, V3 follow-up; small training on the CPU)

**Question.** After E37 the avatar's sentences read back at sign F1 0.624 (V3, `tools/backtranslate.mjs --phases 3`)
against 0.676 for the signers' own clips through the same camera and timing (0.699 was the clips under the old timing,
E34). Later signs in a sentence and two-handed signs lose most (recall first / later 0.840 / 0.671, two-handed 0.670 vs
clips 0.808). Is that the movement between signs (spring lag, the path, hand rotation, the second hand coming and going)?
And does a transition model learned on AzSLD (A1) beat E34's fitted path? Session 14 had not started, so every run below
used the same lexicon; each candidate was run against the same baseline in the same code state.

**Later signs are mostly other signs.** Recall of the intended signs by position (baseline, first clock phase):

| position | avatar | clips | same 35 classes at both positions: avatar | clips |
|---|---|---|---|---|
| first sign | 0.851 (181) | 0.878 | 0.800 | 0.799 |
| middle | 0.641 (396) | 0.795 | 0.723 (later) | 0.737 (later) |
| last | 0.734 (173) | 0.873 | | |

95 of the 181 first signs are MƏN (avatar 0.97). For the classes that occur both first and later, the avatar drops from
first to later as much as the clips do (−0.077 vs −0.062): the position effect is the decoder's context, shared by both.
The avatar's extra loss is in the signs that come later in AzSL sentences (verbs, question words). It is concentrated: of
the 90 signs the clips find and the avatar does not (net, 254 classes), İSTƏMƏK alone is 13 (14 %), the top 10 classes
54 %, the top 20 83 %: İSTƏMƏK (read as SEVMƏK, EDİR, TƏŞƏKKÜR), ALMAQ (SÜRMƏK), BİZ (MƏN), İL, SİZ (ƏT), BURA, NƏ VAXT
(TARİX), AĞRIMAQ, GETMƏK, MANAT, NEÇƏ, ƏLİL, SƏNƏD, DANIŞMAQ, NECƏ, İÇMƏK (ATA), BAKI, YAŞAMAQ, HARA, SƏN. Of the later
signs the avatar misses and the clips find, 94 of 129 are read as another sign, 35 are not detected, 1 is found elsewhere
in the sentence.

**Transitions and spring lag are not the cause.** `tools/v3_swap.mjs` now also writes, per frame from the sign's start, the
rotation between the avatar's and the clip's world hand (palm points aligned). For later signs it is 46° (right hand) at
the sign's first frame, 34° four frames later and ~30° after that (the clip holds the next sign's first frame during the gap, the
avatar is still on its way): the avatar's hand arrives ~130-200 ms late. Making it arrive on time does not help (one clock
phase each, against the 3-phase baseline; `tools/compare_v3.mjs` now divides the phase sums, so reports with different
`--phases` compare sentence by sentence):

| V3 | sign F1 | ΔF1 [95 % CI] | WER | same-class first / later R | palm step median / max |
|---|---|---|---|---|---|
| baseline (E37 code) | 0.623 | | 66.3 % | 0.800 / 0.723 | 13.7 / 24.5 cm |
| springs ×2 (arm, hand, fingers) | 0.580 | −0.043 [−0.062, −0.023] | 77.3 % | 0.644 / 0.647 | 25.3 / 41.2 cm |
| springs ×0.7 | 0.591 | −0.032 [−0.047, −0.010] | 69.1 % | 0.762 / 0.674 | 9.8 / 17.6 cm |
| path ends 120 ms before the gap does (hold the next start) | 0.610 | −0.014 [−0.024, −0.003] | 68.5 % | 0.801 / 0.696 | 13.7 / 24.5 cm |
| springs ×2 during transitions only | 0.606 | −0.017 [−0.028, −0.005] | 69.3 % | 0.800 / 0.641 | 22.7 / 39.4 cm |

Stiffer springs pass the lexicon clips' MediaPipe noise through (precision 0.553 → 0.498, more inserted signs); softer
ones lag and the later signs drop. The present springs (`OMEGA`) are at the optimum for V3.

**Two-handed signs: not the second hand's coming and going.** The swap test (E37) grouped by the step before each sign
(199 sentences, one phase): recall with the avatar, the clips, and the avatar with one part taken from the clip.

| this sign after | n | avatar | clips | clip's left hand | clip's right hand | clip's detection | clip's hand shapes |
|---|---|---|---|---|---|---|---|
| two-handed after two-handed | 249 | 0.663 | 0.827 | 0.739 | 0.743 | 0.667 | 0.823 |
| two-handed after one-handed | 144 | 0.674 | 0.813 | 0.750 | 0.750 | 0.674 | 0.785 |
| two-handed, first | 42 | 0.762 | 0.714 | 0.881 | 0.857 | 0.762 | 0.929 |
| one-handed after two-handed | 63 | 0.683 | 0.905 | 0.683 | 0.857 | 0.683 | 0.857 |
| one-handed after one-handed | 84 | 0.738 | 0.798 | 0.714 | 0.798 | 0.679 | 0.798 |
| one-handed, first | 139 | 0.878 | 0.928 | 0.863 | 0.935 | 0.885 | 0.914 |
| all | 750 | 0.713 | 0.837 | 0.757 | 0.800 | 0.713 | 0.833 |

After a two-handed sign the avatar's left hand is already down (seen in 1.4 % of the next one-handed sign's frames, clips
3.7 %), and the clip's right hand alone fixes that group. Two-handed signs are not worse when they come first (0.762,
clips 0.714); later, the clip's left or right hand each gives half of the gap, both hands' shapes all of it. As in E37 the
loss is each hand's shape and orientation, here in the signs that come later. In AzSLD (data below) a hand that only the
next sign uses appears in the middle of the gap, as the avatar's does.

**What in the hand.** World hands of 60 sentences (16,431 hand frames in the intended signs). The avatar's bone
proportions differ from MediaPipe's (knuckle width 6.0 vs 4.7 cm at the same palm length, proximal phalanges 14-37 %
longer, the last phalanx of the index, middle and ring finger 11-20 % shorter), but giving the avatar's world hand MediaPipe's median proportions (new mix `wprop`)
gives 0.712 vs 0.713; the clip's world hand gives 0.831. Finger flexion in each finger's flexion plane matches the clips
within 3° (median per joint; left index and little finger tips 9-10° more bent; the 3D angle between bones looked 8-12°
short, but that was MediaPipe's sideways noise).
The palm's frame is what differs: finger direction 16° and palm normal 22° from the clip's (median, sign frames only),
14 % of frames more than 45° off (MƏN 42 %, İSTƏMƏK 51 %), while the word solution is 11° / 14° from the signer's world
landmarks for İSTƏMƏK (`tools/hand_orient.mjs`). Three variants of the orientation and fingers, all level or worse:

| V3, one phase | sign F1 | ΔF1 [95 % CI] | AzSLD test / set C F1 |
|---|---|---|---|
| finger flexion in the knuckle line's frame (`rig.nk0`, as the target) | 0.610 | −0.013 [−0.025, −0.001] | |
| hand orientation from the world landmarks instead of the stretched image ones | 0.615 | −0.008 [−0.026, +0.011] | 0.734 / 0.573 |
| halfway between the two | 0.620 | −0.004 [−0.013, +0.010] | 0.717 / 0.585 |

**A1, a learned transition model.** Data: 38,894 pairs of consecutive annotated signs (gap at most 45 frames) in 10,104
AzSLD front-camera sentence recordings, split by signer as `ml/splits` (train 27,503, val 5,304, test 6,054 pairs). Per
pair and hand: palm path, pose wrist, and the blend of the hand shape (projection of the world hand between the first
sign's end and the second's start) and of the palm rotation. Medians at 0, 0.1, … 1 of the gap: palm progress 0, .04,
.08, .15, .24, .35, .47, .60, .74, .87, 1 (E34's profile), sideways deviation ≈ 0, shape blend 0, .03, .08, .15, .25,
.37, .50, .65, .78, .90, 1 (with the palm), rotation 0, .09, .17, .25, .34, .43, .53, .63, .73, .86, 1 (ahead of the palm
in the first half). A hand that only the second sign uses is first detected 3 frames before it starts (median); gaps
where a hand comes in are a frame longer (7 vs 6). Model: MLP 25 → 64 → 64 → 72 (GELU). Inputs per hand: present at
either end, palm displacement, palm velocity at both ends, the palm frame's rotation and the shape change; the gap.
Outputs per hand at 0.1 … 0.9 of the gap: the palm's offset from E34's path (x, y), the shape blend, the rotation blend.
The absolute palm positions are left out: the lexicon's (built from MediaPipe's world pose) sit ~0.2 shoulder widths
lower than AzSLD's image positions; displacement only was as good on the held-out signers. Mean absolute error on the
test signers:

| | E34's path | AzSLD medians | A1 |
|---|---|---|---|
| palm offset x (shoulder widths) | 0.0168 | 0.0167 | **0.0138** |
| palm offset y | 0.0220 | 0.0216 | **0.0163** |
| shape blend | 0.148 | 0.146 | **0.142** |
| rotation blend | 0.132 | 0.123 | **0.118** |

In the avatar (`VrmAvatar.setTransition` with a time-parameterized path; the browser forward matched torch to 1.4e-7):
V3 0.619, −0.004 [−0.011, 0.000] (9 sentences better, 14 worse); the medians alone 0.622, −0.001 [−0.004, +0.002].
Sentence-frame checks unchanged (hands in each other 0.1 %, hand in body 2.0 % of raised frames, right elbow raised
0.5 %). The contact sheet (`avatar_sheet.mjs --text "Mən çay içmək istəyirəm. Siz haradan gəlirsiniz?"`, E34 path vs
A1) shows the two paths nearly the same. **Not kept:** the learned path is closer to AzSLD (by ~7 mm, rotation a little
earlier) but V3 does not rise, so `measure_hands.mjs` / `measure_elbows.mjs` were not needed (the word solutions are
untouched either way). The model, its browser port and the experimental switches above stay outside git.

**Result.** V3 before / after: 0.623 / 0.624 (both `--phases 3`; F1 0.000 [−0.002, +0.003], WER 66.3 / 66.5 %): no
avatar change is kept. What changes is the explanation. Later signs lose because they are other signs, not because of
their place or the movement into them. Two-handed signs lose each hand's metric pose, not detection, placement or the
second hand's timing. The remaining gap to the clips sits in about 20 signs whose palm frame in playback differs from
the signer's by more than the word solution does. Next: per-sign work on those signs. For example, choose among the 8
candidate clips each AzSLD sign was built from (`tools/build_sentence_words.py`) the one the avatar renders most
readably (V3 of the single sign). A V3 run with real MediaPipe on rendered frames would check whether the perfect
tracker is too strict about the anime hand. Both are lexicon work, after session 14. 14 `verify_*` scripts and both
gate runs (`ci_gates.mjs`, `--tagger D:/chevir/e33/r2`) pass.

Tools: `v3_swap.mjs` groups by the previous step (`R after LR`, …), writes per-frame `profiles` from each sign's start
and has the `wprop` mix; `compare_v3.mjs` divides phase sums; `avatar_sheet.mjs --text` takes per-row avatar fields
(`{"avatar":{...}}` in a variant).

    node tools/backtranslate.mjs --phases 3 --mode both --out base.json
    node tools/v3_swap.mjs --mixes avatar,source,left,right,detect,shape,wprop --out swap.json   # groups, profiles
    node tools/compare_v3.mjs base.json candidate.json
    node tools/avatar_sheet.mjs --text "…" --variants '[{},{"avatar":{"wordDepth":1}}]' --every 2

Local only: D:/chevir/eval/e41 (reports, sheets, `pairs2.npz`, the A1 model), scripts D:/chevir/scripts/e41
(extraction, training, analyses, the browser port `transition.js` and `experiments_src.diff` with the tested switches).

## E42 — Avatar lexicon to 3,500 signs: the JestDili.az words that were not signs (D2, A2, D3; no training)

**Why 379 of JestDili.az's 2,766 words were not signs.** Nothing was lost to a filter. Every word was classified
against the build (`data/jestdili/avatar`) and the lexicon:

| | words |
|---|---|
| installed in E24 (first variant of each word with no AzSLD spelling) | 2,387 |
| **skipped by design**: the AzSLD lexicon has the same spelling (text or alt), so `build_jestdili_words.py` never extracted them | **362** |
| built in E24 but not installed: second variants ("Almanya (variant 2)", "Əsas (variant 2)") | 17 |
| dropped by the quality gate (`--min-score 0.45`) | 0 |
| extraction failures | 0 |

E24's false-match guard drops no sign (it only limits which text forms reach a `jd-` sign), and the multi-word
entries ("xəstə, xəstəlik") were split into text + alt in E27. So the missing ~380 are a second signer's version of
words the avatar already signs from AzSLD, plus 17 second variants: recovering them adds signs, not words.

**Built:** `build_jestdili_words.py --all` (the 2,404 cached results reused; the 2,404 built files came out
byte-identical, same ids) extracted the 362: quality min 0.46, median 0.93; 226 two-handed, 136 right. 54 of them carry a
sense the AzSLD sign may not have: ay (peyk) / ay (zaman ölçü vahidi), çay (axar) / çay (içməli), qaz (heyvan) /
qaz (maddə), saat (cihaz) / saat (müddət), göy (rəng) / göy (səma), yaş (nəm) / yaş (təvəllüd), kurs (məzənnə) /
kurs (sinif), bazar (alış-veriş yeri) / bazar (həftənin günü). Contact sheet (ÇAY, QAZ, SAAT, AY: AzSLD next to both
JestDili.az senses, `D:/chevir/eval/e42/sheet_second.jpg`): different signs where the sense differs, as expected.

**Installed: all 379, the lexicon has 3,552 signs** (786 AzSLD, 2,766 JestDili.az; +19 MB, 190 MB in all). `--install`
now copies every built sign; for one spelling the text still goes to variant 1's best-quality sign. The 362 get
`"lookup": false` in the index: a second sign, shown and played on the lexicon sheet ("ay 1" AzSLD, "ay (peyk)",
"ay (zaman ölçü vahidi)"), never chosen by text, which stays with the AzSLD sign.

The flag was needed: the first install put the 362 into the JestDili.az inner lexicon, and its roots (etmək, bilmək,
həkim) let the inner lexicon's own phrases match more verb forms. "təbrik edirəm" became JestDili.az's TƏBRİK ETMƏK
instead of AzSLD's TƏBRİK EDİRƏM, "zəng edə bilər" lost AzSLD's ZƏNG EDƏ BİLMƏK (ZƏNG ETMƏK + BİLƏR), "qəbul edir"
became QƏBUL ETMƏK; 4 AzSLD sentences, 4 JestDili.az sentences and 2 set C sentences changed, and the text → sign gates failed (same-gloss F1 0.882 / 0.846 against 0.888 / 0.851; seen by session 15 on that install). `WordLexicon` now leaves
`lookup: false` entries out of the inner lexicon. Some of these matches were right ("diş həkiminə" → DİŞ HƏKİMİ, not DİŞ +
HƏKİM): giving the inner lexicon the AzSLD roots would be a separate text → sign change, judged by the gates.

**Text → sign unchanged** (`WordLexicon.segment` with the old and the new index, both styles): 0 sentences differ in
AzSLD (492), JestDili.az (500), set C (150) and 50,000 web sentences. Words as signs on set C's draft stay at **92.4 %**
(559 / 605). The only new spelling text reaches is "almanya" (JestDili.az's "Almanya (variant 2)"; AzSLD writes Almaniya). Of set C's 46 spelled words, none
has a JestDili.az sign: yorğun, kommunal, bankomat, maaş, şikayət, əmanət, nağd, məzənnə, çöldə, yavaş, gicəllənir …
(D4); "ASAN xidmətdə" keeps A-S-A-N spelled (AzSLD's signers spelled it in "Məni ASAN Xidmətdən bura göndəriblər").
The one source that adds words is Slovo (below).

**Hand checks** (`node tools/measure_hands.mjs` over all 3,552 signs in one run, default avatar, 57 min; per word,
`D:/chevir/eval/e42/hands_all.json`):

| | signs | hand in hand > 5 mm | deeper than the signer | in playback | hand in arm | placement median / p90 | palm in body | arm in body | out of frame | wrist > 5° | over the ceiling |
|---|---|---|---|---|---|---|---|---|---|---|---|
| AzSLD | 786 | 3.9 % | 0.8 % | 5.1 % | 1.7 % | 1.1 / 3.9 cm | 34.7 % | 64.6 % | 4.6 % | 46.6 % | 1.7 % |
| JestDili.az, E24 | 2,387 | 5.1 % | 0.8 % | 6.2 % | 3.2 % | 1.1 / 4.1 cm | 44.3 % | 69.2 % | 20.7 % | 77.8 % | 12.4 % |
| **JestDili.az, new** | 379 | 5.0 % | 0.5 % | 4.7 % | 2.6 % | 1.1 / 4.1 cm | 38.3 % | 62.8 % | 20.1 % | 74.9 % | 10.6 % |
| AzSLD signs of the same 362 spellings | 325 | 5.8 % | 1.2 % | 6.2 % | 2.5 % | 1.1 / 4.0 cm | 34.8 % | 60.3 % | 4.0 % | 42.5 % | 0.9 % |
| whole lexicon before / after | 3,173 / 3,552 | 4.8 / 4.8 % | 0.8 / 0.8 % | 5.9 / 5.8 % | 2.8 / 2.8 % | 1.1 / 4.1 cm | 41.9 / 41.5 % | 68.0 / 67.5 % | 16.7 / 17.0 % | 70.1 / 70.6 % | 9.8 / 9.9 % |

The new signs are level with or better than the shipped JestDili.az signs on every check (their worst: arm −2.5 cm, hands
0.9 cm deeper than the signer's own, against −5.0 and −2.6 cm in E24's), so all are kept. The whole lexicon's out of
frame and wrist rates rise by 0.1–0.5 points only because the standing JestDili.az signer's share grows (75 → 78 %).
For A2 (clip choice): on the same spellings the JestDili.az version has fewer overlaps in playback (4.7 against 6.2 %)
but the standing signer's low hands and wrists (out of frame 20 against 4 %); the AzSLD sign stays the default, the
JestDili.az one is now a candidate for session 13's per-sign readability choice.

**Checks:** all `node tools/verify_*.mjs` pass (`verify_words` has the second-sign cases: təbrik edirəm stays TƏBRİK
EDİRƏM with JestDili.az's ETMƏK flagged, and leaks without the flag; every `lookup: false` spelling is an AzSLD spelling;
"ay" → AzSLD AY). `node tools/ci_gates.mjs` and `--tagger D:/chevir/e33/r2` pass with unchanged numbers: text → sign
F1 0.890 / 0.853, words as signs 96.4 %; sign → text WER dev 41.9, test 42.8; with the form tagger 37.9 / 39.3, recognized
new sentence 42.5.

**Slovo signs (D3): not built, asked the user.** E28's 101 checked classes (rank ≤ 10) are all JestDili.az words, so
all 101 already have an AzSL avatar sign: there is nothing to add from them. Of the 407 Slovo glosses translated in E28
(`D:/chevir/slovo/r4/ru_az.txt`), 82 have no sign in our lexicon (ürək, yavaş, gənc, inək, tülkü, sevgi, qorxu,
təmiz, səs, sıfır, iyirmi …). None can be checked against an AzSL clip, and in E28 only about half of the Slovo signs
that could be checked against JestDili.az looked like the AzSL sign (the rest scored 0.09 top-1 on the AzSL person). On set
C they would add 3 words (ürəyim, ürək, yavaş: 92.4 → 92.9 %). The files would be adapted Slovo material in the public
repository (attribution, share-alike under CC BY-SA 4.0 for those files). **Decision (the user, 2026-11-28): held.** No
Slovo-derived avatar sign is built or enters the repository until a native user reviews them; the 82 words and their
Slovo glosses are in `D:/chevir/slovo/r4/ru_az.txt` (outside git).

## E43 — Signing in space: a directional-verb prototype (N10; no training)

**Question.** The avatar plays each word from its clip, so VERMƏK, KÖMƏK ETMƏK and ZƏNG ETMƏK always move the same way,
whoever gives what to whom. In AzSL, as in Russian Sign Language, these verbs move between the people involved: "mənə
verin" ends at the signer, "sənə verirəm" moves toward the viewer, "ona verirəm" toward a third person's place beside the
signer; a plural object repeats the movement at several places. Can text to sign find the subject and the object in the
text and bend the verb's path between their places, as a research prototype behind a switch, with nothing changing while
the switch is off? Nobody has confirmed the AzSL forms: the prototype stays off until native users rate it (the roadmap's
target for N10), and its examples go into the review package.

**Switch.** `TextToSign.opts.space` (default `false`); in the app `/tercume/?space=1`. With it off, `plan()` returns the
same steps and every word is the lexicon's own object, so the avatar's solve is untouched (`tools/verify_space.mjs`
checks both; V3 below).

**Persons from the text** (`src/tercume/space.js`, from morph/inflect/words.js data; no lexicon change). Directional
signs by lexicon spelling: vermək, verin (root ver), kömək, zəng, zəng etmək (auxiliary et). In the verb's clause (split
at punctuation and və, amma, ki, …):
- subject: the person ending of the verb, or of the auxiliary after kömək / zəng (edirəm, edin, edə bilərəm → bil-),
  matched against inflect.js's paradigm: 1st person (sg or pl) → the signer, 2nd person, the -sIz form and the
  imperative → the viewer, 3rd → a third person; 3rd plural is taken as 3rd;
- object: a dative in the same clause, before or after the verb: mənə, sənə, ona, bizə, sizə (polite singular, not a
  plural), onlara; a person noun from words.js `PERSON` in the dative (anama, dostlarıma; "müəllimə" is also the
  nominative "female teacher", so it is not taken); a spelled capitalised name ending in -ya / -yə (Leylaya, Əliyə). A
  consonant-final name's dative (Elnura) looks like a vowel-final name (Leyla), so it is not taken.
- places (yaw in degrees, + = the signing hand's side): signer `null`, viewer 0, third person +45; when the subject is a
  third person too, the object goes to −45 (o ona verdi). A plural object (onlara, dostlarıma) repeats the verb step 3
  times at 20°, 45°, 70°; only the last keeps the sentence-final hold. No object found (kömək edirəm) or subject = object
  (mənə verdim): the lexicon form.

**Path in the avatar** (`vrm.js #spaceSolve`). A spatial step plays a copy of the word (same frames, `base`, `space`,
cached per word and places). Its solve starts from the word's own solve: progress s along the signing hand's palm path
(path length; steps under 4 mm are MediaPipe jitter), and for every frame both hands are kept relative to the point s
on the sign's own straight start→end line (the sign's local shape and the two hands' relation stay), while that point
moves to the point s on the line between the places. Places lie at the sign's own height, around a centre 5 cm to the
signing side of the chest's middle on the chest surface: the signer 8 cm in front, others at 0.55 × arm length (30 cm
for this avatar). The hands and the relative offsets turn by the yaw of the places' axis (from the signer toward the
other person when the signer is one of them, otherwise toward the goal), at most 50°. The arms are re-solved with the
word IK (body avoidance; the signer's elbow moved by half the path's shift; E28's elbow limit); if the wrist cannot take
the turn it is halved, then dropped. Then #wordSolve's last passes: body, spikes, two-hand gap. E28's elbow fix and
E37's orientation are untouched (they shape the base solve).

Measured (`D:/chevir/scripts/e43/measure_space.mjs`; signing hand's palm at the verb's first and last frame, x across
(− = avatar's right) and z in front of the chest surface, cm; max distance palm – target, mm; wrist limit `hard`; E28
elbow-up frames):

| sentence | sign, persons | lexicon form: start → end | spatial: start → end | palm error, mm (lexicon / spatial) | hard | elbow up |
|---|---|---|---|---|---|---|
| Sənə verirəm. | VERMƏK 1→2 | -8, 17 → -7, 16 | -7, 8 → -5, 30 | 10 / 16 | 0.000 / 0.001 | 0 / 0 |
| Mənə verin. | VERİN 2→1 | -6, 16 → 1, 14 | -5, 30 → -5, 9 | 12 / 11 | 0.034 / 0.011 | 0 / 0 |
| Ona verirəm. | VERMƏK 1→3 | -8, 17 → -7, 16 | -8, 12 → -26, 22 | 10 / 51 | 0.000 / 0.003 | 0 / 0 |
| O mənə verdi. | VERMƏK 3→1 | -8, 17 → -7, 16 | -26, 21 → -10, 12 | 10 / 65 | 0.000 / 0.001 | 0 / 0 |
| O ona verdi. | VERMƏK 3→3 | -8, 17 → -7, 16 | -27, 22 → 16, 22 | 10 / 31 | 0.000 / 0.007 | 0 / 0 |
| Sən ona zəng etdin? | ZƏNG ETMƏK 2→3 | -15, 6 → -13, 10 | -9, 32 → -27, 21 | 65 / 57 | 0.032 / 0.009 | 0 / 0 |
| Mən sənə kömək edirəm. | KÖMƏK 1→2 | -14, 22 → -3, 19 | -6, 12 → -5, 30 | 62 / 63 | 0.028 / 0.029 | 0 / 0 |
| Mənə kömək edin. | KÖMƏK 2→1 | -14, 22 → -3, 19 | -4, 30 → -7, 8 | 62 / 30 | 0.028 / 0.025 | 0 / 0 |
| Onlara kömək edirik. | KÖMƏK 1→3+ ×3 | -14, 22 → -3, 19 | -5, 12 → -15, 28; -26, 22; -33, 11 | 62 / 52/80/80 | 0.028 / 0.026 | 0 / 0 |
| Dostlarıma kitab verdim. | VERMƏK 1→3+ ×3 | -8, 17 → -7, 16 | -5, 12 → -15, 28; -26, 22; -33, 11 | 10 / 38/51/51 | 0.000 / 0.003 | 0 / 0 |
| Sənə zəng edəcəm. | ZƏNG ETMƏK 1→2 | -15, 6 → -13, 10 | -7, 10 → -5, 30 | 65 / 49 | 0.032 / 0.008 | 0 / 0 |
| Anama zəng etdim. | ZƏNG ETMƏK 1→3 | -15, 6 → -13, 10 | -5, 9 → -27, 21 | 65 / 16 | 0.032 / 0.026 | 0 / 0 |
| Mənə zəng edin. | ZƏNG 2→1 | 0, 13 → -7, 18 | -5, 30 → -5, 8 | 40 / 40 | 0.007 / 0.006 | 0 / 0 |

All paths go where the persons are: 1→2 ends 30 cm out, 2→1 starts there and ends 8-9 cm from the chest, third persons
end 26-27 cm to the signing side, o ona verdi crosses to the other side, the plural fans out (ends at x −15, −26, −33).
No frame lifts the elbow, the wrist stays inside its limits; third-person VERMƏK is reached less exactly (51-65 mm,
the IK keeps the turned wrist comfortable by shifting the palm in) than the lexicon form (10 mm).

Contact sheets (`tools/avatar_sheet.mjs --text`, D:/chevir/eval/e43/sheet_*.jpg): from the front, 1→2 and 2→1 look
almost like the lexicon form (the movement is in depth); `view: [yaw, pitch]` per variant (new, also in
`tools/backtranslate.js` run()) turns the sheet's camera around the avatar: from above the hand goes out to the third
person's place (sheet_ona_top, sheet_ona_right: from the signing hand's side, raised, the view the review uses), from
the side KÖMƏK 2→1 starts forward and ends at the chest (sheet_komek_side). Positive yaw turns the camera to the
avatar's left; the signing hand is on the right.

**V3** (`tools/backtranslate.mjs --phases 3`). Session 14 was rebuilding the lexicon at the time (3,173 → 3,552 signs,
uncommitted), and E38 installed new sentence models after E41, so E41's 0.624 is not a baseline. All three runs used a
scratch worktree at HEAD a3ae7b4 (committed lexicon, own `npm ci`, no junction) back to back: HEAD's code, this code
with the switch off, this code with it on.

| V3, 199 sentences, 3 phases | sign F1 | AzSLD test | set C | WER | Δ F1 [95 % CI] | sentences changed |
|---|---|---|---|---|---|---|
| HEAD a3ae7b4 code | 0.595 | 0.722 | 0.549 | 64.8 % | | |
| E43 code, switch off | 0.595 | 0.722 | 0.549 | 64.8 % | 0.000 [0.000, 0.000] vs HEAD | 0 |
| E43 code, switch on | 0.594 | 0.722 | 0.546 | 64.8 % | −0.002 [−0.006, 0.000] vs off | 2 (1 fewer errors, 1 more) |

With the switch off V3 is identical sentence by sentence (the off path is the old code path). Hand checks (overlap,
in body, E28 elbow raised, palm step) are the same in all three.

4 of the 199 sentences get a direction, all "to me" (2→1): azsld-382 "Mənə … məlumat verin", c006 "… mənə kömək edə
bilərsiniz?", c026 "Mənə … kömək edin.", c085 "Qəbzi mənə verin." On these 4 (3 phases pooled) F1 is 0.681 → 0.622
(found 48 → 42 of 66, detections 75 → 69): VERİN is found in neither form (azsld-382, c085 unchanged); KÖMƏK 2→1 is
found in its lexicon form in c026 and read as SUMQAYIT when it moves toward the signer; in c006 KÖMƏK is found in
neither form and the spatial one has fewer insertions. V3 cannot judge the direction itself: its camera is frontal and
the sentence model learned only the lexicon forms, so a correct directional form can read worse. That is for the native
review.

**Review** (`tools/build_native_review.py`, section n10 "Fellər məkanda: kimdən kimə"): 12 sentences (VERMƏK 1→2, 2→1,
1→3, 3→1, 3→3, plural; KÖMƏK ETMƏK 1→2, 2→1, plural; ZƏNG ETMƏK 1→2, 1→3, 2→1), each as two forms A / B (lexicon /
spatial, the order alternating) and each form from the front and from the signing hand's side (yaw −40°, pitch 25°;
`render_avatar_clips.mjs` jobs now take `opts` and `view`, and it now starts Vite with hmr off). Answers: A / B right (stored as yes = spatial, no = lexicon), both,
neither (how), don't know; `tools/apply_native_review.py` journals n10 (code `both` added), turning the switch on stays
a decision by hand. Built in the scratch worktree (HEAD's committed lexicon, this code; AzSLD and JestDili.az clips
from the main folder): D:/chevir/native_review, release 2026-11-27 a3ae7b4, 563 items, 68 MB, zip next to it (the
2026-11-18 zip and data.js kept beside it). The other sections' videos were kept (only n8-10, whose text changed, was
re-rendered), so they show the avatar of 2026-11-18. The builder re-renders a clip when its text, options or view
change, not when the lexicon does: after session 14's lexicon lands, delete clips/avatar/n10-* before the next build.

**Checks.** `tools/verify_space.mjs` (new; toy lexicon): persons and places for 17 sentences, the plural, the switch
off (no step changes) and the played word (the spatial copy only for the verb). All 15 `verify_*`, `node
tools/ci_gates.mjs` and `--tagger D:/chevir/e33/r2` pass at the commit. Midway, with session 14's lexicon rebuild
half done (uncommitted), two t2s gates failed (AzSLD test same-gloss F1 0.882, native 0.846); with this code and HEAD's
lexicon they passed (0.890 / 0.853), so that was the lexicon (session 14 was told). The app: `/tercume/?space=1` plays
"Ona verirəm." with the spatial VERMƏK, no console or server errors; without the parameter the switch is off.

**Not done, limits.**
- Bare imperatives of short stems are still fingerspelled: "Mənə ver", "Mənə kömək et" (morph.js does not take a
  2-3 letter bare stem as a verb: at, it, et "meat"); the examples use verin / edin. A separate fix.
- Only these three verbs; göndərmək, göstərmək, demək, soruşmaq, cavab vermək, öyrətmək, yardım etmək may be directional
  too (worth asking at the review; not in n10 yet). The places (±45°, 30 cm, 8 cm), the 3 repetitions and the hand turn are guesses.
- Plural subjects (onlar mənə verdi) take a single third-person place; a plural object is 3 separate steps (V3 counts
  each as an intended sign).
- The cyber skeleton still shows the lexicon form; the transition gap is timed from the clip's own positions.

Files: src/tercume/space.js (new), t2s.js (switch, #stepWord), vrm.js (#spaceSolve, SPACE), app.js (?space=1),
tools/verify_space.mjs (new), tools/backtranslate.js and avatar_sheet.mjs (view), tools/render_avatar_clips.mjs
(opts, view, hmr off), tools/build_native_review.py, tools/native_review/review.js and sections.json,
tools/apply_native_review.py. Local: D:/chevir/scripts/e43, D:/chevir/eval/e43 (sheets, measure.json, V3 reports).

## E44 — Fingerspelled letters: what each letter was learned from, all 32 letters in live signing, a recording list (no training)

**Question** (the team: "g, ç, ö, ü, z, y are not recognized; the other letters are fine"). Training samples per letter
of the installed letter model `final_hand_all` (`D:/chevir/scripts/count_letters.py`, all signers as trained): 8,287 in
all, 3,411 letter signs in AzSLD's sentences, 3,188 side-camera views of them, 893 phone photos of the 24 static
letters (33–40 each), 795 clips of the 8 moving letters (AzSLD ships them as sparse frames, a median of 6 per clip:
the movement itself is lost). The letters the team names are moving letters with few or no real examples: g 0
sentence signs + 69 clips, ö 0 + 87, ç 7 + 90, ü 24 + 52, z 34 + 149, y 142 + 115. The moving letter d, with 318 sentence
signs, is not on their list. Static letters without sentence signs are thin too (x 33 photos, ğ 34, p 10 + 35, ı 12 + 39).

The live page (`/danis/`) does not use the letter model at all: its letters are the sentence model's own labels, and
that model knows 25 letters. Ç, G, Ğ, X, I, Ö, P have under 10 train-signer signs in AzSLD's sentences (Ç 5, I 6, P 6,
the rest 0), so they never entered its vocabulary (`VOCAB_MIN_TRAIN = 10`) and live signing could not show them.

**All 32 letters in live signing: the letter model rereads each letter** (`src/tercume/letterfix.js`, `s2s.js
#fixLetters`, `useLetters`, on by default in `/danis/` and the translator's sentence mode). When the sentence model
finalizes a letter, its frames [a − 6, b + 6) (the letter model's training margin) go to the letter model (32 letters,
hand shape and movement only); if its most likely letter (`<none>` not counted) differs and has p ≥ `minP`, the letter is
replaced. The alternatives of the sentence use the same replacement by frame span; the live buffer is 128 frames longer
so the letter's frames are still there when it becomes final. No retraining, and the recordings below only need the
small letter model retrained (notebook 07, ~6 minutes) to improve both the letter mode and live signing.

Measured on AzSLD's test recordings, both models blind to the test people (`ml/eval_letter_refine.py`: the sentence
model `s2_speed`, E38's v5-protocol run, its `detections_test.csv`; the letter model `final_hand`, trained without the
test signers; a detection is right when it overlaps an annotated letter of the same letter). 594 letter detections,
588 annotated letters:

| | precision | recall | F1 | changed | to a letter the sentence model lacks |
|---|---|---|---|---|---|
| sentence model alone | 0.786 | 0.794 | 0.790 | | |
| + letter model, p ≥ 0.5 | 0.783 | 0.791 | 0.787 | 37 | 2 |
| + letter model, p ≥ 0.6 | 0.786 | 0.794 | 0.790 | 29 | 1 |
| **+ letter model, p ≥ 0.7** | **0.791** | **0.799** | **0.795** | 20 | 1 |
| + letter model, p ≥ 0.8 | 0.790 | 0.798 | 0.794 | 14 | 1 |

On the letters the sentence model knows, the letter model is no better (level, +3 right at 0.7); a known letter turned
into one of the 7 new letters wrongly: 1 of 594. 0.7 is kept (chosen on this test set, no val detections exist; the
differences are within noise). The 7 new letters cannot be measured: AzSLD's test sentences hold 3 of them (I 2, P 1)
and JestDili.az's sentences none. Their quality is the letter model's, which the team finds weak for moving letters.
Browser check (`/danis/?video=…&debug=1`, new debug line per letter): "Mənim babamın adı Heydərdir" gives
H E Y Ə R, the letter model agrees on all five (p 0.36–0.92), the D was never detected (a missed letter cannot be
added this way). Checks: `tools/verify_letters.mjs` gains 6 cases for the rule and the spelling (i → İ, ı → I); all 14
`verify_*`, both `ci_gates` runs and the build pass.

**A recording list for letters** (`/qeyd/`, `tools/build_record_prompts.mjs`): group "Barmaq əlifbası" with all 32
letters (kind `letter`, 8 s), the weakest first (g, ç, ö, ü, z, y, d, k, ğ, x, p, ı, c, j: "at least 3 takes"), and
"Hərf-hərf adlar" with 12 names full of them (Gülçöhrə, Özgür, Yağız, Çingiz, …; kind `spell`, 20 s). The page shows
how to sign each kind. Prompt ids are the key of recorded clips, so the builder now keeps every earlier prompt's id
(same group and text), gives new prompts a free id and never reuses an id that left the list (`retired` in
`prompts.json`). A plain rebuild would have moved 27 ids to other texts: 13 prompts left the list since E25 because the
lexicon now has their sign (7, 9, 50, 60, 70, 80, 90, 100, 1000, xəstə, düşünmək, gülmək, xoşbəxt).

**What fixes the moving letters:** real videos. 5–10 people, each letter 3–5 times (about 10 minutes a person), then
retrain notebook 07 with the recordings and install with `ml/install_letters.py` as in E30; JestDili.az's alphabet
photos stay the new-person check for static letters.

## E45 — Text to sign: a bare imperative of a short verb is the verb's sign, not letters (no training)

**Question.** "Mənə ver." gave MƏNƏ V-E-R, "Mənə kömək et." MƏNƏ KÖMƏK E-T, "Gəl!" G-Ə-L: the suffixless imperative of a
short verb was fingerspelled although VERMƏK, ETMƏK, GƏLMƏK are signs. `Lemmatizer.key()` skips a suffixless verb stem
under 4 letters on purpose, because many are also nouns (at "horse", it "dog", al "scarlet"), and `lookup()` sees no
context. Where the stem is itself a lexicon word, the noun won even after an object: "Kitabı al." → AL (JestDili.az
"scarlet"), "Topu at." → AT (horse), "Məktubu yaz." → YAZ (summer), "Əlimi tut." → TUT (mulberry). Can the sentence
pick the verb without moving the nouns? (In Azerbaijani "ət" is meat, lexicon id `et`; "et" is the verb "do".)

**Rule** (`WordLexicon.segment`; `Lemmatizer.bareVerb` names the stems the key() guard skips; the guard itself, phrase
matching and every other lookup are unchanged). A token that `bareVerb` calls a short verb stem (under 4 letters, a
known verb root) whose infinitive is a sign (AzSLD first, then JestDili.az) is signed as that infinitive (`via: 'lemma'`;
the imperative is not finite, so native rules add no tense sign and no subject) when it ends its clause (punctuation,
end of text, or before ki / idi / mi …: the existing clauseEnd), and:
- it is not a lexicon word itself; or it is one of **al, yaz, at, tut** and the word right before it is its object: for
  al and yaz in the dative or accusative, for at and tut (horse, mulberry: frequent nouns, often in lists) in the
  accusative only ("Sənə at, dəvə vermədimmi?" keeps AT). Objects: a pronoun (dative mənə, ona, bura …; accusative məni,
  onu, bunu …) or a noun reached through its form with a dative ending (-A, -yA, after a possessive: anama; not -dA, -lA,
  -cA) or an accusative ending (-nI, -yI, after a possessive: anamı). A single -I after a consonant (kitabı, fəsli) can be
  the 3rd person possessive: it counts only when the clause has no genitive before it ("Onun sevimli fəsli yaz." keeps
  YAZ, summer). Other homonyms never change: it, ət, az, qaz, qar, bit, dam, don, çat, ac, bar.
- not when the token is capitalised mid-sentence (a name), an acronym in mixed-case text, part of a hyphenated word
  (gəl-get, Rabin-ov-iç), "bil" after "elə" ("as if"), "qoy" opening its clause before a comma (the particle "let":
  "Qoy, onlar gəlsin"), or on a stop list of stems whose other word is not in the lexicon and is common at a clause end
  in web text: gül (flower), ax (interjection), sıx (dense), en ("(en." English tags), ud (the instrument), bas (bass
  voice), üz (face); and da, qay, kö, whose "infinitives" damaq, qaymaq, kömək are nouns.

Conservative by design: the verb is taken only at a clause end, so inverted orders stay spelled ("Gəl bura", "Get evə",
"Ver mənə"), and al / yaz / at / tut need a marked object ("Kitab al", "Ət al" and "Al." alone keep AL; "Evə at" keeps AT).

**Effect on the labelled sets.** AzSLD (492 sentences), JestDili.az (500) and set C (150): 0 sentences change, AzSLD
style and native (`D:/chevir/scripts/e45/codediff.mjs`, old and new code on the same index). None of them has a bare
imperative (the only bare short stem is "it" in "Mən evdə it saxlayıram", which stays İT). `node tools/eval_text_gloss.mjs`
output is byte-identical: same-gloss F1 test 0.890 (AzSLD style) / 0.853 (native), words as signs 96.4 %; dev 0.893 /
0.866, 97.8 %. Both gate runs pass with identical output (`ci_gates.mjs`, `--tagger D:/chevir/e33/r2`: s2t WER 41.9 /
42.8, with the form tagger 37.9 / 39.3, new sentence 42.5).

**Web text** (`data/corpus/hplt_sentences.txt`, first 300,000 sentences, `D:/chevir/scripts/e45/stems_web.mjs`, AzSLD
style): 1,345 words change, 4.5 per 1,000 sentences. 1,328 go from letters to the verb (57 stems: bax 236, et 217, ol
135, ver 100, de 99, oxu 71, get 62, gəl 55, bil 47, gör 33, dur 29, qoy 22, iç 19, …), 17 from a homonym to the verb
(al 7, tut 5, yaz 4, at 1). Read per stem, the homonym switches are all imperatives ("Anasına bax qızını al", "Adımı
tut", "Qardaşının adını yaz", "Sözü at"), and so are nearly all others ("Zəhmət olmasa bir bax", "rəhm et", "Gəl, bu
barədə söhbətləşək", "Bunun doğru olduğunu bil"). The stop list and the two special cases come from this pass: without
them 1,432 words changed, among them gül 23 (about half the noun "flower"), en 13 (all "(en."), sıx 11 (all "dense"),
ud 5 and bas 4 (mostly the instrument and the voice), üz 4 (all "face"), ax 5 (all the interjection), "Qoy," opening 20
clauses as "let", "elə bil" as "as if"; with a dative allowed before at, 2 of 3 at switches were the horse in a list.
Doubtful ones left: idioms read word by word (qulaq as → QULAQ ASMAQ, 12) and a few noisy lines ("Sür - … ruh", "Nə
qədər sil?"). Per stem with examples: `D:/chevir/eval/e45/stems_web_final_300k_short.txt`.

**Checks.** All 15 `node tools/verify_*.mjs` pass. `verify_words` has 39 new cases on a toy lexicon (ver, et, gəl, bax,
"Bil ki", "VER"; al / yaz / at / tut after an object; it, İt!, ət, At!, Al., "Bu at gözəldir", "Kitab al", "Evə at",
"Sənə at, dəvə verdim", "Ona tut", "Pulu az", "Onun sevimli fəsli yaz" stay nouns; mid-clause, name, acronym, hyphen, "elə bil", "Qoy,", stop list; native: no tense or
subject) and 6 on the real lexicon (Mənə ver. → mene vermek, Mənə kömək et. → mene komek etmek, Gəl! → gelmek, Kitabı
al. → kitab almaq, İt! → it, ət → et). The 16 positive toy cases fail on the old code; the 23 noun and context guards pass on both. `verify_space` (E43's switch):
"Mənə ver." → VERMƏK viewer → signer (2→1), "Ona ver." and "Kitabı anama ver." 2→3, "Mənə kömək et." KÖMƏK 2→1, "Ver."
no direction; before, VERMƏK was not in the plan at all. In the app (`/tercume/?space=1`, dev server) "Mənə ver." shows
[mənə] [vermək] and the avatar plays VERMƏK, no console errors.

**Not done.**
- The negative imperative flips the meaning: "Gəlmə!" gives GƏLMƏK with no YOX, because -mA after a stem is read as
  gəl + m + ə (possessive + dative). -mA is also a verbal noun and many nouns end in -ma / -mə (alma), so it needs its own
  rule and cases.
- Inverted imperatives ("Gəl bura", "Ver mənə") and nominative objects before a homonym ("Ət al") stay as before.
- Idioms are signed word by word, as everywhere: "qulaq as" (listen) → QULAQ ASMAQ, "əl çək" → ƏL ÇƏKMƏK; "Di gəl ki"
  (but) → GƏLMƏK.

## E45 follow-up — Text to sign: the negative imperative keeps its negation (no training)

**Question.** Every negative imperative came out positive, a meaning flip: "Gəlmə!" ("don't come") → GƏLMƏK,
"Getməyin." → GETMƏK, "Danışma!" → DANIŞMAQ, "Narahat olma." → NARAHAT OLMAQ, "Unutma!" → UNUTMUŞAM, "Atma!" → the
JestDili.az sign ATM. The negative imperative suffixes are not in morph.js's table, so gəl-mə was read as gəl + m + ə
(possessive + dative) or reached the verb through E18's derivation (-mA as a verbal noun), both positive. -mA is also
the verbal noun ("gəlmə vaxtı", "oxuma və yazma bacarığı"), and nouns end in it (alma "apple", dolma), so the
suffix cannot simply become negative everywhere.

**Rule** (`WordLexicon.segment`, `#negImperative`). A word that is a known verb root + -mA (2sg), -mAyIn, -mAyInIz
(2pl, polite) or -mAsIn, -mAsInlAr (3rd person "let … not"), with vowel harmony, at a clause end (the same context
as E45: clause end, not a mid-sentence name, acronym or hyphen part) gets the sign of its negative infinitive, looked up
the usual way (gəl → "gəlməmək"): the negative verb's own sign where the lexicon has one (OLMAMAQ, BİLMİR / JestDili.az
BİLMƏMƏK, VERMƏMƏK, ALMAMIŞAM, YEMİRƏM, as "almadım" already gets), otherwise the verb's sign + YOX, which the face
grammar (E40) marks with a head shake. No tense sign and no subject (an imperative is not finite). Only the plain -mA
is also a noun, so it has three more guards:
- a list: the next word across a comma or və / yaxud / ya / həm / nə also ends in -ma / -mə ("Oxuma, yazma, hesablama",
  "döymə, ştamplama, pressləmə"), or the word stands alone right after a comma or və ("Yarımdairə, çatma, nalvarı",
  "təfəkkür, anlama, nitq"). A chain of real negative imperatives ("Getmə, gəlmə", "Ağlama, gülmə") and "Otur və
  danışma" therefore stay as before;
- "Demə," or "Sən demə," opening a clause is the particle "it turned out" ("Demə, o artıq getmişdi");
- a lexicon word of this shape (alma, vurma, çəkmə "boot", köçürmə, eşitmə "hearing"), or a word on a stop list of -mA
  nouns and adjectives from the web pass below (doğma "native", qızdırma "fever", qazma, seçmə, araşdırma, uydurma,
  toxuma, qızartma, qovurma, basma, yazışma, toqquşma, çoxalma, tutulma, alınma, yığma, qoruma, yükləmə, gücləndirmə,
  qidalandırma, sürmə, dolma, çalma, asma, aldatma), stays as before unless an accusative object comes right before it
  ("Kitabı alma." → ALMAMIŞAM, "Məni aldatma." → ALDATMAQ YOX; "Bir alma." stays ALMA, "Qızdırma, öskürək" stays spelled).

**Effect on the labelled sets** (`D:/chevir/scripts/e45/spandiff.mjs`, E45's commit against this one, same index). AzSLD
(492) and set C (150): 0 sentences change in either style. AzSLD's one negative imperative, "…, narahat olmayın", is a
lexicon phrase (NARAHAT OLMAYIN, signers' gloss NARAHAT OLMAMAQ) and stays. JestDili.az (500): 1 sentence changes,
rightly: "Zəhmət olmasa mənə mane olma" ("please don't disturb me") OLMAQ → OLMAMAQ. `eval_text_gloss.mjs` output and
both gate runs are byte-identical to E45's (F1 test 0.890 / 0.853, words as signs 96.4 %; s2t WER 41.9 / 42.8, with
the form tagger 37.9 / 39.3, new sentence 42.5).

**Web text** (first 300,000 sentences of `data/corpus/hplt_sentences.txt`, AzSLD style): 1,445 words change in 1,406 sentences. 315 get a negative verb's own sign, 1,130
the verb + YOX; 307 of them were fingerspelled before, the rest were the positive verb. 1,008 are -mAyIn / -mAyInIz /
-mAsIn(lAr) forms (212 forms: unutmayın 129, etməyin 113, olmasın 93, verməyin 49, olmayın 26, çalışmayın 22, …), and
every sample read is an imperative or a "let … not". 437 are the plain -mA (89 forms: etmə 57, unutma 43, olma 28,
vermə 25, demə 17, qoyma 17, danışma 13, baxma 12, qorxma 11, …): the frequent ones read as imperatives ("Tələsik hərəkət
etmə!", "Bu günün işini sabaha qoyma", "Kimsədən bir şey gözləmə"), with a few verbal nouns left in lists, definitions
and headings (gəlmə "newcomer", bağlama "bundle", düşünmə, dinləmə, "Yadda saxlama" in page text); of the 61 words of
forms seen once or twice, 44 are imperatives. The guards were set on this pass: before them the plain -mA changed 583
words, and "Sən demə," alone accounted for 23. Per form with examples: `D:/chevir/eval/e45/neg_web_300k_final.txt`.

**Checks.** All 15 `node tools/verify_*.mjs` pass. `verify_words` has 21 new cases on a toy lexicon (Gəlmə!, Getməyin.,
Gəlməyiniz., Danışma!, Mənə vermə., Narahat olma. → OLMAMAQ, Qoy getməsin., Getmə, qal., Kitabı alma., Ona demə.,
Kitabı doğma.; kept without YOX: Alma!, Bir alma., Gəlmə vaxtı, Oxuma və yazma., Oxuma, yazma, hesablama., Döymə,
ştamplama., Kitab, oxuma., Demə, o getdi., Sən demə, o getdi., Mənə doğma.), 1 in native mode, the head shake on "Gəlmə!" (gəlmək[~] yox[~]) and 2 on the real lexicon (Gəlmə! →
gelmek yox; "Zəhmət olmasa mənə mane olma" → zehmet-olmasa mene olmamaq). The 12 negation cases (11 toy, 1 native) fail on E45's code. In
the app (dev server) "Gəlmə!" plays GƏLMƏK, YOX; "Mənə vermə." shows VERMƏMƏK; no console errors.

**Not done.** A chain of negative imperatives ("Getmə, gəlmə", "Ağlama, gülmə") and one after "və" read as a list and
stay positive.
With `?space=1`, "Mənə vermə." is not directional (inflect.js's paradigm has no negative imperative, which space.js
uses for the subject). Two older lexicon mappings show through: "qalma" → QALİB (+ YOX) and "doğma" (adjective) → DOĞMAQ.

## E46 — The sentence model and fast signing: speed for AzSLD's training windows, decoding chosen for speed (R1, V4)

Two leads from E38 and E39 for the new person (JestDili.az's 246 held-out sentences), who signs faster than AzSLD's
people: (1) in `continuous.fit` the speed range `cfg['speed']` reached only the JestDili.az CTC recordings
(`WeakDataset`), never AzSLD's own and the spliced windows (`SeqDataset`, always 0.8–1.25); (2) the decoding chosen on
val is fragile for the person (E39: a flat val grid, and a pick of minimum length 8–10 frames instead of 4 cost the
person 0.02–0.11 F1). Speed here is the median wrist speed of a recording in shoulder widths a second at the browser's
30 fps (E38's measure, per recording): AzSLD's 1,545 val recordings 0.84 (10th–90th percentile 0.27–1.28), the person's
held-out sentences 1.09 (0.74–1.60).

### What decoding can give the person at all (information only: chosen on the test person)

Every saved run's frame probabilities on the 246 held-out sentences (`eval_sent.py --fps30 --probs`) decoded ~1,200
ways (`D:/chevir/scripts/e46/jd_grid.py`: notebook 06's grid, plus minimum lengths 2 and 3, plus the speed-scaled
decoders below; F1 counted as `tools/score_jestdili.mjs`, which each run's own pick reproduces exactly):

| JestDili.az held out, F1 | the run's val pick | with it | best of the protocol's grid | + min_len 2, 3 | best speed-scaled |
|---|---|---|---|---|---|
| E38 S2 `e38_s2_speed` (v5) | smooth 5, min_p 0.4, min_len 4, gap 2 | 0.692 | 0.700 | 0.711 | 0.708 |
| E38 S1 `e38_s1_fps` (v5) | smooth 1, min_p 0.4, min_len 10, gap 4 | **0.438** | 0.636 | 0.699 | 0.689 |
| E38 S3 `e38_s3_speed50` (v5) | smooth 1, min_p 0.4, min_len 10, gap 2 | 0.666 | 0.709 | 0.712 | 0.714 |
| E29 `e29_v5_slovo` (v5) | smooth 5, min_p 0.3, min_len 10, gap 2 | 0.682 | 0.701 | 0.701 | 0.700 |
| E39 from P1 `e39_s1_p1` (v5) | smooth 5, min_p 0.3, min_len 10, gap 4 | **0.579** | 0.711 | 0.717 | 0.716 |
| E39 from P2 `e39_s2_p2` (v5) | smooth 3, min_p 0.4, min_len 8, gap 4 | 0.669 | 0.724 | 0.728 | 0.729 |
| E38 installed recipe's twin `final_all_ctc_slovo_e38` | S2's pick | **0.730** | 0.732 | 0.732 | 0.733 |
| E29 recipe's twin `final_all_ctc_slovo` | smooth 3, min_p 0.3, min_len 10, gap 2 | 0.707 | 0.728 | 0.728 | 0.729 |

The installed recipe has no decoding headroom on the person (0.730 against the best of ~1,200 decodings, 0.733); with
its other settings kept, every minimum length from 2 to 8 gives 0.730–0.732. The v5 runs that
picked a minimum length of 8–10 frames lose 0.02–0.26 to their best decoding. So the lever is the val choice itself.

### Lead 1: speed for AzSLD's windows

New cfg `seq_speed` in `continuous.fit` (the speed range of `SeqDataset`; default None = `features.SPEED`, 0.8–1.25, so
every earlier recipe is unchanged). S1 (`e46_s1_seqspeed`) = E38's S2 command plus `seq_speed=(0.8, 1.8)`: the AzSLD and
spliced windows get the same range as the CTC recordings (v5 protocol, seed 1; 79 minutes, best epoch 56, val chose the
same decoding as S2: smooth 5, min_p 0.4, min_len 4, gap 2).

| | val unseen learnable | test F1 | test unseen | unseen learnable | letters | side | test signed 1.5 × faster | AzSLD unseen / seen as text | JestDili.az held out P / R / F1, WER |
|---|---|---|---|---|---|---|---|---|---|
| E38 S2 | **0.846** | 0.902 | 0.669 | **0.822** | 0.858 | **0.862** | 0.898 | **0.628** / 0.791 | 0.730 / 0.657 / 0.692, 60.8 % |
| S1: + AzSLD windows 0.8–1.8 | 0.833 | **0.903** | 0.669 | 0.812 | **0.860** | 0.857 | **0.905** | 0.626 / **0.795** | 0.729 / 0.673 / **0.700**, **59.3 %** |

JestDili.az +0.008 (95 % interval [−0.013, +0.029], 69 sentences better, 67 worse); AzSLD as text unseen −0.002
([−0.020, +0.015]), seen +0.004 ([−0.000, +0.007]); unseen learnable −0.010 and val −0.013. Where it differs is
AzSLD's own test people signing faster (each recording refilled as 1.5 times faster, below): +0.007, the robustness the
augmentation is for (not tested for chance). On the person and on AzSLD at its real speed it is level, on one seed, and behind on the selection
score: not a candidate, so no installed-recipe twin was trained.

### Lead 2: decoding chosen without looking at JestDili.az

Two ways to make the choice hold for fast signing, both chosen on AzSLD's val only:
- **Sped-up val**: each val recording also as its signer signing 1.25, 1.5, 1.75 and 2 times faster (the 30 fps
  landmarks read as 30·f fps and refilled onto the 30 fps grid like the browser's Resampler, `continuous.refill`; the
  annotations scaled the same way). At 1.25 AzSLD val's median recording is as fast as the person's.
- **Speed-scaled minimum lengths**: a detection needs max(2, round(min_len · clip(0.6 / v, 0.4, 2))) frames (letters and
  digits: min_len_short the same way), v = the recording's wrist speed (`rec`) or the speed over the detection's frames
  ± 8 (`seg`, causal enough for the browser); min_len 4–14 in the grid.

Every v5 model's streaming probabilities on val (1, 1.25, 1.5, 1.75, 2 ×) and test (1, 1.5 ×) were saved once
(`valprobs.py`, top-12 per frame; the scorer reproduces notebook 06's val numbers exactly, e.g. S2's 0.8459 / 0.8852),
then each rule chose a decoding (`select_dec.py`). The rules:

| rule | grid | chosen on |
|---|---|---|
| M0 (the protocol) | notebook 06's (min_len 4–10) | val unseen learnable (166 recordings), F1 |
| M0x | + min_len 2, 3 | the same |
| M1 | + min_len 2, 3 | val unseen learnable, F1 averaged over the five speeds |
| **M1a** | + min_len 2, 3 | all val (1,545 recordings), F1 averaged over the five speeds |
| M2 / M4 | `rec` / `seg` speed-scaled | val unseen learnable |
| M3 / M5 | `rec` / `seg` speed-scaled | val unseen learnable, averaged over the five speeds |

Mean over the seven v5 models (S2, S1 above, E38 S1 and S3, E29 v5 + Slovo, E39 from P1 and from P2; AzSLD's test at
its own speed and 1.5 times faster):

| rule | JestDili.az held out: mean F1 (worst model) | test F1 | test unseen | unseen learnable | letters | test 1.5 × faster |
|---|---|---|---|---|---|---|
| M0, the protocol | 0.632 (0.438) | **0.897** | 0.658 | 0.808 | **0.850** | 0.876 |
| M0x | 0.635 (0.438) | 0.896 | 0.658 | 0.806 | 0.849 | 0.875 |
| M1 | 0.686 (0.598) | 0.894 | **0.659** | **0.811** | 0.847 | **0.892** |
| **M1a** | **0.701 (0.654)** | 0.894 | **0.659** | 0.809 | 0.844 | **0.892** |
| M2 `rec` | 0.692 (0.624) | 0.889 | 0.649 | 0.796 | 0.814 | 0.865 |
| M3 `rec`, sped-up val | 0.697 (0.656) | 0.893 | 0.656 | 0.807 | 0.813 | 0.883 |
| M4 `seg` | 0.694 (0.630) | 0.891 | 0.651 | 0.799 | 0.791 | 0.876 |
| M5 `seg`, sped-up val | 0.696 (0.652) | 0.889 | 0.652 | 0.803 | 0.790 | 0.881 |

Per model, M1a against the protocol (JestDili.az F1, paired bootstrap as `compare_jestdili.mjs`; AzSLD test F1 / unseen):

| v5 model | protocol pick → M1a pick | JestDili.az | 95 % interval, better / worse | AzSLD test | test unseen |
|---|---|---|---|---|---|
| E38 S2 | s5 p0.4 l4 g2 → s3 p0.4 l2 g4 | 0.692 → 0.704 | [+0.003, +0.023], 28 / 25 | 0.902 → 0.902 | 0.668 → 0.676 |
| S1 (E46) | s5 p0.4 l4 g2 → s3 p0.4 l2 g4 | 0.700 → 0.710 | [+0.001, +0.021], 27 / 26 | 0.903 → 0.901 | 0.669 → 0.671 |
| E38 S1 | s1 p0.4 l10 g4 → s5 p0.3 l3 g4 | 0.438 → 0.654 | [+0.185, +0.251], 154 / 17 | 0.894 → 0.892 | 0.653 → 0.654 |
| E38 S3 | s1 p0.4 l10 g2 → s5 p0.3 l4 g4 | 0.666 → 0.702 | [+0.017, +0.055], 72 / 57 | 0.885 → 0.879 | 0.649 → 0.647 |
| E29 v5 + Slovo | s5 p0.3 l10 g2 → s9 p0.3 l2 g4 | 0.682 → 0.696 | [+0.000, +0.025], 38 / 37 | 0.895 → 0.894 | 0.656 → 0.657 |
| E39 from P1 | s5 p0.3 l10 g4 → s3 p0.4 l2 g4 | 0.579 → 0.716 | [+0.110, +0.165], 140 / 32 | 0.898 → 0.894 | 0.648 → 0.642 |
| E39 from P2 | s3 p0.4 l8 g4 → s3 p0.4 l3 g4 | 0.669 → 0.725 | [+0.041, +0.073], 83 / 22 | 0.902 → 0.900 | 0.664 → 0.666 |

(s = smooth, p = min_p, l = min_len, g = gap; min_len_short 6 throughout.) Choosing on all of val at five speeds
never cost the person anything and removed every collapse: all seven picks have a minimum length of 2–4 frames and gap 4. AzSLD's test at its own speed is level (−0.003 on average, at most −0.006, S3), its unseen sentences level
(+0.001), letters −0.006; AzSLD's test signed faster gains +0.016. M1 (the same speeds on the 166 unseen-learnable
recordings only) is less steady (E38 S1 0.598, E39 P1 0.684): the small subset is what makes the protocol's grid flat
and its pick noisy. The speed-scaled decoders help the person nearly as much as M1a but cost AzSLD (test −0.004 to
−0.008) and letters most (−0.04 to −0.06: a fingerspelled letter is short whatever the signer's speed, so a minimum length
scaled up for slower hands drops letters); they would also need a
port to `continuous.js` (per-frame wrist speed next to the probabilities in `SentenceStream`). Not kept.

**The installed recipe with M1a's decoding.** S2 is the v5 twin whose val chose the shipped decoding; M1a on S2's val
picks smooth 3, min_p 0.4, min_len 2, gap 4 instead of smooth 5, min_p 0.4, min_len 4, gap 2. On S2 itself it is level
on AzSLD's test (0.902, unseen 0.668 → 0.676, letters 0.858 both) and better on the person (above). On the installed
recipe's twin with half of JestDili.az held out (`final_all_ctc_slovo_e38`), against the installed decoding:

| JestDili.az held out (246) | precision | recall | F1 | sign → text WER | paired bootstrap of F1 |
|---|---|---|---|---|---|
| twin, installed decoding, `decode()` | 0.715 | 0.746 | 0.730 | **54.2 %** | |
| twin, M1a's decoding, `decode()` | 0.705 | 0.755 | 0.730 | 55.2 % | [−0.006, +0.005], 8 better / 14 worse |
| twin, installed decoding + sign LM (the browser) | 0.751 | 0.722 | 0.736 | **54.8 %** | |
| twin, M1a's decoding + sign LM | 0.745 | 0.730 | 0.737 | 55.2 % | [−0.004, +0.006], 6 / 7 |

Level in F1 both ways, the text WER 0.4–1.0 points worse: nothing for the shipped model to gain.

### Decision

**Nothing installed.** The sentence model `final_all_ctc500_slovo_e38` and its decoding stay; no backup or `verify_*` run
was needed (the one shared-code change, cfg `seq_speed`, defaults to the old behaviour).
- Speed for AzSLD's windows (S1) is level on the person (+0.008, inside chance) and on AzSLD (unseen learnable −0.010);
  it only makes AzSLD's own people signed faster score better. Not a candidate on one seed.
- The decoder is a lever only for models whose val pick drops short detections; the installed recipe has none to drop
  (0.730 against a best possible 0.733), and M1a's choice for it is level (plain and with the sign LM).
- For the next sentence recipe: choose the decoding as M1a does (all val recordings, F1 averaged over the signers
  sped up 1–2 times, minimum lengths 2 and 3 in the grid). Over seven v5 models it raised the person's mean F1 from
  0.632 to 0.701 and the worst model from 0.438 to 0.654, with AzSLD level. It runs outside notebook 06 for now
  (`valprobs.py` + `select_dec.py`); bringing it into `continuous.evaluate` needs a cached grid scorer (the grid
  over 1,545 recordings at five speeds would take several times notebook 06's current val step).

Scripts and per-run outputs outside git: `D:/chevir/scripts/e46` (e46lib.py, valprobs.py, select_dec.py, summary.py,
jd_grid.py, jd_decode.py, jd_speed.py, score_grid.mjs, the queue scripts), `D:/chevir/e46/probs` (val and test
probabilities of the seven v5 models), `D:/chevir/eval/e46` (JestDili.az grids, selections, twins), run
`D:/chevir/runs/e46_s1_seqspeed`. Commands:

    # S1: E38's S2 command plus seq_speed
    python ml/run_local.py 06 --input D:/chevir/kaggle --out D:/chevir/runs/e46_s1_seqspeed --workers 4 \
      --set "EXCLUDE_HELDOUT = True" --set "TRAIN_ON_VAL = False" --set "JESTDILI_CTC = 'jestdili_sentence_glosses_r4.json'" \
      --set "JESTDILI_FPS = 30.0" --set "SLOVO = 'slovo_azsld.csv'" --set "SLOVO_NEW = 'slovo_new.csv'" --set "SLOVO_NEW_MAX_RANK = 10" \
      --set "RUNS = {'s1_seqspeed': dict(BASE, splice=0.5, weak=0.3, weak_batch=4, weak_every=4, select='f1_unseen_learnable', speed=(0.8, 1.8), seq_speed=(0.8, 1.8))}"
    # decoding chosen on sped-up val (v5 models, the same 804 labels): probabilities once, then the rules
    python D:/chevir/scripts/e46/valprobs.py --models s2_speed=D:/chevir/runs/e38_s2_speed/cont/s2_speed/best.pt ...
    python D:/chevir/scripts/e46/jd_grid.py s2_speed D:/chevir/eval/e38/p_s2_speed      # the person, for scoring only
    python D:/chevir/scripts/e46/select_dec.py s2_speed ...; python D:/chevir/scripts/e46/summary.py

## E46 follow-up — The decoding chosen on sped-up val, inside notebook 06 (M1a; evaluation only)

E46's decoding rule M1a (choose on all val recordings, F1 averaged over their signers sped up 1–2 times, minimum lengths
2 and 3 in the grid) ran only as scripts outside git. It is now part of the training protocol:

- `continuous.evaluate(..., choose_speeds=(1, 1.25, 1.5, 1.75, 2))`: every val recording is also scored as its signer
  signing f times faster (`continuous.faster`: `refill(raw, 30·f, 30)`, the annotations scaled as E46's scripts did,
  each frame label from the nearest source frame), and the decoding is chosen by F1 over all val recordings averaged
  over the speeds (`grid_val.csv` columns `f1_all_x<f>` and `f1_speeds`; `val_x<f>` in metrics.json and summary.csv).
  `choose` (the run's `select`) is then not used. The default `()` chooses as before.
- `continuous.GridScorer`: the val grid from cached runs. Each recording is smoothed once per smoothing value, its
  joined runs are kept per (smooth, gap), and a decoding only filters them; a recording's counts are reused for every
  decoding that keeps the same runs. `evaluate` now scores the val grid of every run with it, default included.
- Notebook 06: `DECODE_SPEEDS = None`, with the E46 recipe documented next to it for the next sentence models:
  `DECODE_SPEEDS = (1, 1.25, 1.5, 1.75, 2)` and `DECODE_GRID['min_len'] = (2, 3, 4, 6, 8, 10)`.

**Exactness, on the CPU** (E46's saved S2 val probabilities, top-12 made dense; `check_grid.py`):

| check | result |
|---|---|
| `GridScorer` against `score()`, 240 decodings (the E46 grid) | every metric identical for all 240: all val (1,545), unseen sentences (166), unseen learnable (166), letters (192); at 1.5 times faster 60 of 60 identical |
| `faster` against E46's `e46lib` | lengths and scaled annotations identical for all 1,545 recordings at 1.25, 1.5, 1.75 and 2 |
| M1a and M0 picks from those probabilities | identical to `select_dec.py`: s3 p0.4 l2 g4 (0.8783744500712853, the same top 5), s5 p0.4 l4 g2 (0.8458781362007168) |
| time for 240 decodings over 1,545 recordings | 2.3 s (plus 10 s to build the cache) against 922 s with `score()` |

**Notebook 06, evaluation only** (`ckpt='s2_speed'`, E38's S2, v5 protocol settings as E39's fixed-decoding run):

| run | val pick | chosen on | val F1 | val unseen learnable | test F1 | test unseen | unseen learnable | letters | side | minutes |
|---|---|---|---|---|---|---|---|---|---|---|
| no `DECODE_SPEEDS` (the protocol) | s5 p0.4 l4 g2 | unseen learnable 0.8459 | **0.8852** | **0.8459** | **0.9022** | 0.6689 | 0.8223 | **0.8577** | **0.8619** | 4.8 |
| `DECODE_SPEEDS` + min_len 2, 3 (M1a) | s3 p0.4 l2 g4 | mean of five speeds 0.8784 | 0.8829 | 0.8401 | 0.9015 | **0.6763** | **0.8313** | 0.8575 | 0.8584 | 8.3 |

- Without the option nothing changed: `grid_val.csv` is identical to E38's own S2 run (all 160 rows, values and order),
  and so are val, offline val, the three val subsets, test, its subsets and the side camera. Its val step took 142 s
  instead of E38's 933 s (the grid via `GridScorer`).
- With the option, notebook 06 picks what E46's M1a picked (smooth 3, min_p 0.4, min_len 2, gap 4), with the same top 5 in
  the same order. Val at the five speeds with it: 0.8829, 0.8882, 0.8831, 0.8749, 0.8627 (mean 0.87836; E46 had 0.87837
  from its top-12 float16 probabilities); test as E46 scored M1a. The val step took 362 s (val streamed at four more speeds).

**Decision.** No model or decoding changed and nothing installed. Notebook 06 keeps `DECODE_SPEEDS = None` so every
earlier command reproduces; the next sentence recipe should set the E46 recipe above (E46: over seven v5 models the
person's mean F1 0.632 → 0.701, the worst model 0.438 → 0.654, AzSLD level).

Scripts and outputs outside git: `D:/chevir/scripts/e46m1a` (check_grid.py, q_eval.sh), `D:/chevir/e46m1a`
(check_grid.out; `input`: junctions to the Kaggle inputs and the S2 run folder), runs `D:/chevir/runs/e46m1a_m0` and
`D:/chevir/runs/e46m1a_m1a`. Commands:

    python ml/run_local.py 06 --input D:/chevir/e46m1a/input --out D:/chevir/runs/e46m1a_m1a --workers 0 \
      --set "EXCLUDE_HELDOUT = True" --set "TRAIN_ON_VAL = False" --set "SLOVO_NEW = 'slovo_new.csv'" --set "SLOVO_NEW_MAX_RANK = 10" \
      --set "DECODE_SPEEDS = (1, 1.25, 1.5, 1.75, 2)" --set "DECODE_GRID['min_len'] = (2, 3, 4, 6, 8, 10)" \
      --set "RUNS = {'s2_speed_m1a': dict(ckpt='s2_speed')}"
    # the protocol: the same without the two DECODE_ settings (--out D:/chevir/runs/e46m1a_m0, run s2_speed_m0)

## E47 — Site numbers and `/icma/` counters: honest results for chevirapp.com, `public/stats.json` (no training)

The website shows outdated model claims, and `/icma/`'s three counters (`src/data/community-stats.js`) are empty. Round
3, session 19: the numbers the site may show, replacement texts for the website person, and a file that feeds the
counters. The site's pages are the website person's: nothing of theirs was edited.

**Numbers** (`docs/SITE_NUMBERS.md`, Azerbaijani with an English copy; replacement texts in AZ, EN and RU). Percentages
are cut, never rounded up (0.669 → 66 %), error rates rounded up (54.8 → 55 %). Each number has one plain sentence,
its source and what it does not mean.

| Shown as | Measure | Source |
|---|---|---|
| **66 %** (the headline) | sign F1 0.669 (precision 0.735, recall 0.613) on AzSLD's 5 test people, sentences none of them trained on (165 recordings): E38's S2, today's sentence recipe on train signers, v5 protocol; known words 0.822 | E38 (`D:/chevir/runs/e38_s2_speed`, metrics.json `test_unseen_sentences`) |
| 90 % | sign F1 0.902 on the same people, all 1,484 test recordings (89 % of their sentences learned from others) | E38 |
| 45 % / 64 % | word model top-1 / top-5 on 340 JestDili.az dictionary clips of AzSLD words (the installed `final_all_words_entry`; JestDili.az is not in its training) | E38 |
| 84 % | word top-1 on AzSLD's 1,290 Words_200 test clips, the recipe on train signers | E38 |
| 73 % (with a caveat) / 65 % | JestDili.az's 246 held-out sentences: F1 0.736 for today's recipe without them; 0.652 for E27's `seq_splice_local`, which never saw the person | E38 |
| 55 % / 61 % | sign → text WER on those 246 sentences, the same two models | E38 |
| 802 words | both models' words after same-sign merges (701 AzSLD, 101 Slovo) | manifests, E28, E29 |
| 3,552 signs | avatar index (786 AzSLD, 2,766 JestDili.az; 362 second signs never chosen by text) | E24, E42 |
| ~30 fps, ~1 s | live `/danis/`: camera, MediaPipe ~31 ms, a word final 1–1.3 s after its sign ends | E35, E40 |

Two findings while checking sources:
- **The roadmap's "new person and camera" sentence number (F1 0.736) is not a fully new person.** Its model is
  today's recipe with the 246 test sentences held out, but CTC-trained on the same person's other 254 sentences (E38:
  `final_all_ctc_slovo_e38`, "CTC on the 254 other JestDili.az sentences"). A model that never saw the person,
  `seq_splice_local` (E27, no JestDili.az), scores 0.652 at 30 fps. The site's headline is therefore AzSLD's unseen
  people on unseen sentences (0.669), where neither the people nor the sentences were trained on; the 0.736 is listed
  only with that explanation. The same applies to the face channel's 0.712 on JestDili.az (E40 fitted it on the other
  254). `docs/ROADMAP.md` (§1, §4 V4, §5 and the note under it) and README called 0.736 "a new person (and camera)";
  both now say the person's other 254 sentences are in training and give the never-seen model's 0.652 / 60.6 %.
- **Old claims on the site, besides "84,85 %", "30 000" and "62 %"**: the source of 84.85 % is not in this log. The
  pipeline's `gradcam` video and the two result videos (`predict`, `recognise`) date from 2026-09-16, before the
  landmark models (E1, October); Grad-CAM is an image-CNN method, so they show an earlier video model. The app has no
  speech output (no speech synthesis anywhere in `src/`), but four texts say "voice". "Outputs are checked by native
  signers" (`difference.item.2`): no native review has happened. `/merheleler/` shows `POST /v1/translate` under "Now":
  no such API exists. The "Hazırkı nəticələr" block is on `/haqqimizda/` now (the home page no longer renders it).

**`public/stats.json`** (`tools/build_site_stats.mjs`), the schema of `.claude/ROUND3.md`:
`{"updated", "vocabulary": {"words": 802, "goal": 1000}, "avatar_signs": {"signs": 3552, "goal": 4000}, "community":
{"qeyd": {"value": 0, "target": 246}, "rey": {"value": 0, "target": 550}, "test": {"value": 0, "target": 150}},
"people": 0}`. Words: labels of the word and the sentence model, minus blank and unknown, spelled and merged by
`sign_merge.json`; the site counts the words both know (802 = 802 = 802 today). Targets: `qeyd` = 3 people × the 82
single-sign prompts of `public/qeyd/prompts.json` (38 missing signs, 32 letters, 12 spelled names; roadmap D4's
minimum of 3, enough to train on two and check on the third); `test` = set C's 150 sentence prompts (a second test set
of set C's size from real corrections); `rey` = the plan's 550, the review package's question count in E36 (the
package has 563 since E43; kept at 550, `REY_TARGET` changes it). Counter values come from session 22's intake report
(`--intake`, `{"qeyd", "rey", "test", "people"}`); without one the file's values are kept, and if no number changed the
date is kept too, so a rerun makes no diff. Decision for `/icma/`: a counter stays hidden until its value is 1 (nothing
is sent yet, so 0 is a placeholder, not a measurement).

**CI check** `tools/verify_site_stats.mjs` (picked up by the `verify_*` loop in `.github/workflows/verify.yml`): exact
keys and types, a real past date, the `community` shape of `src/data/community-stats.js` (only a warning if that file
cannot be imported in Node, so a change of theirs is not blocked), the file equal to a rebuild from the manifests, the
avatar index's count equal to its sign files (3,552), and the builder itself (an intake report sets the values and the
date; a rerun without one keeps both; a negative, fractional or missing count is refused). Changing a number or adding
a key by hand makes it fail.

**The `/icma/` snippet** (`docs/SITE_NUMBERS.md` C3: fetch `/stats.json` once, fill `communityStats`, insert the stat
block before each card's button, keep it hidden on any failure or while 0). Tested in the dev server with the snippet
added to `src/icma/main.js` temporarily (restored byte for byte, not committed): values 12 / 0 / 3 showed "12 / 246"
and "3 / 150" and hid the 0; with no file (Vite answers with HTML, `res.json()` throws) all three stayed hidden; no
console errors.

All 16 `verify_*` scripts, `ci_gates`, `ci_gates --tagger D:/chevir/e33/r2` and `npm run build` pass.

## E48 — Intake, part 1 (session 22a): quality gate, landmarks for training, counters (no training)

Round 3, session 22a: the half of the intake that needs no Google Cloud. Session 21 (the friend's branch
`round3/upload-service`, not merged) uploads each `/qeyd/` recording as one ZIP to a private bucket, with a Firestore
record; 22b will pull them. Built from `docs/UPLOAD.md` §4 and `docs/COMMUNITY.md` §2.1 as they are on the
friend's branches (read with `git show`), `src/qeyd/main.js` (`chevir-qeyd-1`), and for the counters main's
`docs/SITE_NUMBERS.md` and `tools/build_site_stats.mjs`.

**Code** (`tools/intake/`, Python, run as `D:/chevir/venv/Scripts/python -I tools/intake/<script>`):
- `intake.py` runs everything: `D:/chevir/contrib/` → `D:/chevir/intake/<date>/gate.json` and `gate.csv` (one row per
  recording: status, reason, measures; codes inside, local only), `report.json` (counts only) and the landmark stores.
  It refuses an output path inside the repo.
- Input layout (`common.py`): `contrib/clips/<day>/<code>/<upload_id>.zip` with a sidecar `<upload_id>.record.json`
  (the Firestore upload record, written by 22b's pull: the contributor key is not inside the ZIP) and the video if it
  was sent; `contrib/handed/` for ZIPs handed over from `/qeyd/`'s download button (no record, so the signer id comes
  from the code); `contrib/reviews/*.csv`, `contrib/corrections/*.json`; `contrib/looks.csv` for the team's look
  (uid, ok / reject, reason).
- `safezip.py`: every upload is untrusted. Nothing is extracted to disk or run. Only `consent.json` and
  `clips/<prompt>_t<take>.json|webm|mp4` are allowed; any other name, `..`, absolute or backslash paths, duplicate
  names, encryption or another compression method fails the whole ZIP (`zip`). JSON entries are capped at 32 MiB, by
  the header and again while inflating; at most 2,000 entries. JSON is strict (UTF-8, no NaN / Infinity, no duplicate
  keys) and every number is type-checked (no bools or strings), finite and |x| ≤ 100.
- `gate.py`, reason codes (the first one found is the reason; 22b writes it to Firestore): `sha256` (ZIP against the
  record); `zip`; `format` (not chevir-qeyd-1, array lengths, times not increasing, record and clip disagree, an upload
  id that `server/src/ids.js` would not derive from the record, a kind other than the prompt's); `prompt` (unknown, or
  retired in `public/qeyd/prompts.json`); `consent` (no consent.json, a version that is not current: `qeyd-2` by
  default, `--consent` changes it; another code; the record's version differs); `quality` (body < 0.8 or hands < 0.3,
  recomputed from the points as the page does; < 15 fps without a video; longer than the page's limit for the kind
  + 1 s: sign 15 s, letter 8 s, spelled name 20 s, sentence 40 s, never above the server's 45 s; < 10 frames or
  < 0.3 s); `duplicate`; `review` (rejected in looks.csv). Duplicates: the same bytes; the same points under another
  code or prompt (a hash of the arrays); or the same prompt's points within a mean absolute difference of 0.002 with
  the shorter slid inside the longer (a copy re-rounded or re-exported). The first copy that passes stays (recording
  time, then uploads before hand-overs, then server arrival), so a hand-over under old consent cannot block a valid
  upload of the same recording. Below 15 fps with a video the recording passes as `needs_video` (its points are to be
  re-extracted from the video; not converted now). Failed recordings are only marked; deleted records are skipped.
- `convert.py`: passed recordings → `ml/azsl/store.PartWriter` parts and manifests, as `tools/extract_jestdili.py`
  writes them, so `LandmarkStore` and the notebooks read them like AzSLD. `contrib_words`: signs, letters, spelled
  names (manifest `name`, `category`, `kind`, `letter`; split `train`). `contrib_sentences`: set C's dev half (`text`;
  split `dev`). `contrib_test`: set C's test half, test material only, never training (`in_train` = this person also
  has training recordings, for a signer-independent reading). The browser's fields are a subset of the store's (pose
  9 × 3, face 102 × 2, no hand_score); the store's arrays are filled at POSE_IDX and x, y, the rest NaN, so
  `features.reduce()` gets the same input as from the browser. Frames move onto a 30 fps grid by the device's own
  timestamps (linear, NaN beside NaN, as `continuous.refill`): `fps` 30, `src_fps` the device's. New source, new
  signers: `user` = `c-` + a hash of the contributor key (`h-` + a hash of the code for hand-overs); neither the key nor
  the code is in the store, and none of these people is in any test split. The stores are rebuilt from scratch on
  every run, so a deleted or later rejected recording drops out; only a folder carrying the script's marker is
  replaced.
- `counts.py` → `report.json`: `{"qeyd", "rey", "test", "people"}` and breakdowns, the shape
  `node tools/build_site_stats.mjs --intake` reads (targets unchanged: 246, 550, 150). The definitions are main's
  `docs/SITE_NUMBERS.md` (the user's decision of 2026-12-03, "keep main's numbers", over COMMUNITY.md §4, which counted
  set C sentences by their words): `qeyd` accepted single-sign recordings (sign, letter, spelled name) once per
  contributor key and prompt; set C sentence recordings are in no counter and are reported apart (`setc`: recordings
  once per key and prompt, dev and test halves, sentences, words, people); `rey` one person's answer to one question:
  a `/rey/` row whose direction's two ratings are 1–5, or a review-package row with a firm answer (yes, no, other,
  both; unsure is not counted), once per person, release and item; `test` a corrected sentence whose final text
  differs from the first one shown, once (by sentence id once session 20 adds one; until then an edit whose shown text
  is the previous edit's choice on the same page continues that sentence), empty texts and repeats dropped; `people`
  distinct contributor keys with an accepted contribution (a set C recording included; codes only where a file has no
  key). /icma/ shows a counter from 1 and hides it at 0 (SITE_NUMBERS.md C3); nothing in the intake changes that.
- `synth.py` and `check.py`: synthetic ZIPs in the exact format (sinusoid hands, codes SYN-*, fixed keys; written to a
  temp folder, never committed), 36 cases: good sign, letter, spelled name, set C dev and test recordings, a second
  take, another person with the same prompt, a person who picked someone else's code; low body, low hands, 10 fps with
  and without video, too long, old consent, another consent code, a wrong SHA-256, a deleted record, an exact copy
  under another key, a copy re-rounded to 4 decimals, the same points under another prompt, unknown and retired
  prompts, a NaN literal, a short array, a wrong kind, two clips in one upload, a hand-over (STORE, with video), a
  hand-over of an uploaded recording under old consent, a look that rejects and one that confirms; ZIPs with `../`,
  absolute and backslash names, a script, duplicate names, a 40 MiB bomb and a non-ZIP; review CSVs and corrections.
  All 68 checks pass, among them `LandmarkStore` + `features.preprocess` on the 9 converted recordings (656 features,
  finite), no codes or keys in report.json and the manifests, the same report on a rerun, a foreign folder left alone,
  no write inside the repo, nothing written from the unsafe names, `--consent qeyd-2,1` accepting the old version,
  and `build_site_stats.mjs --intake` setting the values with the targets unchanged.
- `pull_contributions.py`: a stub for 22b with UPLOAD.md §4.3's interface (`pull`, `mark --gate`, `reviews`,
  `purge`); no cloud library, no key.

Findings:
- **`chevir-qeyd-1` loses the person's hand.** `clipJson` (`src/qeyd/main.js`, the same on `round3/upload-service`)
  writes `hand: c.hand` ("right" / "left") and then the landmark field `hand` over it, so the hand the person chose
  never reaches the file. The intake stores no hand column. A fix needs a renamed key (for example `dominant`) in
  `/qeyd/`, through session 21 or the website person.
- **`people` counts contributor keys, not codes.** SITE_NUMBERS.md says "distinct contributor codes", but two people
  may pick the same code (UPLOAD.md: codes are not unique, the key keeps them apart), so the intake counts keys. One
  person who sends from two browsers has two keys and counts twice; codes would undercount instead.
- Today's `/qeyd/` writes consent version `1` (a number), so hand-overs from it fail `consent` by default;
  `--consent qeyd-2,1` would accept them if the team decides they may be used.
- UPLOAD.md's pull folder is `data/contrib/`, ROUND3's `D:/chevir/contrib/`: the intake reads `CHEVIR_DATA` (default
  `D:/chevir`). ROUND3 mentions a service key, while UPLOAD.md §8.4 has the intake use the team lead's own Google login
  and no key file; the stub follows UPLOAD.md.

Not done (22b, after session 21 is merged and deployed): the pull and the Firestore statuses, reviews from Firestore,
deletions (remove local copies, rerun), corrections into the NLP test material (checked by hand first), re-extraction
from video below 15 fps, and the threshold for turning missing signs into recognizer classes (the user's). No real
contribution exists yet; nothing was written to `D:/chevir`.

All verify_* scripts, `ci_gates` and `npm run build` pass.
