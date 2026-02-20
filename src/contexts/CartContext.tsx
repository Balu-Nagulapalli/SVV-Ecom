import { createContext, useContext, useEffect, useState, ReactNode } from "react"
import { toast } from "sonner"

export interface Product {
  id: string
  name: string
  price: number
  image_url: string
  category: string
  description: string
  stock?: number
  sizes?: string[] | null
}

export interface CartItem extends Product {
  quantity: number
  selected_size: string | null
  cart_key: string
}

interface CartContextType {
  items: CartItem[]
  addToCart: (product: Product, selectedSize?: string | null) => void
  removeFromCart: (cartKey: string) => void
  updateQuantity: (cartKey: string, quantity: number) => void
  clearCart: () => void
  totalItems: number
  totalPrice: number
}

const CartContext = createContext<CartContextType | undefined>(undefined)

const CART_STORAGE_KEY = "svvf_cart_items_v3"

function makeCartKey(productId: string, size?: string | null) {
  return `${productId}__${(size ?? "").trim().toLowerCase()}`
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const stored = localStorage.getItem(CART_STORAGE_KEY)
      if (!stored) return []
      const parsed = JSON.parse(stored)
      if (!Array.isArray(parsed)) return []
      return parsed.filter((x: any) => typeof x?.cart_key === "string")
    } catch {
      return []
    }
  })

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items))
  }, [items])

  const addToCart = (product: Product, selectedSize: string | null = null) => {
    const key = makeCartKey(product.id, selectedSize)

    setItems((prev) => {
      const found = prev.find((p) => p.cart_key === key)

      if (found) {
        return prev.map((p) => (p.cart_key === key ? { ...p, quantity: p.quantity + 1 } : p))
      }

      const row: CartItem = {
        ...product,
        quantity: 1,
        selected_size: selectedSize,
        cart_key: key,
      }
      return [...prev, row]
    })

    toast.success(`Added ${product.name}${selectedSize ? ` (${selectedSize})` : ""}`)
  }

  const removeFromCart = (cartKey: string) => {
    setItems((prev) => prev.filter((p) => p.cart_key !== cartKey))
  }

  const updateQuantity = (cartKey: string, quantity: number) => {
    if (quantity < 1) return removeFromCart(cartKey)
    setItems((prev) => prev.map((p) => (p.cart_key === cartKey ? { ...p, quantity } : p)))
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