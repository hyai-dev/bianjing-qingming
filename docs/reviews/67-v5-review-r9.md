# 67 v5 review r9 — out/qingming-v5-3d.mp4 (soft ink-wash post-pass)

Judged on the video only (1920x1080, 30 fps, 90.0 s, 2700 frames; AAC audio). Method: 1 s montage, full-res frames at 6/14/20/30/32/34/44/47/50/54/58/62/66/70/76/80/86, half-second contact sheets around 44-58 s and 72-84 s, per-second mean luma, volumedetect per 6 s. Sound not auditioned by ear: F is "unverified by ear".

## Scores (1-5)
| Cat | Score | Prev (r8) | Note |
|---|---|---|---|
| A 尺度与结构 | 4.0 | 4.0 | letterboxed 2.9:1 scroll opening, fog-wide to eye-level jump, sparse-dense-sparse |
| B 名场面 | 3.6 | 3.7 | bridge/camel/欢门/医铺 present; 将撞未撞 still weak; no 说书 |
| C 画面气质 | 3.8 | 3.5 | real improvement; still not ink wash in the middle of the film |
| D 动态层 | 3.6 | 3.6 | unchanged |
| E 3D/视差 | 4.0 | 4.0 | strong parallax and depth, now helped by mist |
| F 声音 | 3.7 | 3.6 | measured only; unverified by ear |
| G 规格 | 4.5 | 4.5 | |
| **Total avg** | **3.89** | 3.84 | **FAIL** (needs >= 4.0) |

A-F each >= 3.5, so the single fail condition is total average 3.89 < 4.0. Red lines: none hit (see below).

## C and 神韵: is it ink wash now?
Better, not there.
- Gone: posterised flat colour blocks and thick black outlines. Colour is now a soft blurred tonal wash; sky is paper-toned and lifted (mean luma 100-125 for most of the film vs a dark brown middle before). Rice-paper fibre texture, vignette and paper-coloured mist are visible.
- Works well: the opening title (0-5 s), the distant arch at 20 s (dissolving into mist, broken hairline outline), the aerial fog shot at 58-64 s and 86 s (trees with dry broken outline, camels and porters as faint silhouettes, 留白 real). These frames genuinely read as 水墨/淡彩 and carry 神韵.
- Still game-render: every near-field object (hero boat, porters at 20 s, 54 s, 76 s, camel, wooden bridge, 欢门) keeps full 3D modelling, hard-ish dark outline and saturated brown/teal/skin colour with soft-lit shading. Faces and clothing at 54 s/76 s look like an illustrated game cutscene, not brushwork. The foreground is the whole subject in 15-58 s and 66-84 s, so the overall impression is "stylised 3D with fog and paper overlay", not "ink painting". There is no 皴/渲染 texture on the wood, no ink-density hierarchy (near is not heavier ink, far is not lighter ink: near and mid are the same mid brown with line).
- Mid-depth is still mostly brown (bridge 47 s, 欢门 76 s, tower 70 s luma-dark with vignette). 70 s is a heavy sepia, nearly monochrome dark sky-to-building, the least ink-like frame.
- Water is pale jade-green with white glints: pleasant, but the most "CG" colour in the grade; reads fine as 淡设色 (not a red line).

Washed-out check: the 58-64 s fog sequence peaks at luma 156 (t=62) and almost all building mass disappears. It is purposeful 留白 and it is the best-looking part, but 6 s of near-empty fog in the dense-city section costs 宏大: the city is only suggested, and the camel line becomes tiny silhouettes. 86-89 s closing fog is appropriate (C5 satisfied, ~5 s). No content lost where it matters (bridge, gate, 欢门 stay legible).

## Regression check
- Clipping/black frames: none in picture. The 7 s luma dip (63) is the letterbox bars opening (near-black bars, 1 s of transition); bars at 0-6 s and 85-89 s are 8% dark, fine. No >1 s black frame.
- Captions: gold-cream on paper, legible at 20 s, 47 s, 76 s. They fade with time as intended. Weak spots: vertical captions at 45-49 s ("虹桥") partly overlap the pagoda roof and fade-in mid-frames are low contrast (46-46.5 s); bottom caption at 54 s sits over a dark porter/bridge-wall and the 52 s frame has it competing with the porters' bright baskets. 86 s: top-right caption ("长图。一座城的一天。") is clipped by the letterbox top edge, i.e. runs out of the picture area.
- Boats: hero boat at 20 s hangs mid-water with the underside visible against the pale water, reads slightly floating (its shadow-less hull sits above the water, glint under the hull). Distant boats look grounded.
- Bridge cut-outs: at 47 s no people intersect the cut-outs; the 20 s distant bridge shows people on the arch silhouette, no clipping visible. Not able to verify at the interior-hole level.
- Mid-frame artefact: 54 s, tower upper roof has smeared blotchy dark patches (wash bleeding through the model, "stain" on the roof); 70 s the same grey blotches on the carvings (small crosses/stars on eaves at 70 s look like leftover debug-like marks, around (740,620) and (1210,460)). White specks/dots in frame (54 s at (360,665), (995,875); 47 s lower right) are drifting snow/petal particles, they look like dust in a dark area.

## Category detail
- A (4.0): A1 title is a letterboxed wide scroll with paper edge, A2 continuous push from wide fog (7 s) to eye level (9 s); A3 郊野 > 汴河/虹桥 > 入城 > 街市 > 医铺 is clear and the 疏-密-疏 rhythm works (0-14 s, 58-64 s, 86-90 s sparse). Minus: this is a first-person walk, not the 横向平移 of A5; and the fog beat at 58-64 s interrupts the city build-up.
- B (3.6): B1 at 44-50 s without caption: hero boat from behind, mast and rigging threading the arch, people not visible on or near the bridge crown and nothing about to hit. It reads as "a boat passes through an arch", not "将撞未撞". The tension only comes at 52 s from the caption ("一船将撞未撞") and from the hand-over of camera to the bridge deck. B2 camel line yes (51-58 s), moving. B3 彩楼欢门 clear at 76-80 s, 孙羊店 board is unreadable (blurred hanging sign with unlegible characters). B4 说书 not seen. B5 医铺 captioned plus covered cart, no 赵太丞 sign legible. B6 porters rather than 纤夫. B9 隐忧 done by the caption text only. B7 ~5 identifiable scenes; B1-B3 not missing, so no red line, but B1 is the weakest.
- D (3.6): porters (20, 54, 76 s) share one pose and gait read: near-synchronous rows with the same load and carry. Stills cannot confirm leg swing; the 0.5 s sheets show legs in different phases and consistent forward direction, with minor foot sliding on the 54 s porter. Water has glints and flow on the pale jade surface, mist and smoke at the pagoda (47 s) good. No real day/light change (D5 weak) beyond the fog dissolve.
- E (4.0): parallax and layered depth (foreground tree, mid boats, far mist) are the best feature, and mist gives real aerial perspective, which the old build lacked. Minus: foreground 3D scale is strongly game-like.
- F (3.7, unverified by ear): tools/make_soundtrack.py synthesises layered ambience, strings (Karplus-Strong), macOS `say` vendor cries and reverb; stems layered, fully synthetic. Mean/peak per 6 s: 0-6 -36.4/-18.6; 6-12 -27.1/-13.5; 12-18 -27.3/-13.7; 18-24 -29.1/-15.3; 24-30 -28.5/-14.9; 30-36 -28.3/-14.7; 36-42 -26.7/-12.0; 42-48 -24.2/-8.9; 48-54 -21.6/-3.8; 54-60 -24.6/-10.1; 60-66 -24.3/-10.5; 66-72 -24.4/-11.0; 72-78 -24.0/-10.6; 78-84 -31.6/-16.2; 84-90 -43.2/-23.9 dB. Fade in/out and quiet-loud-quiet contour are right and the climax at 48-54 s (peak -3.8 dBFS) lines up with the bridge. No clipping. Cannot judge: timbre quality, "say" cries sounding synthetic, loop seams. A 1.5-3 dB pop to -3.8 in a single 6 s window is the only peak; it may be a single event rather than the mix.
- G (4.5): 90 s, 1080p, true 30 fps, title in first 3 s, 题名/款识 right, no UI/debug visible.

## Red-line check
1 grey-box/untextured: no. 2 plastic specular/over-sharp edge: borderline no (near-field outline still hard but not plastic). 3 parallax stretching/holes: none seen. 4 UI/debug: no (the small marks on the 70 s eaves are model detail, not UI). 5 虹桥/B1-B3 missing: no (B1 weak). 6 saturation/neon: no, grade is muted. 7 scroll scale/jump: no. 8 same-animation clone array: borderline, porter rows are similar, not clearly in lockstep. 9 audio clipping: no (max -3.8 dBFS). 10 caption history error / only 颂歌: no, 太平与险 is present. **None hit.**

## Defects
1. 0-90 s: near-field geometry (boats, porters, camel, 欢门) is still fully shaded 3D with hard outlines and saturated tones; ink look is only a layer over it. Worst at 20 s, 54 s, 76 s.
2. 66-72 s (70 s): heavy sepia and dark vignette, lowest "ink" feel, tower and carved eaves covered in dark mottling/cross marks.
3. 54 s: wash blotches (cloud-like dark patches) stain the tower roof; reads as artefact not ink.
4. 58-64 s: ~6 s near-total fade to fog (luma up to 156); the 宏大 city is only suggested exactly where the density should build.
5. 44-50 s: 将撞未撞 not legible without caption (no second vessel, no crowd, nothing approaching).
6. 46-46.5 s: caption fades overlap the pagoda roof at low contrast; 52-56 s bottom caption over mixed dark/bright content; 86 s caption clipped at the letterbox top edge.
7. 20 s: hero boat reads as hovering mid-water; hull edge bright against green.
8. 76-80 s: 孙羊店 signboard illegible; 说书 missing.
9. 54/76 s: porters look identical in pose and clothing; faces stay game-like.
10. 54 s, 47 s: white particles (snow/petal specks) in dark areas look like dust.

## Top 5 improvements (by impact)
1. Make the near field ink, not shaded 3D: flatten shading further and let near objects keep hard lines but with brush-density variation (heavier ink, drier brush on the far side), add 皴-like texture on wood/roof, desaturate skin/clothes to ink tones with a single 青/赭 accent. This is the main gap to 4.0 in C and the only place a +0.4 in C can come from.
2. Fix 将撞未撞: a second boat or a close side shot with a gap, bridge crowd visible at 44-50 s, visible mast gap versus the arch, a few arms or a shout; do not rely on caption. +0.5 in B.
3. Shorten and re-compose the 58-64 s fog beat: shorter fog, keep building masses legible (silhouettes at 30-40% density) so 宏大 is not lost, and put the 留白 around the 86-90 s coda.
4. Clean artefacts: dark blotches on tower roofs (54 s, 70 s), the grey cross marks, white particles in dark areas; lighten the 66-72 s grade to match the rest.
5. Caption pass: add subtle paper-coloured backing or keep captions to the quiet, light areas, fix the 86 s clipping, make 孙羊店 board legible and add a 说书 beat (B4); vary porter poses/clothing for D3.

## Verdict
**FAIL: 3.89 average (A 4.0, B 3.6, C 3.8, D 3.6, E 4.0, F 3.7, G 4.5); no red line.** Clear progress on look versus r8 (3.84), but it is a fog-and-paper layer over a still game-like 3D foreground, and B1 stays weak.
