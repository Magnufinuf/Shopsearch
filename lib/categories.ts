export type Product = {
  id: string;
  title: string;
  price: number;
  currency: string;
  localPrices?: Record<string, number>; // butikkens egne priser i andre valutaer, f.eks. { NOK: 381 }
  compareAtPrice?: number; // førpris når produktet er på salg (høyere enn price)
  localCompareAt?: Record<string, number>; // førprisene i andre valutaer
  drop?: { label: string; releaseAt?: string; comingSoon: boolean }; // funnet automatisk, se lib/drop-detect.ts
  category: string;
  vendor: string;
  tags: string[];
  image: string;
  url: string;
  sizes?: string[];
  styles?: string[];
  storeDomain?: string;
  shopifyProductId?: string;
  boosted?: boolean; // Scavenger Boost: vises først, merket «Fremhevet»
  recommended?: boolean; // «Anbefalt»-merke i hjørnet (utvalgte butikker)
};

// Førpris bare når den faktisk er høyere enn prisen (ellers er det ingen rabatt).
export function compareAt(price: number, before: number | string | null | undefined): number | undefined {
  const n = typeof before === "string" ? parseFloat(before) : before ?? NaN;
  return isFinite(n) && n > price && price > 0 ? n : undefined;
}

export type CategoryDef = {
  slug: string;
  label: string;
  keywords: string[]; // treffer hvor som helst i teksten
  words?: string[]; // må stå som hele ord («ring» skal ikke treffe «earring» eller «spring»)
  checkFirst?: boolean; // sjekkes før klærne, så f.eks. «PS5 med bag» havner i Gaming
  fashion?: false; // ikke klær/mote (brukes ikke i AI-outfit)
};

export const CATEGORIES: CategoryDef[] = [
  { slug: "sko", label: "Sko", keywords: ["sko", "sneaker", "sneakers", "boots", "støvel", "joggesko"] },
  { slug: "ytterplagg", label: "Ytterplagg", keywords: ["hoodie", "genser", "jakke", "halfzip", "half-zip", "quarter-zip", "zip-up", "full zip", "full-zip", "fullzip", "sweater", "sweatshirt", "crewneck", "cardigan", "strikkegenser"], words: ["strikk", "knit", "knitwear", "fleece"] },
  { slug: "topper", label: "Topper", keywords: ["t-skjorte", "tskjorte", "t-shirt", "tshirt", "shirt", "singlet", "longsleeve", "long sleeve", "topp"] },
  { slug: "underdeler", label: "Underdeler", keywords: ["bukse", "bukser", "shorts", "jogger", "joggebukse", "pants"] },
  { slug: "undertoy", label: "Undertøy", keywords: ["undertøy", "boxer", "truse", "bh", "underwear"] },
  {
    slug: "tilbehor",
    label: "Tilbehør",
    keywords: [
      "caps", "cap", "lue", "hansker", "veske", "bag", "belte", "smykke", "accessory",
      "necklace", "bracelet", "earring", "pendant", "choker", "jewelry", "jewellery", "locket", "ear cuff",
      "halskjede", "armbånd", "øredobb", "anheng", "snapback", "beanie", "klokke", "wallet", "lommebok", "pouch",
    ],
    words: ["ring", "rings", "hat", "hats", "watch"],
  },
  {
    slug: "gaming",
    label: "Gaming",
    keywords: [],
    words: [
      "playstation", "ps4", "ps5", "xbox", "nintendo", "dualsense", "controller", "controllers", "console", "consoles",
      "konsoll", "spillkonsoll", "video games", "gaming pc", "gaming mouse", "gaming headset", "gaming keyboard", "gamepad",
    ],
    checkFirst: true,
    fashion: false,
  },
  {
    slug: "elektronikk",
    label: "Elektronikk",
    keywords: [],
    words: [
      "laptop", "laptops", "macbook", "chromebook", "personal_computer", "iphone", "ipad", "tablet", "tablets", "smartphone",
      "cell phones", "mobiltelefon", "airpods", "headphones", "hodetelefoner", "earbuds", "speaker", "høyttaler", "turntable",
      "turntables", "record player", "camcorder", "ip camera", "printer", "powerbank", "power bank", "charger", "lader",
      "wireless charger", "walkie talkie", "smartwatch", "drone", "router",
    ],
    checkFirst: true,
    fashion: false,
  },
  {
    slug: "interior",
    label: "Hjem & interiør",
    fashion: false,
    keywords: [
      "poster", "plakat", "canvas", "wall art", "maleri", "bilderamme", "pute", "pillow", "teppe", "blanket", "pledd",
      "kopp", "krus", "mug", "lampe", "lamp", "lys", "candle", "vase", "møbel", "stol", "chair", "bord", "table",
      "hylle", "shelf", "speil", "mirror", "dekor", "decor", "interiør",
      "christmas tree", "juletre", "julepynt", "fire pit", "bonfire", "bålpanne", "patio", "coffee maker", "cold brew",
      "pour over", "kaffetrakter", "french press", "candle holder", "lysestake", "trivet", "ozone generator", "air purifier",
    ],
  },
];

function containsWord(text: string, word: string): boolean {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`\\b${escaped}\\b`, "i");
  return regex.test(text);
}

export function categorizeProduct(p: Product): string {
  const text = `${p.title} ${p.category} ${p.tags.join(" ")}`.toLowerCase();
  // Interiør først, så f.eks. en plakat med «t-shirt» i taggene ikke havner under Topper.
  const interior = CATEGORIES.find((c) => c.slug === "interior");
  const titleAndType = `${p.title} ${p.category}`.toLowerCase();
  if (interior && interior.keywords.some((k) => containsWord(titleAndType, k))) return "interior";
  const matches = (cat: CategoryDef) =>
    cat.keywords.some((k) => text.includes(k.toLowerCase())) || (cat.words || []).some((w) => containsWord(text, w));
  // Gaming/elektronikk ser bare på tittel og produkttype (tagger er ofte rotete).
  const first = CATEGORIES.find((c) => c.checkFirst && (c.words || []).some((w) => containsWord(titleAndType, w)));
  if (first) return first.slug;
  const cat = CATEGORIES.find((c) => !c.checkFirst && matches(c));
  return cat ? cat.slug : "annet";
}

export type Gender = "herre" | "dame" | "unisex";

export function detectGender(p: Product): Gender {
  const text = `${p.title} ${p.category} ${p.tags.join(" ")}`.toLowerCase();
  if (containsWord(text, "dame") || containsWord(text, "women") || containsWord(text, "woman") || containsWord(text, "womens")) {
    return "dame";
  }
  if (containsWord(text, "herre") || containsWord(text, "men") || containsWord(text, "mens") || containsWord(text, "man")) {
    return "herre";
  }
  return "unisex";
}

// Kategorier som ikke er klær/mote (holdes utenfor AI-outfit).
export function isFashionCategory(slug: string): boolean {
  return CATEGORIES.find((c) => c.slug === slug)?.fashion !== false;
}

export function getCategoryBySlug(slug: string): CategoryDef | undefined {
  return CATEGORIES.find((c) => c.slug === slug);
}
