/**
 * Factory default content for the five-page website.
 *
 * This is what the public site shows before any edits are saved in the admin
 * dashboard, and what the "Restore original content" action resets to.
 */
import type { SiteContent } from "@/lib/content-schema";

export const DEFAULT_CONTENT: SiteContent = {
  version: 1,
  updatedAt: "2026-01-01T00:00:00.000Z",
  status: "published",
  brand: {
    brandName: "BRIELLE JUICI PRESS",
    shortName: "BRIELLE",
    subMark: "JUICI PRESS",
    tagline: "Pure. Fresh. Powerful.",
    description:
      "100% cold-pressed fruit juices and curated festive boxes crafted daily in Adjei-Kojo, Accra, Ghana. Zero added sugar, zero added water, cold-chain delivered.",
    footerLine: "Zero added sugar · Zero added water · Pressed daily",
    whatsappHeaderLabel: "Order via WhatsApp",
    whatsappFabLabel: "Chat on WhatsApp",
  },
  navigation: [
    { label: "Home", href: "/" },
    { label: "About Us", href: "/about" },
    { label: "Our Products", href: "/products" },
    { label: "Ordering & Delivery", href: "/delivery" },
    { label: "Contact Us", href: "/contact" },
  ],
  contact: {
    primaryPhone: "0593953835",
    secondaryPhone: "0248021918",
    internationalPhone: "+233593953835",
    email: "briellejuicipress.info@gmail.com",
    whatsappNumber: "233593953835",
  },
  location: {
    street: "Janelle Apartment, Adjei-Kojo",
    city: "Accra",
    region: "Greater Accra",
    country: "Ghana",
    countryCode: "GH",
    fullAddress: "Janelle Apartment, Adjei-Kojo, Accra, Greater Accra, Ghana",
  },
  hours: {
    days: "Monday - Sunday",
    time: "8:00am - 8:00pm",
    summary: "Monday - Sunday, 8:00am - 8:00pm",
  },
  delivery: {
    currency: "GHS",
    currencySymbol: "GH₵",
    standardFeeGhs: 10,
    freeThresholdGhs: 150,
    coverage: "Accra & Greater Accra",
  },
  seo: {
    homeTitle: "BRIELLE JUICI PRESS | 100% Cold-Pressed Fruit Juice in Accra, Ghana",
    aboutTitle: "About Us & Cold-Press Craft",
    productsTitle: "Products, Signature Blends & Curated Boxes",
    deliveryTitle: "Ordering, Accra Delivery & Wholesale",
    contactTitle: "Contact Us, Accra Location & FAQs",
    aboutDescription:
      "Learn how BRIELLE JUICI PRESS crafts 100% cold-pressed fruit juices in Adjei-Kojo, Accra with zero added sugar and zero added water.",
    productsDescription:
      "Explore 100% cold-pressed fruit juices (Golden Passion, Cool Tropics, Crimson Gold, Ginger Zing, Tropic Mist, Sweet Melon) and curated festive boxes in Accra, Ghana.",
    deliveryDescription:
      "How to order BRIELLE JUICI PRESS in Accra via WhatsApp, phone, or email. Daily delivery 8:00am-8:00pm (GH₵ 10 standard, free over GH₵ 150) and FAQs.",
    contactDescription:
      "Contact BRIELLE JUICI PRESS at Janelle Apartment, Adjei-Kojo, Accra, Ghana. Open Monday to Sunday 8:00am - 8:00pm. Call or WhatsApp 0593953835 / 0248021918.",
  },
  images: {
    logo: "/logo.png",
    hero: "/images/hero-bottles.png",
    royalBox: "/products/the-royal-box.png",
    goldenBox: "/products/the-golden-box.png",
    festiveBox: "/products/the-festive-box.png",
  },
  home: {
    heroTitleLine1: "100% Cold-Pressed",
    heroTitleLine2: "Fresh Juices",
    heroDescription:
      "Real fruits pressed daily in Adjei-Kojo, Accra. Natural cold-pressed fruit beverages and curated gift boxes with zero added sugar, zero added water, and chilled delivery across Greater Accra.",
    primaryCtaLabel: "Explore Products",
    secondaryCtaLabel: "Contact & Bulk Inquiries",
    primaryCtaHref: "/products",
    secondaryCtaHref: "/contact",
    heroVideoUrl: "",
    heroBackgroundStyle: "aurora",
    heroBadges: [
      { value: "100%", label: "Cold-Pressed" },
      { value: "No Added", label: "Sugar" },
      { value: "No Added", label: "Water" },
    ],
    freshnessLabel: "Freshness",
    freshnessValue: "Guaranteed daily",
    dispatchLabel: "Chilled Dispatch",
    dispatchValue: "8:00am – 8:00pm Daily",
    marqueeItems: [
      "Cold-pressed daily in Accra",
      "No added sugar",
      "No added water",
      "100% real fruit",
      "Free delivery over GH₵ 150",
      "Bottled within 24 hours",
    ],
    boxesEyebrow: "Curated Juice Collections",
    boxesHeading: "Festive & Gift Packages",
    boxesLinkLabel: "View Full Menu & Blends",
    blendsEyebrow: "250ml · 350ml · 500ml Bottles",
    blendsHeading: "Six Signature Cold-Pressed Blends",
    blendsLinkLabel: "See All Flavours & Sizes",
    blendPricePrefix: "From GH₵",
    blendPriceSuffix: "(250ml)",
    highlights: [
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
    ],
    featuredProductSlugs: [],
    promoBannerEnabled: false,
    promoBannerEyebrow: "Promotion",
    promoBannerText: "Fresh cold-pressed juices, made in Accra. Order on WhatsApp for chilled delivery.",
    promoBannerCtaLabel: "Shop now",
    promoBannerCtaHref: "/products",
    brandIntroEyebrow: "Why Brielle",
    brandIntroHeading: "Pure fruit. Real craft.",
    brandIntroBody: "Every bottle is cold-pressed in small batches in Adjei-Kojo with zero added sugar and zero added water.",
    featuredSectionsHeading: "Featured this week",
    ctaEyebrow: "Pressed for you, today",
    ctaHeadingLine1: "Your daily dose of",
    ctaHeadingLine2: "pure goodness",
    ctaDescription:
      "Curated festive boxes and pure cold-pressed blends. Zero shortcuts. Delivered chilled across Greater Accra daily from 8:00am to 8:00pm.",
    ctaPrimaryLabel: "Order on WhatsApp",
    ctaSecondaryLabel: "Browse Products",
    ctaTertiaryLabel: "Contact Us",
    sectionOrder: ["hero", "marquee", "boxes", "blends", "highlights", "cta"],
    sections: { hero:{enabled:true}, marquee:{enabled:true}, boxes:{enabled:true}, blends:{enabled:true}, highlights:{enabled:true}, cta:{enabled:true} },
  },
  about: {
    eyebrow: "Our Story & Philosophy",
    headingLine1: "Pure Fruit. Zero Compromise.",
    headingLine2: "Bottled in Ghana.",
    intro:
      "Founded in Accra, BRIELLE JUICI PRESS was born from one focus: providing authentic 100% cold-pressed fruit juices without adding a single grain of sugar or drop of water.",
    businessPhilosophyTitle: "Business Philosophy",
    businessPhilosophyBody:
      "Honest, small-batch cold-chain preparation from farm sourcing to chilled doorstep dispatch across Greater Accra every day.",
    productPhilosophyTitle: "Product Philosophy",
    productPhilosophyBody:
      "Slow hydraulic extraction preserves natural fruit enzymes and bright tropical flavour with zero heat pasteurization.",
    metrics: [
      { value: "250,000+", label: "Bottles Cold-Pressed" },
      { value: "12,500+", label: "Happy Customers" },
      { value: "38 Farms", label: "Local Farm Partners" },
      { value: "100%", label: "Enzyme Retention" },
    ],
    processEyebrow: "Inside Adjei-Kojo Pressery",
    processHeading: "How Every Batch Is Pressed & Chilled",
    pressSteps: [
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
          "Whole washed fruit is pressed slowly under cold hydraulic pressure in our Adjei-Kojo kitchen - zero heat, zero added sugar, zero water.",
      },
      {
        step: "03",
        title: "Chilled Cold-Chain Dispatch",
        description:
          "Every 250ml, 350ml, and 500ml bottle is sealed fresh and kept continuously chilled until delivered across Accra.",
      },
    ],
    commitmentsHeading: "Our Core Commitments",
    commitmentsSubtitle: "What goes into every single bottle of {shortName}",
    craftPillars: [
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
    ],
    ctaHeading: "Taste the Pure Difference",
    ctaDescription:
      "Experience cold-pressed Ghanaian fruit crafted without shortcuts. Browse our blends and gift boxes or connect with our Adjei-Kojo pressery directly.",
    ctaPrimaryLabel: "Explore Our Products",
    ctaSecondaryLabel: "Contact Our Team",
    sectionOrder: ["story", "metrics", "process", "commitments", "cta"],
    sections: { story:{enabled:true}, metrics:{enabled:true}, process:{enabled:true}, commitments:{enabled:true}, cta:{enabled:true} },
  },
  products: {
    eyebrow: "Our Menu & Packages",
    headingLine1: "Fresh Juices,",
    headingLine2: "Real Goodness",
    intro:
      "Every bottle and curated hamper is 100% cold-pressed from whole Ghanaian fruit with zero added sugar and zero added water. Order directly via WhatsApp or phone for same-day chilled Accra dispatch.",
    whatsappCtaLabel: "Order on WhatsApp",
    deliveryLinkLabel: "Delivery & Bulk Rates",
    allTabLabel: "All Offerings",
    boxesTabLabel: "Curated Boxes (3)",
    blendsTabLabel: "Signature Blends (6)",
    boxesEyebrow: "Curated Cold-Pressed Hampers",
    boxesHeading: "Festive & Gift Packages",
    boxesNote: "All curated boxes include free chilled delivery within Accra",
    blendsEyebrow: "Available in 250ml · 350ml · 500ml",
    blendsHeading: "Six Signature Cold-Pressed Blends",
    wholesaleLinkLabel: "Wholesale & Event Case Options",
    blendPriceCaption: "250ml Bottle Price (350ml & 500ml on inquiry)",
    trustStrip: [
      { value: "100%", label: "Cold-Pressed" },
      { value: "No Added", label: "Sugar" },
      { value: "No Added", label: "Water" },
      { value: "Chilled", label: "250 / 350 / 500ml" },
      { value: "Freshness", label: "Guaranteed Daily" },
    ],
    sectionOrder: ["intro", "boxes", "blends", "trust"],
    sections: { intro:{enabled:true}, boxes:{enabled:true}, blends:{enabled:true}, trust:{enabled:true} },
    curatedBoxes: [
      {
        id: "royal-box",
        slug: "the-royal-box",
        name: "THE ROYAL BOX",
        packSize: "60 x 350ml Bottles",
        totalVolume: "21.0 Litres",
        priceGhs: 1499,
        priceFormatted: "GH₵ 1,499",
        badge: "Flagship Hamper",
        occasion: "Corporate gifting, weddings & grand hosting",
        image: "/products/the-royal-box.png",
        imageAlt:
          "THE ROYAL BOX - 60 chilled 350ml cold-pressed juice bottles by BRIELLE JUICI PRESS",
        description:
          "Our flagship hamper featuring 60 chilled 350ml bottles of 100% cold-pressed BRIELLE juice across our full signature assortment - pressed fresh in Accra with zero added sugar and zero added water.",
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
        packSize: "40 x 350ml Bottles",
        totalVolume: "14.0 Litres",
        priceGhs: 999,
        priceFormatted: "GH₵ 999",
        badge: "Executive Pick",
        occasion: "Office teams, executive gifting & celebrations",
        image: "/products/the-golden-box.png",
        imageAlt:
          "THE GOLDEN BOX - 40 chilled 350ml cold-pressed juice bottles by BRIELLE JUICI PRESS",
        description:
          "An executive collection of 40 chilled 350ml cold-pressed juice bottles spanning Cool Tropics, Golden Passion, Crimson Gold, Ginger Zing, Tropic Mist, and Sweet Melon - pure sun-ripened Ghanaian fruit.",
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
        packSize: "24 x 350ml Bottles",
        totalVolume: "8.4 Litres",
        priceGhs: 599,
        priceFormatted: "GH₵ 599",
        badge: "Gift Favorite",
        occasion: "Family dinners, wellness gifting & small gatherings",
        image: "/products/the-festive-box.png",
        imageAlt:
          "THE FESTIVE BOX - 24 chilled 350ml cold-pressed juice bottles by BRIELLE JUICI PRESS",
        description:
          "A curated box filled with 24 chilled 350ml cold-pressed bottles across BRIELLE's six signature blends - ideal for dinner tables, wellness gifting, and refreshing gatherings across Accra.",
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
    ],
    signatureBlends: [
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
        accent: "amber",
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
        accent: "lime",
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
          "Deep ruby beetroot balanced naturally with sweet Ghanaian pineapple - rich in colour, zero earthy bitterness.",
        accent: "rose",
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
        accent: "orange",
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
        accent: "emerald",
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
        accent: "red",
      },
    ],
  },
  deliveryPage: {
    eyebrow: "Ordering, Delivery & Wholesale",
    headingLine1: "Simple Direct Ordering.",
    headingLine2: "Chilled Across Accra.",
    intro:
      "Place single-bottle, festive box, or corporate wholesale orders directly through our verified WhatsApp, phone, or email desk.",
    whatsappCtaLabel: "Order on WhatsApp Now",
    callCtaLabel: "Call",
    orderStepsEyebrow: "How To Order",
    orderStepsHeading: "Three Steps From Press to Doorstep",
    orderingSteps: [
      {
        step: "01",
        title: "Select Your Juices or Festive Box",
        description:
          "Choose from our 3 curated hampers (THE FESTIVE BOX, THE GOLDEN BOX, or THE ROYAL BOX) or mix our 6 signature cold-pressed blends in 250ml, 350ml, or 500ml bottles.",
      },
      {
        step: "02",
        title: "Send Your Order Directly",
        description:
          "Message WhatsApp Business ({primaryPhone}), call {primaryPhone} / {secondaryPhone}, or email {email} with your delivery landmark and preferred time.",
      },
      {
        step: "03",
        title: "Confirm & Receive Chilled Dispatch",
        description:
          "We confirm availability and dispatch details, then your order travels cold daily between 8:00am and 8:00pm across Accra and Greater Accra.",
      },
    ],
    whatsappChannelLabel: "WhatsApp Business",
    whatsappChannelNote: "{primaryPhone} (Fastest)",
    phoneChannelLabel: "Phone Order Desk",
    emailChannelLabel: "Email / Corporate",
    pickupChannelLabel: "Adjei-Kojo Pickup",
    pickupChannelNote: "{street}, {city}",
    hoursCardTitle: "Daily Dispatch & Pickup",
    hoursCardBody:
      "Open {hours}. Dispatched chilled from {street}, {city}, with local pickup available by request.",
    ratesCardTitle: "Accra Delivery Rates",
    ratesCardBody:
      "Standard delivery across {coverage} is {fee}. Orders above {threshold} receive complimentary Accra delivery.",
    comparisonEyebrow: "Package & Wholesale Guide",
    comparisonHeading: "Choose the Right Volume for Your Occasion",
    quoteLinkLabel: "Request Custom Event Quote on WhatsApp",
    customRowName: "Custom Event & Wholesale",
    customRowFormat: "250ml, 350ml, or 500ml Bottles",
    customRowSuitedFor: "Weddings, conferences, weekly office wellness & retail",
    customRowPrice: "From GH₵ 20 (250ml)",
    customRowActionLabel: "Inquire",
    storageEyebrow: "Peak Freshness Guide",
    storageHeading: "How to Store & Serve Cold-Pressed Juice",
    storageTips: [
      {
        title: "Keep Continuously Refrigerated",
        description:
          "Because BRIELLE juices are unpasteurized and preservative-free, store sealed bottles inside a refrigerator immediately upon arrival - or in an ice-packed cooler for outdoor events.",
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
    ],
    faqEyebrow: "Ordering FAQs",
    faqHeading: "Common Questions Before You Order",
    ctaHeading: "Ready to Schedule an Accra Delivery?",
    ctaDescription:
      "Message our Adjei-Kojo dispatch desk with your bottle mix or package choice and preferred delivery window.",
    ctaPrimaryLabel: "Send Delivery Inquiry",
    ctaSecondaryLabel: "View Products",
    sectionOrder: ["intro", "steps", "channels", "rates", "comparison", "storage", "faq", "cta"],
    sections: { intro:{enabled:true}, steps:{enabled:true}, channels:{enabled:true}, rates:{enabled:true}, comparison:{enabled:true}, storage:{enabled:true}, faq:{enabled:true}, cta:{enabled:true} },
  },
  contactPage: {
    eyebrow: "Reach Out To Us",
    heading: "Get in Touch",
    intro:
      "Questions about daily Accra juice delivery, festive gift boxes, corporate subscriptions, or event catering? Connect with our Adjei-Kojo pressery team directly.",
    locationCardTitle: "Pressery & Service Area",
    phoneCardTitle: "Phone & WhatsApp Orders",
    emailCardTitle: "Email",
    hoursCardTitle: "Hours",
    emailNote: "For orders, catering, and general inquiries.",
    hoursNote:
      "Direct Messaging: Official WhatsApp Business ({primaryPhone}) is our active social and instant-order channel.",
    faqEyebrow: "Frequently Asked Questions",
    faqHeading: "Ordering, Delivery & Ingredient Answers",
    sectionOrder: ["intro", "details", "faqs"],
    sections: { intro:{enabled:true}, details:{enabled:true}, faqs:{enabled:true} },
  },
  faqs: [
    {
      question: "What is BRIELLE JUICI PRESS?",
      answer:
        "BRIELLE JUICI PRESS is a Ghanaian cold-pressed fruit juice brand based in Adjei-Kojo, Accra, producing 100% pure fruit juices and curated gift boxes with zero added sugar and zero added water.",
      showOnDeliveryPage: false,
    },
    {
      question: "What products and packages does BRIELLE offer?",
      answer:
        "We offer six signature cold-pressed juice blends (Golden Passion, Cool Tropics, Crimson Gold, Ginger Zing, Tropic Mist, and Sweet Melon) in 250ml, 350ml, and 500ml bottles (250ml bottles starting from GH₵ 20), alongside three curated boxes: THE FESTIVE BOX (24 x 350ml, GH₵ 599), THE GOLDEN BOX (40 x 350ml, GH₵ 999), and THE ROYAL BOX (60 x 350ml, GH₵ 1,499).",
      showOnDeliveryPage: false,
    },
    {
      question: "Are there any sugars, water, or preservatives added?",
      answer:
        "Never. Every bottle of BRIELLE JUICI PRESS is 100% cold-pressed whole fruit with zero refined sugar, zero artificial sweeteners, zero added water, and zero preservatives.",
      showOnDeliveryPage: true,
    },
    {
      question: "How do I place an order or book wholesale catering?",
      answer:
        "Reach our Accra team directly via WhatsApp or phone on 0593953835 / 0248021918, or email briellejuicipress.info@gmail.com for home, office, or event delivery.",
      showOnDeliveryPage: true,
    },
    {
      question: "Where do you deliver and what are the delivery fees?",
      answer:
        "We dispatch chilled orders daily across Accra and Greater Accra from Monday to Sunday, 8:00am to 8:00pm. Standard delivery is GH₵ 10, and orders above GH₵ 150 qualify for free Accra delivery. Pickup is also available at Janelle Apartment, Adjei-Kojo.",
      showOnDeliveryPage: true,
    },
    {
      question: "Where is BRIELLE JUICI PRESS located?",
      answer:
        "Our pressery and central kitchen are located at Janelle Apartment, Adjei-Kojo, Accra, Greater Accra, Ghana - open daily from 8:00am to 8:00pm.",
      showOnDeliveryPage: true,
    },
  ],
};
