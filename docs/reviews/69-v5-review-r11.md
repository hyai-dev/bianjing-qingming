# 69 v5 review r11 (out/qingming-v5-3d.mp4, 1920x1080, 30 fps, 90 s, h264+aac)

Reviewer: independent, skeptical. Judged on the video file only. Evidence: 1 s montage, full-res frames at the requested times plus 0.5 s steps over 43-53 s and 72-78 s, mean luma per second, ffmpeg volumedetect per 6 s, ebur128, and tools/make_soundtrack.py. Audio is "unverified by ear".

## Scores (1-5)
| Cat | Score | Note |
|---|---|---|
| A scale/structure | 3.9 | Wide-letterboxed title scroll opening, then a continuous aerial-to-eye-level jump. The sparse-to-dense rhythm reads. The aerial sweep at 58-65 s is a strong "grand" beat. |
| B set pieces | 3.5 | Bridge (B1), camels (B2), the 孙羊店 gate (B3), the 医铺 (B5) and porters (B6) are visible. The 说书 circle (B4) is not visible. The 将撞未撞 shot is improved but not clear. |
| C look/colour | 3.7 | Sepia/ink grade, paper grain and a vignette are consistent, and saturation is low. Characters and buildings still read as desaturated 3D renders with a cel-ish outline, not ink wash. The water is a flat mint green and is the one off-palette hue. Captions are legible but some have low contrast. |
| D motion | 3.6 | Porters carry shoulder-poles with plausible gait. Crowd and animals move. Water has only sparse sparkle. At 44-51 s the bridge-top people look nearly static. |
| E 3D/parallax | 3.8 | Models are coherent and there is no stretching. The bridge arch and gate are well modelled. Some Lux3D surfaces look noisy and blotchy under close-up (arch struts, 75-77 s facade). No grey boxes seen. |
| F sound | 3.8 | See below. Unverified by ear. |
| G spec | 4.4 | 1920x1080, 30 fps, 90 s, no black frame beyond the intended letterbox/fade. Title is correct. |

Average of the seven: (3.9+3.5+3.7+3.6+3.8+3.8+4.4)/7 = 3.81. A-F minimum is 3.5 (B), which sits exactly on the threshold.

Red lines: none confirmed (1-10 checked). Near-miss on #5/B-set: the bridge is recognisable, so no. Near-miss on #3: the 60-61 s aerial shows soft fog but no stretching. No UI, no clipping spikes (peak -3.8 dBFS).

**Total 3.81 < 4.0. Verdict: FAIL** (it passes A-F >= 3.5 and has no red line, but misses the total).

## Focus questions
1. Is 将撞未撞 legible without the caption? Partly. 44-51 s frames show a high three-quarter bridge with a clearly crowded parapet (dark figures with poles along the arch, good). One boat with a tall sail sits under the arch and a second boat is further back at the far side. The two bows do not read as meeting: the boats look nearly parallel and separated by a gap, and there is no tension gesture (no pole, no shouting pose). A viewer would read "bridge with boats", not "about to collide". The caption (49-52 s, bottom-left, larger and brighter) is what carries the meaning. The dark foreground mast fills the left third for the whole shot.
2. Is the 说书 circle visible? No. Frames at 72.5, 73, 73.5, 74, 74.5, 75, 75.5, 76, 76.5, 77, 77.5 show: the gate tower, the river-side bank with a tree/boat/donkey and a line of porters (74 s), then the 孙羊店 facade. No ring of ~9 listeners and no central gesturing figure appear in any frame. The camera at 74 s looks past the river side where the circle should be (x=-38.5) and shows only walkers. The previous review's key defect is therefore unresolved for this item.
3. Regressions: none new. The 孙羊店 facade (75-78 s) has caption "街市" overlaid on the dark building at 77 s (text half-lost, low contrast). Mean luma dips are the intended fades (6-7 s: 77 / 61 from the title scroll to the world; 84-85 s: 79 around the fade into the end). The lowest mid-film values are 84-93 around the 48-52 s bridge shot (dark arch), acceptable.

## Audio (F)
Overall -22.3 LUFS, peak -3.8 dBFS, so no clipping. Mean/max volume per 6 s: 0 s -36.4/-18.6, 6 s -27.1/-13.5, 18 s -29.1/-15.3, 30 s -28.3/-14.7, 42 s -24.2/-8.9, 48 s -21.6/-3.8 (climax), 54-72 s about -24.3 (market and tavern), 78 s -31.6, 84 s -43.2. The curve matches the intended arc (quiet outskirts, bridge climax, dense market, recede). Fade in and out are present. Layers from the script: wind, river, birds, donkey, oars/haozi, crowd babble, drums, camel bells, wheels, `say` vendor cries, tavern, pentatonic strings and dizi. Concern: the `say` TTS clips (Tingting/Meijia) may sound synthetic, and the drums at 38-56 s may read as game-trailer. Neither could be checked by ear.

## Defects (timestamp)
1. 说书 circle never visible, 72-78 s. The camera still does not frame it.
2. 将撞未撞 not legible without the caption, 43-52 s. The bows do not meet and the two boats look parallel. Foreground mast blocks the left third.
3. 孙羊店 sign text is unreadable (75-78 s). The banners are blank or blurry, so B3 depends on the caption.
4. 77-78 s: the "街市" caption overlaps a dark facade and is faint.
5. Water is a flat mint-green with sparse sparkle (30-36 s, 58-62 s). It is saturated against the sepia and reads like a flat plane.
6. Characters read as 3D with cel outline, not ink brush. Faces at 14 s and 80 s are clear and clean, which breaks the painting feel.
7. Bridge-top crowd (44-51 s) is tiny dark silhouettes with little visible motion; it does not show an emotional "呼喊" beat.
8. Opening letterbox bars (0-5 s) and the end fade (84-90 s) leave about 20 percent black for several seconds. That is intended but reads as dead space for the first title seconds.
9. Close-up Lux3D surfaces (bridge struts, gate timbers) show noisy blotch texture, 45-51 s and 76 s.

## Top 5 improvements by impact
1. Re-frame the 说书 circle: put the camera 3-5 m from it for at least 3 s at eye level with the storyteller central, listeners turned inward, and keep the porters out of the way. This is the single missing 名场面 and was promised in this build.
2. Make 将撞未撞 legible: face the two bows toward each other with a visible 1 m gap, lower or remove the foreground mast, add a pole-fending gesture on the boat and arms raised on the parapet, and hold a slow push-in for at least 3 s.
3. Make 孙羊店 readable: render clear sign text or a hanging banner with 孙羊店 at 75-78 s, and place the caption away from the dark facade.
4. Push the ink look: recolour the water to a grey-green wash, apply wash edges and ink-bleed to characters, and reduce faces' clean 3D shading.
5. Add motion to the bridge parapet crowd (waving, leaning, pointing) and to the water (flow streaks, wake behind the hero boat).
