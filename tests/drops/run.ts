// Tester den automatiske drop-gjenkjenningen: npm run test:drops
import { detectDrop } from "../../lib/drop-detect";
import data from "../search/products.json";

const now = Date.parse("2026-12-15T12:00:00Z");
type Case = { input: Parameters<typeof detectDrop>[0]; label: string | null; releaseAt?: string; comingSoon?: boolean };

const cases: Case[] = [
  // Moteord som ikke er drops
  { input: { title: "Drop Shoulder Hoodie" }, label: null },
  { input: { title: "Oversized tee with dropped shoulders" }, label: null },
  { input: { title: "Teardrop Earrings" }, label: null },
  { input: { title: "Drop Earrings Gold" }, label: null },
  { input: { title: "iPhone case drop-proof" }, label: null },
  { input: { title: "Chain necklace", description: "Hangs with a small drop pendant" }, label: null },
  { input: { title: "Bukse", description: "Str. 1.5 cm" }, label: null },
  { input: { title: "Lue", description: "Laget i Norge. Tåler noen drops of rain." }, label: null },
  { input: { title: "Gta V Premium Online Edition (PlayStation 4)", description: "Platform: PlayStation 4 Publisher: Take-Two Interactive Release date: November 6, 2018 Country of origin: United States", available: true }, label: null },
  { input: { title: "Lost Soul Aside (PlayStation 5)", description: "Publisher: Sony PlayStation Release date: August 29, 2025", available: true }, label: null },
  // Drops
  { input: { title: "Skarvet Full Zip", tags: ["drop-1", "full-zip"], available: true, description: "Pre-drop – leveres i februar 2027 Dette er en forhåndsbestilling. Du betaler nå, og genseren sendes til deg i februar 2027. Kun 50 nummererte gensere i Drop 01." }, label: "Drop 1", comingSoon: false },
  { input: { title: "Nytt spill (PS5)", description: "Release date: March 3, 2027" }, label: "Kommer snart", releaseAt: "2027-03-02T23:00:00.000Z" },
  { input: { title: "Skarvet Full Zip", tags: ["drop-1", "merino"], available: true }, label: "Drop 1", comingSoon: false },
  { input: { title: "Hoodie", tags: ["Drop 2"] }, label: "Drop 2" },
  { input: { title: "Genser DROP 3" }, label: "Drop 3" },
  { input: { title: "Cap", tags: ["coming-soon"] }, label: "Kommer snart", comingSoon: true },
  { input: { title: "Vinterjakke", description: "Kommer snart! Slippes 10. januar kl. 18:00", available: false }, label: "Kommer snart", releaseAt: "2027-01-10T17:00:00.000Z", comingSoon: true },
  { input: { title: "Jacket", description: "Next drop: January 10 at 18:00" }, label: "Kommer snart", releaseAt: "2027-01-10T17:00:00.000Z", comingSoon: true },
  { input: { title: "T-shirt", description: "Releases on 2027-02-01 19:00" }, label: "Kommer snart", releaseAt: "2027-02-01T18:00:00.000Z" },
  { input: { title: "Sommerskjorte", description: "Neste drop slippes 1. juni kl 20" }, label: "Kommer snart" },
  { input: { title: "Hettegenser", description: "Fra vårt forrige dropp", available: true }, label: "Drop", comingSoon: false },
  // Utsolgt etter en drop er ikke «kommer snart» (skjules som andre utsolgte produkter).
  { input: { title: "Sneakers", description: "Utsolgt fra dropen", available: false }, label: "Drop", comingSoon: false },
  { input: { title: "Sneakers", tags: ["drop-4"], available: false }, label: "Drop 4", comingSoon: false },
  { input: { title: "Sneakers", tags: ["drop-4", "coming-soon"], available: false }, label: "Drop 4", comingSoon: true },
];

let failed = 0;
for (const c of cases) {
  const got = detectDrop(c.input, now);
  const ok =
    (got?.label ?? null) === c.label &&
    (c.releaseAt === undefined || got?.releaseAt === c.releaseAt) &&
    (c.comingSoon === undefined || got?.comingSoon === c.comingSoon);
  if (!ok) {
    failed++;
    console.log("FEIL:", c.input.title, "| fikk", JSON.stringify(got), "| ventet", c.label, c.releaseAt ?? "", c.comingSoon ?? "");
  }
}

// Ingen av de ekte produktene (bortsett fra de som er tagget drop) skal bli drops.
const products = ((data as { products?: unknown[] }).products || data) as { title: string; tags?: string[]; category?: string }[];
for (const p of products) {
  const got = detectDrop({ title: p.title, tags: p.tags, category: p.category, available: true }, now);
  const tagged = (p.tags || []).some((t) => /^drop/i.test(t));
  if (!!got !== tagged) {
    failed++;
    console.log("FEIL (ekte produkt):", p.title, JSON.stringify(got));
  }
}

console.log(`${cases.length + products.length - failed}/${cases.length + products.length} drop-tester ok`);
if (failed) process.exit(1);
