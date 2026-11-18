# 65 v5 review r7 (out/qingming-v5-3d.mp4, 1920x1080, 30fps, 90s)

Independent skeptical review vs docs/31. Stills every 1s, every 0.5s for 44-58s and 72-84s, full frames at 15 points, per-second mean luma, volumedetect per 6s. Sound NOT verified by ear.

## Scores
| Cat | Score | Basis |
|---|---|---|
| A scale/structure | 4.0 | Opening wide letterboxed scroll with title (A1 ok); continuous descent/zoom into the scene 5-9s; 郊野 -> 汴河/虹桥 -> 城门/街市 readable; 0-5s and 76-90s are the quiet bookends. A5 (横向平移主导) is knowingly broken by the eye-level brief. |
| B set pieces | 3.6 | B1 improved but still caption-dependent; B2 camels good (56-62s); B3 彩楼欢门 clear (62-66s, caption 街市); B5 医铺 present with caption (68-76s); B4 说书 absent; B6 only porters, no 纤夫. B9 隐忧 only by caption "太平与险,只隔一桅". |
| C look | 3.7 | Silk texture, limited sepia palette, ink contours, vignette: no UI, seal ending. But reads as outlined cel-shaded 3D, not ink wash; much of 18-50s is brown/dark mid-tone (bridge timber, hulls); no mist/wash gradation inside meshes. |
| D motion | 3.6 | Leg alternation visible at 20s with per-person phase (not synchronized clones); water flows, smoke on towers. Crowd mostly the same two bodies marching in one direction; no hand gestures, no stall activity; smoke is the only 2nd ambient type besides water. No day/night change (D5 weak: only a gentle warm shift). |
| E 3D/parallax | 4.2 | Strong real parallax from camera travel; high rise at 29-35s gives true depth. Bridge/boats/towers coherent. Boats at distance read as hanging "balls" (see defects). |
| F sound | 3.4 | Unverified by ear. Source has layered synthesis (wind, bells, camel bells, formant voices, `say` vendor cries, bell fade-out). Loudness per 6s (mean/max dB): 0:-33.9/-16.0, 6:-24.6/-11.1, 12:-24.8/-10.9, 18:-26.6/-12.3, 24:-26.0/-12.6, 30:-25.8/-12.2, 36:-24.2/-9.6, 42:-21.7/-6.7, 48:-19.1/-1.8, 54:-22.1/-7.3, 60:-21.9/-7.6, 66:-21.9/-8.7, 72:-21.5/-8.4, 78:-29.1/-13.4, 84:-40.7/-21.8. Curve rises to the bridge peak (48s, max -1.8 dB, close to clipping but not 0), stays loud through market, fades at end: structure matches F2/F4. Synthetic voices/instruments may sound artificial; cannot confirm F3. Capped at 3.4 for lack of ear verification. |
| G spec | 4.5 | 90s, 1080p, true 30fps, no black frames (luma min ~50 at ~7s during letterbox opening transition; no <1s black), title+seal correct. |

Total average = (4.0+3.6+3.7+3.6+4.2+3.4+4.5)/7 = 3.86. 
Red lines: none triggered clearly (no grey boxes, no UI, no stretch artifacts seen, B1-B3 present, scale jump present, crowd not in sync). Near-miss: red line 2/6-adjacent only in the sense of cel-shading look, not triggered.
Gate checks: A-F each >=3.5? B 3.6 ok, C ok, D ok, E ok, A ok, F 3.4 FAIL. Total >=4.0? 3.86 FAIL.

## Verdict: FAIL (3.86; F 3.4 < 3.5; total < 4.0). Better than r6 (3.69): B and A improved; F unchanged because unverified.

## B1 explicit
44-50s: from behind the hero boat, mast (A-frame rigging) rises in the centre, the full arch and spandrels frame it, boat bow at bottom, bridge-top spectators visible. Mast, arch and hull are now in one frame, and the mast apex touches the bridge deck line: legible as "a mast-up boat heading into the arch". It is NOT legible as "about to hit": the arch opening is wide, the mast tip reaches the underside of the deck only from that angle and there is no relative motion cue (boat and camera move together; ~6s of near-static framing at 44-47s), no shouting crowd visible on bridge (only 3-4 tiny heads), no water bow wave. Without the caption ("一船将撞未撞") a viewer reads "boat approaches bridge". Score 3.5 for B1 itself.

## Pacing 18-44s
Improved: 18-28 low-angle bridge approach, 29-35 high rise over canal (frame 32s: bird's-eye, camels, bridge in full, best shot of the film), 36-44 low approach to bridge. Still ~10s (20-28s) of near-identical porter-back/boat view and the 36-44s hold is a slow push to a similar bridge image as 44s; less monotone but not dynamic.

## Defects (timestamps)
1. 44-50s: tension absent; no motion contrast; bridge-top people too small; caption does the work. 
2. 6-12s and 14s: distant boats look like hanging orbs (round hull bottoms, no waterline contact) at 14, 20, 32, 58s; hull/mast silhouettes weak.
3. 18-28s: repeated near-identical framing (porters' backs, boat at left).
4. 30-34s: far bank (upper left) a flat tan plane with 2D tree sprites and horizon band; sprite trees look pasted vs 3D trees (32s).
5. 58-62s: camels low-detail, sprite-like shading; same camel pose repeated; legs not animated.
6. 62-76s: street crowd = 2-3 body types mirrored; faces at close range (66-72s, grinning face lower left at ~70s) appear uncanny/cel; 
7. 72-78s: facade near-camera at 74-76s blocks view, brown/dark; large wooden gate with prop clutter reads as chaotic.
8. 80-84s: final pull-back shows letterbox/mist gradient but the ground-to-horizon line and water appear flat; 85-90 mist white-out is ok but last 3s nearly blank.
9. Whole: dark brown mid-tone (bridge, boats, building frames); looks like outlined sepia render rather than ink wash; no negative space/留白 inside the 3D scenes except sky.
10. Missing: 说书场, 纤夫 pulling boats, officials/soldiers (隐忧 only in caption), 赵太丞 sign unreadable.
11. Audio max -1.8 dB at 48-54s is near full-scale; not verified for clipping by ear.
No clipping of models, no overlapping people/props, no people inside bridge cut-outs and no boats on land observed in the sampled frames; sampling is every 0.5-1s so brief glitches could be missed. Luma: no dark frames (lowest ~50 at ~7s during the title-to-scene fade).

## Top 5 improvements (by impact)
1. Make the B1 moment physical: slow lateral drift so the mast visibly passes through/near the arch, bow wave, crowd (>10 shouting people, raised arms) on bridge deck close to camera, 1-2s hold at the closest point; no caption needed.
2. Verify and fix F by ear: real (sampled) guzheng/pipa or recorded ambient; reduce 44-54s peak (-1.8 dB); check synthetic voices.
3. Move C from cel/outline toward ink wash: desaturate and lighten mid-tones, add wash gradients/mist layers inside the scenes, cut dark browns (bridge, hulls), more 留白.
4. Variety in 18-28s: add a lateral or crane move, cut the porter-back view, show boats being towed (纤夫), 说书场 or an officials/问卜 vignette for 隐忧.
5. Fix boats (waterline contact, distant boats as hanging orbs), camel variety and leg animation, crowd body-type variety and closer-range faces.
