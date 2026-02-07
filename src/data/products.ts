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
  // Fancy Items
  {
    id: "f1",
    name: "Decorative Wall Clock",
    category: "Fancy Items",
    price: 450,
    image: wallClockImg,
    description: "Beautiful decorative wall clock for home"
  },
  {
    id: "f2",
    name: "Photo Frame Set",
    category: "Fancy Items",
    price: 350,
    image: photoFramesImg,
    description: "Set of 3 elegant photo frames"
  },
  {
    id: "f3",
    name: "Flower Vase",
    category: "Fancy Items",
    price: 280,
    image: flowerVaseImg,
    description: "Ceramic flower vase with modern design"
  },
  {
    id: "f4",
    name: "Decorative Mirror",
    category: "Fancy Items",
    price: 550,
    image: wallClockImg,
    description: "Round decorative mirror with golden frame"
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
  { name: "Fancy Items", icon: "✨", color: "category-fancy" },
  { name: "Stationery", icon: "📝", color: "category-stationery" },
  { name: "Electrical Items", icon: "💡", color: "category-electrical" },
  { name: "Plumbing Items", icon: "🔧", color: "category-plumbing" },
  { name: "Footwear", icon: "👟", color: "category-footwear" },
];
