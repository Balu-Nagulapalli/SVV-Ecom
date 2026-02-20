import { useEffect, useMemo, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useCart } from "@/contexts/CartContext"
import { toast } from "sonner"

type ProductRow = {
  id: string
  name: string
  price: number
  image_url: string | null
  description: string | null
  category: string | null
  stock: number | null
  sizes?: string[] | null
  // optional future columns (auto supported)
  image_urls?: string[] | null
  images?: string[] | null
}

export default function ProductDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { addToCart } = useCart()

  const [product, setProduct] = useState<ProductRow | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeImg, setActiveImg] = useState<string>("")
  const [selectedSize, setSelectedSize] = useState<string>("")

  const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
  const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

  const allImages = useMemo(() => {
    if (!product) return []
    const arr =
      product.image_urls ??
      product.images ??
      (product.image_url ? [product.image_url] : [])
    return (arr ?? []).filter(Boolean)
  }, [product])

  useEffect(() => {
    const load = async () => {
      if (!id) return
      setLoading(true)
      try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/products?id=eq.${id}&select=*`, {
          headers: {
            apikey: SUPABASE_KEY,
            authorization: `Bearer ${SUPABASE_KEY}`,
          },
        })

        if (!res.ok) {
          toast.error("Failed to load product")
          setProduct(null)
          return
        }

        const rows = (await res.json()) as ProductRow[]
        const p = rows?.[0] ?? null
        setProduct(p)

        const firstImg =
          (p?.image_urls?.[0] ??
            p?.images?.[0] ??
            p?.image_url ??
            "") as string

        setActiveImg(firstImg)
      } catch (e: any) {
        console.error(e)
        toast.error(e?.message ?? "Network error")
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [id, SUPABASE_URL, SUPABASE_KEY])

  const handleAdd = () => {
    if (!product) return
    const stock = product.stock ?? 0
    if (stock <= 0) return

    const hasSizes = Array.isArray(product.sizes) && product.sizes.length > 0
    if (hasSizes && !selectedSize) {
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
      },
      hasSizes ? selectedSize : null
    )

    toast.success("Added to cart ✅")
    navigate("/cart")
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
  const hasSizes = Array.isArray(product.sizes) && product.sizes.length > 0

  return (
    <div className="section-padding">
      <div className="container-custom max-w-5xl mx-auto">
        <Card>
          <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Left: images */}
            <div className="space-y-3">
              <img
                src={activeImg || "https://via.placeholder.com/800x600?text=SVVF"}
                alt={product.name}
                className="w-full h-[320px] object-cover rounded"
              />

              {allImages.length > 1 && (
                <div className="flex gap-2 overflow-x-auto">
                  {allImages.map((img) => (
                    <button
                      key={img}
                      onClick={() => setActiveImg(img)}
                      className={`border rounded overflow-hidden min-w-[72px] ${
                        img === activeImg ? "border-primary" : "border-border"
                      }`}
                    >
                      <img src={img} alt="thumb" className="w-[72px] h-[72px] object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right: details */}
            <div className="space-y-3">
              <h1 className="text-2xl font-bold">{product.name}</h1>
              <p className="text-muted-foreground">{product.description ?? ""}</p>
              <div className="font-bold text-lg">₹{Number(product.price).toFixed(2)}</div>
              <div className="text-sm">Stock: {stock}</div>

              {hasSizes && (
                <div className="pt-2">
                  <label className="block text-sm font-medium mb-1">Select Size</label>
                  <select
                    className="w-full border rounded px-2 py-2 text-sm"
                    value={selectedSize}
                    onChange={(e) => setSelectedSize(e.target.value)}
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

              <Button className="w-full" disabled={stock <= 0} onClick={handleAdd}>
                {stock <= 0 ? "Out of Stock" : "Add to Cart"}
              </Button>

              <Link to="/products">
                <Button variant="outline" className="w-full">
                  Back to Products
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}