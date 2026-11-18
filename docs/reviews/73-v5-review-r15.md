# 73 v5 review r15 (out/qingming-v5-3d.mp4, 1920x1080, 30fps, 90s, h264+aac)

Reviewer method: 1s montage, full frames at the requested times (12-86s, 73-78 every 0.5s), per-second mean luma, volumedetect per 6s, tools/make_soundtrack.py read. Audio is **unverified by ear**; only loudness curve checked.

## Scores (1-5)
| Cat | Score | Note |
|---|---|---|
| A scale/structure | 4.0 | letterboxed whole-scroll open (0-5s) -> eye-level push to bridge -> gate/street -> fog-out end; sparse-dense-sparse holds. Eye-level 3D walk is not the "horizontal pan" of A5, accepted by brief. |
| B set pieces | 4.1 | bridge + mast danger (48-52s), camels (66-70s), Sun Yang banner, Zhao Taicheng clinic (86s frame 82s), storyteller now readable, hidden-worry caption at 52s. |
| C look | 3.9 | desaturated silk tone, paper grain, ink outlines on people/trees; buildings and bridge remain textured 3D (cel-shaded, not true ink); some shading looks CG. |
| D dynamics | 4.0 | water streaks, mist, wind-less but walking crowds with gait variety, shadows; light shifts (luma 84 -> 137 -> 90). |
| E 3D/depth | 3.8 | strong depth; building geometry still crumpled near field at 76.5-77.5s. |
| F sound | 3.8 | see below, unverified by ear. |
| G spec | 4.4 | 90s, 1080p, 30fps true, no black frames beyond intentional letterbox. |

Total (mean of 7): 4.00. A-F each >= 3.5. **PASS (marginal, 4.00 at the bar).**

## Red-line check: none triggered
1 no grey-box (but the storyteller plinth is a plain textured box, 75.5-76.5s: watch-item, not a fail). 2 no plastic specular. 3 no parallax streaking. 4 no UI. 5 bridge, camels, Sun Yang banner all present. 6 no neon. 7 scale open and leap present. 8 crowd not a clone array. 9 no clipping found in loudness (max -3.8 dB at ~50s). 10 captions acknowledge the hidden worry.

## Storyteller scene (73-78s), verdict
Clearly improved and now reads as a scene. 73.5-75.5s: high side angle, banner faces camera with legible 说书, teller stands on a low platform at the water edge, listeners (about 8-10) cluster around him, many turned toward him, some glancing up; nothing covers the teller at 74-75.5s. Remaining problems: (1) ring is half-ring, several listeners still show backs (74.0-75.0s), and only about 10, not a convincing audience; (2) at 75.5-76.5s two porters with baskets sweep foreground and a pole slices the left edge (76.5s), partly blocking the teller, a milder repeat of the old defect; (3) the platform is a bare brown slab; (4) banner top is cropped at 74.5s and the text is cut to "书" by 75.5-76.0s as the camera descends, so readability lasts only ~1.5s (73.5-74.2s); (5) teller dwell ~2.5s only.

## Defects (timestamps)
- 73.0s: abrupt hard cut/jump to an upward tower shot (sky-dominated), then 73.5s cut to the high stage view; transition feels discontinuous, not a continuous walk.
- 76.5-77.5s: near-field buildings still crumpled: shredded eave/awning geometry, spiky roof shards (77.5s), warped banner cloth. Better than r14 but still a visible mesh-quality failure.
- 75.5-76.5s: porters/baskets in foreground block listeners; pole edge-slice at 76.5s.
- 78-80s and 82s: foreground porters near-identical blue-headband faces (3 in 78-80s frame); 82s oversized Sun Yang banner fills right 15% of frame with the pole.
- 66-70s: camel crowd variety is decent; 70s is mostly sky/tower (empty), 8s of low-density.
- Building and bridge surfaces are CG-textured rather than ink; stylisation uneven vs people (outlined) and buildings (no outline).
- 86s: letterboxed fog-out is fine, but the first seconds are black bars with the title; luma 62-74 at 6-7s (title-to-scene dip), non-black.
- Mean luma per second (0..89): 108 107 107 106 104 97 74 62 101 104 112 114 117 117 115 113 109 109 111 114 117 117 115 114 114 113 113 116 116 114 113 113 109 112 114 112 109 108 108 106 103 101 98 96 94 93 91 87 84 89 95 108 113 112 118 122 111 103 106 117 130 137 131 116 100 99 106 110 114 118 124 126 121 120 108 104 98 90 99 103 105 110 118 114 79 90 102 111 117 119. No black frames; dips at 6-7s and 47-48s are intentional fog/dusk.

## Sound (tools/make_soundtrack.py, volumedetect per 6s)
Pure synthesis + macOS `say` vendor cries; layered beds with slow modulation. Mean/max dB by 6s from 0: -36/-19, -27/-14, -27/-14, -29/-15, -28.5/-15, -28/-15, -27/-12, -24/-9, -21.6/-3.8 (peak at the bridge, 48s), -24.6/-10, -24/-10.5, -24/-11, -24/-10.6, -31.6/-16 (78s), -43/-24 (84s). Quiet field -> bridge crest -> dense street -> fade: matches F2 and F4 (fade in/out). No clipping (max -3.8 dB). Cannot judge synthetic instruments, loop seams or event sync by ear: **unverified by ear**.

## Top 5 improvements by impact
1. Hold the storyteller shot longer (4-5s) with banner fully legible and full ring of 14+ listeners facing the teller; remove the porters and pole from the foreground at 75.5-76.5s.
2. Fix near-field building mesh (76.5-77.5s): shredded eaves, awnings and spikes; swap geometry or push camera back/blur.
3. Smooth the 73s cut into the storyteller approach (continuous walk, not tower-sky cut).
4. Reduce blue-headband porter repetition in the foreground (78-82s): vary head covering and face texture, keep foreground to 2 people.
5. Add outline/ink pass on buildings and bridge for consistent ink look; give the stage a proper platform model.
