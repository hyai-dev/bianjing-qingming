# 70 v5 review r12 (out/qingming-v5-3d.mp4, 1920x1080, 30fps, 90s)

Method: 1s montage, full-res frames at the requested times, mean luma per second, volumedetect per 6s (sound unverified by ear). Criteria: docs/31. Judged on the video file only.

## Scores (1-5)
| Cat | Score | Note |
|---|---|---|
| A Scale/structure | 3.9 | Scroll-wide opening (0-5s, letterboxed), continuous push into 3D, rural-river-bridge-gate-street arc, quiet start and fog-out ending. Camera is eye-level, not lateral-dominant (A5 soft). |
| B Set pieces | 3.6 | Bridge, camel, tavern sign, clinic plaque now legible. Storyteller circle still absent. Near-miss is weak without the caption. |
| C Look | 3.8 | Silk texture, desaturated, caption in song/kai style plus seal. Some faces and meshes look game-like up close. |
| D Dynamics | 3.7 | Flowing water, mist, smoke, porters walking. Crowd clones are visible in lines (porters at 74-80s, bridge approach at 34s). |
| E 3D/parallax | 3.8 | Models are coherent and ink-toned. Close-ups at 78-80s show soft texture and a near-camera face with a fixed smile. |
| F Sound | 3.8 (unverified by ear) | See below. |
| G Spec | 4.4 | 90s, 1080p, 30fps, no black frames. 0-5s and 87-90s have deliberate letterbox bars. |

**Total avg = 3.86. A-F each >= 3.5. No red line clearly hit. Result: FAIL (total < 4.0).**

## Red-line check
1 white-box/default material: no. 2 plastic: no. 3 parallax stretching: no. 4 UI: no. 5 bridge/B1-B3 missing: not hit, but B1 is borderline (see defects). 6 saturation: no. 7 scale: no, opening is a wide scroll and a continuous zoom. 8 cloned crowd: borderline; porters share poses but are not synchronized. 9 audio clipping: max -3.8 dB at 48-54s, no clipping, though the peak lands on the loudest section. 10 text errors: none seen; the captions carry the hidden-worry theme ("只隔一桅").

## Focus findings
- **Storyteller circle (73.8-76s): not visible.** Frames 73, 73.5, 74, 74.5, 75, 75.5, 76 show only the river on the left, porters on the street, a pine, bare trees, masts and the tavern edge. There is no ring of listeners and no gesturing central figure. Either the camera framing or the object placement misses the circle, or it is hidden/too small. The scene reads as "porters on a street", with the caption 街市 over it. The finding from the prior review is unchanged: B4 is effectively absent.
- **Signs:** 「赵太丞家」 horizontal plaque (78-81s) is legible and sits on the clinic eave, so it reads as part of the building (pass). 「孙羊正店」 vertical board (77.5-82s) is legible, but it is a flat cream slab on a thin pole in front of the facade. It looks planted rather than hung (no bracket, no sway, no shadow cast). At 80-81s its top is cropped by the frame. Blank fabric banners on the tavern face at 76-77.5s are still unlabeled slabs. B3 improved to pass, but the sign is not the 彩楼欢门 itself.
- **将撞未撞 (50-54s):** Without the caption it reads as a boat with a tall mast sitting under or beside the arch, with a crowd on the parapet. No bow-to-bow geometry; the second boat is far (55s) and small. The caption does the work. Weak.
- **Regressions:** none new. No black frames, no floating signs, no clipping seen in the sampled frames. The luma dip to 61 at 7s is the scroll-to-3D fade; it is bright again by 8s.

## Mean luma per second (0-89)
112 111 111 110 108 103 77 61 103 105 113 115 117 117 116 113 110 109 111 115 117 116 116 114 115 115 115 117 117 115 113 114 110 113 115 113 111 110 109 106 104 102 99 97 94 94 92 88 85 90 97 112 116 112 119 122 111 103 106 118 134 141 134 118 100 100 107 112 115 119 125 127 123 128 117 124 113 89 100 105 107 112 119 115 80 93 107 115 119 120 (about 100-117 outside the fade dips and the lightened 60-62s, no black frames).

## Audio (volumedetect per 6s: mean / max dB)
0-6 -36.4/-18.6; 6-12 -27.1/-13.5; 12-18 -27.3/-13.7; 18-24 -29.1/-15.3; 24-30 -28.5/-14.9; 30-36 -28.3/-14.7; 36-42 -26.7/-12.0; 42-48 -24.2/-8.9; 48-54 -21.6/-3.8; 54-60 -24.6/-10.1; 60-72 about -24.3/-10.5; 72-78 -24.0/-10.6; 78-84 -31.6/-16.2; 84-90 -43.2/-23.9.
Loudness follows the picture: quiet opening, rising to the bridge (48-54s), then settling to a fade. No clipping. Unverified by ear: layering, music instruments and loop seams.

## Defects
1. 73.8-76s: storyteller circle not visible (B4 fail, as in the previous review).
2. 50-54s: near-miss is not readable without the caption; no bow-to-bow pair.
3. 77.5-82s: 孙羊正店 board is a flat slab on a pole, top cropped at 80-81s; reads as pasted.
4. 76-77.5s: tavern face still has blank banners.
5. 78.5-79.5s: near-camera NPC with a fixed smile, soft textures (uncanny).
6. 74-80s: porters in long uniform lines, similar poses (D3 clone feel).
7. Eye-level camera with strong perspective rather than lateral scroll (A5 soft).
8. 0-5s and 87-90s: dark letterbox bars (deliberate, but visually heavy in the montage).
9. 48-54s: audio peak -3.8 dB with only a slight margin.

## Top 5 improvements (by impact)
1. Make the storyteller circle readable: place it where the camera path already points, at the camera's mid-distance on the street edge, lower the camera to 1.5 m, add a raised stool and a caption cue ("说书"). Verify with a frame grab at 74-75s before rendering.
2. Re-stage the near-miss: a second boat with its bow within about a boat length of the first, both under the arch, parapet figures pointing, a slight camera hold from the NE bank.
3. Hang the 孙羊正店 board from a bracket on the tavern with 彩楼欢门 behind it; fix the framing so it is not cropped; give it a shadow.
4. Vary the crowd: pose and cloth variants, desynchronized steps, groups in conversation, fewer long lines.
5. Fix the uncanny close face and soft textures near the camera (keep NPCs 2 m or more away during the 77-80s walk).
