import { createContext, useContext, useEffect, useState, ReactNode } from "react"
import { toast } from "sonner"

export interface Product {
  id: string // ✅ uuid
  name: string
  price: number
  image_url: string
  category: string
  description: string
  stock?: number
}

export interface CartItem extends Product {
  quantity: number
}

interface CartContextType {
  items: CartItem[]
  addToCart: (product: Product) => void
  removeFromCart: (productId: string) => void // ✅ string
  updateQuantity: (productId: string, quantity: number) => void // ✅ string
  clearCart: () => void
  totalItems: number
  totalPrice: number
}

const CartContext = createContext<CartContextType | undefined>(undefined)

// ✅ IMPORTANT: change key so old broken data doesn't crash after type change
const CART_STORAGE_KEY = "svvf_cart_items_v2"

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const stored = localStorage.getItem(CART_STORAGE_KEY)
      if (!stored) return []
      const parsed = JSON.parse(stored)

      // ✅ basic safety validation
      if (!Array.isArray(parsed)) return []

      return parsed.filter((x: any) => typeof x?.id === "string")
    } catch {
      return []
    }
  })

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items))
  }, [items])

  const addToCart = (product: Product) => {
    setItems((prev) => {
      const found = prev.find((p) => p.id === product.id)

      if (found) {
        toast.success(`Updated ${product.name}`)
        return prev.map((p) =>
          p.id === product.id ? { ...p, quantity: p.quantity + 1 } : p
        )
      }

      toast.success(`Added ${product.name}`)
      return [...prev, { ...product, quantity: 1 }]
    })
  }

  const removeFromCart = (productId: string) => {
    setItems((prev) => prev.filter((p) => p.id !== productId))
  }

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity < 1) return removeFromCart(productId)

    setItems((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, quantity } : p))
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
