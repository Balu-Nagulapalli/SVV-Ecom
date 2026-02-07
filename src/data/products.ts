import { Product } from "@/types/product";

// Import product images
import wallClockImg from "@/assets/products/wall-clock.jpg";
import photoFramesImg from "@/assets/products/photo-frames.jpg";
import flowerVaseImg from "@/assets/products/flower-vase.jpg";
import notebooksImg from "@/assets/products/notebooks.jpg";
import ledBulbsImg from "@/assets/products/led-bulbs.jpg";
import waterTapImg from "@/assets/products/water-tap.jpg";
import sandalsImg from "@/assets/products/sandals.jpg";

export const products: Product[] = [
  // Fancy Bangles
  {
    id: "fb1",
    name: "Designer Fancy Bangles Set",
    category: "Fancy Bangles",
    price: 350,
    image: wallClockImg,
    description: "Beautiful designer fancy bangles set of 6"
  },
  {
    id: "fb2",
    name: "Stone Work Bangles",
    category: "Fancy Bangles",
    price: 450,
    image: wallClockImg,
    description: "Elegant stone work bangles with intricate design"
  },
  {
    id: "fb3",
    name: "Thread Bangles Set",
    category: "Fancy Bangles",
    price: 280,
    image: wallClockImg,
    description: "Colorful thread bangles set of 12"
  },
  {
    id: "fb4",
    name: "Pearl Bangles Collection",
    category: "Fancy Bangles",
    price: 520,
    image: wallClockImg,
    description: "Premium pearl studded bangles"
  },

  // 1 Gram Bangles
  {
    id: "1g1",
    name: "1 Gram Gold Bangles Set",
    category: "1 Gram Bangles",
    price: 850,
    image: photoFramesImg,
    description: "Traditional 1 gram gold plated bangles set of 2"
  },
  {
    id: "1g2",
    name: "1 Gram Antique Bangles",
    category: "1 Gram Bangles",
    price: 750,
    image: photoFramesImg,
    description: "Antique finish 1 gram gold bangles"
  },
  {
    id: "1g3",
    name: "1 Gram Temple Bangles",
    category: "1 Gram Bangles",
    price: 950,
    image: photoFramesImg,
    description: "Temple design 1 gram gold bangles"
  },
  {
    id: "1g4",
    name: "1 Gram Kada Set",
    category: "1 Gram Bangles",
    price: 680,
    image: photoFramesImg,
    description: "Heavy 1 gram gold kada pair"
  },

  // Glassware Gifts
  {
    id: "gg1",
    name: "Crystal Glass Set",
    category: "Glassware Gifts",
    price: 680,
    image: flowerVaseImg,
    description: "Premium crystal glass set of 6 for gifting"
  },
  {
    id: "gg2",
    name: "Decorative Glass Vase",
    category: "Glassware Gifts",
    price: 450,
    image: flowerVaseImg,
    description: "Elegant decorative glass vase for home"
  },
  {
    id: "gg3",
    name: "Glass Bowl Gift Set",
    category: "Glassware Gifts",
    price: 550,
    image: flowerVaseImg,
    description: "Beautiful glass bowl set with gift packing"
  },
  {
    id: "gg4",
    name: "Wine Glass Gift Box",
    category: "Glassware Gifts",
    price: 780,
    image: flowerVaseImg,
    description: "Premium wine glasses set of 4 in gift box"
  },

  // Frame Gifts
  {
    id: "fg1",
    name: "Photo Frame Set",
    category: "Frame Gifts",
    price: 350,
    image: photoFramesImg,
    description: "Set of 3 elegant photo frames"
  },
  {
    id: "fg2",
    name: "Decorative Wall Clock Frame",
    category: "Frame Gifts",
    price: 480,
    image: wallClockImg,
    description: "Wall clock with decorative frame design"
  },
  {
    id: "fg3",
    name: "God Photo Frame",
    category: "Frame Gifts",
    price: 380,
    image: photoFramesImg,
    description: "Beautiful religious photo frame with LED"
  },
  {
    id: "fg4",
    name: "Collage Photo Frame",
    category: "Frame Gifts",
    price: 520,
    image: photoFramesImg,
    description: "Multi-photo collage frame for memories"
  },

  // Stationery
  {
    id: "s1",
    name: "Premium Notebook Set",
    category: "Stationery",
    price: 180,
    image: notebooksImg,
    description: "Pack of 5 ruled notebooks"
  },
  {
    id: "s2",
    name: "Pen Collection Box",
    category: "Stationery",
    price: 250,
    image: notebooksImg,
    description: "Assorted pens in gift box"
  },
  {
    id: "s3",
    name: "School Geometry Set",
    category: "Stationery",
    price: 120,
    image: notebooksImg,
    description: "Complete geometry box for students"
  },
  {
    id: "s4",
    name: "Art Supplies Kit",
    category: "Stationery",
    price: 380,
    image: notebooksImg,
    description: "Colors, brushes, and drawing paper"
  },
  
  // Electrical Items
  {
    id: "e1",
    name: "LED Bulb 9W (Pack of 4)",
    category: "Electrical Items",
    price: 320,
    image: ledBulbsImg,
    description: "Energy-saving LED bulbs"
  },
  {
    id: "e2",
    name: "Extension Board 4-Socket",
    category: "Electrical Items",
    price: 280,
    image: ledBulbsImg,
    description: "Surge-protected extension board"
  },
  {
    id: "e3",
    name: "Ceiling Fan Capacitor",
    category: "Electrical Items",
    price: 85,
    image: ledBulbsImg,
    description: "High-quality fan capacitor"
  },
  {
    id: "e4",
    name: "Switch Board Combo",
    category: "Electrical Items",
    price: 220,
    image: ledBulbsImg,
    description: "Modular switch board set"
  },
  
  // Plumbing Items
  {
    id: "p1",
    name: "PVC Pipe Set",
    category: "Plumbing Items",
    price: 450,
    image: waterTapImg,
    description: "Assorted PVC pipes and fittings"
  },
  {
    id: "p2",
    name: "Water Tap (Chrome)",
    category: "Plumbing Items",
    price: 380,
    image: waterTapImg,
    description: "Premium chrome-plated tap"
  },
  {
    id: "p3",
    name: "Shower Head",
    category: "Plumbing Items",
    price: 290,
    image: waterTapImg,
    description: "Multi-function shower head"
  },
  {
    id: "p4",
    name: "Pipe Fittings Kit",
    category: "Plumbing Items",
    price: 180,
    image: waterTapImg,
    description: "Essential plumbing fittings set"
  },
  
  // Footwear
  {
    id: "fw1",
    name: "Men's Casual Sandals",
    category: "Footwear",
    price: 450,
    image: sandalsImg,
    description: "Comfortable everyday sandals"
  },
  {
    id: "fw2",
    name: "Women's Slippers",
    category: "Footwear",
    price: 280,
    image: sandalsImg,
    description: "Soft and stylish home slippers"
  },
  {
    id: "fw3",
    name: "Kids School Shoes",
    category: "Footwear",
    price: 520,
    image: sandalsImg,
    description: "Durable black school shoes"
  },
  {
    id: "fw4",
    name: "Sports Floaters",
    category: "Footwear",
    price: 380,
    image: sandalsImg,
    description: "Rugged outdoor floaters"
  },
];

export const categories = [
  { name: "Fancy Bangles", icon: "💍", color: "category-fancy" },
  { name: "1 Gram Bangles", icon: "✨", color: "category-fancy" },
  { name: "Glassware Gifts", icon: "🥂", color: "category-fancy" },
  { name: "Frame Gifts", icon: "🖼️", color: "category-fancy" },
  { name: "Stationery", icon: "📝", color: "category-stationery" },
  { name: "Electrical Items", icon: "💡", color: "category-electrical" },
  { name: "Plumbing Items", icon: "🔧", color: "category-plumbing" },
  { name: "Footwear", icon: "👟", color: "category-footwear" },
];
