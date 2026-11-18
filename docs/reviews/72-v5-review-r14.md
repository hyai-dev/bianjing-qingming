# 72 v5 review r14 (out/qingming-v5-3d.mp4, 1920x1080, 30fps, 90s, 2700 frames)

Reviewer: independent, strict. Judged from the video file only (montage every 1s; full frames at the requested times; mean luma per second; volumedetect per 6s). Audio is **unverified by ear**.

## Verdict: FAIL (marginal). Total 3.96 < 4.0. A-F all >= 3.5, no red line.

| Cat | Score | Prev | Note |
|---|---|---|---|
| A scale/structure | 4.0 | 3.9 | Title scroll, drop to eye level, sparse countryside -> bridge -> gate -> street -> pull-back/dissolve to scroll. Reads. Still a first-person walk rather than lateral pan (A5) |
| B set pieces | 3.8 | 3.7 | Bridge/boat, camels, 孙羊正店 sign, 赵太丞家 sign all legible. 说书 improved but still not a legible scene (below) |
| C look | 3.9 | 3.8 | Palette and silk grain good, captions clean. Near-field faces/figures are photoreal-ish CG with a thin outline: reads as stylised 3D, not ink. Distorted Lux3D buildings (77-78s) look crumpled |
| D dynamics | 4.0 | 4.0 | Crowd now varied; gait varied; water streaks. Some foreground porters stand/shuffle in place at 73-75s |
| E 3D/parallax | 3.8 | 3.8 | Strong depth. Mesh artefacts on near buildings (77.5s: warped roof/eaves, torn banner textures) |
| F sound | 3.8 | 3.7 | See below |
| G spec | 4.4 | 4.4 | 90s, 1080p, 30fps, no black frames (letterbox bars at 0-6s and 84-89s are the scroll framing, not black screens), titles correct |
| **Avg** | **3.96** | 3.90 | |

## Focus checks
- **说书 (73-77s): partially fixed, not yet legible as a scene.**
  - Seen: a teller in blue robe stands on a dark wooden wedge/box (73.5-75.5s). The 11 listeners are not readable as a ring. From the camera they are mostly backs and a clump of porters, with the foreground porter's baskets covering the teller's lower half (75-76s). Types are visible (monk, bearded elder, child, woman, soldier with a red-tipped spear), but nobody is clearly facing the teller.
  - Banner: a tall blank board on a pole, with one tiny glyph at the top. Seen almost edge-on at 73.5-74s, and the pole cuts through the frame at 75-76.5s. **Text is not readable** and the banner does not say 说书. The caption block, not the scene, tells the viewer what this is.
  - The camera never shows the ring from the side or above, so the "even ring" idea is lost.
- **Plinths:** the monk's plinth is gone (foreground monk at 74-76s stands on the road). No square plinth seen elsewhere. The teller's stage is a plausible wooden platform. Pass.
- **Crowd variety:** monk, elder, child, woman, soldier, merchant, porter, bearded official, turbaned/blue-headband labourers. Porters are no longer the single dominant type in the 44-52s and 66-70s street frames. At 80s the foreground is again 4 near-identical blue-headband porters with poles (about 60% of near figures). Better, not solved.
- **60-62s haze:** mean luma 130/137/131 (a peak vs ~105-115 surrounding). Aerial view is hazy and low contrast but detail (gate, boats, crowd) is visible. No clipping. Acceptable, still the brightest, flattest moment of the film.
- **Regressions:** none severe. No backwards-walking spotted in sampled frames. No floating or water-standing seen (bank figures at 74-75s stand on the sand). Captions legible (bottom captions 53-58s, side captions elsewhere) and do not cover the bridge. Dark dips at 6-7s (luma 74/62) and 84s (79) are scroll-frame transitions, under 1s of true black.
- **Mean luma/sec:** 0-5 108->97, 6-7 74/62 (frame transition), 8-50 range 117 down to 84 (dusk dip at 47-49 = 87/84/89), 51-59 109-122, 60-62 130-137, 63-65 116-99, 66-75 106-126, 76-77 104/88, 78-83 99-118, 84 79, 85-89 90-119.

## Sound (tools/make_soundtrack.py, volumedetect per 6s; unverified by ear)
Procedural synth with layers: wind, river, birds, donkey, oars/haozi chants, rope/wood creaks, crowd babble and mumble events, drums with a climax at 48s, camel bells and wheels (56-66), tavern (66-76), TTS speech clips. Per-6s mean/max dB: 0s -36.4/-18.6, 6-30s about -27 to -29 / -14 to -15, 36s -26.7/-12, 42s -24.2/-8.9, **48s -21.6/-3.8 (peak)**, 54-72s -24.0 to -24.6 / -10 to -11, 78s -31.6, 84s -43.2/-23.9. The arc is quiet -> climax at the bridge -> sustained market -> fade out, which matches F2/F4. Max peak -3.8 dB means no clipping. Quality of instruments, speech and loop seams cannot be judged without listening. The market bed at 54-72s is flat in level (no distinct rise for the storyteller at 73-77s).

## Red lines
1 grey-box/untextured: no. 2 plastic look: no (matte), but near buildings look crumpled at 77s. 3 parallax stretch: none seen. 4 UI/debug: no. 5 B1-B3 present: yes. 6 saturation: no. 7 scale cue/jump: yes (scroll opening, drop to eye level). 8 clone crowd: no. 9 audio clipping: no (not verified by ear). 10 text/history: no.
Hit: **none**.

## Defects (timestamp)
1. 73.5-76.5s: 说书 ring not legible; teller half hidden by a porter; listeners facing away; 11-person ring unreadable.
2. 73.5-76.5s: banner blank/near edge-on, text unreadable; pole slices the frame.
3. 77-78s: near-field building meshes warped/crumpled (eaves, torn paper signs).
4. 80s: foreground again 4 near-identical blue-headband porters.
5. 60-62s: haze still flattest/brightest (luma 137), low-contrast.
6. 73-75s: foreground porters look static/posed while others walk.
7. Whole film: eye-level first-person travel rather than lateral pan (A5); faces CG-realistic against ink styling (C).
8. Audio: no distinct event sound for the 说书 beat (unverified by ear).

## Top 5 improvements by impact
1. Re-stage 说书: camera on a 3/4 side or high angle, listeners' faces toward the teller, nothing in front of the teller, hold 3 s. Single biggest B gain.
2. Put a large, front-facing banner with legible 「说书」 (or a hanging cloth sign) and keep the pole out of the middle of the frame.
3. Fix near-building mesh artefacts (77-78s): regenerate or crop those models, avoid the tight low-angle shots on them.
4. Cap near-field porter repetition: vary headwear/colour/pose, esp. 80s and 66-70s foreground.
5. Push the ink style into near-field figures (stronger outline, less skin tone detail) and drop the 60-62s haze further for the final bump to >= 4.0.
