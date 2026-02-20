import { createContext, useContext, useEffect, useState, ReactNode } from "react"
import { toast } from "sonner"

export interface Product {
  id: string // product uuid
  name: string
  price: number
  image_url: string
  category: string
  description: string
  stock?: number
  sizes?: string[] | null // ✅ from DB (text[])
}

export interface CartItem {
  id: string // ✅ cart-line id (unique per product+size)
  product_id: string // ✅ real product uuid (use this for DB/order)
  name: string
  price: number
  image_url: string
  category: string
  description: string
  stock?: number
  quantity: number
  selected_size?: string | null // ✅ user selected
}

interface CartContextType {
  items: CartItem[]
  addToCart: (product: Product, selectedSize?: string | null) => void
  removeFromCart: (cartLineId: string) => void
  updateQuantity: (cartLineId: string, quantity: number) => void
  clearCart: () => void
  totalItems: number
  totalPrice: number
}

const CartContext = createContext<CartContextType | undefined>(undefined)

// ✅ bump key so old carts won't crash
const CART_STORAGE_KEY = "svvf_cart_items_v3"

function makeCartLineId(productId: string, size?: string | null) {
  const s = (size ?? "").trim()
  return s ? `${productId}__${s}` : `${productId}__nosize`
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const stored = localStorage.getItem(CART_STORAGE_KEY)
      if (!stored) return []
      const parsed = JSON.parse(stored)
      if (!Array.isArray(parsed)) return []
      return parsed.filter((x: any) => typeof x?.id === "string" && typeof x?.product_id === "string")
    } catch {
      return []
    }
  })

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items))
  }, [items])

  const addToCart = (product: Product, selectedSize?: string | null) => {
    const cartLineId = makeCartLineId(product.id, selectedSize)

    setItems((prev) => {
      const found = prev.find((p) => p.id === cartLineId)

      if (found) {
        toast.success(`Updated ${product.name}${selectedSize ? ` (${selectedSize})` : ""}`)
        return prev.map((p) =>
          p.id === cartLineId ? { ...p, quantity: p.quantity + 1 } : p
        )
      }

      toast.success(`Added ${product.name}${selectedSize ? ` (${selectedSize})` : ""}`)

      const item: CartItem = {
        id: cartLineId,
        product_id: product.id,
        name: product.name,
        price: Number(product.price),
        image_url: product.image_url ?? "",
        category: product.category ?? "",
        description: product.description ?? "",
        stock: product.stock ?? 0,
        quantity: 1,
        selected_size: selectedSize ? String(selectedSize) : null,
      }

      return [...prev, item]
    })
  }

  const removeFromCart = (cartLineId: string) => {
    setItems((prev) => prev.filter((p) => p.id !== cartLineId))
  }

  const updateQuantity = (cartLineId: string, quantity: number) => {
    if (quantity < 1) return removeFromCart(cartLineId)

    setItems((prev) =>
      prev.map((p) => (p.id === cartLineId ? { ...p, quantity } : p))
    )
  }

  const clearCart = () => {
    setItems([])
    toast.info("Cart cleared")
  }

  const totalItems = items.reduce((s, i) => s + i.quantity, 0)
  const totalPrice = items.reduce((s, i) => s + i.price * i.quantity, 0)

  return (
    <CartContext.Provider
      value={{
        items,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        totalItems,
        totalPrice,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error("useCart must be inside CartProvider")
  return ctx
}