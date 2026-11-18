# 60 v5 ink3d review r2 (out/qingming-v5-ink3d.mp4, judged from the video only)

Method: 1 fps stills of all 90 s (contact sheets), 2 fps around 10-12 s, 1 fps zooms on 47-52 s and 72-84 s, per-second mean luma (signalstats), volumedetect per 6 s window. Audio is **unverified by ear**.

## Verdict: FAIL (total ~3.2; red lines 3 and 5 hit)

## Clipping / dark-frame audit
- Mean luma per second: min 54 (t=50 s), next 65 (t=7 s). **No frame below 40.** Range 54-112, no black frames beyond the intended letterbox bars.
- **t=10-11.5 s: still broken (the "floating slab" was NOT fixed).** The camera sits at/below the terrain edge: a dark elliptical ground slab hangs in mid-air, porters' feet and baskets dangle over a void, ground/water edge exposed and the paper background visible beneath. Reads as a geometry glitch (red line 3, 穿帮).
- t=49-52 s: no longer inside the abutment (improvement), but the camera brushes it. A flat grey stone wall fills ~60-100 % of the frame for ~2 s (t=50-51, luma 54) with a hard dark edge; reads as a near-clip.
- ~t=46-49 s: foreground boat hull visibly hovers over the water (keel and rudder in air, no contact shadow).
- 52-62 s and 72-84 s: no clipping found. Gate and 彩楼 close-ups are clean.

## Scores (1-5)
| Cat | Score | Notes |
|---|---|---|
| A scale/structure | 3.0 | 0-20 s ultra-wide letterbox "whole scene" with title, then a continuous pull-in to eye level (A1/A2 satisfied, if as a diorama rather than a 4:1 scroll). Order is 郊野 -> 汴河 -> 虹桥 -> 入城 -> 街市 -> pull-back with a quiet ending (A3/A4/C5 OK). But 20-80 s is first-person street walking, the opposite of A5. It reads as a single block of town, not the whole scroll: not 宏大. 神韵 is mostly in the ink opening and ending; the middle is a brown, dark game-style render. |
| B named scenes | 2.6 | Rainbow Bridge clear and impressive (B1 partly). 孙羊店 彩楼欢门 clearly visible (B3). Clinic is only a caption (B5 weak). **No recognisable camel caravan anywhere (B2 missing)**; only a covered cart and a rolled mat. 将撞未撞 is not legible: no big boat is shown with a mast about to hit the arch. Only the caption says it. No storyteller scene (B4). Porters and 纤夫 present (B6). Hidden-worry detail (B9) is only caption text. |
| C look | 3.3 | Palette stays muted and silk-toned, paper fibre visible, letterbox, seal and Song-style captions good. But the mid-film is heavily dark brown, with high contrast and a game feel on the bridge and boats. Ink outlines show only on far distance and the ends. |
| D motion | 3.2 | Frame differences show a real walking crowd and porters in the street, with the camera dolly. Boats are essentially static or bobbing, with no visible wake. Water is a flat green wash. Smoke is faint in the opening only. The porters are one model repeated and march in near-sync (red line 8 borderline). |
| E 3D/parallax | 3.5 | Real, strong parallax and depth, and the best part. Penalised for the slab glitch, floating boat hulls, and plastic-looking dense 3D models in the middle (Lux3D heads and faces look like a game, not ink). |
| F sound | 3.3 | Per-6 s mean dB: -34, -25, -25, -27, -26, -26, -24, -22, -19, -22, -22, -22, -22, -29, -41. Fade in/out good, swell toward bridge and street (F2 OK). Peak -1.8 dB at 48-54 s is close to full scale (no proof of clipping). Synthetic procedural layers (river, babble, camel bells, guzheng, dizi, pipa) exist. Camel bells at 56-66 s have no camel on screen: event/picture mismatch. Unverified by ear. |
| G spec | 4.0 | 1920x1080, 30 fps, 90 s, no mid-film black; title appears at 0 s. |

Category average (A-G) = (3.0+2.6+3.3+3.2+3.5+3.3+4.0)/7 = **3.27**. A-F each >= 3.5? No (A, B, C, D, F fail).

## Red-line check
1. White/grey boxes: no. (The abutment is a plain grey slab but is textured.)
2. Plastic look: borderline, mid-film dense models read as game-render rather than ink (not counted).
3. **HIT** — the t=10-11.5 s floating slab / camera under terrain; hovering hull ~48 s; ~2 s of wall-in-lens at 50 s.
4. UI: no.
5. **HIT** — B2 camel caravan not visible; B1 将撞未撞 tension not shown.
6. Saturation: no.
7. Scale: opening shows wide scene, leap exists: no.
8. Clone array: borderline (porters).
9. Audio: not verified.
10. Text: no error found; the tone is balanced, with the 太平与险 line.

## Total / result
Total ~3.2 (< 4.0). **FAIL.**

## Top 5 improvements (by impact)
1. Fix the 10-11.5 s shot: raise the camera and extend and close the ground/terrain skirt so no edge, slab or void is visible. Add automatic near-clip and below-terrain checks per frame. Remove the red line.
2. Make the camel caravan visible (it is coded but never framed): put it on screen 56-70 s on the gate road, in-focus, sync the bells; and show the cargo boat with its mast about to touch the arch from a side-on view at 44-50 s, with the crowd on the bridge reacting. This removes red line 5.
3. Stop the camera filling with the abutment at 50 s: route wider or lift, and stop boats hovering (add waterline offset, contact shadows).
4. Push the ink look into the middle: reduce the brown value and contrast, add outlines and wash flattening to foreground models, lighten the palette to silk tone, so it feels like 神韵 rather than a game.
5. Scale and variety: add long lateral moves or a mid-film pull-back to show the whole scroll length, and vary the porters (different models, speeds, poses, desync), add water wake, smoke and a visible storyteller crowd.
