import { useEffect, useMemo, useRef, useState } from "react"
import { useLocation, Link } from "react-router-dom"
import { useCart } from "@/contexts/CartContext"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { toast } from "sonner"

type ProductRow = {
  id: string
  name: string
  price: number
  mrp: number | null
  image_url: string | null
  images: string[] | null
  category: string | null
  description: string | null
  stock: number | null
  sizes: string[] | null
}

function useQuery() {
  const { search } = useLocation()
  return useMemo(() => new URLSearchParams(search), [search])
}

function calcDiscountPct(mrp: number, price: number) {
  if (!Number.isFinite(mrp) || !Number.isFinite(price) || mrp <= 0) return null
  if (mrp <= price) return null
  return Math.round(((mrp - price) / mrp) * 100)
}

export default function Products() {
  const [products, setProducts] = useState<ProductRow[]>([])
  const [loading, setLoading] = useState(true)

  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({})
  const selectedSizesRef = useRef<Record<string, string>>({})

  const { addToCart } = useCart()
  const q = useQuery()

  const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
  const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

  const fetchProducts = async () => {
    if (!SUPABASE_URL || !SUPABASE_KEY) {
      toast.error("Missing Supabase env. Check VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY")
      setProducts([])
      setLoading(false)
      return
    }

    setLoading(true)
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/products?select=*`, {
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
  }, [])

  const categoryParam = (q.get("category") ?? "").trim().toLowerCase()

  const filtered = useMemo(() => {
    if (!categoryParam) return products
    return (products ?? []).filter((p) => {
      const cat = String(p.category ?? "").toLowerCase()
      return cat === categoryParam || cat.includes(categoryParam)
    })
  }, [products, categoryParam])

  const handleAddToCart = (product: ProductRow) => {
    const stock = product.stock ?? 0
    if (stock <= 0) return

    const hasSizes = Array.isArray(product.sizes) && product.sizes.length > 0
    const chosenSize = (selectedSizesRef.current[product.id] ?? "").trim()

    if (hasSizes && !chosenSize) {
      toast.error("Please select a size")
      return
    }

    addToCart(
      {
        id: product.id,
        name: product.name,
        price: Number(product.price),
        image_url: product.image_url ?? "",
        category: product.category ?? "",
        description: product.description ?? "",
        stock: product.stock ?? 0,
        sizes: product.sizes ?? null,
      } as any,
      hasSizes ? chosenSize : null
    )

    if (hasSizes) {
      selectedSizesRef.current[product.id] = ""
      setSelectedSizes((prev) => ({ ...prev, [product.id]: "" }))
    }

    toast.success(`${product.name} added ✅`)
  }

  if (loading) return <div className="p-10 text-center">Loading products...</div>

  if (!filtered.length) {
    return (
      <div className="p-10 text-center text-muted-foreground">
        No products found.
        <div className="mt-4 flex items-center justify-center gap-2">
          <Button variant="outline" onClick={fetchProducts}>
            Retry
          </Button>
          {categoryParam && (
            <Link to="/products">
              <Button variant="outline">Clear Filter</Button>
            </Link>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="section-padding">
      <div className="container-custom grid grid-cols-1 md:grid-cols-3 gap-6">
        {filtered.map((product) => {
          const stock = product.stock ?? 0
          const hasSizes = Array.isArray(product.sizes) && product.sizes.length > 0

          const mrp = product.mrp == null ? null : Number(product.mrp)
          const price = Number(product.price)
          const pct = mrp != null ? calcDiscountPct(mrp, price) : null

          return (
            <Card key={product.id}>
              <img
                src={product.image_url ?? "https://via.placeholder.com/600x400?text=SVVF"}
                alt={product.name}
                className="h-48 w-full object-cover"
              />

              <CardContent className="space-y-2">
                <h3 className="font-bold">{product.name}</h3>
                <p className="text-sm text-muted-foreground">{product.description ?? ""}</p>

                {/* Price block */}
                <div className="flex items-baseline gap-2">
                  <div className="font-bold text-lg">₹{price.toFixed(2)}</div>
                  {mrp != null && mrp > price ? (
                    <div className="text-sm line-through text-muted-foreground">₹{mrp.toFixed(2)}</div>
                  ) : null}
                  {pct != null ? (
                    <span className="text-xs px-2 py-1 rounded bg-green-600 text-white">{pct}% OFF</span>
                  ) : null}
                </div>

                <p className="text-xs">Stock: {stock}</p>

                {hasSizes && (
                  <div className="pt-1">
                    <label className="block text-xs font-medium mb-1">Select Size</label>
                    <select
                      className="w-full border rounded px-2 py-2 text-sm"
                      value={selectedSizes[product.id] ?? ""}
                      onChange={(e) => {
                        const v = e.target.value
                        selectedSizesRef.current[product.id] = v
                        setSelectedSizes((prev) => ({ ...prev, [product.id]: v }))
                      }}
                    >
                      <option value="">-- Choose --</option>
                      {product.sizes!.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <Link to={`/product/${product.id}`} className="block">
                  <Button variant="outline" className="w-full">
                    View Details
                  </Button>
                </Link>

                <Button className="w-full" disabled={stock <= 0} onClick={() => handleAddToCart(product)}>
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