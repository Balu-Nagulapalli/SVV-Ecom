import { useEffect, useMemo, useState } from "react"
import { useCart } from "@/contexts/CartContext"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { toast } from "sonner"
import { useSearchParams } from "react-router-dom"

type ProductRow = {
  id: string
  name: string
  price: number
  image_url: string | null
  category: string | null
  description: string | null
  stock: number | null
}

function safeLower(s: string) {
  return (s ?? "").toLowerCase()
}

function rankMatch(text: string, q: string) {
  const t = safeLower(text)
  const qq = safeLower(q).trim()
  if (!qq) return 999999
  const idx = t.indexOf(qq)
  return idx === -1 ? 999999 : idx
}

export default function Products() {
  const [products, setProducts] = useState<ProductRow[]>([])
  const [loading, setLoading] = useState(true)

  const { addToCart } = useCart()
  const [searchParams] = useSearchParams()

  const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
  const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

  const categoryParam = searchParams.get("category") || ""
  const qParam = searchParams.get("q") || ""

  const buildUrl = () => {
    const base = `${SUPABASE_URL}/rest/v1/products`
    const select = "select=*"
    const parts: string[] = [select]

    // category filter
    if (categoryParam.trim()) {
      const cat = encodeURIComponent(categoryParam.trim())
      parts.push(`category=eq.${cat}`)
    }

    // search filter (name OR description OR category)
    if (qParam.trim()) {
      const qq = qParam.trim().replace(/,/g, " ") // avoid breaking PostgREST OR syntax
      const enc = encodeURIComponent(qq)
      parts.push(`or=(name.ilike.*${enc}*,description.ilike.*${enc}*,category.ilike.*${enc}*)`)
    }

    return `${base}?${parts.join("&")}`
  }

  const fetchProducts = async () => {
    setLoading(true)
    try {
      const url = buildUrl()
      const res = await fetch(url, {
        headers: {
          apikey: SUPABASE_KEY,
          authorization: `Bearer ${SUPABASE_KEY}`,
        },
      })

      if (!res.ok) {
        const text = await res.text()
        console.error("REST products error:", res.status, text)
        toast.error(`Failed to load products (${res.status})`)
        setProducts([])
        return
      }

      const data = (await res.json()) as ProductRow[]
      setProducts(data ?? [])
    } catch (err: any) {
      console.error("Products fetch crashed:", err)
      toast.error(err?.message ?? "Network error while loading products")
      setProducts([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchProducts()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryParam, qParam])

  const sortedProducts = useMemo(() => {
    const q = qParam.trim()
    if (!q) return products

    // category matches first, then name, then description
    return [...products].sort((a, b) => {
      const ra = Math.min(
        rankMatch(a.category ?? "", q),
        rankMatch(a.name ?? "", q),
        rankMatch(a.description ?? "", q)
      )
      const rb = Math.min(
        rankMatch(b.category ?? "", q),
        rankMatch(b.name ?? "", q),
        rankMatch(b.description ?? "", q)
      )
      return ra - rb
    })
  }, [products, qParam])

  const handleAddToCart = (product: ProductRow) => {
    addToCart({
      id: product.id,
      name: product.name,
      price: Number(product.price),
      image_url: product.image_url ?? "",
      category: product.category ?? "",
      description: product.description ?? "",
      stock: product.stock ?? 0,
    })
  }

  if (loading) {
    return <div className="p-10 text-center">Loading products...</div>
  }

  if (!sortedProducts.length) {
    return (
      <div className="p-10 text-center text-muted-foreground">
        No products found.
        <div className="mt-4">
          <Button variant="outline" onClick={fetchProducts}>
            Retry
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="section-padding">
      <div className="container-custom grid grid-cols-1 md:grid-cols-3 gap-6">
        {sortedProducts.map((product) => {
          const stock = product.stock ?? 0
          return (
            <Card key={product.id}>
              <img
                src={product.image_url ?? "https://via.placeholder.com/600x400?text=SVVF"}
                alt={product.name}
                className="h-48 w-full object-cover"
              />

              <CardContent className="space-y-2">
                <h3 className="font-bold">{product.name}</h3>
                <p className="text-sm text-muted-foreground">
                  {product.description ?? ""}
                </p>

                <p className="font-bold">₹{product.price}</p>
                <p className="text-xs">Stock: {stock}</p>

                <Button
                  className="w-full"
                  disabled={stock <= 0}
                  onClick={() => handleAddToCart(product)}
                >
                  {stock <= 0 ? "Out of Stock" : "Add to Cart"}
                </Button>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}