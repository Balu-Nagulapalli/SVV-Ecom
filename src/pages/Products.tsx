import { useEffect, useMemo, useRef, useState } from "react"
import { useLocation, Link } from "react-router-dom"
import { useCart } from "@/contexts/CartContext"
import { useLanguage } from "@/contexts/LanguageContext"
import { Button } from "@/components/ui/button"
import { resolveProductImageUrl } from "@/lib/storage"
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
  updated_at?: string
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

function isBangleCategory(category?: string | null) {
  return String(category ?? "").toLowerCase().includes("bangle")
}

export default function Products() {
  const [products, setProducts] = useState<ProductRow[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [sortBy, setSortBy] = useState<"featured" | "priceLowHigh" | "priceHighLow" | "nameAZ">("featured")

  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({})
  const selectedSizesRef = useRef<Record<string, string>>({})

  const { addToCart } = useCart()
  const { t } = useLanguage()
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
        await res.text()
        toast.error(`Failed to load products (${res.status})`)
        setProducts([])
        return
      }

      const data = (await res.json()) as ProductRow[]
      setProducts(data ?? [])
    } catch (err: any) {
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

  const displayedProducts = useMemo(() => {
    let list = [...filtered]

    const q = searchTerm.trim().toLowerCase()
    if (q) {
      list = list.filter((p) => {
        const name = String(p.name ?? "").toLowerCase()
        const desc = String(p.description ?? "").toLowerCase()
        const cat = String(p.category ?? "").toLowerCase()
        return name.includes(q) || desc.includes(q) || cat.includes(q)
      })
    }

    if (sortBy === "priceLowHigh") {
      list.sort((a, b) => Number(a.price) - Number(b.price))
    } else if (sortBy === "priceHighLow") {
      list.sort((a, b) => Number(b.price) - Number(a.price))
    } else if (sortBy === "nameAZ") {
      list.sort((a, b) => String(a.name).localeCompare(String(b.name)))
    }

    return list
  }, [filtered, searchTerm, sortBy])

  const handleAddToCart = (product: ProductRow) => {
    const stock = product.stock ?? 0
    if (stock <= 0) return

    const hasSizes = isBangleCategory(product.category) && Array.isArray(product.sizes) && product.sizes.length > 0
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
        image_url: resolveProductImageUrl(product.image_url, product.updated_at),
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

  if (loading) {
    return (
      <div className="section-padding">
        <div className="container-custom">
          <div className="mb-8 h-8 w-48 animate-pulse rounded-lg bg-slate-200" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="h-48 animate-pulse bg-slate-200" />
                <div className="space-y-3 p-4">
                  <div className="h-4 w-3/4 animate-pulse rounded bg-slate-200" />
                  <div className="h-3 w-full animate-pulse rounded bg-slate-200" />
                  <div className="h-3 w-5/6 animate-pulse rounded bg-slate-200" />
                  <div className="h-9 w-full animate-pulse rounded-xl bg-slate-200" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (!displayedProducts.length) {
    return (
      <div className="section-padding">
        <div className="container-custom rounded-2xl border border-slate-200 bg-white p-8 text-center text-muted-foreground">
          <h2 className="text-xl font-semibold text-slate-900">{t("products.no_results")}</h2>
          <p className="mt-2 text-sm">Try another search or clear filters to view all products.</p>
          <div className="mt-5 flex items-center justify-center gap-2">
            <Button variant="outline" onClick={() => setSearchTerm("")}>
              Clear Search
            </Button>
            <Button variant="outline" onClick={() => setSortBy("featured")}>
              Reset Sort
            </Button>
          </div>
          <div className="mt-3 flex items-center justify-center gap-2">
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
      </div>
    )
  }

  return (
    <div className="section-padding">
      <div className="container-custom">
        <div className="mb-7 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{t("products.title")}</h1>
              <p className="text-sm text-slate-500">
                {displayedProducts.length} item{displayedProducts.length !== 1 ? "s" : ""} available
                {categoryParam ? ` in ${categoryParam}` : ""}
              </p>
            </div>

            {categoryParam && (
              <Link to="/products" className="text-sm font-medium text-primary hover:text-primary/80">
                {t("products.filter")}
              </Link>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t("products.search")}
              className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/10"
            />

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
            >
              <option value="featured">{t("products.sort")}: Featured</option>
              <option value="priceLowHigh">Price: Low to High</option>
              <option value="priceHighLow">Price: High to Low</option>
              <option value="nameAZ">Name: A to Z</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {displayedProducts.map((product) => {
            const stock = product.stock ?? 0
            const hasSizes = isBangleCategory(product.category) && Array.isArray(product.sizes) && product.sizes.length > 0

            const mrp = product.mrp == null ? null : Number(product.mrp)
            const price = Number(product.price)
            const pct = mrp != null ? calcDiscountPct(mrp, price) : null

            return (
              <div
                key={product.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white transition-shadow duration-200 hover:shadow-[0_14px_30px_-18px_rgba(15,23,42,0.55)]"
              >
                <Link to={`/product/${product.id}`}>
                  <img
                    src={resolveProductImageUrl(product.image_url, product.updated_at) || "https://via.placeholder.com/600x400?text=SVVF"}
                    alt={product.name}
                    className="h-48 w-full object-cover transition-opacity hover:opacity-95"
                  />
                </Link>

                <div className="space-y-2.5 p-4">
                  <Link to={`/product/${product.id}`}>
                    <h3 className="line-clamp-1 text-base font-semibold text-slate-900 transition-colors hover:text-primary">
                      {product.name}
                    </h3>
                  </Link>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-lg font-bold text-primary">₹{price.toFixed(2)}</span>
                    {mrp != null && mrp > price && (
                      <span className="text-sm text-slate-400 line-through">₹{mrp.toFixed(2)}</span>
                    )}
                    {pct != null && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">
                        {pct}% OFF
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-500">
                    {stock > 0 ? `${stock} in stock` : t("product.out_of_stock")}
                  </p>

                  {hasSizes && (
                    <div>
                      <label className="mb-1.5 block text-sm font-medium text-slate-700">Size</label>
                      <select
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        value={selectedSizes[product.id] ?? ""}
                        onChange={(e) => {
                          const v = e.target.value
                          selectedSizesRef.current[product.id] = v
                          setSelectedSizes((prev) => ({ ...prev, [product.id]: v }))
                        }}
                      >
                        <option value="">Choose size</option>
                        {product.sizes!.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <Button 
                    className="h-10 w-full rounded-xl text-sm" 
                    disabled={stock <= 0} 
                    onClick={() => handleAddToCart(product)}
                  >
                    {stock <= 0 ? t("product.out_of_stock") : t("products.add_cart")}
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}