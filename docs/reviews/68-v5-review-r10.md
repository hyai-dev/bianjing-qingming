# 68 v5 review r10 (out/qingming-v5-3d.mp4, 1920x1080, 30 fps, 90 s)

Independent skeptical review of the video file only. Method: 1 s montage, 50+ full-res stills (every 0.5 s over 44-58 s and 72-84 s), per-second mean luma (signalstats), volumedetect per 6 s, read of tools/make_soundtrack.py. Audio is **unverified by ear**.

## Verdict: FAIL (total 3.77 < 4.0; B 3.4 < 3.5; no red line hit)

| Cat | Score | Note |
|---|---|---|
| A 尺度与结构 | 3.8 | Opening letterbox scroll with title (0-5 s), continuous descent to the arch, sparse -> bridge -> dense street -> pull-back fog. Eye-level walk with strong forward travel runs against A5 (horizontal-pan dominant, no first-person feel). |
| B 名场面 | 3.4 | B1 bridge/hero boat present, but bow-to-bow is NOT legible (see below). B2 camels legible (56-70 s). B3 彩楼欢门 present but board unreadable. B4 说书 not visible. B5 医铺 ok (caption + facade). B6 porters/boats ok. |
| C 画面气质 | 3.6 | Clearly better: grey-sepia, paper grain, outlined trees and distant boats look like ink (14 s, 30 s). Near-field (bridge 44-52 s, shopfronts 74-84 s, porters) is still a shaded clay/wood render with a blur wash, not ink. Teal water is the only saturated colour. |
| D 动态层 | 3.6 | Mist, smoke, water glints, wake present. Porters still near-identical (same black tunic, same pose, same basket) in 14 s, 75 s, 80 s; walking is believable, but reads as clones with 2-3 variants. |
| E 3D/视差 | 3.8 | Parallax and depth good. Near objects keep hard outlines plus blurred render, mildly "game" but not plastic. |
| F 声音 | 3.8 | Layered synthesis (wind, birds, water, bells, drum, dizi, camel bells, `say` vendor cries). Loudness curve follows the story: mean -36 (0-6 s), about -27 (6-30), -24/-22 (42-72, peak 48-54 s max -3.8 dB), -31.6 (78-84), -43 (84-90). No clipping. Synthetic TTS cries and no real instrument samples: authenticity unverified by ear. |
| G 成片规格 | 4.4 | 90.0 s, 30 fps, 2700 frames, AAC. No black frames: min luma 61/255 at 7 s is the letterbox opening, 80 at 82 s is the closing fade. Title inside 3 s. Captions on 49-55 s are tiny, thin and bottom-left, hard to read on a bright sky. 86 s caption now inside the safe area (clip fixed) but low contrast on mist. |

Total = (3.8+3.4+3.6+3.6+3.8+3.8+4.4)/7 = **3.77**. A-F min = B 3.4 (below 3.5).

## Red lines (1-10)
None clearly hit. Borderline: #5 (B1 险情 is carried by caption more than by image); #8 (porters not synchronized, but near-identical in look). #1/#2: no grey boxes; near-field is clay-like but not shiny. #9: no clipping.

## Focus answers
1. **将撞未撞 without caption: NO.** 44-52 s the camera sits behind the hero boat's rigging, looking at the arch. The second vessel is not visible as a vessel at any stills (44-50 s); only the hero mast/bags and a small pale wake. Bow-to-bow 0.8 m is not framed, so it cannot be read. The bridge crowd is about 8-10 tiny dark blobs on the crown, visible but not "leaning/shouting". 53-57 s the camera is already past the bridge, so the payoff is never seen.
2. **说书 not visible** 72-84 s. Frames 73-79 s show the street, the 彩楼 and porters; no circle or gesturing figure was found. It is either behind the camera path, out of frame or too small. Counts as missing for the audience.
3. **Ink look**: improved in far/aerial and trees; near-field still 3D render. Better than r9, not yet 神韵.
4. **Washed-out loss**: 58-66 s fog is much lighter than before; the city and camels are legible (luma 118-141 is a bright peak at 60-62 s, slightly flat but fine). 84-88 s fog is deliberate and the final caption/seal are readable.

## Defects (timestamps)
- 44-52 s: second boat not visible; 将撞未撞 not legible; camera obscured by hero rigging (blocks arch view repeatedly, 48-50 s).
- 44-52 s: bridge crowd microscopic; nobody visibly shouting or gesturing.
- 49-55 s: bottom-left caption tiny and low contrast.
- 72-80 s: storyteller circle absent from view. 孙羊店 board (75-80 s) is a blank pale slab with indistinct marks, not legible.
- 14, 75, 80 s: porters near-identical (same tunic, pose, load).
- 52-54 s: near-field blur / soft focus makes figures and bridge ramp look smeared; hard outlines plus gradients are inconsistent with the ink language.
- 53-57 s: the climb off the bridge hides the bow-to-bow payoff; pacing leaves the climax unseen.
- Water in teal remains the one saturated hue (30, 62, 66 s).
- Audio: unverified by ear; TTS-style vendor cries risk sounding synthetic; level drop at 78-90 s is large (-43 dB).

## Top 5 improvements (by impact)
1. Rebuild the 44-54 s camera: raise or side-step so the two bows meet in frame under the arch with the crowd above, hold 3-4 s, no mast in front. This is the brief's climax.
2. Make the bridge crowd legible: larger, 3-4 figures in close-up leaning, pointing and shouting; add a rope-throw or pole fend-off action.
3. Put the 说书 circle in frame (stop, side-step or slow-pan 75-79 s), plus a readable 孙羊店 board with actual glyphs.
4. Push near-field toward ink: flatten the shading to wash tones, thicken outline variation, desaturate teal, replace the blur with paper-fibre edge softness.
5. Vary porters and crowd: 4-6 distinct garments, colours, poses and loads; add small events (bargaining, child, dog). Enlarge captions for 49-55 s.
