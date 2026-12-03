**Table: AzSLD landmarks extracted with MediaPipe (E1)**

| Subset | Items | Frames | Median length | Hand found | Both hands | Face |
|---|---|---|---|---|---|---|
| Words_200 clips | 8,557 | 186,934 | 20 | 0.971 | 0.524 | 0.998 |
| Sentences, frontal camera | 10,189 | 2,177,018 | 197 | 0.805 | 0.495 | 1.000 |
| Sentences, side camera (Cam1) | 9,571 | 2,011,680 | 195 | 0.785 | 0.347 | not extracted |
| Fingerspelling images | 7,359 | – | – | 0.935 (static 0.931, dynamic 0.935) | – | – |

*Source (log): log:ml/EXPERIMENTS.md E1.*

**Table: Signer-independent split: how the pseudo-signer grouping was made leak-free (E2)**

| Split | Method | Pseudo-signers | Signers train / val / test | Closest pair across splits | Verdict |
|---|---|---|---|---|---|
| v1 | sittings (15-min gap) → session centroids → average linkage 0.45 | 35 | 23 / 7 / 5 | not measured | superseded |
| v2–v3 | v1 + merging clusters whose centroids are ≥ 0.40 alike | 20 | 14 / 3 / 3 | 0.493 (cluster centroids) | rejected: chained different people |
| v4 | v1 + tying clusters with centroids ≥ 0.40 alike into split groups | 35 | 25 / 5 / 5 | 0.398 by centroids, 0.67 by sittings | rejected: sitting-level leaks (test p030 ~ train p011 at 0.58–0.67) |
| v5 | sittings clustered at 0.60; tie if any two sittings are ≥ 0.50 alike | 38 | 24 / 5 / 9 | 0.492 (sittings) | rejected: two people per row (seen on the contact sheet) |
| v6 | recordings clustered at 0.55; tie if any two (sitting, signer) units are ≥ 0.50 alike | 39 (6 with < 20 recordings) | 27 / 7 / 5 | 0.492 (units) | current (committed in `ml/splits/`) |

*Source (log): log:ml/EXPERIMENTS.md E2.*

**Table: Isolated-sign recognition on the 200-word benchmark, split v6: features, seeds and the face (E3 runs 3-5; test = 5 unseen signers; W = Words_200 clips, S = sentence-cut signs)**

| Run | Features | Best epoch | W top-1 | W top-5 | W macro-F1 | W balanced | S top-1 | S macro-F1 |
|---|---|---|---|---|---|---|---|---|
| 3, seed 0 | 656 | 58 | 0.853 | 0.981 | 0.835 | 0.850 | 0.858 | 0.853 |
| 4a, seed 1 | 656 | 39 | 0.775 | 0.985 | 0.825 | 0.846 | 0.829 | 0.853 |
| 4b, seed 2 | 656 | 41 | 0.822 | 0.981 | 0.830 | 0.847 | 0.848 | 0.848 |
| 4c, hands only | 382 | 35 | 0.820 | 0.985 | 0.833 | 0.849 | 0.846 | 0.837 |
| 4d, no face, seed 0 | 400 | 45 | 0.878 | 0.986 | 0.863 | 0.884 | 0.868 | 0.852 |
| 4e, 100 epochs | 656 | 84 | 0.843 | 0.977 | 0.825 | 0.844 | 0.861 | 0.849 |
| 5a, no face, seed 1 | 400 | 55 | 0.854 | 0.985 | 0.849 | 0.867 | 0.870 | 0.856 |
| 5b, no face, seed 2 | 400 | 44 | 0.852 | 0.986 | 0.830 | 0.856 | 0.863 | 0.846 |
| 5c, no face + face flag dropped 0.5 | 400 | 38 | 0.788 | 0.982 | 0.802 | 0.825 | 0.839 | 0.833 |
| 5d, all + face dropout 0.5 | 656 | 48 | 0.851 | 0.983 | 0.848 | 0.863 | 0.863 | 0.850 |
| mean ± sd, all features, 3 seeds |  |  | 0.817 ± 0.039 | 0.983 ± 0.002 | 0.830 ± 0.005 | 0.847 ± 0.002 | 0.845 ± 0.015 | 0.851 ± 0.003 |
| mean ± sd, no face, 3 seeds |  |  | 0.861 ± 0.015 | 0.986 ± 0.001 | 0.847 ± 0.016 | 0.869 ± 0.014 | 0.867 ± 0.004 | 0.851 ± 0.005 |

*Source (raw): results:run3_split_v6/metrics.json, results:run4/summary.csv, results:run5/summary.csv.*

**Table: From 200 words to every learnable gloss, the side camera and the browser model (E3 runs 7-12; test signers; "face off" = scored without face points, as in the browser)**

| Run | Labels | Side camera | Face | W macro-F1 (face off) | S top-1 | S macro-F1 | Side view top-1 / macro-F1 | Open-set acc. |
|---|---|---|---|---|---|---|---|---|
| 7b: 200 words + unknown, checkpoint on open-set acc. | 201 | no | with | 0.821 | 0.838 | 0.827 | – | 0.864 |
| 8a: every learnable word, seed 1 | 769 | no | with | 0.830 | 0.833 | 0.786 | – | 0.830 |
| 8b: every learnable word, seed 2 | 769 | no | with | 0.833 | 0.831 | 0.790 | – | 0.829 |
| 9a: spelling variants merged | 757 | no | with | 0.838 | 0.837 | 0.800 | 0.451 / 0.405 | 0.835 |
| 9b: + side camera, seed 1 | 757 | yes | with | 0.801 | 0.844 | 0.807 | 0.779 / 0.749 | 0.842 |
| 9c: + side camera, seed 2 | 757 | yes | with | 0.799 | 0.846 | 0.808 | 0.788 / 0.750 | 0.843 |
| 10a: side camera, no face, seed 1 | 757 | yes | none | 0.850 | 0.850 | 0.815 | 0.797 / 0.756 | 0.848 |
| 10b: side camera, no face, seed 2 | 757 | yes | none | 0.846 | 0.851 | 0.811 | 0.789 / 0.755 | 0.849 |
| 11: 10a on train + val signers (browser) | 757 | yes | none | 0.862 | 0.850 | 0.826 | 0.810 / 0.778 | 0.847 |
| 12: 10a without the 49 held-out sentences | 757 | yes | none | 0.811 | 0.826 | 0.746 | 0.761 / 0.688 | 0.823 |

*Source (raw): results:run10/side_noface_s1/vocab.json, results:run10/side_noface_s2/vocab.json, results:run10/summary.csv, results:run11/final_side_noface/vocab.json, results:run11/summary.csv, results:run12/side_noface_s1_noheld/vocab.json, results:run12/summary.csv, results:run7/summary.csv, results:run8/all_words_s1/vocab.json, results:run8/all_words_s2/vocab.json, results:run8/summary.csv, results:run9/side_s1/vocab.json, results:run9/side_s2/vocab.json, results:run9/spell_s1/vocab.json, results:run9/summary.csv.*

**Table: Word mode on whole sentence recordings of unseen signers: the isolated-sign model cuts the stream (E6, notebook 05; settings chosen on val, test scored once; all annotated signs)**

| Word model | Val F1 | Test precision | Test recall | Test F1 | Test WER | Test F1, word forms merged | Oracle top-1 (boundaries given) |
|---|---|---|---|---|---|---|---|
| 7b (200 words + unknown) | 0.641 | 0.699 | 0.488 | 0.575 | 0.567 | 0.769 | 0.519 |
| 8a (768 words) | 0.779 | 0.785 | 0.745 | 0.765 | 0.319 | 0.789 | 0.829 |
| 8b (768 words) | 0.765 | 0.752 | 0.767 | 0.759 | 0.331 | 0.790 | 0.829 |
| 10a (+ side camera, no face) | 0.767 | 0.750 | 0.795 | 0.772 | 0.345 | 0.793 | 0.842 |
| 10b (+ side camera, no face) | 0.759 | 0.776 | 0.763 | 0.769 | 0.320 | 0.797 | 0.843 |
| 11 (train + val signers, browser) | fixed | 0.743 | 0.795 | 0.768 | 0.350 | 0.793 | 0.842 |
| 12 (without the held-out sentences) | 0.750 | 0.751 | 0.730 | 0.740 | 0.346 | 0.771 | 0.818 |

*Source (raw): results:wordmode10/summary.json, results:wordmode5/summary.json, results:wordmode7/summary.json, results:wordmode9/summary.json.*

**Table: Continuous recognition under the fair protocol (E7 v5): nothing has seen the 49 held-out sentences; checkpoint and decoding chosen on val unseen sentences; test = 5 unseen signers**

| System | Best epoch | Val unseen, learnable F1 | Test F1, all recordings | Test F1, seen sentences (1,319) | Test F1, unseen sentences (165) | Unseen, learnable words | Side view F1 |
|---|---|---|---|---|---|---|---|
| word mode, run 12 (isolated-sign model) | – | – | – | 0.795 | 0.572 | 0.702 | – |
| continuous, whole recordings (`seq_plain`) | 48 | 0.747 | 0.905 | 0.941 | 0.581 | 0.718 | 0.886 |
| continuous, half spliced (`seq_splice`) | 59 | 0.811 | 0.892 | 0.924 | 0.621 | 0.774 | 0.859 |
| continuous, 24-64-frame windows (`seq_short`) | 57 | 0.758 | 0.883 | 0.916 | 0.595 | 0.747 | 0.854 |

*Source (raw + log): log:ml/EXPERIMENTS.md E7, results:cont3/summary.csv.*

**Table: Every sentence-model recipe change under the v5 protocol (train signers only, held-out sentences out of training, epoch and decoding chosen on val unseen sentences; one seed each)**

| Change | Log | Best epoch | Val unseen, learnable | Test F1 | Test unseen | Unseen, learnable | Letters | Side view |
|---|---|---|---|---|---|---|---|---|
| half of the samples spliced (`seq_splice`), Kaggle | E7 | 59 | 0.810 | 0.897 | 0.625 | 0.779 | 0.875 | 0.863 |
| three quarters spliced | E7 | 52 | 0.797 | 0.861 | 0.599 | 0.754 | – | 0.818 |
| spliced signs drawn n^-0.5 | E7 | 52 | 0.797 | 0.887 | 0.617 | 0.779 | – | 0.848 |
| half the windows at 8-30 fps | E7 | 51 | 0.818 | 0.897 | 0.637 | 0.794 | – | 0.862 |
| 15 % spelled letter runs | E7 | 47 | 0.793 | 0.889 | 0.619 | 0.782 | 0.857 | 0.854 |
| 30 % spelled letter runs | E7 | 44 | 0.815 | 0.892 | 0.633 | 0.802 | 0.867 | 0.854 |
| `seq_splice` again, this PC (baseline) | E27 | 53 | 0.788 | 0.899 | 0.650 | 0.804 | 0.865 | 0.864 |
| + the outside signer's isolated clips | E27 | 45 | 0.827 | 0.895 | 0.641 | 0.789 | 0.855 | 0.858 |
| + weight averaging (EMA) | E27 | 59 | 0.811 | 0.901 | 0.653 | 0.801 | 0.860 | 0.862 |
| + spliced in corpus word order | E27 | 55 | 0.819 | 0.900 | 0.642 | 0.800 | 0.871 | 0.869 |
| + CTC on 254 JestDili.az sentences | E27 | 60 | 0.838 | 0.900 | 0.653 | 0.799 | 0.853 | 0.859 |
| CTC + Slovo signs (101 new classes) | E29 | 44 | 0.836 | 0.895 | 0.656 | 0.806 | 0.854 | 0.838 |
| … CTC sentences at 30 fps (S1) | E38 | 46 | 0.841 | 0.894 | 0.653 | 0.807 | 0.837 | 0.852 |
| … S1 + speed 0.8-1.8 (S2) | E38 | 48 | 0.846 | 0.902 | 0.669 | 0.822 | 0.858 | 0.862 |
| … speed 0.8-1.8 alone (S3) | E38 | 32 | 0.830 | 0.885 | 0.649 | 0.789 | 0.846 | 0.829 |
| S2 from the masked-frame encoder (P1) | E39 | 48 | 0.847 | 0.898 | 0.647 | 0.802 | 0.847 | 0.863 |
| S2 from the masked + contrastive encoder (P2) | E39 | 58 | 0.846 | 0.902 | 0.664 | 0.816 | 0.852 | 0.861 |
| S2 + speed 0.8-1.8 for AzSLD windows | E46 | 56 | 0.833 | 0.903 | 0.669 | 0.812 | 0.860 | 0.857 |
| S2 with the decoding chosen on sped-up val (M1a) | E46 | 48 | 0.840 | 0.901 | 0.676 | 0.831 | 0.858 | 0.858 |

*Source (raw): data:runs/e29_v5_slovo/cont/summary.csv, data:runs/e38_s1_fps/cont/summary.csv, data:runs/e38_s2_speed/cont/summary.csv, data:runs/e38_s3_speed50/cont/summary.csv, data:runs/e39_s1_p1/cont/summary.csv, data:runs/e39_s2_p2/cont/summary.csv, data:runs/e46_s1_seqspeed/cont/summary.csv, data:runs/e46m1a_m1a/cont/summary.csv, data:runs/v5_base/cont/summary.csv, data:runs/v5_corpus/cont/summary.csv, data:runs/v5_ctc/cont/summary.csv, data:runs/v5_ema/cont/summary.csv, data:runs/v5_jd/cont/summary.csv, results:cont_v12/summary.csv, results:cont_v14/summary.csv, results:cont_v8/summary.csv.*

**Table: The browser's sentence model on AzSLD (all 34 train + val signers, every sentence; test = 5 unseen signers, sentences known) and slower cameras (E7 v6, v7, v12; E15 v15)**

| Model | Labels | Test precision | Test recall | Test F1 | Test WER | Side view F1 | Camera 15 fps F1 | Camera 10 fps F1 |
|---|---|---|---|---|---|---|---|---|
| final_splice, decoding of v5 | 734 | 0.939 | 0.915 | 0.927 | 0.105 | 0.897 | – | – |
| final_splice, short minimum for letters (v7) | 734 | 0.938 | 0.924 | 0.931 | 0.097 | 0.902 | 0.927 | 0.922 |
| final_merged, reviewed word-form merges (v15) | 703 | 0.943 | 0.926 | 0.935 | 0.091 | 0.902 | – | – |

*Source (raw): results:cont_final/summary.csv, results:cont_v12/summary.csv, results:cont_v15/summary.csv.*

**Table: The outside signer (JestDili.az, 500 sentences) against AzSLD's 39 signers: per signer the median over their sentence recordings (E38)**

| Measure | AzSLD signers min / median / max | AzSLD test people | JestDili.az | AzSLD signers below |
|---|---|---|---|---|
| frame rate (fps) | 30 / 30 / 30 | 30 | 50 | all |
| wrist speed, median (shoulder widths/s) | 0.14 / 0.61 / 1.14 | 0.53 | 1.01 | 36 of 39 |
| wrist speed, 90th percentile | 1.56 / 2.18 / 2.86 | 2.08 | 3.68 | all |
| signing time per sentence (s, hands up) | 2.03 / 4.83 / 10.30 | 5.10 | 2.68 | 1 of 39 |
| a hand detected (share of frames) | 0.40 / 0.74 / 1.00 | 0.99 | 0.79 | 20 of 39 |
| both hands detected | 0.17 / 0.42 / 0.97 | 0.65 | 0.36 | 17 of 39 |
| shoulder width (of frame height) | 0.26 / 0.31 / 0.36 | 0.31 | 0.33 | 32 of 39 |
| hips inside the frame | 0.00 / 0.98 / 1.00 | 1.00 | 0.04 | 2 of 39 |
| hand size (wrist to middle knuckle, image) | 0.18 / 0.23 / 0.27 | 0.21 | 0.23 | 20 of 39 |
| right hand's share of hand movement | 0.41 / 0.63 / 0.86 | 0.60 | 0.68 | 29 of 39 |

*Source (raw): data:eval/e38/stats.csv.*

**Table: Scored the same way, the outside signer is level with AzSLD's own test people on new sentences (E38: sign F1 against the Azerbaijani text by word stem, order ignored; JestDili.az at 30 fps)**

| Sentence model | AzSLD test people, seen sentences | AzSLD test people, unseen sentences | JestDili.az held out (246) |
|---|---|---|---|
| `seq_splice_local` (no JestDili.az) | 0.791 (WER 32.5 %) | 0.606 (WER 58.4 %) | 0.652 (WER 60.6 %) |
| `e29_v5_slovo` (CTC on 254 JestDili.az sentences) | 0.789 (33.4 %) | 0.623 (57.1 %) | 0.682 (59.0 %) |

*Source (log): log:ml/EXPERIMENTS.md E38.*

**Table: The outside signer (JestDili.az: a person and camera outside AzSLD; sentence models from E27 on train on 254 of their sentences) before and after E38, and the unseen-sentence target R1**

| Measure | Before E38 (as measured) | Before E38, at 30 fps | After E38 |
|---|---|---|---|
| word model, old words top-1 / top-5 (340 clips, whole clip) | 0.426 / 0.603 | 0.426 / 0.603 | 0.453 / 0.641 |
| word model, new words (103) | 0.553 / 0.796 | 0.553 / 0.796 | 0.660 / 0.845 |
| sentence model, held-out twin of the installed recipe, sign LM: F1 / WER | 0.703 / 57.5 % | 0.720 / 55.3 % | 0.736 / 54.8 % |
| AzSLD unseen test sentences, v5 protocol: F1 all / known words (R1) | 0.656 / 0.806 |  | 0.669 / 0.822 (S2) |

*Source (log): log:ml/EXPERIMENTS.md E38.*

**Table: The word model on the outside signer: JestDili.az dictionary clips of AzSLD words (old) and of the 101 classes added from Slovo (new), at the browser's 30 fps; AzSLD test = 5 unseen signers (the installed models trained on them, so no AzSLD score)**

| Word model | Log | AzSLD W macro-F1 | AzSLD S macro-F1 | Old words top-1 / top-5 | Old, activity span top-1 | Old, app's window top-1 | New words top-1 / top-5 |
|---|---|---|---|---|---|---|---|
| random start, 858 labels (`w_r4_v10`) | E28 | 0.851 | 0.815 | 0.412 / 0.588 | 0.432 | 0.450 | 0.583 / 0.845 |
| + hands rising and dropping (entry 0.5) | E38 | 0.867 | 0.816 | 0.438 / 0.629 | 0.435 | 0.462 | 0.592 / 0.854 |
| … from the masked-frame encoder (P1) | E39 | 0.841 | 0.816 | 0.441 / 0.609 | 0.426 | 0.462 | 0.650 / 0.845 |
| … from the masked + contrastive encoder (P2) | E39 | 0.856 | 0.816 | 0.441 / 0.650 | 0.450 | 0.447 | 0.592 / 0.845 |
| … from P2, pretrained layers at 0.3 × lr | E39 | 0.852 | 0.800 | 0.403 / 0.615 | 0.421 | 0.453 | 0.553 / 0.864 |
| installed before E38 (all signers) | E28 | – | – | 0.426 / 0.603 | 0.450 | 0.471 | 0.553 / 0.796 |
| installed after E38 (all signers, entry 0.5) | E38 | – | – | 0.453 / 0.641 | 0.441 | 0.468 | 0.660 / 0.845 |

*Source (raw): data:eval/e38/w_final_entry.json, data:eval/e38/w_installed.json, data:eval/e38/w_r4_v10.json, data:eval/e38/w_w1.json, data:eval/e39/w_w1_p1.json, data:eval/e39/w_w2_p2.json, data:eval/e39/w_w3_p2lr.json, data:runs/e38_w1_entry/train/summary.csv, data:runs/e39_w1_p1/train/summary.csv, data:runs/e39_w2_p2/train/summary.csv, data:runs/e39_w3_p2lr/train/summary.csv, data:runs/w_r4_v10/train/summary.csv.*

**Table: Russian Sign Language (Slovo, 194 people) for AzSL words: initialization against clips as training data, on the outside signer by whether the word is in the RSL-AzSL map (E27, map v2)**

| Word model | Mapped words (112 clips) | Other words (228) | All (340) |
|---|---|---|---|
| run 13 (installed: all signers) | 0.464 / 0.652 | 0.368 / 0.526 | 0.400 / 0.568 |
| Slovo init (train signers) | 0.455 / 0.634 | 0.351 / 0.518 | 0.385 / 0.556 |
| Slovo clips, map v1 | 0.554 / 0.759 | 0.325 / 0.482 | 0.400 / 0.574 |
| Slovo clips, map v1, weight 0.3 | 0.554 / 0.768 | 0.298 / 0.500 | 0.382 / 0.588 |
| Slovo clips, map v2 | 0.607 / 0.804 | 0.338 / 0.500 | 0.426 / 0.600 |

*Source (log): log:ml/EXPERIMENTS.md E27.*

**Table: Self-supervised pretraining (E39): a linear probe on the frozen encoder, Words_200 clips of train signers to val signers (200 words)**

| Encoder | Val top-1 | Val macro-F1 |
|---|---|---|
| random initialization | 0.714 | 0.607 |
| P1 after 3 epochs | 0.705 | 0.607 |
| P1 (masked frames) | 0.726 | 0.647 |
| P2 (masked + contrastive) | 0.762 | 0.684 |

*Source (log): log:ml/EXPERIMENTS.md E39.*

**Table: Sentence models from the pretrained encoders with one decoding held fixed (E39; v5 protocol; JestDili.az = 246 held-out sentences of the outside signer, F1 / sign-to-text WER)**

| Start | Test F1 | Test unseen | Unseen, learnable | Letters | Side view | JestDili.az held out |
|---|---|---|---|---|---|---|
| random (E38 S2) | 0.902 | 0.669 | 0.822 | 0.858 | 0.862 | 0.692 / 60.8 % |
| masked frames (P1) | 0.896 | 0.643 | 0.789 | 0.843 | 0.859 | 0.706 / 58.2 % |
| masked + contrastive (P2) | 0.901 | 0.664 | 0.813 | 0.848 | 0.860 | 0.723 / 56.9 % |

*Source (raw + log): data:runs/e39_fixdec/cont/summary.csv, log:ml/EXPERIMENTS.md E39.*

**Table: Choosing the decoding for fast signing (E46): mean over seven v5 sentence models; every rule chooses on AzSLD val only; JestDili.az = the outside signer's 246 held-out sentences**

| Rule | JestDili.az F1, mean (worst model) | AzSLD test F1 | Test unseen | Unseen, learnable | Letters | Test signed 1.5 × faster |
|---|---|---|---|---|---|---|
| M0: the protocol (val unseen learnable, min_len 4-10) | 0.632 (0.438) | 0.897 | 0.658 | 0.808 | 0.850 | 0.876 |
| M0x: + min_len 2, 3 | 0.635 (0.438) | 0.896 | 0.658 | 0.806 | 0.849 | 0.875 |
| M1: unseen learnable, F1 averaged over 5 speeds | 0.686 (0.598) | 0.894 | 0.659 | 0.811 | 0.847 | 0.892 |
| M1a: all val, F1 averaged over 5 speeds | 0.701 (0.654) | 0.894 | 0.659 | 0.809 | 0.844 | 0.892 |
| M2: speed-scaled min_len (recording) | 0.692 (0.624) | 0.889 | 0.649 | 0.796 | 0.814 | 0.865 |
| M3: M2 chosen on sped-up val | 0.697 (0.656) | 0.893 | 0.656 | 0.807 | 0.813 | 0.883 |
| M4: speed-scaled min_len (segment) | 0.694 (0.630) | 0.891 | 0.651 | 0.799 | 0.791 | 0.876 |
| M5: M4 chosen on sped-up val | 0.696 (0.652) | 0.889 | 0.652 | 0.803 | 0.790 | 0.881 |

*Source (raw): data:eval/e46/summary.json.*

**Table: Fingerspelled letters from the hand alone (E8; top-1 / macro-F1 over 32 letters; test = unseen signers, photo contributors and clip runs)**

| Model | Test all | Sentences | Side view | Phone photos | Moving-letter clips |
|---|---|---|---|---|---|
| previous app model (20 frames × image points) | 0.214 / 0.278 | 0.167 / 0.177 | 0.121 / 0.139 | 0.830 / 0.809 | 0.196 / 0.166 |
| hand shape + movement (train signers) | 0.917 / 0.872 | 0.951 / 0.887 | 0.902 / 0.807 | 0.837 / 0.798 | 0.922 / 0.887 |
| + the hand's place in the image | 0.920 / 0.872 | 0.951 / 0.889 | 0.902 / 0.809 | 0.837 / 0.799 | 0.951 / 0.930 |
| hand shape + movement, train + val (installed) | 0.933 / 0.893 | 0.963 / 0.923 | 0.921 / 0.858 | 0.852 / 0.810 | 0.931 / 0.923 |

*Source (raw): results:letters1/summary.csv, results:letters2/summary.csv.*

**Table: Letters on another person: JestDili.az's 32 alphabet photos (E30; static letters only carry a hand shape; jittered = 30 augmented copies of each photo)**

| Letter model | Top-1 (32) | Top-3 | Static right (of 24) | Moving right (of 8) | Mirrored top-1 | Jittered top-1 | p(right letter) |
|---|---|---|---|---|---|---|---|
| train signers only (E8) | 0.531 | 0.688 | 17 | 0 | 0.531 | 0.552 | 0.495 |
| train + val (E8, installed until E30) | 0.594 | 0.719 | 19 | 0 | 0.562 | 0.569 | 0.516 |
| all AzSLD signers (installed) | 0.594 | 0.781 | 19 | 0 | 0.625 | 0.622 | 0.541 |

*Source (raw): data:eval/letters_jestdili/scores.json.*

**Table: All 32 letters in live signing: the letter model rereads each letter the sentence model finalizes (E44; AzSLD test, both models blind to the test people)**

| Rule | Precision | Recall | F1 | Letters changed |
|---|---|---|---|---|
| sentence model alone | 0.786 | 0.794 | 0.790 | – |
| + letter model, p ≥ 0.5 | 0.783 | 0.791 | 0.787 | 37 |
| + letter model, p ≥ 0.6 | 0.786 | 0.794 | 0.790 | 29 |
| + letter model, p ≥ 0.7 | 0.791 | 0.799 | 0.795 | 20 |
| + letter model, p ≥ 0.8 | 0.790 | 0.798 | 0.794 | 14 |

*Source (raw): data:eval/e44/refine_final_hand.json.*

**Table: Questions from the face (E31, E40): "a question sign among the recognized signs, or the face"; AzSLD test people (1,476 recordings, 338 questions) and JestDili.az held out (240, 43 questions)**

|  | AzSLD test people | JestDili.az held out |
|---|---|---|
| F1 (P / R), E31's recognizer | 0.803 (0.875 / 0.743); E31 0.769 (0.755 / 0.784) | 0.660 (0.808 / 0.558); E31 0.523 (0.773 / 0.395) |
| F1 (P / R), installed twin | 0.828 (0.880 / 0.781); E31 0.788 (0.759 / 0.820) | 0.712 (0.823 / 0.628); E31 0.588 |
| statements marked as questions | 3.2 % (E31 7.6 %) | 2.9 % (E31 2.5 %) |
| yes/no / wh recall, E31's recognizer | 0.66 / 0.81 (E31 0.73 / 0.83) |  |
| paired bootstrap against E31, ΔF1 95 % | [+0.001, +0.069] / [+0.008, +0.070] | [+0.038, +0.256] / [+0.021, +0.241] |
| F1 95 % (recordings resampled), P(F1 ≥ 0.80) | [0.769, 0.835], 0.57 / [0.794, 0.858], 0.95 |  |
| per test signer, E31 → shipped (installed twin) | p001 0.847 → 0.862, p002 0.818 → 0.804, p021 0.599 → 0.762, p038 0.73 → 0.83 |  |

*Source (log): log:ml/EXPERIMENTS.md E40.*

**Table: What the face channel tried (E40; question F1, AzSLD test with E31's recognizer / the installed twin; choices by 6-fold signer cross-validation plus half of JestDili.az)**

| Variant | Selection score | AzSLD test | JestDili.az held out |
|---|---|---|---|
| E31 (installed until now): face yes/no ≥ 0.725 |  | 0.769 / 0.788 | 0.523 / 0.588 |
| E31's model, threshold on the logit minus the person's offset (online, k0 10) |  | 0.804 / 0.828 | 0.568 / 0.625 |
| yes/no head trained on the 34 train + val signers, fixed threshold | 0.761 | 0.787 / 0.815 | 0.548 / 0.594 |
| + the person's offset (online, k0 10) | 0.759 | 0.811 / 0.836 | 0.561 / 0.622 |
| + a combiner with the signs (question word, SƏN / SİZ), fitted on AzSLD | 0.808 | 0.799 / 0.824 | 0.708 / 0.747 |
| + JestDili.az's other half in the combiner (shipped) | 0.823 | 0.803 / 0.828 | 0.660 / 0.712 |

*Source (log): log:ml/EXPERIMENTS.md E40.*
