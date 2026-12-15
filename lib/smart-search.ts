// Smart søk uten AI: forstår vanlig norsk som «noe varmt til vinteren under 1000»,
// «svarte sneakers str 43», «gensere til gutt» og skrivefeil som «hodie».
// Helt gratis – alt er regler og ordlister her i fila. Brukes i nettleseren.
import { Product, categorizeProduct, detectGender } from "@/lib/categories";
import { STYLES, extractStyle } from "@/lib/styles";

export type SmartQuery = {
  // Hver gruppe er «ett av disse ordene må finnes». Alle gruppene må passe.
  // cats = produktet må også ligge i en av disse kategoriene. unknown = ord vi ikke kjenner (droppes hvis null treff).
  // free = vanlig ord (ikke type/merke/kategori), droppes til slutt hvis søket ellers gir null treff.
  groups: { label: string; words: string[]; soft: boolean; exclude?: string[]; cats?: string[]; unknown?: boolean; free?: boolean }[];
  understood: boolean; // false hvis søket har ord vi ikke forstår (da er AI-søket bedre)
  colors: { label: string; words: string[] }[];
  styles: string[];
  minPrice: number | null;
  maxPrice: number | null;
  sizes: string[];
  gender: "herre" | "dame" | null;
  summary: string;
};

// ---------- Ordlister ----------

// Produkttyper. label = flertall som vises i oppsummeringen.
// words = ord vi leter etter i produktene. also = flere ord (andre språk) som betyr det samme i søket.
// triggers = ordene i søket som gir typen (standard: words + also). Merkenavn som «xbox» står ikke der,
// så «xbox» finner bare Xbox, mens «gaming» finner alt.
// feature = en detalj (glidelås o.l.), kombineres med OG i stedet for ELLER med andre typer («full zip genser»).
type TypeDef = { label: string; words: string[]; also?: string[]; triggers?: string[]; exclude?: string[]; feature?: boolean };
const TYPES: TypeDef[] = [
  // Full zip før hettegensere/gensere, så «full zip» bare gir plagg med glidelås hele veien.
  {
    label: "full zip-plagg",
    words: ["full zip", "full-zip", "fullzip", "zip hoodie", "zip-hoodie", "zip-up", "zip up", "glidelås"],
    triggers: ["full zip", "full zipp", "full-zip", "full-zipp", "fullzip", "fullzipp", "zip hoodie", "zip-hoodie", "zip-up", "zip up", "glidelås", "med glidelås"],
    feature: true,
  },
  {
    label: "quarter zip-plagg",
    words: ["quarter zip", "quarter-zip", "half zip", "half-zip", "halfzip", "1/4 zip"],
    triggers: ["quarter zip", "quarter zipp", "quarter-zip", "quarterzip", "half zip", "half zipp", "half-zip", "halfzip", "1/4 zip", "kvart zip", "kvartzip"],
    feature: true,
  },
  // Hettegensere før gensere, så «hoodie» gir bare hoodies, mens «genser» også tar med hoodies.
  {
    label: "hettegensere",
    words: ["hoodie", "hettegenser", "hettejakke", "zip hoodie"],
    also: ["hoody", "luvtröja", "huvtröja", "hættetrøje", "kapuzenpullover", "kapuzenjacke", "sudadera con capucha", "capucha", "sweat à capuche", "felpa con cappuccio"],
  },
  {
    label: "gensere",
    words: ["genser", "sweater", "sweatshirt", "collegegenser", "strikk", "strikkegenser", "pullover", "crewneck", "halfzip", "half-zip", "quarter zip", "quarter-zip", "cardigan", "hoodie"],
    also: ["tröja", "tröjor", "trøje", "trøjer", "pulli", "pullunder", "strickpullover", "suéter", "sueter", "sudadera", "jersey", "pull", "maglione", "jumper", "knit", "knitwear"],
  },
  {
    label: "jakker",
    words: ["jakke", "jacket", "coat", "kåpe", "frakk", "dunjakke", "puffer", "parkas", "bomberjakke", "vest"],
    also: ["jacka", "jackor", "jakker", "jacke", "jacken", "mantel", "chaqueta", "abrigo", "veste", "blouson", "manteau", "giacca", "cappotto", "overcoat", "windbreaker"],
  },
  {
    label: "t-skjorter",
    words: ["t-skjorte", "tskjorte", "t-shirt", "tshirt", "tee"],
    also: ["t-tröja", "tröja kortärmad", "camiseta", "maglietta", "tee-shirt", "t shirt", "tees"],
    // «sweatshirt» inneholder «tshirt», så den holdes utenfor.
    exclude: ["sweatshirt"],
  },
  {
    label: "skjorter",
    words: ["skjorte", "shirt", "oxford", "flanell", "overshirt"],
    also: ["skjorta", "skjortor", "hemd", "hemden", "camisa", "chemise", "camicia", "button-down", "button down"],
    // «shirt» står også i «t-shirt», så t-skjorter holdes utenfor.
    exclude: ["t-shirt", "tshirt", "t-skjorte", "tskjorte", "sweatshirt"],
  },
  { label: "poloer", words: ["polo", "piké", "pique"], also: ["poloshirt", "pikétröja", "polohemd", "polo shirt"] },
  {
    label: "bukser",
    words: ["bukse", "pants", "trousers", "chinos", "chino", "jeans", "cargo", "joggebukse", "jogger", "sweatpants"],
    also: ["byxor", "byxa", "bukser", "hose", "hosen", "pantalones", "pantalón", "pantalon", "pantaloni", "slacks"],
  },
  { label: "jeans", words: ["jeans", "dongeri", "denim"], also: ["vaqueros", "jean"] },
  { label: "shorts", words: ["shorts"], also: ["kortbyxor", "kurze hose", "pantalones cortos", "bermuda", "pantaloncini"] },
  {
    label: "sko",
    words: ["sko", "shoes", "sneakers", "sneaker", "joggesko", "boots", "støvel", "støvler", "loafers", "loafer"],
    also: ["skor", "skon", "schuhe", "schuh", "zapatos", "zapatillas", "chaussures", "baskets", "scarpe", "trainers", "kicks", "footwear"],
  },
  {
    label: "luer",
    words: ["lue", "lua", "beanie", "mössa", "strikklue", "strikkelue"],
    also: ["luer", "beanies", "hue", "huer", "strikkelue", "vinterlue", "mütze", "gorro", "bonnet", "berretto", "toque"],
  },
  {
    label: "caps",
    words: ["caps", "cap", "snapback", "trucker", "keps", "baseball cap"],
    also: ["snapbacks", "kasket", "kaps", "gorra", "casquette", "cappello", "baseballcap", "baseball caps"],
    exclude: ["capsule"],
  },
  {
    label: "hatter",
    words: ["hatt", "hat", "hats", "bucket hat", "bøttehatt", "fedora"],
    also: ["hatter", "hattar", "hut", "sombrero", "chapeau"],
  },
  { label: "kjoler", words: ["kjole", "dress"], also: ["klänning", "kleid", "vestido", "robe", "vestito", "abito"] },
  { label: "skjørt", words: ["skjørt", "skirt"], also: ["kjol", "nederdel", "rock", "falda", "jupe", "gonna"] },
  {
    label: "vesker",
    words: ["veske", "bag", "sekk", "ryggsekk", "tote", "bæreveske", "handbag"],
    also: ["håndveske", "håndvesker", "skulderveske", "vesker", "bags", "väska", "ryggsäck", "taske", "rygsæk", "tasche", "rucksack", "bolso", "mochila", "sac", "sac à dos", "borsa", "zaino", "backpack"],
  },
  {
    label: "punger og etuier",
    words: ["pouch", "wallet", "lommebok", "pung", "etui", "toalettmappe", "cosmetic bag", "kortholder", "card holder"],
    also: ["punger", "etuier", "lommebøker", "plånbok", "pung", "wallets", "pouches"],
  },
  { label: "sokker", words: ["sokker", "sokk", "socks"], also: ["strumpor", "strømper", "socken", "calcetines", "chaussettes", "calzini"] },
  { label: "undertøy", words: ["undertøy", "boxer", "truse", "underwear", "bh"], also: ["underkläder", "undertøj", "unterwäsche", "ropa interior", "sous-vêtements", "boxershorts"] },
  {
    label: "halskjeder",
    words: ["necklace", "halskjede", "pendant", "locket", "choker", "lariat", "anheng", "kjede"],
    also: ["halskjeder", "halskjedet", "kjeder", "kjedet", "necklaces", "pendants", "halsband", "halskæde", "halskette", "collar", "collier", "collana", "smykke til halsen"],
  },
  {
    label: "armbånd",
    words: ["bracelet", "armbånd", "bangle", "armband"],
    also: ["bracelets", "bangles", "armbåndet", "armbånda", "armring", "armbaand", "pulsera", "bracciale"],
    exclude: ["armbåndsur"],
  },
  {
    label: "øredobber",
    words: ["earring", "øredobb", "ear cuff", "ørering", "ear stud", "huggie"],
    also: ["earrings", "øredobber", "øredobbene", "øreringer", "øreringe", "örhängen", "örhänge", "ørepynt", "ohrringe", "pendientes", "boucles d'oreilles", "orecchini"],
  },
  {
    label: "ringer",
    words: ["ring"],
    also: ["ringer", "ringen", "ringar", "fingerring", "fingerringer", "anillo", "bague", "anello"],
  },
  {
    label: "klokker",
    words: ["watch", "timepiece", "klokke", "armbåndsur", "wristwatch"],
    also: ["klokker", "klokka", "watches", "klocka", "klockor", "ur", "uhr", "reloj", "montre", "orologio"],
    exclude: ["watching", "smartwatch"],
  },
  {
    label: "smykker",
    words: ["smykke", "kjede", "halskjede", "armbånd", "øredobber", "jewelry", "jewellery", "necklace", "bracelet", "earring", "ring", "pendant", "choker", "locket", "ear cuff", "anheng"],
    also: ["smycke", "smykker", "schmuck", "kette", "joyas", "collar", "bijoux", "collier", "gioielli", "earrings", "rings", "øredobb"],
  },
  // Gaming og elektronikk: «gaming» skal også finne Xbox, PlayStation og kontrollere selv om ordet ikke står i navnet.
  {
    label: "gaming",
    triggers: ["gaming", "gamer", "gamere", "gameing", "gamng", "spill", "spillutstyr", "gamingutstyr", "game", "spiele", "juegos", "jeux", "giochi"],
    words: ["gaming", "gamer", "playstation", "ps4", "ps5", "xbox", "nintendo", "dualsense", "controller", "console", "video games", "gamepad", "joystick"],
    also: ["spill", "spillkonsoll", "konsoll", "konsoller", "kontroller", "kontrollere", "games", "game", "videospill", "tv-spill", "gamere", "spel", "spiele", "juegos", "jeux", "giochi"],
  },
  {
    label: "spillkonsoller",
    triggers: ["console", "konsoll", "konsoller", "konsollen", "spillkonsoll", "spillkonsoller", "consoles", "konsole", "konsol", "konsoler", "spelkonsol", "spelkonsoler", "consola"],
    words: ["console", "konsoll"],
    exclude: ["skin", "accessories", "accessory"],
  },
  {
    label: "skins og grips",
    triggers: ["skin", "skins", "controller skin", "console skin", "grips", "grip", "thumb grips", "skin til kontroller", "skin til konsoll"],
    words: ["skin", "grips"],
  },
  {
    label: "videospill",
    triggers: ["videospill", "dataspill", "tv-spill", "tvspill", "video games", "video game", "games", "spill til ps5", "spill til ps4", "spill til xbox", "spel", "videospel"],
    words: ["video game software", "game software", "video game", "videospill"],
    exclude: ["console", "controller"],
  },
  {
    label: "kontrollere",
    triggers: ["controller", "controllers", "kontroller", "kontrollere", "kontrolleren", "kontroler", "controler", "håndkontroll", "håndkontroller", "handkontroll", "gamepad", "joystick", "mando", "spillkontroller"],
    words: ["controller", "dualsense", "gamepad", "joystick"],
    exclude: ["skin", "grips", "video games & consoles", "console with", "konsoll", "bundle"],
  },
  {
    label: "gaming-PC",
    triggers: ["gaming pc", "gamingpc", "gaming-pc", "gaming datamaskin", "stasjonær pc", "stasjonær", "desktop pc", "desktop", "stasjonær datamaskin"],
    words: ["gaming pc", "desktop", "personal_computer"],
  },
  {
    label: "headset",
    triggers: ["headset", "headsets", "gaming headset", "gaming hodetelefoner", "gaming headphones"],
    words: ["headset"],
  },
  {
    label: "pc-er",
    triggers: ["pc", "pcer", "pc-er", "laptop", "laptops", "laptoper", "computer", "computers", "datamaskin", "datamaskiner", "data", "bærbar", "bærbare", "bærbar pc", "notebook", "dator", "datorer", "ordenador", "ordinateur", "bærbar datamaskin"],
    words: ["laptop", "macbook", "chromebook", "gaming pc", "desktop", "personal_computer", "computer", "datamaskin", "latitude", "notebook"],
    exclude: ["headset", "grips"],
  },
  {
    label: "mobiler",
    triggers: ["mobil", "mobiler", "mobilen", "mobiltelefon", "mobiltelefoner", "mobil telefon", "telefon", "telefoner", "telefonen", "phone", "phones", "smartphone", "smartphones", "smarttelefon", "smarttelefoner", "mobile", "cell phone", "handy", "móvil", "apple telefon", "aifon", "ajfon", "iphones"],
    words: ["iphone", "smartphone", "cell phone", "mobiltelefon", "galaxy", "pixel"],
    exclude: ["ipad", "tablet"],
  },
  {
    label: "nettbrett",
    triggers: ["nettbrett", "nettbrettet", "tablet", "tablets", "ipad", "ipads", "surfplatta", "surfplattor", "tablett", "ipda"],
    words: ["ipad", "tablet", "nettbrett"],
  },
  {
    label: "ørepropper",
    triggers: ["ørepropper", "øreplugger", "earbuds", "in-ear", "trådløse ørepropper", "airpods", "air pods"],
    words: ["earbuds", "airpods", "in-ear", "øreplugger", "ørepropper"],
  },
  {
    label: "hodetelefoner",
    triggers: ["headphones", "headphone", "hodetelefoner", "hodetelefon", "hodetlefoner", "hodetelfoner", "høretelefoner", "hörlurar", "kopfhörer", "auriculares", "casque", "on-ear", "over-ear"],
    words: ["headphones", "hodetelefoner", "headset", "earbuds", "airpods", "øreplugger", "on-ear", "over-ear"],
  },
  {
    label: "høyttalere",
    words: ["speaker", "høyttaler", "soundbar"],
    also: ["høyttalere", "speakers", "högtalare", "lautsprecher", "altavoz", "bluetooth høyttaler", "høytaler", "hoyttaler", "boombox"],
    exclude: ["headphones", "headset"],
  },
  {
    label: "platespillere",
    triggers: ["platespiller", "platespillere", "record player", "turntable", "turntables", "vinylspiller", "vinyl", "grammofon", "skivspelare"],
    words: ["record player", "turntable", "platespiller", "vinylspiller"],
  },
  {
    label: "kameraer",
    triggers: ["kamera", "kameraer", "camera", "cameras", "overvåkningskamera", "webkamera", "webcam", "videokamera", "camcorder", "kamera til huset"],
    words: ["camera", "camcorder", "kamera", "webcam"],
  },
  {
    label: "ladere og powerbanker",
    triggers: ["powerbank", "powerbanker", "power bank", "lader", "ladere", "charger", "chargers", "magsafe", "batteri", "trådløs lader"],
    words: ["powerbank", "power bank", "charger", "lader", "magsafe"],
  },
  {
    label: "walkie-talkier",
    triggers: ["walkie talkie", "walkietalkie", "walkie-talkie", "walkie", "radio", "radioer", "komradio"],
    words: ["walkie talkie", "walkie-talkie", "poc radio", "radio"],
  },
  {
    label: "printere",
    triggers: ["printer", "printere", "skriver", "skrivere", "printer til mobil", "fotoprinter"],
    words: ["printer", "skriver"],
  },
  {
    label: "elektronikk",
    triggers: ["elektronikk", "electronics", "elektronisk", "tech", "teknologi", "gadgets", "gadget", "elektronik", "elektronica", "électronique", "dingser", "dings", "duppeditter"],
    words: [
      "laptop", "macbook", "chromebook", "iphone", "ipad", "tablet", "smartphone", "airpods", "headphones", "earbuds", "speaker",
      "camera", "camcorder", "printer", "powerbank", "power bank", "charger", "walkie talkie", "smartwatch", "drone", "turntable",
      "record player", "playstation", "xbox", "nintendo", "controller", "console", "pc", "computer",
    ],
    also: ["electronics", "elektronisk", "tech", "teknologi", "gadgets", "gadget", "elektronik", "elektronica", "électronique"],
  },
  {
    label: "parfyme",
    words: ["parfyme", "perfume", "fragrance", "eau de", "e.d.p", "edp", "cologne"],
    also: ["parfym", "parfum", "duft", "dufter", "perfumes", "parfymer", "eau de parfum", "eau de toilette", "colognes", "fragrances"],
  },
  { label: "skjerf", words: ["skjerf", "scarf"], also: ["halsduk", "tørklæde", "schal", "bufanda", "écharpe", "sciarpa"] },
  { label: "hansker", words: ["hansker", "votter", "gloves"], also: ["handskar", "vanter", "handschuhe", "guantes", "gants", "guanti"] },
  { label: "belter", words: ["belte", "belt"], also: ["bälte", "bælte", "gürtel", "cinturón", "ceinture", "cintura"] },
  { label: "tights", words: ["tights", "leggings"], also: ["mallas", "leggins"] },
  {
    label: "plakater",
    words: ["poster", "plakat", "canvas", "wall art"],
    also: ["plakater", "posters", "affisch", "tavla", "cartel", "affiche", "veggbilde", "veggbilder", "bilde til veggen", "bilder til veggen", "veggkunst", "lerret"],
  },
  {
    label: "kaffeutstyr",
    words: ["coffee", "cold brew", "pour over", "kaffe", "espresso", "french press"],
    also: ["kaffetrakter", "kaffemaskin", "kaffemaskiner", "kaffekanne", "coffee maker", "kaffe utstyr", "kaffeutstyr", "kaffi", "kaffebryggare"],
  },
  {
    label: "juletrær og julepynt",
    words: ["christmas", "juletre", "julepynt", "xmas"],
    also: ["juletrær", "julgran", "jul", "julen", "christmas tree", "kunstig juletre", "julepynten", "weihnachtsbaum"],
  },
  {
    label: "bålpanner",
    words: ["fire pit", "bonfire", "bålpanne", "firepit", "fire bowl"],
    also: ["bålpanner", "bål", "utepeis", "eldstad", "eldfat", "bålfat", "feuerschale"],
  },
  {
    label: "lys og lysestaker",
    words: ["candle", "lysestake", "telys", "stearinlys"],
    also: ["lys", "lysestaker", "telysholder", "candles", "candle holder", "ljus", "ljusstake", "kerze"],
  },
  {
    label: "luftrensere",
    words: ["ozone generator", "air purifier", "luftrenser"],
    also: ["luftrensere", "ozon", "ozone generator", "luftrenare", "luftfukter"],
  },
];

// Vage ønsker -> produkttyper/ord. soft = kan droppes hvis søket gir null treff.
const FASHION_CATS = ["ytterplagg", "topper", "underdeler", "undertoy", "sko", "tilbehor"];
const CLOTHING_CATS = ["ytterplagg", "topper", "underdeler", "undertoy", "sko"];
const CONCEPTS: { triggers: string[]; label: string; words: string[]; style?: string; cats?: string[] }[] = [
  {
    triggers: [
      "varm", "varmt", "varme", "vinter", "vinteren", "kald", "kaldt", "kulde", "vinterklær",
      "warm", "winter", "cold", "cozy", "cosy", "vintern", "kallt", "varma", "kalt", "winterlich", "caliente", "abrigado", "invierno", "frío", "chaud", "hiver", "froid", "caldo", "inverno", "freddo",
    ],
    label: "varme plagg",
    cats: FASHION_CATS,
    words: ["genser", "sweater", "sweatshirt", "strikk", "hoodie", "hettegenser", "jakke", "jacket", "dunjakke", "puffer", "fleece", "ull", "wool", "lue", "beanie", "skjerf", "hansker", "votter", "cardigan"],
  },
  {
    triggers: ["sommer", "sommeren", "sol", "strand", "ferie", "sommerklær", "summer", "beach", "holiday", "sommar", "verano", "playa", "été", "plage", "estate", "spiaggia"],
    label: "sommerklær",
    cats: FASHION_CATS,
    words: ["t-skjorte", "t-shirt", "tee", "shorts", "singlet", "polo", "lin", "linen", "caps", "cap"],
  },
  {
    triggers: ["fest", "festlig", "pent", "pen", "pene", "bryllup", "date", "julebord", "konfirmasjon", "bursdag", "middag", "party", "wedding", "formal", "dinner", "elegant", "bröllop", "feier", "hochzeit", "fiesta", "boda", "fête", "soirée", "mariage", "festa", "matrimonio"],
    label: "pene klær",
    cats: FASHION_CATS,
    words: ["skjorte", "shirt", "kjole", "blazer", "polo", "loafers", "chinos", "oxford"],
  },
  {
    triggers: ["trening", "trene", "gym", "løping", "løpe", "sport", "treningsklær", "training", "workout", "running", "fitness", "träning", "löpning", "laufen", "deporte", "entrenamiento", "correr", "sportif", "allenamento"],
    label: "treningsklær",
    cats: FASHION_CATS,
    words: ["shorts", "tights", "t-skjorte", "t-shirt", "tee", "track", "jogger", "sports"],
    style: "sporty",
  },
  {
    triggers: ["bil", "biler", "bilen", "bilklær", "motor", "racing", "rally", "car", "cars", "auto", "bilar", "coche", "coches", "voiture", "macchina"],
    label: "bilmotiver",
    words: ["car", "cars", "bil", "porsche", "bmw", "audi", "ferrari", "mercedes", "nissan", "toyota", "racing", "speed", "motor", "gt"],
  },
  {
    triggers: ["regn", "regnvær", "vått", "vind", "rain", "rainy", "wind", "regnet", "regen", "lluvia", "pluie", "pioggia"],
    label: "regntøy",
    words: ["regnjakke", "skalljakke", "shell", "gore-tex", "anorak", "vindjakke"],
    cats: FASHION_CATS,
  },
  {
    triggers: ["gave", "gaver", "gift", "gifts", "present", "presang", "presanger", "julegave", "julegaver", "bursdagsgave", "gåva", "gave til", "geschenk", "regalo", "cadeau"],
    label: "gaveideer",
    words: [],
    cats: ["tilbehor", "ytterplagg", "topper"],
  },
];

// Ord for hele kategorier («klær», «tilbehør»): sjekkes mot kategorien produktet havner i.
const CATEGORY_WORDS: { triggers: string[]; label: string; cats: string[]; gender?: "herre" | "dame" }[] = [
  { triggers: ["klær", "klesplagg", "plagg", "clothes", "clothing", "kläder", "tøj", "kleidung", "ropa", "vêtements", "outfit", "antrekk"], label: "klær", cats: CLOTHING_CATS },
  { triggers: ["herreklær", "herretøj", "herrkläder", "menswear"], label: "klær", cats: CLOTHING_CATS, gender: "herre" },
  { triggers: ["dameklær", "dametøj", "damkläder", "womenswear"], label: "klær", cats: CLOTHING_CATS, gender: "dame" },
  { triggers: ["tilbehør", "tilbehor", "accessories", "accessory", "accessoarer", "accessoires", "accesorios", "accessori", "tilbehøret"], label: "tilbehør", cats: ["tilbehor"] },
  { triggers: ["interiør", "interior", "hjem", "hjemmet", "home", "home decor", "decor", "dekor", "dekorasjon", "inredning", "boligtilbehør", "hjem og interiør", "til huset", "til hjemmet"], label: "hjem og interiør", cats: ["interior"] },
  { triggers: ["elektronikk", "electronics", "elektronisk", "tech", "teknologi", "gadgets", "gadget", "elektronik", "dingser", "dings", "duppeditter"], label: "elektronikk", cats: ["elektronikk"] },
];

// Stand («brukt», «refurbished»).
const CONDITION = { triggers: ["brukt", "brukte", "used", "refurbished", "renewed", "begagnad", "begagnade", "brugt", "pre-owned", "secondhand", "second hand", "bruktkjøp"], words: ["refurbished", "renewed", "used", "brukt", "pre-owned", "like new"] };

// Vanlige måter å skrive merker og modeller på som skal bli ett ord.
const NORMALIZE: [RegExp, string][] = [
  [/\bx[\s-]box\b/g, "xbox"],
  [/\bplay[\s-]station\b/g, "playstation"],
  [/\bplaystation\s*5\b/g, "ps5"],
  [/\bplaystation\s*4\b/g, "ps4"],
  [/\bps\s+([2-5])\b/g, "ps$1"],
  [/\bair[\s-]pods\b/g, "airpods"],
  [/\bpower[\s-]bank\b/g, "powerbank"],
  [/\bgrand theft auto\b/g, "gta"],
  [/\bmac[\s-]?book\b/g, "macbook"],
  [/\bi[\s-]phone\b/g, "iphone"],
  [/\bi[\s-]pad\b/g, "ipad"],
  [/\b(gull|sølv)(smykke|smykker|kjede|halskjede|armbånd|ring|ringer|øredobber|klokke)\b/g, "$1 $2"],
];

// Merker der produktene ofte bare nevner modellen («DualSense», «PS5») og ikke merket.
const BRAND_ALIASES: Record<string, string[]> = {
  playstation: ["playstation", "ps5", "ps4", "ps3", "dualsense", "dualshock"],
  ps: ["playstation", "ps5", "ps4", "ps3", "dualsense", "dualshock"],
  sony: ["sony", "playstation", "ps5", "ps4", "dualsense"],
  ps5: ["ps5", "playstation 5", "dualsense"],
  ps4: ["ps4", "playstation 4", "dualshock"],
  xbox: ["xbox"],
  xbx: ["xbox"],
  nintendo: ["nintendo", "switch"],
  switch: ["nintendo", "switch"],
  gta: ["gta", "grand theft auto"],
  mac: ["macbook", "imac", "mac mini"],
  iphone: ["iphone"],
  apple: ["apple", "iphone", "ipad", "macbook", "airpods"],
};

const COLORS: { label: string; words: string[]; also?: string[] }[] = [
  { label: "svart", words: ["svart", "svarte", "sort", "sorte", "black"], also: ["svarta", "schwarz", "negro", "negra", "noir", "noire", "nero"] },
  { label: "hvit", words: ["hvit", "hvite", "hvitt", "white", "offwhite", "off-white"], also: ["vit", "vita", "hvid", "weiß", "weiss", "blanco", "blanca", "blanc", "blanche", "bianco"] },
  { label: "grå", words: ["grå", "grått", "grey", "gray"], also: ["grau", "gris", "grigio"] },
  { label: "blå", words: ["blå", "blått", "blue", "navy", "marine", "marineblå"], also: ["blåa", "blau", "azul", "bleu", "blu"] },
  { label: "rød", words: ["rød", "røde", "rødt", "red", "burgunder", "bordeaux"], also: ["röd", "röda", "rot", "rojo", "roja", "rouge", "rosso"] },
  { label: "grønn", words: ["grønn", "grønne", "grønt", "green", "oliven", "olive"], also: ["grön", "gröna", "grøn", "grün", "verde", "vert"] },
  { label: "beige", words: ["beige", "sand", "creme", "krem", "cream", "khaki"], also: ["crème"] },
  { label: "brun", words: ["brun", "brune", "brunt", "brown"], also: ["bruna", "braun", "marrón", "marron", "marrone"] },
  { label: "rosa", words: ["rosa", "pink"], also: ["rose"] },
  { label: "gul", words: ["gul", "gule", "gult", "yellow"], also: ["gula", "gelb", "amarillo", "jaune", "giallo"] },
  { label: "lilla", words: ["lilla", "purple"], also: ["lila", "violett", "morado", "violet", "viola"] },
  { label: "oransje", words: ["oransje", "orange"], also: ["naranja", "arancione"] },
  { label: "sølv", words: ["sølv", "silver", "sterling"], also: ["silber", "plata", "argent", "argento"] },
  { label: "gull", words: ["gull", "gold", "golden", "gullbelagt"], also: ["guld", "oro", "or", "oro"] },
];

const GENDERS: { gender: "herre" | "dame"; words: string[] }[] = [
  {
    gender: "herre",
    words: ["herre", "herrer", "mann", "menn", "gutt", "gutter", "gutta", "men", "mens", "man", "male", "guy", "guys", "boy", "boys", "herr", "herrar", "kille", "killar", "dreng", "herren", "männer", "hombre", "hombres", "chico", "homme", "hommes", "uomo"],
  },
  {
    gender: "dame",
    words: ["dame", "damer", "kvinne", "kvinner", "jente", "jenter", "jentene", "women", "womens", "woman", "female", "girl", "girls", "dam", "damen", "tjej", "tjejer", "pige", "piger", "frauen", "mädchen", "mujer", "mujeres", "chica", "femme", "femmes", "donna"],
  },
];

const STOPWORDS = new Set([
  "noe", "noen", "til", "en", "et", "ei", "med", "for", "og", "i", "på", "som", "jeg", "vil", "ha", "har", "du", "etter",
  "ser", "leter", "trenger", "kul", "kule", "fin", "fine", "nice", "litt", "helst", "gjerne", "the", "a", "and", "of",
  "min", "mitt", "mine", "meg", "kan", "skal", "være", "er", "det", "den", "de", "av", "bra", "god", "gode", "ny", "nye",
  "kr", "kroner", "nok", "pris", "eller", "også", "veldig", "type", "slags", "sånn", "sånne", "ting", "stil", "style", "utstyr", "greier",
  "liker", "elsker", "digger", "spiller", "bruker", "kjøpe", "kjøper", "finne", "finnes", "passer", "ønsker", "ønske", "gi", "får", "fått",
  "skulle", "kunne", "ville", "hadde", "lyst", "gamle", "gammel", "gammelt", "knust", "knuste", "ødelagt", "ødela", "mistet", "fordi",
  "ikke", "koster", "kostet", "mye", "mange", "lite", "liten", "stor", "store", "pent", "pen", "pene", "flott", "flotte", "bare", "akkurat",
  "skolen", "skole", "jobb", "jobben", "hjemme", "ute", "inne", "dag", "dagen", "år", "året", "igjen", "da", "nå", "når", "hvis", "om", "tips", "forslag", "anbefal", "anbefale", "anbefaling", "hjelp", "hei", "hallo",
  "kjæresten", "kjæreste", "henne", "ham", "han", "hun", "her", "him", "mamma", "pappa", "mor", "far", "bror", "søster", "venn", "venner", "venninne", "bestevenn", "kompis", "girlfriend", "boyfriend", "mom", "dad",
  // engelsk
  "something", "some", "want", "need", "looking", "look", "with", "to", "an", "my", "me", "please", "good", "new", "in", "on", "that", "is", "are", "or", "for", "from",
  // svensk / dansk
  "något", "nogen", "noget", "och", "att", "jag", "vill", "har", "söker", "med", "til",
  // tysk / spansk / fransk
  "etwas", "für", "ich", "möchte", "suche", "mit", "und", "algo", "para", "quiero", "busco", "con", "y", "un", "una", "quelque", "chose", "pour", "je", "veux", "cherche", "avec", "et", "une",
]);

const LETTER_SIZES = ["xxxl", "xxl", "xl", "xs", "s", "m", "l"];
const SHOE_SIZE_TABLE: string[][] = [
  ["35", "4", "2.5", "2"], ["36", "4.5", "3", "3.5"], ["37", "5", "4", "4.5"], ["38", "5.5", "4.5", "5"],
  ["39", "6", "5", "6"], ["40", "6.5", "5.5", "6.5"], ["41", "7.5", "6.5", "7.5"], ["42", "8", "7", "8"],
  ["43", "9", "8", "9"], ["44", "9.5", "8.5", "9.5"], ["45", "10.5", "9.5", "10.5"], ["46", "11", "10", "11"],
  ["47", "11.5", "10.5", "12"], ["48", "12.5", "11.5", "13"],
];

// ---------- Hjelpere ----------

// «gensere» -> ["gensere", "genser"], «jakkene» -> ["jakkene", "jakke"]
function stems(word: string): string[] {
  const out = new Set([word]);
  for (const end of ["ene", "ane", "ne", "er", "en", "et", "e", "a", "r", "s"]) {
    if (word.endsWith(end) && word.length - end.length >= 3) out.add(word.slice(0, -end.length));
  }
  return Array.from(out);
}

// Antall skrivefeil mellom to ord (bytte, mangler, ekstra bokstav, eller to ombyttede bokstaver).
function editDistance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

// Er ordet (eller en bøyning av det) et ord i lista?
function exactIn(word: string, list: string[]): boolean {
  return stems(word).some((f) => list.includes(f));
}

// Tåler skrivefeil («hodie» -> «hoodie»): finner typen med ordet som ligner mest.
// Brukes bare når ingen type passet eksakt.
function triggerWords(t: TypeDef): string[] {
  return t.triggers ?? [...t.words, ...(t.also || [])];
}

function closestType(word: string): { type: TypeDef; dist: number } | undefined {
  if (word.length < 4) return undefined;
  const maxDist = word.length >= 7 ? 2 : 1;
  let best: { type: TypeDef; dist: number } | undefined;
  for (const type of TYPES) {
    for (const w of triggerWords(type)) {
      if (w.length < 4) continue;
      // Treff via bøyd form («porch» fra «porche») teller litt mindre enn treff på hele ordet.
      const dist = Math.min(...stems(word).map((f) => editDistance(f, w) + (f === word ? 0 : 0.5)));
      if (dist <= maxDist && (!best || dist < best.dist)) best = { type, dist };
    }
  }
  return best;
}

// Finnes ordet i produktteksten? Korte ord må stå som egne ord («tee» skal ikke treffe «tees»-fri tekst som «steel»).
function textHas(text: string, word: string): boolean {
  if (word.length >= 5) return text.includes(word);
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-zæøå0-9])${escaped}s?($|[^a-zæøå0-9])`, "i").test(text);
}

function formatKr(n: number) {
  return `${n.toLocaleString("nb-NO")} kr`;
}

// ---------- Tolking ----------

// Ordforråd fra produktene (titler, tagger, kategorier), brukes til å rette skrivefeil som «porshe» -> «porsche».
export function buildVocabulary(products: Product[]): string[] {
  const words = new Set<string>();
  for (const p of products) {
    for (const w of `${p.title} ${p.category} ${p.tags.join(" ")}`.toLowerCase().split(/[^a-zæøåäöüéèàáíóúñç0-9-]+/)) {
      if (w.length >= 2 && !/^\d+$/.test(w)) words.add(w);
    }
  }
  return Array.from(words);
}

// Nærmeste ord i produktenes ordforråd, eller null hvis ingen ligner nok.
function closestVocab(word: string, vocab: string[]): { w: string; d: number } | null {
  if (word.length < 4) return null;
  const maxDist = word.length >= 7 ? 2 : 1;
  let best: { w: string; d: number } | null = null;
  for (const w of vocab) {
    if (w.length < 4) continue;
    const d = editDistance(word, w);
    if (d <= maxDist && (!best || d < best.d)) best = { w, d };
  }
  return best;
}
function closestVocabWord(word: string, vocab: string[]): string | null {
  return closestVocab(word, vocab)?.w ?? null;
}

export function parseSmartQuery(input: string, vocab: string[] = []): SmartQuery {
  let normalized = input.toLowerCase().trim();
  for (const [re, to] of NORMALIZE) normalized = normalized.replace(re, to);
  // «t skjorte», «t shirt» og skrivefeil som «t shorte» -> «t-skjorte»
  let q = ` ${normalized.replace(/(^|\s)t[\s-]+([a-zæøå]+)/g, (match, pre: string, word: string) =>
    ["skjorte", "skjorter", "shirt", "shirts"].some((w) => editDistance(word, w) <= 2) ? `${pre}t-skjorte` : match
  )} `;
  const result: SmartQuery = { groups: [], colors: [], styles: [], minPrice: null, maxPrice: null, sizes: [], gender: null, summary: "", understood: true };
  const addCats = (label: string, cats: string[]) => {
    if (!result.groups.some((g) => g.label === label)) result.groups.push({ label, words: [], soft: false, cats });
  };

  // Pris
  const between = q.match(/(?:mellom|between|zwischen|entre|mellan)\s+(\d+)\s*(?:kr|nok)?\s+(?:og|and|und|y|et|och)\s+(\d+)/);
  if (between) {
    result.minPrice = +between[1];
    result.maxPrice = +between[2];
    q = q.replace(between[0], " ");
  }
  const under = q.match(/(?:under|maks(?:imum)?|mindre enn|opptil|billigere enn|below|less than|max|cheaper than|unter|bis|menos de|moins de|sotto|högst)\s+(\d+)/);
  if (under) {
    result.maxPrice = +under[1];
    q = q.replace(under[0], " ");
  }
  const over = q.match(/(?:over|minst|mer enn|dyrere enn|above|more than|at least|über|ab|más de|plus de|sopra|minst)\s+(\d+)/);
  if (over) {
    result.minPrice = +over[1];
    q = q.replace(over[0], " ");
  }
  const CHEAP = /(^|\s)(billig|billige|billigst|rimelig|rimelige|budsjett|cheap|cheapest|budget|affordable|billiga|billigt|günstig|barato|barata|económico|pas cher|economico)(?=\s)/g;
  if (CHEAP.test(q)) {
    if (result.maxPrice === null) result.maxPrice = 500;
    q = q.replace(CHEAP, " ");
  }

  // Størrelse
  const size = q.match(/\s(?:str\.?|størrelse|size|storlek|größe|grösse|talla|taille|taglia)\s*(xxxl|xxl|xl|xs|s|m|l|\d{1,2}(?:[.,]5)?)(?=\s)/);
  if (size) {
    const raw = size[1].replace(",", ".");
    result.sizes = /^\d+(\.\d+)?$/.test(raw) ? SHOE_SIZE_TABLE.find((r) => r.includes(raw)) ?? [raw] : [raw];
    q = q.replace(size[0], "  ");
  } else {
    const letter = q.split(/\s+/).find((w) => LETTER_SIZES.includes(w) && w.length > 1);
    if (letter) {
      result.sizes = [letter];
      q = q.replace(new RegExp(`\\s${letter}\\s`), " ");
    }
  }

  // Stil (old money, sos, streetwear …)
  const { style, rest } = extractStyle(q);
  if (style) {
    result.styles.push(style.slug);
    q = ` ${rest} `;
  }

  // Produkttyper på flere ord («bucket hat», «sudadera con capucha»). Lengste fraser først.
  const usedTypes = new Set<string>();
  const features = new Set<string>();
  const addType = (type: TypeDef) => {
    if (usedTypes.has(type.label) || features.has(type.label)) return;
    (type.feature ? features : usedTypes).add(type.label);
    result.groups.push({ label: type.label, words: type.words, soft: false, exclude: type.exclude });
  };
  const phrases = TYPES.flatMap((type) => triggerWords(type).filter((w) => w.includes(" ")).map((phrase) => ({ phrase, type })));
  for (const { phrase, type } of phrases.sort((a, b) => b.phrase.length - a.phrase.length)) {
    if (q.includes(` ${phrase} `)) {
      q = q.replace(` ${phrase} `, " ");
      addType(type);
    }
  }
  for (const c of CATEGORY_WORDS) {
    for (const phrase of c.triggers.filter((w) => w.includes(" "))) {
      if (q.includes(` ${phrase} `)) {
        q = q.replace(` ${phrase} `, " ");
        addCats(c.label, c.cats);
      }
    }
  }
  for (const phrase of CONDITION.triggers.filter((w) => w.includes(" "))) {
    if (q.includes(` ${phrase} `)) {
      q = q.replace(` ${phrase} `, " ");
      result.groups.push({ label: "brukt", words: CONDITION.words, soft: false });
    }
  }

  // Ord for ord
  const words = q.replace(/[^a-zæøåäöüéèàáíóúñçâêîôûëï0-9\- ]/g, " ").split(/\s+/).filter(Boolean);
  for (const word of words) {
    if (STOPWORDS.has(word) || /^\d+$/.test(word)) continue;

    const gender = GENDERS.find((g) => g.words.includes(word));
    if (gender) {
      result.gender = gender.gender;
      continue;
    }
    const color = COLORS.find((c) => c.words.includes(word) || (c.also || []).includes(word));
    if (color) {
      if (!result.colors.some((c) => c.label === color.label)) {
        result.colors.push({ label: color.label, words: [...color.words, ...(color.also || [])] });
      }
      continue;
    }
    const category = CATEGORY_WORDS.find((c) => c.triggers.includes(word));
    if (category) {
      addCats(category.label, category.cats);
      if (category.gender) result.gender = category.gender;
      continue;
    }
    if (CONDITION.triggers.includes(word)) {
      if (!result.groups.some((g) => g.label === "brukt")) result.groups.push({ label: "brukt", words: CONDITION.words, soft: false });
      continue;
    }
    const concept = CONCEPTS.find((c) => exactIn(word, c.triggers));
    if (concept) {
      if (!result.groups.some((g) => g.label === concept.label)) {
        result.groups.push({ label: concept.label, words: concept.words, soft: true, cats: concept.cats });
        if (concept.style && !result.styles.includes(concept.style)) result.styles.push(concept.style);
      }
      continue;
    }
    const alias = BRAND_ALIASES[word];
    if (alias) {
      if (!result.groups.some((g) => g.label === word)) result.groups.push({ label: word, words: alias, soft: false });
      continue;
    }
    // Ord som finnes i produktene («iphone») rettes ikke til en type («phone»).
    const inProducts = vocab.length > 0 && stems(word).some((f) => vocab.includes(f));
    let type = TYPES.find((t) => exactIn(word, triggerWords(t)));
    if (!type && !inProducts) {
      // Skrivefeil: velg typen, med mindre et ord i produktene ligner mer («porche» -> «porsche», ikke «pouch»).
      const typo = closestType(word);
      const vocabTypo = closestVocab(word, vocab);
      if (typo && !(vocabTypo && vocabTypo.d < typo.dist)) type = typo.type;
    }
    if (type) {
      addType(type);
      continue;
    }
    // Skrivefeil i merker («playstaion», «xobx»).
    const aliasTypo = word.length >= 4 ? Object.keys(BRAND_ALIASES).find((k) => k.length >= 4 && editDistance(word, k) <= (word.length >= 7 ? 2 : 1)) : undefined;
    if (aliasTypo && !inProducts) {
      if (!result.groups.some((g) => g.label === aliasTypo)) result.groups.push({ label: aliasTypo, words: BRAND_ALIASES[aliasTypo], soft: false });
      continue;
    }
    // Ukjent ord (merke, motiv, «porsche» …): må finnes i produktet.
    // Finnes det ikke, men ligner et ord i produktene («porshe»), brukes det ordet.
    const known = stems(word).some((f) => vocab.some((v) => v.includes(f)));
    const corrected = !known && vocab.length ? closestVocabWord(word, vocab) : null;
    if (corrected) result.groups.push({ label: corrected, words: [corrected], soft: false, unknown: true, free: true });
    else {
      result.groups.push({ label: word, words: stems(word), soft: false, unknown: !known, free: true });
      if (!known) result.understood = false;
    }
  }

  // Flere produkttyper («gensere og jakker») = ett av dem, ikke alle. Detaljer (full zip) må alltid passe.
  const typeGroups = result.groups.filter((g) => usedTypes.has(g.label));
  if (typeGroups.length > 1) {
    result.groups = [
      ...result.groups.filter((g) => !usedTypes.has(g.label)),
      { label: typeGroups.map((g) => g.label).join(" eller "), words: typeGroups.flatMap((g) => g.words), soft: false },
    ];
  }
  // «full zip genser»: detaljen bestemmer, typen trengs ikke (en full zip-genser heter ofte bare «Full Zip»).
  if (features.size > 0) result.groups = result.groups.filter((g) => !usedTypes.has(g.label) && !g.label.includes(" eller "));
  // Konkret type + vagt ønske («varm jakke»): typen bestemmer, ønsket blir bare et hint.
  if (usedTypes.size > 0 || features.size > 0) result.groups = result.groups.filter((g) => !g.soft);

  result.summary = buildSummary(result);
  return result;
}

function buildSummary(q: SmartQuery): string {
  const parts: string[] = [];
  const styleLabels = q.styles.map((s) => STYLES.find((d) => d.slug === s)?.label).filter(Boolean);
  if (styleLabels.length) parts.push(styleLabels.join(", "));
  if (q.colors.length) parts.push(q.colors.map((c) => c.label).join(" eller "));
  if (q.groups.length) parts.push(q.groups.map((g) => g.label).join(", "));
  if (q.gender) parts.push(q.gender === "herre" ? "til herre" : "til dame");
  if (q.sizes.length) parts.push(`str. ${q.sizes[0].toUpperCase()}`);
  if (q.minPrice !== null && q.maxPrice !== null) parts.push(`${formatKr(q.minPrice)}–${formatKr(q.maxPrice)}`);
  else if (q.maxPrice !== null) parts.push(`under ${formatKr(q.maxPrice)}`);
  else if (q.minPrice !== null) parts.push(`over ${formatKr(q.minPrice)}`);
  return parts.length ? `Viser ${parts.join(" · ")}` : "";
}

// ---------- Matching ----------

// strict=false: dropper farge, størrelse og vage ønsker hvis søket ellers gir null treff.
// level 0 = alt må passe, 1 = uten farge/størrelse/vage ønsker, 2 = også uten ord vi ikke kjenner/gjettet,
// 3 = bare typer, merker og kategorier (vanlige ord som «liker» droppes).
export function matchesSmartQuery(p: Product, q: SmartQuery, price: number, strict: boolean | number = true): boolean {
  const level = strict === true ? 0 : strict === false ? 1 : strict;
  const text = `${p.title} ${p.category} ${p.vendor} ${p.tags.join(" ")}`.toLowerCase();
  let cat: string | null = null;
  const catOf = () => (cat ??= categorizeProduct(p));
  for (const g of q.groups) {
    if (level >= 1 && g.soft) continue;
    if (level >= 2 && g.unknown) continue;
    if (level >= 3 && g.free) continue;
    if (g.words.length && !g.words.some((w) => textHas(text, w))) return false;
    // Unntak sjekkes mot navn og produkttype (ikke tagger, som ofte er rotete).
    if (g.exclude?.some((w) => textHas(`${p.title} ${p.category}`.toLowerCase(), w))) return false;
    if (g.cats && !g.cats.includes(catOf())) return false;
  }
  // Stiler (old money, streetwear …) gjelder bare klær og tilbehør.
  if (q.styles.length && (!q.styles.some((s) => (p.styles || []).includes(s)) || !FASHION_CATS.includes(catOf()))) return false;
  if (q.minPrice !== null && price < q.minPrice) return false;
  if (q.maxPrice !== null && price > q.maxPrice) return false;
  if (q.gender && ![q.gender, "unisex"].includes(detectGender(p))) return false;
  if (level === 0) {
    if (q.colors.length && !q.colors.some((c) => c.words.some((w) => textHas(text, w)))) return false;
    if (q.sizes.length && !(p.sizes || []).some((s) => q.sizes.some((opt) => s.toLowerCase().includes(opt.toLowerCase())))) return false;
  }
  return true;
}

// Hele søket med reserveplaner: strengt først, så uten farge/størrelse, så uten ukjente ord.
export function smartSearch<T extends Product>(products: T[], q: SmartQuery, priceOf: (p: T) => number): { hits: T[]; exact: boolean } {
  // Uten noe å filtrere på (bare ukjente ord som «jbl») skal vi ikke vise hele katalogen.
  const other = q.styles.length > 0 || q.minPrice !== null || q.maxPrice !== null || q.gender !== null;
  const levels = [0, 1];
  if (other || q.groups.some((g) => !g.unknown && !g.soft)) levels.push(2);
  if (other || q.groups.some((g) => !g.free && !g.soft)) levels.push(3);
  for (const level of levels) {
    const hits = products.filter((p) => matchesSmartQuery(p, q, priceOf(p), level));
    if (hits.length) return { hits, exact: level === 0 };
  }
  return { hits: [], exact: false };
}

// Ord søket forstår (produkttyper, kategorier, merker) – brukes til forslag mens man skriver.
export function suggestionCandidates(): string[] {
  const out = new Set<string>();
  const add = (w: string) => {
    const s = w.toLowerCase().trim();
    if (s.length >= 2 && /^[a-zæøå0-9][a-zæøå0-9 \-]*$/.test(s)) out.add(s);
  };
  // Bare «ekte» ord (ikke skrivefeil-varianter og oversettelser fra also/triggers).
  for (const t of TYPES) [...t.words, t.label].forEach(add);
  for (const c of CATEGORY_WORDS) [c.label, c.triggers[0]].forEach(add);
  Object.keys(BRAND_ALIASES).filter((k) => !["xbx", "ps"].includes(k)).forEach(add);
  for (const s of STYLES) [s.label, s.aliases[0]].forEach(add);
  return Array.from(out);
}
