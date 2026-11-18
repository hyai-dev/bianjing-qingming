# 63 v5 review r5 (independent, skeptical)

Subject: `out/qingming-v5-3d.mp4` (judged from a byte copy; h264 1920x1080, `r_frame_rate` 30/1, 2700 frames, 90.00 s, AAC 44.1 kHz stereo, pix_fmt yuvj420p). Repo HEAD `c0e7c65`, working tree clean when reviewed.
Method: 116 full-resolution frames (every 1 s for 0-89 s, every 0.5 s for 44-57.5 s and 72-83.5 s), contact sheets, zoom crops, per-frame luma and frame-difference over all 2700 frames, ffmpeg volumedetect/ebur128, plus a read of `demos/bianjing3d/main.js` to explain what the pixels show. I did not read docs 33-62 and did not start a server, so I did not re-run `tools/qa-collide.mjs`. The "zero overlaps" claim is therefore not independently confirmed. The pixels contradict part of it (boats, below).

## Verdict: FAIL (total 3.67, threshold 4.0; B 3.3 and D 3.0 are below the 3.5 per-category floor; no red line hit)

| Cat | Score | Short reason |
|---|---|---|
| A Scale and structure | 3.6 | Aerial open, dive, aerial sweep and aerial end exist, but the "whole scroll" and "grandeur" read is weak; 18-44 s is 26 s of one boat hull |
| B Set pieces | 3.3 | Bridge, camels and the 孙羊店 gate are present; the bridge near-miss is not legible; 说书 and 纤夫 are absent |
| C Look | 3.8 | Silk texture, captions and ending are good; ground shots read as toon-shaded game render in dark sepia, not ink wash |
| D Motion layer | 3.0 | Rigid, leg-less people; boats float and touch; no light change; possible backward walking on the bridge |
| E 3D and depth | 4.0 | Real 3D parallax; Lux3D assets are coherent; faces and PBR-like detail clash with the ink look |
| F Sound | 3.5 | Layered synthesis with a sensible loudness arc; unverified by ear, cue timing offset from picture |
| G Spec | 4.5 | 90 s, 1080p, true 30 fps, title at 1 s; one clipped end seal |
| Mean of A-G | 3.67 | FAIL |

### A Scale and structure (3.6)
- A1 3: the 1-5 s opening is an aerial of a gate, a green stream and boats in a 2.87:1 letterbox (full-frame 1920x1080 with black bars, picture window about 1920x670). It is not 4:1 and has no scroll edges or rollers. It reads as "a small aerial", not as the whole scroll. The title 《清明上河图》 and "北宋 · 张择端 · 汴京三维" are present at 1 s. Frames 1-5 s are almost static (frame diff 1-2 out of 255), which is a calm but weak hook.
- A2 4: 5-9 s is a continuous aerial-to-eye-level dive (camera keys 4.5 to 10.5 s). It is continuous and never cut. It is about 3.5 s, shorter than the 6-15 s target, and it is the only real scale jump.
- A3 4: countryside (9-27 s), 汴河 and bridge (28-56 s), gate and 孙羊店 street (66-83 s). The order is legible via on-screen chapter captions (郊野, 汴河, 虹桥, 入城, 楼, 街市, 医铺). The "dense city" is one street front plus a gate, not a metropolis.
- A4 4: slow low-density openings (0-8 s, 85-90 s). The mid 18-44 s is slow but monotonous: the camera rides beside one boat hull for 26 s with almost no new information (luma flat 73-89, diff 2.8-5.8).
- A5 3: the user explicitly asked for an eye-level walk-through, so the film is first-person, which the A5 text penalises. Camera motion is forward and rotating rather than lateral pan. I scored it as a compromise.
- Aerial sweep 58-65 s works and gives real scale (gate, camel file, bank, boats). It is the best "宏大" shot. It lasts about 6 s of 90. For "宏大, 震撼" the film is mostly intimate close-ups of boat hulls and porters' backs.

### B Set pieces (3.3)
- B1 3. The bridge is present and well built (Lux3D arch, readable timber ribs, steps), and the hero boat with an unlowered mast sits at the arch at 44-50 s. But the 将撞未撞 moment is not legible from the picture:
  - The boat is a passive foreground prop. Its mast tip reaches roughly deck height and the bow stops just before the pier (code: smoothstep 20-49 s into `heroStall()`), so there is no closing motion toward the arch.
  - The camera sits on the bank beside the boat, so the boat is cropped by the frame edge for most of 44-49 s.
  - The deck crowd is a few specks at the crown. There is no visible reaction (waving, leaning over the rail, shouting).
  - The only thing that says "near collision" is the caption "一船将撞未撞" (from 49.5 s). With captions off the viewer sees a boat next to a bridge. The sound design (drums to a climax at 48 s, -1.8 dB peak) carries more of the tension than the image.
- B2 4. The camel caravan is clearly visible and moving at 51-65 s. The camels face their direction of travel (head toward camera, walking toward +x), and 56.5 s is a strong frame. Camels glide with a bob only (no leg animation, `ry:0` plus `bobY`). Five camels loop on a 44 m wrap, so one pops at the wrap (off-screen here).
- B3 4. The 孙羊店 caililou gate (red, curtains, banners) is large at 75-81 s with an on-screen caption. The signboards are unreadable gibberish.
- B4 说书 2. No storyteller or audience is identifiable. There are "gatherings" in code (`crowd()` at x -50..-36), but nothing reads as a story scene in the frames.
- B5 医铺 3. The caption "赵太丞家" at 79-82 s labels the shop. Nothing in the picture identifies a medical shop.
- B6 boatmen or trackers 2.5. Only porters with shoulder poles. There are no trackers pulling boats and no oar-working boatmen.
- B7 3. About five or six identifiable set pieces (bridge and boat, camels, caililou, gate tower, porters/market, cart), but several only because the caption names them.
- B8 3.5. Every set piece is on screen for at least 2 s.
- B9 4. The 隐忧 caption "城防松弛 ... 繁华之下, 已有隐忧" plus 将撞未撞 gives the intended unease. Content is on-message and S1-consistent.

### C Picture quality and look (3.8; 神韵 is the weak point)
- C1 3.5. The palette is warm silk, brown and celadon, and saturation is low. But the ground shots are dark and heavy: mean luma 55-90 on a 0-255 scale, with the boat hulls near chocolate brown. The aerial shots (0-5 s, 60-63 s, 85-89 s) are light and genuinely ink-like.
- C2 4. Horizontal silk fibres and vignette are visible throughout. Not pure white or pure black.
- C3 4. No game UI or cursor. There are small stray white square sprites (dust motes) at about 13, 21, 22, 53.5, 56.5, 77 s. At low size they read as dead pixels, so I scored 4, not 5.
- C4 4. Vertical Song-style captions on the right and horizontal captions bottom-left; the 虹桥 text at 45-49 s overlaps the bridge slightly.
- C5 5. A genuine ink fade-out: aerial line-art dissolving to paper at 85-89 s with quiet sound (-40 dB). Good "悠远带怅然" ending.
- 神韵 judgement: ink wash vs game render. Honest read: 0-5 s, 58-64 s and 84-90 s look like an ink-and-wash drawing. Everything at eye level (9-57 s, 66-83 s) looks like a stylised 3D game render under a posterise-plus-outline-plus-sepia filter. There is no brush wash, no dry-brush edge, no white space (留白) inside the frame, and faces are realistic 3D heads with gradients, which is the opposite of 白描 (line drawing). The aerial shots show what the film could be. The user rejected painted and hybrid versions, so this is the closest to the brief, but it is "ink-filter game", not "ink wash".

### D Motion layer (3.0)
- Frame difference (320x180 gray, all 2699 pairs): one duplicate frame (frame 0 to 1, fade-in). Mean 4.9, median 4.5, max 16.6 out of 255. There is no 15 fps duplication pattern (odd/even means 4.885 and 4.898). It is a true 30 fps render and the camera is moving almost continuously (low points at 0-5 s, 39-45 s, 69-71 s, 87-90 s, which are the intended slow beats; peak at 48-50 s, where the camera swings past the bridge foot). There is no judder or stutter.
- D1 3.5. The water has moving glints and a green plane. Nothing reads as a conveyor texture. There are no wakes or ripple rings around hulls, so boats sit on the water without interacting with it.
- D2 3.5. Chimney smoke (53-56 s on the tower, in the aerials) and mist are present. The smoke on the tower at 53-55 s looks like grey ink smudges. Fine as ink.
- D3 3. At least 15 individuals are visible. But every person is a rigid mesh with a vertical bob and a small roll (`bobY` or `gait` terms in code, no skeleton). Only two meshes (porter, scholar) cover roughly 200 people, so you see the same blue-turban porter and the same basket repeatedly (52-56 s, 76-80 s). Feet slide with the legs held in one pose. Not the red-line-8 case (bob phases are randomised, so no marching in step), but visibly cloned.
- D4 2.5. See the physical-defect list: boats float and touch; people and boats are in contact in places.
- D5 2.5. The lighting is a constant shot-by-shot grade. Luma swings with the shot, not with time of day. No morning-to-noon or dusk change.

### E 3D and depth (4.0)
- E1 5 (true 3D parallax; objects at several depths always shift correctly). E2 3.5: not plastic (no specular highlights; roughness forced to 0.9), but outline-posterised Lux3D faces and clothes carry a CG-skin look, with ghost-white outline-only objects in the far distance (9-22 s) that look like unfinished fog. E3 3.5: the object count is not restrained, but the assets are consistent in material and scale. E4 5: no stretch, strip or hole artefacts anywhere in the film.

### F Sound (3.5, unverified by ear)
- `tools/make_soundtrack.py`: pure synthesis (Karplus-Strong plucked strings, dizi, bells, drums, wind, river, birds, oar creaks, donkey bray, crowd babble, market and tavern cues, macOS `say` voices for vendor cries). Layers by design: wind (0-90), river (26-60), birds (14-27), donkey, oars/haozi, crowd murmur, drums (38-56, climax 48), market (56-66), tavern (66-76), music.
- volumedetect per 6 s (mean / max dBFS): 0 s: -33.9 / -16.0; 6: -24.6 / -11.1; 12: -24.8 / -10.9; 18: -26.6 / -12.3; 24: -26.0 / -12.6; 30: -25.8 / -12.2; 36: -24.2 / -9.6; 42: -21.7 / -6.7; 48: -19.1 / -1.8; 54: -22.1 / -7.3; 60: -21.9 / -7.6; 66: -21.9 / -8.7; 72: -21.5 / -8.4; 78: -29.1 / -13.4; 84: -40.7 / -21.8. EBU R128 integrated -19.8 LUFS, LRA 12.4 LU.
- This is a sensible arc: quiet countryside, rise to the bridge climax at 48-54 s, steady market, fade to silence. Fade in and out are present. No clipping (max -1.8 dB). Unverified by ear: I cannot assess timbre, loops or seams, so I withhold a score above 3.5.
- Picture and cue timing do not quite align: the market cue (56-66) and tavern cue (66-76) were scripted for the older scroll timeline, while in this film the camels are on screen 51-57 s, the gate at 66-74 s, the 孙羊店 street at 75-80 s. The 48 s drum climax does coincide with the bridge shot.
- Whether any sound plays at the moment of the boat near-miss (a shout, a creak) is not something I could check.

### G Spec (4.5)
- 90.00 s, 1920x1080, 30 fps, 2700 frames; the title appears at 1 s; no black over 1 s (the first 5 frames are a fade-in from black, luma 10-40; the 84-90 s letterbox bars are intentional).
- G3 3.5: author credit is small but present ("北宋 · 张择端 · 汴京三维"); the red seal "汴京·" at 85-89 s is clipped by the bottom edge of the letterbox window (crop at 89 s shows the seal's last character cut). No factual errors seen in the captions.

## Luma per second (mean Y, full range 0-255; min within second in brackets where under 60 or notable)
0: 72.5 (10.0), 1: 90.6, 2: 90.3, 3: 88.7, 4: 84.6, 5: 75.0, 6: 58.2 (51.8), 7: 53.2 (50.0), 8: 80.9, 9: 85.2, 10: 93.9, 11: 94.7, 12: 96.7, 13: 96.9, 14: 94.0, 15: 91.1, 16: 89.1, 17: 85.1, 18: 81.5, 19: 81.4, 20: 82.2, 21: 83.0, 22: 85.6, 23: 87.9, 24: 89.5, 25: 87.9, 26: 86.0, 27: 85.2, 28: 84.7, 29: 80.3, 30: 77.3, 31: 76.2, 32: 73.9, 33: 74.4, 34: 75.5, 35: 77.4, 36: 79.3, 37: 81.9, 38: 83.4, 39: 83.7, 40: 86.0, 41: 87.6, 42: 87.4, 43: 87.6, 44: 87.7, 45: 85.9, 46: 80.7, 47: 67.2 (58.4), 48: 56.2 (55.4), 49: 54.5 (53.1), 50: 73.9 (59.8), 51: 94.8, 52: 99.6, 53: 96.3, 54: 101.0, 55: 103.8, 56: 93.2, 57: 86.5, 58: 90.6, 59: 104.1, 60: 118.4, 61: 124.2, 62: 117.9, 63: 102.7, 64: 85.2, 65: 82.9, 66: 89.2, 67: 94.2, 68: 98.1, 69: 102.4, 70: 108.8, 71: 111.5, 72: 106.4, 73: 95.3, 74: 102.8, 75: 94.0, 76: 83.6, 77: 80.8, 78: 81.9, 79: 83.8, 80: 86.1, 81: 90.4, 82: 100.1, 83: 92.8, 84: 69.6, 85: 79.5, 86: 91.0, 87: 100.8, 88: 109.3, 89: 112.5.

- Frames below luma 45: exactly 6 frames, the first 0.0-0.17 s (values 10, 10, 14, 23, 31, 40). This is the fade-in from black before the title shot; nothing else on screen. No other dark frame anywhere.
- Darkest sustained passages: 6-7 s (51-58 luma, the descent into the tree canopy, a dark foliage close-up) and 47-50 s (53-67, the bridge pier fills the frame). Not black, but heavy, and the 47-50 s dip lands on the film's intended peak. The earlier "global darkening" is fixed.
- The 84 s dip (69.6) is the move from the street to the aerial letterbox, where the black bars enter and pull the frame mean down. It is not a dark scene.

## Required checks (a) to (h)

(a) People walking forwards. Lane crowd (porters and scholars on the street): faces and chest visible when they walk toward the camera (51-57 s, 77-80 s foreground figures), backs visible when they walk away (9 s left porter, 76-80 s porters heading to the shop). Consistent with code (front +z, `ry = -π/2` for -x travel, `+π/2` for +x travel). I found no backward walking in the lanes. Camels face the direction of travel. The one real concern is the bridge crossers (see D-list item 1).
(b) Feet on ground. Pass on the street and tow-path: shadows connect, e.g. 9 s, 53.5 s, 56.5 s. Feet slide (no stepping).
(c) People on the bridge deck and steps. 50.5-54 s: figures climb the ramp with their feet on the deck or steps (53.5 s clearest: porter on a step, scholar in blue robe standing on the lower steps). They are on the surface, not sunk or floating. Pass. At 36-44 s distant crown figures also sit on the deck. Caveats: the ramp looks like a smooth slope with few readable steps; people scale in from zero over the first 1.2 m at each bridge end (code: `sc = smoothstep(u, 0, 1.2)`), so there is a pop-in at the feet. The deck "crowd" is mostly six static figures that only bob.
(d) Boats. FAIL in several places: see D-list items 2-4.
(e) People or animals overlapping each other, walls or props. No clear person-through-wall case in the sampled frames. 9 s: a porter and a boat's stern overlap visually (depth ambiguity). Heads very near the lens at 76.5-77 s and 79.5-80.5 s (the code pushes anyone within 2.4 m of the camera sideways, so they slide aside rather than clip). Not a clip, but visibly a "shove". Boats are the main overlap problem.
(f) Camera clipping and dark frames. No visible clipping into geometry. At 49.5-50 s the camera passes within about 3 m of the bridge foot and the pier fills the whole frame for about 1 s, which reads as "close, almost inside". Dark frames: see above; none besides the fade-in.
(g) Camel caravan. Yes: five camels in a file (51-57 s) and a long file in the aerial (58-65 s), moving forward in the direction they face. They glide with a bob, no leg cycle.
(h) 将撞未撞 at 44-52 s. Partly. The boat, mast, arch and chapter caption (虹桥) are there, but the peril is not conveyed by the picture. See B1. Judge: caption-dependent, not image-dependent.

## Red-line check (docs/31 section 5)
1 Grey or untextured geometry: not hit. 2 Plastic or specular look: not hit (matte, outlined), but faces are CG-skin. 3 Parallax tearing: not applicable and not seen. 4 Game UI or debug: not hit (stray white pixels noted). 5 Bridge missing, or B1-B3 missing: not hit (B1 is weak but present). 6 Neon or heavy saturation: not hit. 7 No whole-scroll scale or no scale jump: not hit on the letter (there is an aerial, a dive and a sweep), weak on the spirit. 8 Cloned array in lockstep: not hit, but borderline: two meshes cloned about 200 times, bob phases randomised. 9 Audio clipping or event mismatch: not hit on measurement (max -1.8 dB); the cue timing offset is a risk, not a violation. 10 Historical errors or only 繁华: not hit.
Result: no red line hit. The film fails on category floors and total, not on a red line.

## Physical-correctness defects (itemised, with timestamps)

1. Bridge crossers likely walk backwards (high, code-derived, not pixel-confirmed). In `main.js` line 255 the crossers use `ry: C.v > 0 ? Math.PI : 0`. Lane people use `-π/2` for -x travel and `+π/2` for +x travel, which is correct for a +z-front model. With +z front, the crosser rotation faces -z while moving +z (and +z while moving -z): both bridge lanes face the opposite way to travel. In the frames (50.5-54 s) every ramp figure is seen from behind and none shows a face, which is consistent with a descending lane walking backwards or an ascending lane being hidden; I could not resolve the direction from pixels with the camera moving. This is the exact "walking backwards" bug class the user reported and should be checked first: a one-line fix (swap the sign) or a 10-second render test.
2. Boats float above the water instead of sinking into it (high, visible). At 12, 24-34 and 44-50 s the full keel curve, and on the small boat the rudder, are drawn above a green water plane with no waterline, no contact ripple and no wake. 30.0 s and 48.5 s are the clearest frames. The earlier "sunken boat" bug is over-corrected into hovering boats.
3. Boat touching or interpenetrating boat (medium, visible). 27-33 s: the small boat's bow and bowsprit meet the stern of the large boat in the next lane (30.0 s crop). It may be a depth illusion, but the lanes are visibly too tight, and the audit's "zero overlaps" is not borne out by the picture. Related at 9 s: a hull and a porter's pole overlap in screen space.
4. Hero boat versus bridge (medium). 48-49.5 s: the hull's bow runs into the screen-space of the pier and the hull is partly hidden by it. By design it stops short, but the camera framing makes it look like it is in contact with the pier. The mast does not read as being higher than the deck, so the peril is unclear.
5. Camera-proximity shove (low-medium). 76.5-77 s and 79.5-80.5 s: faces within about 1 m of the lens, people pushed sideways by the 2.4 m camera-repulsion in `updateDyn` (line 277), so they slide off their lanes as the camera passes.
6. Scale-in pop at bridge ends (low). Crossers scale from 0 to full over the first 1.2 m at both foots (code `sc`), so people emerge by growing. Visible at the north foot 50-54 s if you look.
7. No leg animation (medium). All people and camels are rigid meshes bobbing and rolling. They glide; at close range (9 s, 53-56 s, 76-80 s) the identical stride pose is obvious. The only differentiation is two meshes plus random bob phase.
8. Stray white square sprites (low). About 13, 21, 22, 53.5, 56.5, 77 s: 4-6 px white squares drifting in the scene. They look like dead pixels or UI litter.
9. Clipped end seal (low). 85-89 s: red seal "汴京·" cut off by the bottom edge of the letterbox picture window.
10. Far-field "ghost" outlines (low). 9-22 s: white outline-only boats and bridge near the horizon look like unrendered geometry rather than mist.

## Top 5 improvements, ranked by impact
1. Fix and then prove people direction on the bridge (item 1), and add a real gait: even a two-pose swap or a vertex-shader leg swing on porter, scholar and camel would remove the "ghosts gliding" read that currently drags D3, D4 and the whole eye-level film. Directly addresses the user's complaint class.
2. Seat the boats in the water (items 2-4): lower the keel to a visible waterline, add a foam ring or wake plane, widen the lane spacing, and fix the hero boat so it moves toward the arch and stops with the mast visibly above the deck line. Re-frame 44-50 s so the boat, arch and crowd are in one shot from a lateral vantage (not from beside the bow). Raises B1 from 3 to 4-5.
3. Rework the 18-44 s section. Twenty-six seconds with the camera on one hull is the film's biggest pacing and 宏大 gap. Break it with one or two high or wide shots (a second aerial or a rise over the willows to show the river's length and the bridge approaching) and cut the amount of time on close boat hulls.
4. Push the eye-level look toward ink wash (神韵): lighten the overall exposure and tone, drop the shading ratio, thin the posterise levels, give faces a 白描 treatment (line plus flat fill), add 留白 and mist falloff in the ground shots as in the aerials (the aerials prove the look works). This is the largest gap between "ink-wash" and the game-render feel.
5. Add the missing set pieces and day-light change: a storyteller's audience (说书) at the market, trackers on the towpath, a readable 医铺 sign; a slow warm-to-cool grade across the 90 s for D5; realign the market and tavern sound cues (56-66, 66-76) to when the camels, gate and street are actually on screen (51-57, 66-74, 75-82), and verify the whole mix by ear.

## Verification limits
- Not done: re-running `tools/qa-collide.mjs` (needs a dev server; none started), listening to the audio, rendering a test of the bridge crossers' facing.
- Item 1 is derived from code and consistent with, but not proven by, the frames.
- Scratch frames and a copy of the video were written only under the session scratchpad; nothing was written to the repo except this file.
