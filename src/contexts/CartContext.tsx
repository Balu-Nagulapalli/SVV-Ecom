import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from "react"
import { toast } from "sonner"
import { supabase } from "@/lib/supabase"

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

/**
 * Optional: keep a local cache (ONLY for UI fast load),
 * DB is the source of truth.
 */
const CART_STORAGE_KEY = "svvf_cart_items_db_cache_v1"

function makeCartKey(productId: string, size?: string | null) {
  return `${productId}__${(size ?? "").trim().toLowerCase()}`
}

type CartRow = {
  id: string
  user_id: string
  product_id: string
  quantity: number
  selected_size: string | null
  products?: {
    id: string
    name: string
    price: number
    image_url: string | null
    category: string | null
    description: string | null
    stock: number | null
    sizes: string[] | null
  } | null
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>(null)
  const [items, setItems] = useState<CartItem[]>(() => {
    // quick cache for first paint (safe)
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

  // keep UI cache updated
  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items))
  }, [items])

  // watch auth user
  useEffect(() => {
    let mounted = true

    const init = async () => {
      const { data } = await supabase.auth.getUser()
      const uid = data?.user?.id ?? null
      if (!mounted) return
      setUserId(uid)
    }

    init()

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user?.id ?? null)
    })

    return () => {
      mounted = false
      sub.subscription.unsubscribe()
    }
  }, [])

  // load cart from DB when user logs in (or changes)
  useEffect(() => {
    if (!userId) {
      // Login required: if user logs out, clear cart UI
      setItems([])
      return
    }

    const load = async () => {
      const { data, error } = await supabase
        .from("cart_items")
        .select(
          `
          id,
          user_id,
          product_id,
          quantity,
          selected_size,
          products:products (
            id,name,price,image_url,category,description,stock,sizes
          )
        `
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: true })

      if (error) {
        console.error("Load cart error:", error)
        toast.error(error.message)
        return
      }

      const rows = (data ?? [] as unknown) as CartRow[]
      const mapped: CartItem[] = rows
        .map((r) => {
          const p = r.products
          if (!p) return null

          const selected = r.selected_size ?? null
          return {
            id: p.id,
            name: p.name,
            price: Number(p.price),
            image_url: p.image_url ?? "",
            category: p.category ?? "",
            description: p.description ?? "",
            stock: p.stock ?? 0,
            sizes: p.sizes ?? null,
            quantity: r.quantity ?? 1,
            selected_size: selected,
            cart_key: makeCartKey(p.id, selected),
          } as CartItem
        })
        .filter(Boolean) as CartItem[]

      setItems(mapped)
    }

    load()
  }, [userId])

  // helper: ensure logged in
  const requireLogin = () => {
    if (!userId) {
      toast.error("Please login to use cart")
      return false
    }
    return true
  }

  const addToCart = (product: Product, selectedSize: string | null = null) => {
    if (!requireLogin()) return

    const key = makeCartKey(product.id, selectedSize)

    // optimistic UI update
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

    // DB upsert (source of truth)
    ;(async () => {
      // get existing row (by unique index user_id+product_id+selected_size)
      const { data: existing, error: selErr } = await supabase
        .from("cart_items")
        .select("id,quantity")
        .eq("user_id", userId!)
        .eq("product_id", product.id)
        .eq("selected_size", selectedSize)
        .maybeSingle()

      if (selErr) {
        console.error("cart select error:", selErr)
        toast.error(selErr.message)
        return
      }

      if (existing?.id) {
        const { error: updErr } = await supabase
          .from("cart_items")
          .update({ quantity: (existing.quantity ?? 1) + 1 })
          .eq("id", existing.id)

        if (updErr) {
          console.error("cart update error:", updErr)
          toast.error(updErr.message)
          return
        }
      } else {
        const { error: insErr } = await supabase.from("cart_items").insert({
          user_id: userId,
          product_id: product.id,
          quantity: 1,
          selected_size: selectedSize,
        })

        if (insErr) {
          console.error("cart insert error:", insErr)
          toast.error(insErr.message)
          return
        }
      }
    })()

    toast.success(`Added ${product.name}${selectedSize ? ` (${selectedSize})` : ""}`)
  }

  const removeFromCart = (cartKey: string) => {
    if (!requireLogin()) return

    const target = items.find((x) => x.cart_key === cartKey)
    setItems((prev) => prev.filter((p) => p.cart_key !== cartKey))

    ;(async () => {
      if (!target) return
      const { error } = await supabase
        .from("cart_items")
        .delete()
        .eq("user_id", userId!)
        .eq("product_id", target.id)
        .eq("selected_size", target.selected_size)

      if (error) {
        console.error("cart delete error:", error)
        toast.error(error.message)
      }
    })()
  }

  const updateQuantity = (cartKey: string, quantity: number) => {
    if (!requireLogin()) return

    const target = items.find((x) => x.cart_key === cartKey)
    if (!target) return

    if (quantity < 1) {
      removeFromCart(cartKey)
      return
    }

    setItems((prev) => prev.map((p) => (p.cart_key === cartKey ? { ...p, quantity } : p)))

    ;(async () => {
      const { error } = await supabase
        .from("cart_items")
        .update({ quantity })
        .eq("user_id", userId!)
        .eq("product_id", target.id)
        .eq("selected_size", target.selected_size)

      if (error) {
        console.error("cart qty error:", error)
        toast.error(error.message)
      }
    })()
  }

  const clearCart = () => {
    if (!requireLogin()) return

    setItems([])
    toast.info("Cart cleared")

    ;(async () => {
      const { error } = await supabase.from("cart_items").delete().eq("user_id", userId!)
      if (error) {
        console.error("clear cart error:", error)
        toast.error(error.message)
      }
    })()
  }

  const totalItems = useMemo(() => items.reduce((s, i) => s + i.quantity, 0), [items])
  const totalPrice = useMemo(() => items.reduce((s, i) => s + i.price * i.quantity, 0), [items])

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