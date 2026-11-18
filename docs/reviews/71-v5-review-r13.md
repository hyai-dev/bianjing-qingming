# 71 v5 review r13 (out/qingming-v5-3d.mp4)

Subject: 1920x1080, 30 fps (2700 frames), 90 s, h264 + aac. Reviewed from the file only; stills at the requested timestamps plus montage. Audio: tools/make_soundtrack.py read + volumedetect per 6 s, **unverified by ear**.

## Verification of the user's four complaints
1. **Walkers through the bridge**: not reproduced. Frames 49.5, 50, 52-55 and the 60 s aerial show street walkers on the embankment beside the bridge foot; none pass through the abutment. Only crossers are on the deck. FIXED (visible evidence; no walker-in-geometry seen). Caveat: the 60 s aerial is hazy, individual figures are tiny.
2. **Mechanical walking**: only partly judgeable. Eight consecutive 30 fps frames at 54 s show small, plausible leg and body motion with different phases among neighbours; no lockstep. Cadence variation is not obvious to the eye at this camera distance. Improved, not proven.
3. **Blurry faces**: FIXED in near field. At 12, 14, 20, 34, 54, 74, 78, 80 s faces are crisp: eyes, mouths, wrinkles, beard are readable. Faces are still smooth/plastic-cartoon rather than ink-drawn, and some near faces (80 s, bottom-left porter) are visibly smiling-grimace and generic.
4. **Cloned people**: IMPROVED but still visible. Types identified: porter with carrying pole (two or three variants), scholar in grey-blue gown, white-bearded elder (14 s), woman with basket and red skirt (20, 54, 77 s), child (34 s), spear soldier (53, 54, 75 s), merchant with black hat (76 s standing figure, 55 s), shaven monk with staff (54, 55, 74-76 s), camel driver. Defect: in 78 and 80 s three or four near-identical teal-turban porters with the same face and pose sit in one shot; the porter model still dominates (roughly 60% of near crowd). Far crowd (60 s aerial) is silhouettes and cannot be judged.

## Regression / new-asset checks
- Monk at 54 s and 74 s stands on a visible square stone plinth/base under its feet (looks like an unclipped base, not ground). 54 s, 55 s.
- No backward-walking or floating new characters seen in the sampled frames. Soldier spear and monk staff are consistent.
- No black frames. Luma dips at 6-7 s (77, 62) and 84-87 s (77) are the deliberate letterbox bars (confirmed at 6.5 s and 86 s), not defects. Lowest non-letterbox: 48 s luma 85 (dark bridge underside). Brightest 61 s luma 141 (haze aerial).
- Subtitle at 49.5 s is fading over the boat (low contrast, brief).
- Mean luma per second (0-89): 112 111 111 110 108 103 77 62 103 106 | 113 115 118 118 117 115 111 110 111 115 | 117 117 115 115 115 115 114 116 117 115 | 114 114 110 113 115 113 111 109 109 107 | 104 102 99 97 95 94 91 87 85 90 | 96 109 114 113 118 124 111 104 106 118 | 133 141 134 118 100 100 107 111 115 119 | 125 127 123 127 118 122 107 88 100 104 | 106 111 120 115 77 93 107 115 119 120.

## 说书 scene (73-77 s): NOT legible
- At 75.5-76 s a man in a robe and black hat stands on a low wooden box at frame centre with a banner pole beside him. The banner glyphs are illegible squiggles (not 说书); no audience gathers around him (porters and walkers stream past); the stage reads as a plinth. The viewer cannot identify a storyteller scene. B4 effectively unmet. This also repeats the plinth look seen on the monk.
- Shop signs (78-82 s): 「孙羊正店」 vertical board and 「赵太丞家」 plaque are legible at 78 and 80 s. Good. The 77 s frame faces the pagoda-like gate and a blank cloth banner, text unreadable there.

## Scores (1-5)
| Cat | Score | Notes |
|---|---|---|
| A scale/structure | 3.9 | Letterbox opening reads as scroll (0-5 s, 4:1+ bars, dissolves into 3D); continuous push to bridge; sparse (0-30 s) to dense; still no true full-scroll silhouette frame |
| B set pieces | 3.7 | Bridge and boat 44-52 s strong (将撞未撞 with caption); camels 58, 66 s; Sun Yang Zheng Dian and Zhao Taicheng legible; storyteller fails; no tow-path trackers seen; hidden-worry caption present |
| C look | 3.8 | Silk/ink/low-saturation hold, no UI; faces still plasticky 3D; haze overexposes at 60-62 s; end seal/credits fine |
| D motion | 4.0 | Water, mist, drifting specks, crowd flow, varied types; bridge detour fixed; porter cloning remains |
| E 3D/depth | 3.8 | Bridge and architecture with ink outline convincing; props detailed; some soft-focus mush on far buildings at 62 s; plinth artifact |
| F sound (unverified by ear) | 3.7 | make_soundtrack.py layered synth with bells, drums, vendor cries; loudness mean -36 dB (0-6 s) -27 (6-18) -29/-28 (18-36) -24 (42-78) -21.6 (48-54, max -3.8 dB: near full scale, not clipped) -31.6 (78) -43 (84-90): rises to the bridge, falls to a quiet close. Cries use macOS `say` (synthetic) |
| G spec | 4.4 | 90 s, 1080p, 30 fps, no black beyond letterbox, title and colophon correct |
| **Total avg** | **3.9** | (3.9+3.7+3.8+4.0+3.8+3.7+4.4)/7 = 3.90 |

Red lines (10): none triggered. #8 borderline (porter clones in 78/80 s are same model, not synchronised swing); #2 not hit (matte); #1/#5 not hit.

## Verdict: FAIL (total 3.90 < 4.0). A-F each >= 3.5 and no red line, but total misses the bar by 0.1. Improvement vs 3.86 is small (+0.04), driven by D (+0.3) and C/B flat.

## Defects (timestamps)
1. 73-77 s storyteller unreadable: banner glyphs garbled, no audience, stage looks like a plinth.
2. 78, 80 s identical teal-turban porters clustered; porter share too high.
3. 54-55, 74-76 s monk (and storyteller) stand on a square base artifact.
4. Faces smooth and generic, not ink-styled; near-field 3D look conflicts with painterly background (12-20, 78-80 s).
5. 60-62 s aerial overexposed haze, figures reduced to silhouettes; crowd detail lost, mechanical-walk check impossible.
6. 49-50 s subtitle fades over a bright boat with low contrast.
7. 77 s: heading 街市 is nearly invisible over a bright wall.
8. Audio unverified; bridge peak at -3.8 dB; synthetic vendor cries.

## Top 5 improvements (by impact)
1. Rebuild the storyteller: readable 「说书」 banner (real glyph texture at higher res), 8-12 seated/standing listeners facing him, a proper low stage; hold 3+ s on it.
2. Break the porter dominance: cap one archetype at about 25%, vary face textures/tint/scale per instance; remove adjacent same-pose repeats.
3. Fix the plinth artifact on monk/storyteller (drop the base or sink it into the ground).
4. Ink-style the near-field faces (soft outline pass, slight desaturation) so they match the painted world; lower the 60 s haze exposure and keep crowd readable.
5. Add 2-3 more narrative beats at street level (tow-path trackers, fortune teller, a worry/crisis moment) and a hear-checked audio pass with real recorded vendor cries.
