# 66 v5 review r8 (out/qingming-v5-3d.mp4)

Reviewer: independent, strict. Scored against docs/31 only. Evidence: 1 fps montage, full frames at the requested timestamps, 0.5 s-step stills over 44-58 s and 72-84 s, ffmpeg volumedetect per 6 s, ebur128, astats, tools/make_soundtrack.py. I did not listen to the audio. File: 1920x1080, 30 fps, 90.0 s, 2700 frames, stereo audio.

## Scores

| Cat | Score | Prior | Basis |
|---|---|---|---|
| A scale/structure | 4.0 | 4.0 | Letterboxed whole-scroll opening (0-5 s), continuous descent into the canal, bridge, gate, street, and a pull-back at 83-90 s. Sparse -> dense -> sparse works. A5 "horizontal pan" is only partly met because the eye-level walk was a user choice. |
| B set pieces | 3.7 | 3.6 | Bridge, camel train (50-56 s, 66-72 s), the 孙羊 caifei-lou gate with its banner (62-66 s), 医铺 with its cart (66-72 s), porters, gate tower. The B1 near-miss (44-50 s) now reads from behind the hero boat, but it is only a mast and hull in front of an arch. No second boat, no hand-waving crowd and no visible gap closing. 说书 (B4) and 纤夫 (B6) are not identifiable. B9 (隐忧) is carried by the caption "太平与险，只隔一桅" only, not by an image. |
| C look/atmosphere | 3.5 | 3.7 | Greyer and less saturated than before, and the silk grain is good. It is still cel-shaded rather than ink: posterised flat dark browns with thick black outlines (bridge underside 44-47 s, gate tower 72-76 s, 彩楼 62-66 s). It has almost no wash gradient and no 飞白. Mid-tones jump from the pale sky to near-black wood, and the 40-72 s middle is a brown/dark block. 留白 survives only as empty sky. Opening and closing frames are the closest to ink. C5 is met by the fade to mist and the seal. No game UI. Caption typography is good, but at 47-58 s the bottom-left caption overlaps porters/hull. Borderline pass at 3.5. |
| D motion | 3.6 | 3.6 | Water ripples, chimney smoke and drifting motes are present. Porters walk with leg swing, with varied phase between neighbours (74.0-74.8 s crops). Camels move. The 74-75 s camera move is fast (large change over 0.2 s) and feels like a whip. Far crowds are tiny near-identical silhouettes in lines (30-34 s, 52-54 s), which looks like arrays. Water is a thin repeating blob texture. |
| E 3D/depth | 4.0 | 4.2 | Strong parallax and a coherent world. No stretching or holes. Slight drop: outlines on large near surfaces are thick and "inked sticker" like. Distant boats (30-34 s, 52 s) are now plausibly in the water. Hero boat at 14-20 s still shows an exposed rounded underside and no wake, so it appears to hover on the surface. |
| F audio | 3.6 | 3.4 | Measured only (not heard). True peak -3.8 dBFS (was -1.8), so no clipping or near-full-scale. Peak count 1. LRA 12.4 LU. |
| G spec | 4.5 | 4.5 | 90 s, 1080p, 30 fps. Black bars are intentional letterbox (0-5 s and 83-90 s). Title and 款 present. Captions do not contradict the facts in docs/31. |

Total average = (4.0 + 3.7 + 3.5 + 3.6 + 4.0 + 3.6 + 4.5) / 7 = 26.9 / 7 = **3.84**. A-F are all >= 3.5 (C is exactly on the line).

## Red lines
1 grey boxes/white models: no. 2 plastic/jarring edges: not hit, but at risk from thick outlines and posterised browns. 3 parallax stretching: no. 4 UI: no. 5 bridge or B1-B3: present. 6 oversaturation: no. 7 scale: no. 8 clone array: not hit for near people; far crowds are borderline. 9 audio clipping: no (peak -3.8 dBFS). 10 text: no. **No red line hit.**

## Verdict: FAIL (3.84 < 4.0). The prior build lineage was 3.86, so the net effect of v5 changes is flat. Gains: B +0.1, F +0.2 (measurable headroom). Losses: C -0.2, E -0.2.

## Audio per 6 s (mean / max dB; S = start second)
0: -36.4/-18.6, 6: -27.1/-13.5, 12: -27.3/-13.7, 18: -29.1/-15.3, 24: -28.5/-14.9, 30: -28.3/-14.7, 36: -26.7/-12.0, 42: -24.2/-8.9, 48: -21.6/-3.8, 54: -24.6/-10.1, 60: -24.3/-10.5, 66: -24.4/-11.0, 72: -24.0/-10.6, 78: -31.6/-16.2, 84: -43.2/-23.9.

Structure: quiet open, steady countryside, rise at 36-54 s with a climax at 48-54 s, held market bed, recede from 78 s and fade out. F2 and F4 are measurably satisfied. The loudness range is wide (LRA 12.4 LU), and 18-36 s is very flat (a 1.5 dB spread). Risks that cannot be measured: synthesised `say` (TTS) vendor cries, which may sound artificial, and the Karplus-Strong plucked instruments being stylised. The script's own comment still says -1.5 dBFS while the file measures -3.8, so the script header should be updated.

## Defects (timestamp)
1. 40-72 s: dark brown posterised mass with thick black outlines (cel look). Wood and roofs have no mid-tone wash. Worst at 44-47 s (bridge underside), 62-72 s (彩楼, 医铺) and 72-76 s (gate tower).
2. 44-50 s: the near-miss is only a mast in front of an arch. There is no visible second craft or distance closing, so there is no 将撞未撞 tension. At 47 s a flat brown mast pole fills 1/3 of the frame with no texture.
3. 47-58 s: the caption (bottom-left) overlaps porters and hull. The 29-35 s water rise is nice but the caption is not in place.
4. 14-20 s and 24-34 s: boats still show their rounded underside, with no wake or contact darkening.
5. 74-75 s: whip camera movement, abrupt content change in 0.2 s. 76-80 s: the street camera shows a tall wall of near-identical porter silhouettes.
6. 30-34 s and 52-54 s: far crowds and camels are tiny repeating silhouettes in lines (an array look).
7. Missing 说书场 and 纤夫; no visual 隐忧 beyond the caption.
8. Water texture is a repeating blob pattern (e.g. 20-34 s).
9. Audio: TTS vendor cries and the narrow dynamics at 18-36 s are not verified by ear.

## Top 5 improvements by impact
1. Ink grade: replace posterisation with a soft wash (tonal gradients, paper-colour lift in the shadows, thinner and broken outlines with 飞白, cap the darkest values near 25-30% grey). This is the biggest lever for C (+0.5), E, and the overall "神韵".
2. Build a real 将撞未撞: add a second boat or a boatman waving a pole in the frame, with the gap between the mast and arch closing, plus crowd hands and heads on the bridge parapet. Hold it 3+ s, with shout audio synced. Lifts B1 and B9.
3. Give 留白 back to the middle: add mist banks, fade the mid-ground to paper, and drop the density in the 40-60 s wide shots. Reserve the dark mass for the single hero object.
4. Waterline: a darker contact line, wake/ripple rings, and draft shadow under each hull, plus a wash-style flowing water texture. Fixes D1 and the hovering boats.
5. Add B4 and B6 (a storyteller circle, trackers pulling a boat) and break up far crowd lines with varied spacing and speed. Smooth the 74-75 s camera move. Then do a by-ear listening pass on the TTS cries and widen the 18-36 s dynamics.
