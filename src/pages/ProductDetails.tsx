import { useEffect, useMemo, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { supabase } from "@/lib/supabase"
import { Button } from "@/components/ui/button"
import { useCart } from "@/contexts/CartContext"
import { useLanguage } from "@/contexts/LanguageContext"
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

function calcDiscountPct(mrp: number, price: number) {
  if (!Number.isFinite(mrp) || !Number.isFinite(price) || mrp <= 0) return null
  if (mrp <= price) return null
  return Math.round(((mrp - price) / mrp) * 100)
}

function isBangleCategory(category?: string | null) {
  return String(category ?? "").toLowerCase().includes("bangle")
}

export default function ProductDetails() {
  const { id } = useParams()
  const { addToCart } = useCart()
  const { t } = useLanguage()

  const [loading, setLoading] = useState(true)
  const [product, setProduct] = useState<ProductRow | null>(null)

  const [selectedImage, setSelectedImage] = useState<string>("")
  const [selectedSize, setSelectedSize] = useState<string>("")

  const images = useMemo(() => {
    if (!product) return []
    const list: string[] = []
    const main = resolveProductImageUrl(product.image_url, product.updated_at)
    if (main) list.push(main)
    if (Array.isArray(product.images)) {
      for (const x of product.images) {
        const next = resolveProductImageUrl(x, product.updated_at)
        if (next && !list.includes(next)) list.push(next)
      }
    }
    return list
  }, [product])

  useEffect(() => {
    const load = async () => {
      if (!id) return

      setLoading(true)
      try {
        const { data, error } = await supabase
          .from("products")
          .select("id,name,price,mrp,image_url,images,category,description,stock,sizes,updated_at")
          .eq("id", id)
          .single()

        if (error) throw error

        const row = data as ProductRow
        setProduct(row)

        const firstImg =
          row.image_url ||
          (Array.isArray(row.images) && row.images.length ? row.images[0] : "") ||
          ""
        setSelectedImage(firstImg)
        setSelectedSize("")
      } catch (e: any) {
        toast.error(e?.message ?? "Failed to load product")
        setProduct(null)
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [id])

  const handleAdd = () => {
    if (!product) return

    const stock = product.stock ?? 0
    if (stock <= 0) return

    const hasSizes = isBangleCategory(product.category) && Array.isArray(product.sizes) && product.sizes.length > 0
    const chosen = selectedSize.trim()

    if (hasSizes && !chosen) {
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
      },
      hasSizes ? chosen : null
    )

    toast.success(`Added ✅${hasSizes ? ` (${chosen})` : ""}`)
    if (hasSizes) setSelectedSize("")
  }

  if (loading) return <div className="p-10 text-center">Loading...</div>

  if (!product) {
    return (
      <div className="p-10 text-center text-muted-foreground">
        Product not found.
        <div className="mt-4">
          <Link to="/products">
            <Button variant="outline">Back to Products</Button>
          </Link>
        </div>
      </div>
    )
  }

  const stock = product.stock ?? 0
  const hasSizes = isBangleCategory(product.category) && Array.isArray(product.sizes) && product.sizes.length > 0

  const price = Number(product.price)
  const mrp = product.mrp == null ? null : Number(product.mrp)
  const pct = mrp != null ? calcDiscountPct(mrp, price) : null

  return (
    <div className="section-padding">
      <div className="container-custom max-w-6xl">
        <div className="mb-4">
          <Link to="/products" className="inline-flex items-center text-sm text-gray-600 hover:text-primary">
            ← Back to Products
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* LEFT: Images */}
          <div className="space-y-4">
            <div className="border rounded-lg overflow-hidden bg-white">
              <img
                src={selectedImage || "https://via.placeholder.com/900x700?text=SVVF"}
                alt={product.name}
                className="w-full h-[400px] lg:h-[500px] object-cover"
              />
            </div>

            {images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-2">
                {images.map((img, i) => (
                  <button
                    key={img + i}
                    type="button"
                    onClick={() => setSelectedImage(img)}
                    className={`shrink-0 rounded-lg border-2 overflow-hidden transition-all ${
                      selectedImage === img 
                        ? "border-primary shadow-md" 
                        : "border-gray-200 hover:border-gray-300"
                    }`}
                    title="View image"
                  >
                    <img 
                      src={img} 
                      alt={`thumb-${i}`} 
                      className="h-20 w-20 object-cover" 
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT: Details */}
          <div className="space-y-6">
            <div>
              <h1 className="text-3xl font-bold mb-3">{product.name}</h1>
              <p className="text-gray-600 leading-relaxed">{product.description ?? ""}</p>
            </div>

            <div className="border-t border-b py-4">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-3xl font-bold text-primary">₹{price.toFixed(2)}</span>
                {mrp != null && mrp > price && (
                  <span className="text-lg line-through text-gray-400">₹{mrp.toFixed(2)}</span>
                )}
                {pct != null && (
                  <span className="px-3 py-1 rounded-full bg-green-100 text-green-700 font-semibold text-sm">
                    Save {pct}%
                  </span>
                )}
              </div>
            </div>

            <div className="text-sm">
              <span className={`font-medium ${
                stock > 0 ? "text-green-600" : "text-red-600"
              }`}>
                {stock > 0 ? `✓ ${stock} in stock` : "✗ Out of stock"}
              </span>
            </div>

            {hasSizes && (
              <div>
                <label className="block text-sm font-semibold mb-2 text-gray-700">Select Size</label>
                <select
                  className="w-full border border-gray-300 rounded-lg px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                  value={selectedSize}
                  onChange={(e) => setSelectedSize(e.target.value)}
                >
                  <option value="">Choose a size</option>
                  {product.sizes!.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-3">
              <Button 
                className="w-full h-12 text-base font-semibold" 
                disabled={stock <= 0} 
                onClick={handleAdd}
              >
                {stock <= 0 ? "Out of Stock" : "Add to Cart"}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}