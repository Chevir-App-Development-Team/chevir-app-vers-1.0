**Table: Which MediaPipe pose model for the avatar lexicon (E10; 40 signs, 37 signers; wrist error = pose wrist against the hand landmarker's wrist; jitter = mean |second difference|)**

| Pose model | Mode | Wrist error px, median / p90 | Jitter mm/frame² | ms/frame |
|---|---|---|---|---|
| lite | IMAGE (the old lexicon) | 18.2 / 40.0 | 36.3 | 41 |
| lite | VIDEO | 20.5 / 41.9 | 15.7 | 21 |
| full | IMAGE | 15.8 / 33.2 | 37.7 | 51 |
| full | VIDEO | 17.3 / 35.9 | 15.9 | 31 |
| heavy | IMAGE | 13.6 / 29.3 | 41.8 | 134 |
| heavy | VIDEO | 15.5 / 30.9 | 18.6 | 108 |

*Source (log): log:ml/EXPERIMENTS.md E10.*

**Table: Which single-camera depth is right: the same moment seen from AzSLD's front and side cameras, the hands' distance in front of the body in a body frame (E11; median [IQR])**

| Forward depth, shoulder widths | Front view | Side view | |front − side| | Correlation front ↔ side |
|---|---|---|---|---|
| pose lite (45,484 wrist moments) | 0.81 [0.60, 1.03] | 0.87 [0.66, 1.05] | 0.14 | 0.21 |
| pose heavy (35,569) | 1.00 [0.74, 1.37] | 1.10 [0.80, 1.38] | 0.12 | 0.79 |

*Source (log): log:ml/EXPERIMENTS.md E11.*

**Table: The avatar lexicon from every AzSLD sign (E10; `tools/measure_hands.mjs` over each word's frames)**

| Check | Old (292, lite IMAGE) | Lite VIDEO, same 292 | Heavy VIDEO, same 292 | New, all 786 |
|---|---|---|---|---|
| Palm from its target, median / p90 | 1.1 / 3.9 cm | 1.2 / 3.6 cm | 1.4 / 4.9 cm | 1.2 / 3.7 cm |
| IK reach error p90 | 2.0 cm | 1.8 cm | 3.9 cm | 1.9 cm |
| Words with the palm in the body (> 5 mm) | 110 (38 %) | 106 (36 %) | 189 | 310 (39 %) |
| Words with the arm in the body | 107 | 119 | 240 | 385 (49 %) |
| Words with a hand out of the frame | 4 | 5 | 2 | 14 (1.8 %) |
| Words with the wrist > 5° past its limit | 119 | 144 | 199 | 413 |
| Words past the wrist's hard ceiling | 9 | 4 | 14 | 21 (2.7 %) |
| Hands through each other in playback | 4 | 2 | 3 | 12 |
| Palm jump per update in playback, p90 | 10.1 cm | 8.7 cm | 8.7 cm | 8.7 cm |

*Source (log): log:ml/EXPERIMENTS.md E10.*

**Table: Real depth makes the arm solver worse (E12; all 786 signs): lite's near-constant depth against heavy's depth with the chest mapping and elbows moved out of the torso**

| Check | lite | lite + chest | heavy | heavy + chest + elbows |
|---|---|---|---|---|
| Palm from its target, median / p90 | 1.2 / 3.7 cm | 1.4 / 4.5 cm | 1.5 / 4.9 cm | 1.3 / 4.6 cm |
| IK reach error p90 | 1.9 cm | 2.4 cm | 3.9 cm | 3.5 cm |
| Words with the palm in the body (> 5 mm) / deepest | 310 / 5.8 cm | 474 / 4.3 cm | 522 / 7.6 cm | 442 / 6.8 cm |
| Words with the arm in the body / deepest | 385 / 5.6 cm | 640 / 4.8 cm | 651 / 8.0 cm | 501 / 5.5 cm |
| Words with a hand out of the frame | 14 | 19 | 9 | 13 |
| Words with the wrist > 5° past its limit / past the hard ceiling | 413 / 21 | 368 / 19 | 540 / 36 | 579 / 39 |
| Hands through each other in playback | 12 | 19 | 8 | 9 |
| Palm jump per update in playback, p90 | 8.7 cm | 9.1 cm | 8.7 cm | 8.8 cm |

*Source (log): log:ml/EXPERIMENTS.md E12.*

**Table: Contact signs (E13): two-handed words whose signers' fingers touch may overlap as much as the signer's own hands (38 words; the other 748 unchanged by construction)**

| Check (all 786 words) | Before | After |
|---|---|---|
| Hands overlapping > 5 mm (words) | 1 | 23 |
| … deeper than the signer's own hands by > 5 mm | 1 | 3 |
| … during playback | 10 | 29 (19 contact words) |
| A hand in the other forearm | 3 | 12 |
| Palm in the body / arm in the body | 304 / 380 | 302 / 381 |
| Wrist past its hard ceiling | 21 | 20 |
| Palm from its target median / p90 | 1.2 / 3.7 cm | 1.2 / 3.7 cm |

*Source (log): log:ml/EXPERIMENTS.md E13.*

**Table: The raised elbow (E28; 500 sampled words): a cost on every cm of elbow above or out beyond the signer's own, in the word IK and the body fix**

| Setting | Right elbow raised (frames) | Words with ≥ 3 raised frames (right / left) | Palm in body (words) | Arm in body | Wrist > 5° over the limit |
|---|---|---|---|---|---|
| before | 9.0 % | 23.4 % / 17.0 % | 248 | 309 | 339 |
| weight 400, 14 / 12 cm | 6.1 % | 14.4 % / 9.4 % | 237 | 325 | 368 |
| weight 600, 17 / 9 cm | 4.2 % | 9.0 % / 4.9 % | 238 | 328 | 389 |
| weight 1200, 18 / 8 cm | 3.6 % | 7.4 % / 3.6 % | 231 | 332 | 396 |

*Source (log): log:ml/EXPERIMENTS.md E28.*

**Table: V3, back-translation: the avatar's sentences read back by the installed sentence model (199 sentences: 49 AzSLD test + 150 set C draft; 3 clock phases; sign F1 over intended signs the model knows). Rows run back to back on the same lexicon and recognizer within each log entry**

| Avatar | Log | Sign F1 | Precision / recall | WER | AzSLD test F1 | Set C F1 | s / sentence |
|---|---|---|---|---|---|---|---|
| old player: fixed waits, no transitions | E34 | 0.543 | 0.484 / 0.619 | 76.0 % | 0.643 | 0.507 | 10.5 |
| natural timing (gaps fitted on AzSLD), spring only | E34 | 0.530 | 0.479 / 0.592 | 76.7 % | 0.644 | 0.489 | 9.7 |
| natural timing + fitted path between signs (A1 default) | E34 | 0.539 | 0.490 / 0.599 | 74.4 % | 0.657 | 0.496 | 9.7 |
| the signers' own lexicon clips, old timing | E34 | 0.699 | 0.602 / 0.835 | 58.9 % | 0.721 | 0.691 | 10.5 |
| before E37 (new avatar file) | E37 | 0.536 | 0.486 / 0.597 | 75.1 % | 0.654 | 0.493 | 9.7 |
| hand orientation: image depth × 2.17 | E37 | 0.616 | 0.547 / 0.705 | 66.3 % | 0.722 | 0.579 | 9.7 |
| … × 2.6 | E37 | 0.601 | 0.535 / 0.685 | 69.2 % | 0.707 | 0.564 | 9.7 |
| … × 1.8 + the avatar's knuckle line | E37 | 0.626 | 0.551 / 0.724 | 67.1 % | 0.737 | 0.586 | 9.7 |
| … × 2.17 + knuckle line | E37 | 0.632 | 0.559 / 0.727 | 65.3 % | 0.724 | 0.599 | 9.7 |
| … × 2.17 + knuckle line + guards (new default) | E37 | 0.624 | 0.554 / 0.713 | 66.5 % | 0.717 | 0.591 | 9.7 |
| the signers' own lexicon clips, natural timing | E37 | 0.676 | 0.569 / 0.833 | 66.4 % | 0.720 | 0.660 | 9.7 |

*Source (raw): data:eval/v3/baseline.json, data:eval/v3/p3_a1.json, data:eval/v3/p3_fixed.json, data:eval/v3/p3_natural.json, data:eval/v3hands/base_new.json, data:eval/v3hands/d18k.json, data:eval/v3hands/d217.json, data:eval/v3hands/d217k.json, data:eval/v3hands/d26.json, data:eval/v3hands/final3.json.*

**Table: The swap test (E37, before the fix; 199 sentences, one clock phase): each sentence played by the avatar and the signers' clips at once, frames mixed, read by the sentence model; recall of the intended signs**

| Frames | all | two-handed | one-handed | first sign | later signs |
|---|---|---|---|---|---|
| avatar | 0.600 | 0.527 | 0.709 | 0.772 | 0.539 |
| signer's clips | 0.837 | 0.810 | 0.877 | 0.878 | 0.823 |
| avatar, clip's hand shape and orientation at the avatar's wrist | 0.835 | 0.824 | 0.851 | 0.888 | 0.816 |
| avatar's hand shape and orientation at the clip's wrist | 0.576 | 0.518 | 0.662 | 0.746 | 0.515 |
| avatar, clip's pose points | 0.549 | 0.480 | 0.652 | 0.695 | 0.497 |
| avatar, clip's right hand (everything) | 0.796 | 0.748 | 0.868 | 0.878 | 0.767 |
| avatar, clip's left hand (everything) | 0.691 | 0.683 | 0.702 | 0.812 | 0.647 |
| avatar, clip's hand detection pattern | 0.620 | 0.538 | 0.742 | 0.797 | 0.557 |
| avatar, clip's image z only | 0.621 | 0.554 | 0.722 | 0.787 | 0.562 |

*Source (raw): data:eval/v3hands/swap_base.json.*

**Table: The swap test after the orientation fix (E37: depth × 2.17 + knuckle line)**

| Frames | all | two-handed | one-handed | first sign | later signs |
|---|---|---|---|---|---|
| avatar | 0.724 | 0.685 | 0.781 | 0.843 | 0.682 |
| signer's clips | 0.837 | 0.810 | 0.877 | 0.878 | 0.823 |
| avatar, clip's hand shape and orientation at the avatar's wrist | 0.843 | 0.830 | 0.861 | 0.898 | 0.823 |
| avatar, clip's right hand (everything) | 0.800 | 0.752 | 0.871 | 0.904 | 0.763 |
| avatar, clip's left hand (everything) | 0.764 | 0.761 | 0.768 | 0.868 | 0.727 |
| avatar, clip's hand detection pattern | 0.715 | 0.679 | 0.768 | 0.843 | 0.669 |
| avatar, clip's image hand shape only | 0.704 | 0.685 | 0.732 | 0.827 | 0.660 |
| avatar, clip's world hand shape only | 0.828 | 0.788 | 0.887 | 0.914 | 0.797 |

*Source (raw): data:eval/v3hands/swap_d217k.json.*

**Table: MediaPipe's image depth is compressed (E37): median angle between the hand orientation from image landmarks (z scaled by k) and from world landmarks, 21,964 hand frames**

| k | 1 (before) | 1.5 | 2 | 2.17 (1/0.46) | 2.5 | 3 | 4 |
|---|---|---|---|---|---|---|---|
| finger direction | 22.8° | 15.7° | 11.4° | 10.6° | 9.8° | 9.7° | 11.2° |
| palm normal | 23.0° | 16.2° | 13.8° | 13.5° | 13.5° | 14.1° | 16.0° |

*Source (log): log:ml/EXPERIMENTS.md E37.*

**Table: What did not raise V3 (E41, one clock phase unless marked) and the directional-verb switch (E43, after the E38 sentence model and the E42 lexicon: a new baseline)**

| Avatar | Log | Sign F1 | WER | AzSLD test F1 | Set C F1 |
|---|---|---|---|---|---|
| E37 code (baseline, 3 phases) | E41 | 0.623 | 66.3 % | 0.716 | 0.591 |
| springs × 2 | E41 | 0.580 | 77.3 % | 0.693 | 0.542 |
| springs × 0.7 | E41 | 0.591 | 69.1 % | 0.705 | 0.551 |
| path ends 120 ms before the gap does | E41 | 0.610 | 68.5 % | 0.711 | 0.574 |
| springs × 2 in transitions only | E41 | 0.606 | 69.3 % | 0.696 | 0.575 |
| finger flexion in the knuckle line's frame | E41 | 0.610 | 67.6 % | 0.707 | 0.576 |
| hand orientation from world landmarks | E41 | 0.615 | 67.6 % | 0.734 | 0.573 |
| halfway between image and world orientation | E41 | 0.620 | 67.1 % | 0.717 | 0.585 |
| A1: learned transition model (MLP) | E41 | 0.619 | 66.9 % | 0.707 | 0.589 |
| A1 medians only | E41 | 0.622 | 66.1 % | 0.716 | 0.589 |
| E41 end state (nothing kept, 3 phases) | E41 | 0.624 | 66.5 % | 0.717 | 0.591 |
| E42 lexicon (3,552 signs), E38 sentence model | E43 | 0.595 | 64.8 % | 0.722 | 0.549 |
| directional verbs, switch off | E43 | 0.595 | 64.8 % | 0.722 | 0.549 |
| directional verbs, switch on | E43 | 0.594 | 64.8 % | 0.722 | 0.546 |

*Source (raw): data:eval/e41/a1.json, data:eval/e41/a1med.json, data:eval/e41/arrive120.json, data:eval/e41/base.json, data:eval/e41/final.json, data:eval/e41/fk.json, data:eval/e41/spring07.json, data:eval/e41/spring2.json, data:eval/e41/tstiff2.json, data:eval/e41/wmid.json, data:eval/e41/worient.json, data:eval/e43/v3_head.json, data:eval/e43/v3_off.json, data:eval/e43/v3_on.json.*

**Table: Later signs are mostly other signs (E41): recall of the intended signs by position; for the 35 classes that occur both first and later, the avatar drops as much as the clips do**

| Position | Avatar | Clips | Same 35 classes: avatar | Same 35 classes: clips |
|---|---|---|---|---|
| first sign | 0.851 (181) | 0.878 | 0.800 | 0.799 |
| middle | 0.641 (396) | 0.795 | 0.723 (later) | 0.737 (later) |
| last | 0.734 (173) | 0.873 |  |  |

*Source (log): log:ml/EXPERIMENTS.md E41.*

**Table: A learned transition model (E41, A1): mean absolute error on the test signers' 6,054 transitions (AzSLD sentence landmarks; palm offsets in shoulder widths)**

| Quantity | E34's fitted path | AzSLD medians | A1 (MLP) |
|---|---|---|---|
| palm offset x (sw) | 0.0168 | 0.0167 | 0.0138 |
| palm offset y (sw) | 0.0220 | 0.0216 | 0.0163 |
| shape blend | 0.1482 | 0.1460 | 0.1421 |
| rotation blend | 0.1323 | 0.1226 | 0.1182 |

*Source (raw): data:eval/e41/a1_rel.json.*

**Table: The lexicon by source (E42; `measure_hands.mjs` over all 3,552 signs, default avatar; shares of signs)**

| Source | Signs | Hand in hand > 5 mm | Placement median / p90 | Palm in body | Arm in body | Out of frame | Wrist > 5° | Over the ceiling |
|---|---|---|---|---|---|---|---|---|
| AzSLD | 786 | 3.9 % | 1.1 / 3.9 cm | 34.7 % | 64.6 % | 4.6 % | 46.6 % | 1.7 % |
| JestDili.az, E24 | 2,387 | 5.1 % | 1.1 / 4.1 cm | 44.3 % | 69.2 % | 20.7 % | 77.8 % | 12.4 % |
| JestDili.az, new | 379 | 5.0 % | 1.1 / 4.1 cm | 38.3 % | 62.8 % | 20.1 % | 74.9 % | 10.6 % |
| AzSLD signs of the same 362 spellings | 325 | 5.8 % | 1.1 / 4.0 cm | 34.8 % | 60.3 % | 4.0 % | 42.5 % | 0.9 % |
| whole lexicon before / after | 3,173 / 3,552 | 4.8 / 4.8 % | 1.1 / 4.1 cm | 41.9 / 41.5 % | 68.0 / 67.5 % | 16.7 / 17.0 % | 70.1 / 70.6 % | 9.8 / 9.9 % |

*Source (log): log:ml/EXPERIMENTS.md E42.*
