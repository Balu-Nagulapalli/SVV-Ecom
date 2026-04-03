import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from "react"
import { toast } from "sonner"
import { supabase } from "@/lib/supabase"
import { resolveProductImageUrl } from "@/lib/storage"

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
  addToCart: (product: Product, selectedSize?: string | null) => Promise<void>
  removeFromCart: (cartKey: string) => Promise<void>
  updateQuantity: (cartKey: string, quantity: number) => Promise<void>
  clearCart: () => Promise<void>
  totalItems: number
  totalPrice: number
}

const CartContext = createContext<CartContextType | undefined>(undefined)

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
    if (!userId) return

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
        toast.error(error.message)
        return
      }

      const rows = (data ?? []) as unknown as CartRow[]
      const mapped: CartItem[] = rows
        .map((r) => {
          const p = r.products
          if (!p) return null

          const selected = r.selected_size ?? null
          return {
            id: p.id,
            name: p.name,
            price: Number(p.price),
            image_url: resolveProductImageUrl(p.image_url),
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

  // returns current user id if logged in, else null for guest flow
  const getCurrentUserId = async () => {
    const { data } = await supabase.auth.getUser()
    const uid = data?.user?.id ?? null

    if (uid !== userId) setUserId(uid)

    return uid
  }

  const addToCart = async (product: Product, selectedSize: string | null = null) => {
    const key = makeCartKey(product.id, selectedSize)

    // optimistic UI update
    setItems((prev) => {
      const found = prev.find((p) => p.cart_key === key)
      if (found) {
        return prev.map((p) => (p.cart_key === key ? { ...p, quantity: p.quantity + 1 } : p))
      }
      return [
        ...prev,
        {
          ...product,
          image_url: resolveProductImageUrl(product.image_url),
          quantity: 1,
          selected_size: selectedSize,
          cart_key: key,
        },
      ]
    })

    toast.success(`Added ${product.name}${selectedSize ? ` (${selectedSize})` : ""}`)

    const uid = await getCurrentUserId()
    if (!uid) return

    // DB upsert for logged in users
    let query = supabase
      .from("cart_items")
      .select("id,quantity")
      .eq("user_id", uid)
      .eq("product_id", product.id)

    // Handle NULL selected_size correctly
    if (selectedSize) {
      query = query.eq("selected_size", selectedSize)
    } else {
      query = query.is("selected_size", null)
    }

    const { data: existing, error: selErr } = await query.maybeSingle()

    if (selErr) {
      toast.error(selErr.message)
      return
    }

    if (existing?.id) {
      const { error: updErr } = await supabase
        .from("cart_items")
        .update({ quantity: (existing.quantity ?? 1) + 1 })
        .eq("id", existing.id)

      if (updErr) {
        toast.error(updErr.message)
        return
      }
    } else {
      const { error: insErr } = await supabase.from("cart_items").insert({
        user_id: uid,
        product_id: product.id,
        quantity: 1,
        selected_size: selectedSize,
      })

      if (insErr) {
        toast.error(insErr.message)
        return
      }
    }

  }

  const removeFromCart = async (cartKey: string) => {
    const target = items.find((x) => x.cart_key === cartKey)
    setItems((prev) => prev.filter((p) => p.cart_key !== cartKey))

    if (!target) return

    const uid = await getCurrentUserId()
    if (!uid) return

    const { error } = await supabase
      .from("cart_items")
      .delete()
      .eq("user_id", uid)
      .eq("product_id", target.id)
      .eq("selected_size", target.selected_size)

    if (error) {
      toast.error(error.message)
    }
  }

  const updateQuantity = async (cartKey: string, quantity: number) => {
    const target = items.find((x) => x.cart_key === cartKey)
    if (!target) return

    if (quantity < 1) {
      await removeFromCart(cartKey)
      return
    }

    setItems((prev) => prev.map((p) => (p.cart_key === cartKey ? { ...p, quantity } : p)))

    const uid = await getCurrentUserId()
    if (!uid) return

    const { error } = await supabase
      .from("cart_items")
      .update({ quantity })
      .eq("user_id", uid)
      .eq("product_id", target.id)
      .eq("selected_size", target.selected_size)

    if (error) {
      toast.error(error.message)
    }
  }

  const clearCart = async () => {
    setItems([])
    toast.info("Cart cleared")

    const uid = await getCurrentUserId()
    if (!uid) return

    const { error } = await supabase.from("cart_items").delete().eq("user_id", uid)
    if (error) {
      toast.error(error.message)
    }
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