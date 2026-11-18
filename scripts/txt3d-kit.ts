// Generate the Bianjing asset kit with Lux3D text-to-3D (all tasks created up front, polled together).
import { writeFileSync, mkdirSync } from "node:fs";
import { createTextTo3d, getTask, download, sleep } from "../server/aholo.js";
try { process.loadEnvFile(".env"); } catch {}
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const KIT: Record<string, string> = {
  bridge: "Northern Song dynasty Rainbow Bridge, a single-span timber arch bridge with woven interlocking wooden beams and no pillars, low wooden railings, aged brown wood, isolated game asset, full object, neutral background",
  boat: "Song dynasty wooden river cargo boat, long hull with a woven bamboo canopy over the middle, one tall mast with rope rigging, long steering oar at the stern, weathered brown wood, isolated game asset, full object",
  gate: "Song dynasty Chinese city gate tower, grey brick rammed-earth platform with an arched gateway, a two-storey timber pavilion on top with a wide hipped grey-tile roof and upturned eaves, isolated game asset, full object",
  caililou: "Song dynasty cailou huanmen festive shop entrance, a decorative timber and bamboo archway covered with silk banners and hanging cloth streamers, red and ochre colours, isolated game asset, full object",
  shophouse: "Song dynasty two-storey wooden shophouse, open timber front with a balcony, grey tile gable roof with upturned eaves, hanging shop sign, weathered wood, isolated game asset, full object",
  willow: "weeping willow tree in early spring, bare drooping branches with faint green, ink-painting style, isolated game asset, full object",
  camel: "Bactrian camel loaded with cloth bundles and a wooden saddle frame, standing, Song dynasty caravan, isolated game asset, full object",
  tavern: "Song dynasty Chinese tavern building, two-storey timber hall with a tall hanging cloth banner pole, wide grey-tile roof, open front with tables, isolated game asset, full object",
  bridgeB: "Northern Song dynasty Rainbow Bridge, a long low wooden arch bridge whose deck slopes gently down to the ground at both ends with wide stepped approach ramps, no tall stone blocks, woven interlocking timber arch beneath, plain wooden railings, a continuous walkable deck from ground to ground, isolated game asset, full object",
  bridgeC: "ancient Chinese timber arch bridge with gradual sloping approaches and wide wooden steps at both ends so people can walk up from street level, thin woven wooden arch ribs under the deck, railings, Song dynasty, deck continuous from one riverbank to the other, isolated game asset, full object",
  bridgeD: "Song dynasty wooden humpback bridge, long gentle ramps on both sides reaching the ground, low timber abutments level with the street, arched underside spanning a canal, handrails, walkable, isolated game asset, full object",
  elder: "Song dynasty Chinese elderly man with a white beard, long grey robe and a walking stick, standing, full body, realistic face, isolated game asset",
  woman: "Song dynasty Chinese woman in a long skirt and a headscarf carrying a bamboo basket on one arm, standing, full body, realistic face, isolated game asset",
  child: "Song dynasty Chinese child in a short tunic, standing, full body, realistic face, isolated game asset",
  soldier: "Song dynasty Chinese soldier in a padded jacket and a felt cap holding a spear, standing, full body, realistic face, isolated game asset",
  merchant: "Song dynasty Chinese merchant in a round silk hat and a brown robe holding a cloth bundle, standing, full body, realistic face, isolated game asset",
  monk: "Song dynasty Chinese Buddhist monk with a shaved head in grey robes holding a staff, standing, full body, realistic face, isolated game asset",
  porter: "Song dynasty Chinese porter man in a short tunic and cloth headwrap, carrying a shoulder pole with two baskets, walking pose, full body, isolated game asset",
  scholar: "Song dynasty Chinese scholar in a long robe and black futou hat, standing, full body, isolated game asset",
  donkey: "pack donkey loaded with sacks standing, Song dynasty caravan, isolated game asset, full object",
  cart: "Song dynasty wooden ox cart with two large spoked wheels and a woven canopy, isolated game asset, full object",
  pine: "old Chinese pine tree with twisted trunk and layered needle clusters, ink-painting style, isolated game asset, full object",
  wall: "Song dynasty rammed-earth and grey brick city wall segment with battlements, isolated game asset, full object",
  house: "Song dynasty small single-storey Chinese cottage with thatched and grey-tile roof, timber frame and wattle walls, isolated game asset, full object",
  pavilion: "small Song dynasty wooden pavilion with a square hipped tile roof and open sides, isolated game asset, full object",
};
// usage: tsx scripts/txt3d-kit.ts <outDir> [name=taskId ...] [name ...]   (name=taskId resumes an existing task)
const args = process.argv.slice(3);
const running: Record<string, number> = {}; const pending: string[] = [];
for (const a of args) { const [n, id] = a.split("="); if (id) running[n] = +id; else pending.push(n); }
if (!args.length) pending.push(...Object.keys(KIT));
const t0 = Date.now(), finished = new Set<string>();
while (pending.length || Object.keys(running).length) {
  while (pending.length && Object.keys(running).length < 5) {
    const n = pending[0];
    try { running[n] = await createTextTo3d(KIT[n], 30000); pending.shift(); console.log(`[${n}] task ${running[n]}`); }
    catch (e: any) { if (e.code === "GENERATION_CONCURRENCY_LIMIT_EXCEEDED") break; console.log(`[${n}] create failed: ${e.message}`); pending.shift(); }
  }
  await sleep(8000);
  for (const n of Object.keys(running)) {
    const r = await getTask(running[n]);
    if (r.status === 3) {
      const urls = (r.outputs ?? []).map((o) => o.content || "");
      const glb = urls.find((c) => /\.glb(\?|$)/i.test(c)) ?? urls.find((c) => c.startsWith("https://"));
      if (glb) { const b = await download(glb); writeFileSync(`${out}/${n}.glb`, b); console.log(`[${n}] ok ${(b.length / 1048576).toFixed(1)}MB ${Math.round((Date.now() - t0) / 1000)}s`); }
      else console.log(`[${n}] no glb url`);
      delete running[n];
    } else if (r.status === 4 || r.status === 6) { console.log(`[${n}] FAILED status=${r.status}`); delete running[n]; }
  }
}
console.log("ALL DONE");
