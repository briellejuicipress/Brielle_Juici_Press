import { SITE_CONFIG } from "./site";

export interface CuratedBox {
  id: string;
  slug: string;
  name: string;
  packSize: string;
  totalVolume: string;
  priceGhs: number;
  priceFormatted: string;
  badge: string;
  occasion: string;
  image: string;
  imageAlt: string;
  description: string;
  ingredients: string[];
  nutrition: {
    calories: string;
    carbs: string;
    protein: string;
    fat: string;
  };
}

export interface JuiceBlend {
  code: string;
  slug: string;
  name: string;
  pairing: string;
  category: "Classic" | "Tropical" | "Detox" | "Wellness";
  priceFromGhs: number;
  sizes: string[];
  tastingNote: string;
  accentGradient: string;
  dotColor: string;
}

export interface CraftPillar {
  title: string;
  description: string;
  icon: "leaf" | "droplet" | "users" | "recycle";
}

export interface FaqItem {
  question: string;
  answer: string;
}

export const CURATED_BOXES: CuratedBox[] = [
  {
    id: "royal-box",
    slug: "the-royal-box",
    name: "THE ROYAL BOX",
    packSize: "60 × 350ml Bottles",
    totalVolume: "21.0 Litres",
    priceGhs: 1499,
    priceFormatted: "GH₵ 1,499",
    badge: "Flagship Hamper",
    occasion: "Corporate gifting, weddings & grand hosting",
    image: "/products/the-royal-box.png",
    imageAlt:
      "THE ROYAL BOX — 60 chilled 350ml cold-pressed juice bottles by BRIELLE JUICI PRESS",
    description:
      "Our flagship hamper featuring 60 chilled 350ml bottles of 100% cold-pressed BRIELLE juice across our full signature assortment — pressed fresh in Accra with zero added sugar and zero added water.",
    ingredients: [
      "Pineapple",
      "Mint",
      "Passionfruit",
      "Watermelon",
      "Beetroot",
      "Hibiscus",
      "Ginger",
      "Citrus",
    ],
    nutrition: {
      calories: "118 kcal",
      carbs: "27 g",
      protein: "1 g",
      fat: "0 g",
    },
  },
  {
    id: "golden-box",
    slug: "the-golden-box",
    name: "THE GOLDEN BOX",
    packSize: "40 × 350ml Bottles",
    totalVolume: "14.0 Litres",
    priceGhs: 999,
    priceFormatted: "GH₵ 999",
    badge: "Executive Pick",
    occasion: "Office teams, executive gifting & celebrations",
    image: "/products/the-golden-box.png",
    imageAlt:
      "THE GOLDEN BOX — 40 chilled 350ml cold-pressed juice bottles by BRIELLE JUICI PRESS",
    description:
      "An executive collection of 40 chilled 350ml cold-pressed juice bottles spanning Cool Tropics, Golden Passion, Crimson Gold, Ginger Zing, Tropic Mist, and Sweet Melon — pure sun-ripened Ghanaian fruit.",
    ingredients: [
      "Pineapple",
      "Passionfruit",
      "Citrus",
      "Fresh Ginger",
      "Watermelon",
      "Soursop",
      "Banana",
      "Mint",
    ],
    nutrition: {
      calories: "115 kcal",
      carbs: "26 g",
      protein: "1 g",
      fat: "0 g",
    },
  },
  {
    id: "festive-box",
    slug: "the-festive-box",
    name: "THE FESTIVE BOX",
    packSize: "24 × 350ml Bottles",
    totalVolume: "8.4 Litres",
    priceGhs: 599,
    priceFormatted: "GH₵ 599",
    badge: "Gift Favorite",
    occasion: "Family dinners, wellness gifting & small gatherings",
    image: "/products/the-festive-box.png",
    imageAlt:
      "THE FESTIVE BOX — 24 chilled 350ml cold-pressed juice bottles by BRIELLE JUICI PRESS",
    description:
      "A curated box filled with 24 chilled 350ml cold-pressed bottles across BRIELLE's six signature blends — ideal for dinner tables, wellness gifting, and refreshing gatherings across Accra.",
    ingredients: [
      "Pineapple",
      "Watermelon",
      "Mint",
      "Passionfruit",
      "Beetroot",
      "Ginger",
      "Citrus",
      "Soursop",
    ],
    nutrition: {
      calories: "112 kcal",
      carbs: "25 g",
      protein: "1 g",
      fat: "0 g",
    },
  },
];

export const SIGNATURE_BLENDS: JuiceBlend[] = [
  {
    code: "GP",
    slug: "golden-passion",
    name: "Golden Passion",
    pairing: "Pineapple & Passionfruit",
    category: "Tropical",
    priceFromGhs: 20,
    sizes: ["250ml", "350ml", "500ml"],
    tastingNote:
      "Sun-ripened Ghanaian pineapple layered with bright, tangy passionfruit pulp for an aromatic citrus lift.",
    accentGradient: "from-amber-400/20 via-amber-500/5 to-transparent",
    dotColor: "bg-amber-400",
  },
  {
    code: "CT",
    slug: "cool-tropics",
    name: "Cool Tropics",
    pairing: "Pineapple & Fresh Mint",
    category: "Classic",
    priceFromGhs: 20,
    sizes: ["250ml", "350ml", "500ml"],
    tastingNote:
      "Crisp cold-pressed pineapple infused with freshly crushed garden mint leaves for a clean, cooling finish.",
    accentGradient: "from-lime-400/20 via-lime-500/5 to-transparent",
    dotColor: "bg-lime-400",
  },
  {
    code: "CG",
    slug: "crimson-gold",
    name: "Crimson Gold",
    pairing: "Pineapple & Beetroot",
    category: "Detox",
    priceFromGhs: 20,
    sizes: ["250ml", "350ml", "500ml"],
    tastingNote:
      "Deep ruby beetroot balanced naturally with sweet Ghanaian pineapple — rich in colour, zero earthy bitterness.",
    accentGradient: "from-rose-500/20 via-rose-500/5 to-transparent",
    dotColor: "bg-rose-400",
  },
  {
    code: "GZ",
    slug: "ginger-zing",
    name: "Ginger Zing",
    pairing: "Pineapple & Fresh Ginger",
    category: "Wellness",
    priceFromGhs: 20,
    sizes: ["250ml", "350ml", "500ml"],
    tastingNote:
      "Cold-pressed pineapple paired with fiery, aromatic fresh ginger root for an energizing daily wellness press.",
    accentGradient: "from-orange-400/20 via-orange-500/5 to-transparent",
    dotColor: "bg-orange-400",
  },
  {
    code: "TM",
    slug: "tropic-mist",
    name: "Tropic Mist",
    pairing: "Pineapple & Soursop",
    category: "Tropical",
    priceFromGhs: 25,
    sizes: ["250ml", "350ml", "500ml"],
    tastingNote:
      "Silky, naturally nectarous soursop blended with sweet golden pineapple for a lush, velvety tropical pour.",
    accentGradient: "from-emerald-400/20 via-emerald-500/5 to-transparent",
    dotColor: "bg-emerald-400",
  },
  {
    code: "SM",
    slug: "sweet-melon",
    name: "Sweet Melon",
    pairing: "Watermelon & Banana",
    category: "Classic",
    priceFromGhs: 20,
    sizes: ["250ml", "350ml", "500ml"],
    tastingNote:
      "Hydrating cold-pressed red watermelon rounded with ripe banana for a mellow, naturally sweet refresher.",
    accentGradient: "from-red-400/20 via-red-500/5 to-transparent",
    dotColor: "bg-red-400",
  },
];

export const HOME_HIGHLIGHTS = [
  {
    value: "100%",
    title: "Raw Cold-Pressed",
    subtitle: "Hydraulic extraction preserves vitamins and living enzymes",
  },
  {
    value: "0%",
    title: "Added Sugar or Water",
    subtitle: "Pure natural sweetness sourced from Ghanaian farms",
  },
  {
    value: "24H",
    title: "Freshly Pressed",
    subtitle: "Bottled daily in chilled small batches in Adjei-Kojo",
  },
  {
    value: "GH₵ 150",
    title: "Free Accra Delivery",
    subtitle: "Complimentary cold-chain delivery on qualifying orders",
  },
];

export const ABOUT_METRICS = [
  { value: "250,000+", label: "Bottles Cold-Pressed" },
  { value: "12,500+", label: "Happy Customers" },
  { value: "38 Farms", label: "Local Farm Partners" },
  { value: "100%", label: "Enzyme Retention" },
];

export const CRAFT_PILLARS: CraftPillar[] = [
  {
    title: "100% Farm Fresh",
    description:
      "Hand-picked pineapples, watermelons, soursop, passionfruit, and herbs harvested directly from Ghanaian farm partners.",
    icon: "leaf",
  },
  {
    title: "Cold-Pressed Extraction",
    description:
      "Hydraulic pressing extracts nutrient-dense juice without heat friction, pasteurization, or enzyme degradation.",
    icon: "droplet",
  },
  {
    title: "Community & Wellness",
    description:
      "Empowering healthier daily habits across Accra with honest, undiluted nutrition for homes, offices, and events.",
    icon: "users",
  },
  {
    title: "Eco-Conscious Packaging",
    description:
      "Recyclable PET and glass bottles backed by a closed-loop bottle return incentive program in Accra.",
    icon: "recycle",
  },
];

export const PRESS_STEPS = [
  {
    step: "01",
    title: "Sun-Ripened Farm Sourcing",
    description:
      "We select ripe Ghanaian pineapple, watermelon, soursop, passionfruit, beetroot, ginger, and fresh mint directly from trusted growers.",
  },
  {
    step: "02",
    title: "Small-Batch Hydraulic Press",
    description:
      "Whole washed fruit is pressed slowly under cold hydraulic pressure in our Adjei-Kojo kitchen — zero heat, zero added sugar, zero water.",
  },
  {
    step: "03",
    title: "Chilled Cold-Chain Dispatch",
    description:
      "Every 250ml, 350ml, and 500ml bottle is sealed fresh and kept continuously chilled until delivered across Accra.",
  },
];

export const STORAGE_TIPS = [
  {
    title: "Keep Continuously Refrigerated",
    description:
      "Because BRIELLE juices are unpasteurized and preservative-free, store sealed bottles inside a refrigerator immediately upon arrival — or in an ice-packed cooler for outdoor events.",
  },
  {
    title: "Swirl Gently Before Pouring",
    description:
      "Natural fruit pulp and fine sediment settle cleanly at the base of chilled bottles without synthetic stabilizers. Turn or shake gently before opening.",
  },
  {
    title: "Serve Chilled Without Ice Dilution",
    description:
      "Pour straight from the refrigerator into chilled glassware instead of diluting the pure fruit intensity with melting ice cubes.",
  },
];

export const FAQS: FaqItem[] = [
  {
    question: "What is BRIELLE JUICI PRESS?",
    answer:
      "BRIELLE JUICI PRESS is a Ghanaian cold-pressed fruit juice brand based in Adjei-Kojo, Accra, producing 100% pure fruit juices and curated gift boxes with zero added sugar and zero added water.",
  },
  {
    question: "What products and packages does BRIELLE offer?",
    answer:
      "We offer six signature cold-pressed juice blends (Golden Passion, Cool Tropics, Crimson Gold, Ginger Zing, Tropic Mist, and Sweet Melon) in 250ml, 350ml, and 500ml bottles (250ml bottles starting from GH₵ 20), alongside three curated boxes: THE FESTIVE BOX (24 × 350ml, GH₵ 599), THE GOLDEN BOX (40 × 350ml, GH₵ 999), and THE ROYAL BOX (60 × 350ml, GH₵ 1,499).",
  },
  {
    question: "Are there any sugars, water, or preservatives added?",
    answer:
      "Never. Every bottle of BRIELLE JUICI PRESS is 100% cold-pressed whole fruit with zero refined sugar, zero artificial sweeteners, zero added water, and zero preservatives.",
  },
  {
    question: "How do I place an order or book wholesale catering?",
    answer:
      `Reach our Accra team directly via WhatsApp or phone on ${SITE_CONFIG.contact.primaryPhone} / ${SITE_CONFIG.contact.secondaryPhone}, email ${SITE_CONFIG.contact.email}, or submit your inquiry through our Contact page for home, office, or event delivery.`,
  },
  {
    question: "Where do you deliver and what are the delivery fees?",
    answer:
      "We dispatch chilled orders daily across Accra and Greater Accra from Monday to Sunday, 8:00am to 8:00pm. Standard delivery is GH₵ 10, and orders above GH₵ 150 qualify for free Accra delivery. Pickup is also available at Janelle Apartment, Adjei-Kojo.",
  },
  {
    question: "What payment methods do you accept?",
    answer:
      "We accept MTN Mobile Money (MoMo), Cash on Delivery for eligible Accra orders, and Bank Transfer or corporate invoicing for approved wholesale and event bookings.",
  },
  {
    question: "Where is BRIELLE JUICI PRESS located?",
    answer:
      "Our pressery and central kitchen are located at Janelle Apartment, Adjei-Kojo, Accra, Greater Accra, Ghana — open daily from 8:00am to 8:00pm.",
  },
];
