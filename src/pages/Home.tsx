// src/pages/Home.tsx
import { Link, useNavigate } from "react-router-dom"
import { useEffect, useMemo, useState } from "react"
import { ArrowRight, ShoppingBag, Phone, Truck, Shield } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { toast } from "sonner"
import heroImage from "@/assets/hero-store.jpg"

type DbCategory = {
  id: string
  name: string
  slug: string | null
  description: string | null
  image_url: string | null
}

// fallback emojis only if image_url is missing
const fallbackIconByName: Record<string, string> = {
  "Fancy Bangles": "💍",
  Stationery: "📝",
  Electronics: "💡",
  Fashion: "✨",
  Footwear: "👟",
  "Plumbing Items": "🔧",
  "Electrical Items": "💡",
  "Frame Gifts": "🖼️",
  "Glassware Gifts": "🍷",
}

const features = [
  {
    icon: ShoppingBag,
    title: "Wide Selection",
    description:
      "Fancy items, Stationery, Electrical, Plumbing and Footwear in one place",
  },
  {
    icon: Shield,
    title: "Quality Products",
    description: "We provide good quality products at affordable prices",
  },
  {
    icon: Truck,
    title: "Home Delivery",
    description: "Delivery available for bulk and local orders",
  },
  {
    icon: Phone,
    title: "Easy Contact",
    description: "Order easily through WhatsApp or phone call",
  },
]

export default function Home() {
  const navigate = useNavigate()

  const [categories, setCategories] = useState<DbCategory[]>([])
  const [loadingCats, setLoadingCats] = useState(true)

  const [query, setQuery] = useState("")

  const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
  const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

  const fetchCategories = async () => {
    setLoadingCats(true)
    try {
      // order by created_at if available, otherwise name
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/categories?select=id,name,slug,description,image_url&order=created_at.desc`,
        {
          headers: {
            apikey: SUPABASE_KEY,
            authorization: `Bearer ${SUPABASE_KEY}`,
          },
        }
      )

      if (!res.ok) {
        const text = await res.text()
        console.error("REST categories error:", res.status, text)
        toast.error(`Failed to load categories (${res.status})`)
        setCategories([])
        return
      }

      const data = (await res.json()) as DbCategory[]
      setCategories(data ?? [])
    } catch (err: any) {
      console.error("Categories fetch crashed:", err)
      toast.error(err?.message ?? "Network error while loading categories")
      setCategories([])
    } finally {
      setLoadingCats(false)
    }
  }

  useEffect(() => {
    fetchCategories()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const categoryCards = useMemo(() => categories, [categories])

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault()
    const q = query.trim()
    if (!q) return
    // goes to products page with search query (Products page should handle ?q=)
    navigate(`/products?q=${encodeURIComponent(q)}`)
  }

  return (
    <div>
      {/* Hero Section */}
      <section className="relative min-h-[500px] md:min-h-[600px] flex items-center">
        <div className="absolute inset-0 z-0">
          <img src={heroImage} alt="Store" className="w-full h-full object-cover" />
          <div className="absolute inset-0 hero-gradient opacity-85" />
        </div>

        <div className="container-custom relative z-10">
          <div className="max-w-3xl mx-auto text-center text-primary-foreground">
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold mb-6">
              Sri Veera Venkateswara Fancy and General Stores
            </h1>

            <p className="text-lg md:text-xl mb-8">
              Your One-Stop Shop for Fancy Items, Stationery, Electrical, Plumbing & Footwear
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link to="/products">
                <Button size="lg" variant="secondary" className="gap-2">
                  View Products <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>

              {/* WhatsApp Order Button */}
              <a
                href="https://wa.me/919542071259?text=Hi%20I%20want%20to%20order%20from%20Sri%20Veera%20Venkateswara%20Fancy%20and%20General%20Stores"
                target="_blank"
                rel="noreferrer"
              >
                <Button size="lg" variant="outline">
                  Order on WhatsApp
                </Button>
              </a>
            </div>

            {/* ✅ Search bar (UI simple, not changing layout much) */}
            <form onSubmit={onSearch} className="mt-8">
              <div className="mx-auto flex max-w-xl gap-2">
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search products (e.g., Fancy Bangles, bulbs, shoes...)"
                  className="bg-background text-foreground"
                />
                <Button type="submit" variant="secondary">
                  Search
                </Button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* Categories Section */}
      <section className="section-padding bg-background relative overflow-hidden">
        {/* Professional background decoration with product icons */}
        <div className="absolute inset-0 opacity-5 pointer-events-none">
          <div className="absolute top-10 left-10 text-6xl">💍</div>
          <div className="absolute top-20 right-20 text-5xl">📝</div>
          <div className="absolute bottom-20 left-20 text-5xl">💡</div>
          <div className="absolute bottom-10 right-10 text-6xl">👟</div>
          <div className="absolute top-1/2 left-1/4 text-4xl">🔧</div>
          <div className="absolute top-1/3 right-1/3 text-4xl">🎨</div>
          <div className="absolute bottom-1/3 left-1/2 text-5xl">🖼️</div>
          <div className="absolute top-2/3 right-1/4 text-4xl">⚡</div>
        </div>
        
        <div className="container-custom relative z-10">
          <div className="text-center mb-12">
            <h2 className="text-2xl md:text-3xl font-bold mb-4">
              Our Product Categories
            </h2>
            <p className="text-muted-foreground">
              We provide all daily use items in one store
            </p>
          </div>

          {loadingCats ? (
            <div className="p-6 text-center text-muted-foreground">
              Loading categories...
            </div>
          ) : !categoryCards.length ? (
            <div className="p-6 text-center text-muted-foreground">
              No categories found.
              <div className="mt-4">
                <Button variant="outline" onClick={fetchCategories}>
                  Retry
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
              {categoryCards.map((category) => {
                const slugOrName = category.slug?.trim() || category.name
                const fallbackIcon = fallbackIconByName[category.name] ?? "🛍️"

                return (
                  <Link
                    key={category.id}
                    to={`/products?category=${encodeURIComponent(slugOrName)}`}
                  >
                    <Card className="h-full">
                      <CardContent className="p-6 text-center">
                        {/* ✅ Bigger image */}
                        <div className="mb-3 flex justify-center">
                          {category.image_url ? (
                            <img
                              src={category.image_url}
                              alt={category.name}
                              className="h-20 w-20 object-contain"
                              loading="lazy"
                            />
                          ) : (
                            <div className="text-4xl">{fallbackIcon}</div>
                          )}
                        </div>

                        <h3 className="font-semibold">{category.name}</h3>
                      </CardContent>
                    </Card>
                  </Link>
                )
              })}
            </div>
          )}
        </div>
      </section>

      {/* Features Section */}
      <section className="section-padding bg-secondary relative overflow-hidden">
        {/* Professional background grid pattern */}
        <div className="absolute inset-0 opacity-[0.03]">
          <div className="absolute inset-0" style={{
            backgroundImage: `radial-gradient(circle, currentColor 1px, transparent 1px)`,
            backgroundSize: '40px 40px'
          }}></div>
        </div>
        
        {/* Subtle product category accents */}
        <div className="absolute inset-0 opacity-5 pointer-events-none">
          <div className="absolute top-5 left-5 text-9xl">🛍️</div>
          <div className="absolute bottom-5 right-5 text-9xl">✨</div>
        </div>
        
        <div className="container-custom relative z-10">
          <div className="text-center mb-12">
            <h2 className="text-2xl md:text-3xl font-bold mb-4">
              Why Choose Our Store?
            </h2>
            <p className="text-muted-foreground">
              Best service and best products for customers
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature) => (
              <Card key={feature.title}>
                <CardContent className="p-6 text-center">
                  <feature.icon className="h-6 w-6 mx-auto mb-3 text-primary" />
                  <h3 className="font-semibold mb-2">{feature.title}</h3>
                  <p className="text-sm text-muted-foreground">
                    {feature.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="section-padding bg-background relative overflow-hidden">
        {/* Professional diagonal stripes background */}
        <div className="absolute inset-0 opacity-[0.02]">
          <div className="absolute inset-0" style={{
            backgroundImage: `repeating-linear-gradient(
              45deg,
              transparent,
              transparent 20px,
              currentColor 20px,
              currentColor 21px
            )`
          }}></div>
        </div>
        
        {/* Corner decorative elements */}
        <div className="absolute inset-0 opacity-5 pointer-events-none">
          <div className="absolute top-0 left-0 text-7xl transform -translate-x-1/3 -translate-y-1/3">🏪</div>
          <div className="absolute bottom-0 right-0 text-7xl transform translate-x-1/3 translate-y-1/3">📦</div>
        </div>
        
        <div className="container-custom relative z-10">
          <Card className="border border-primary/10 shadow-lg">
            <CardContent className="p-8 md:p-12 text-center">
              <h2 className="text-2xl md:text-3xl font-bold mb-4">
                Visit Our Store Today!
              </h2>
              <p className="mb-6">
                We welcome you to visit our store and explore a wide range of Fancy, Stationery,
                Electrical, Plumbing and Footwear items.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link to="/gallery">
                  <Button size="lg" variant="secondary">
                    View Gallery
                  </Button>
                </Link>
                <Link to="/contact">
                  <Button size="lg" variant="outline">
                    Contact Us
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  )
}