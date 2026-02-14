export interface Product {
  id: string
  name: string
  description: string
  price: number
  image: string  // Changed from image_url
  category: string
  stock: number
}