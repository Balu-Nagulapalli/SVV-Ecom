// src/pages/Home.tsx
import { Link, useNavigate } from "react-router-dom"
import { useEffect, useMemo, useState } from "react"
import { ArrowRight, ShoppingBag, Phone, Truck, Shield } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { toast } from "sonner"
import { useLanguage } from "@/contexts/LanguageContext"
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
    titleKey: "home.wide_selection",
    descKey: "home.wide_desc",
  },
  {
    icon: Shield,
    titleKey: "home.quality",
    descKey: "home.quality_desc",
  },
  {
    icon: Truck,
    titleKey: "home.delivery",
    descKey: "home.delivery_desc",
  },
  {
    icon: Phone,
    titleKey: "home.support",
    descKey: "home.support_desc",
  },
]

export default function Home() {
  const navigate = useNavigate()
  const { t } = useLanguage()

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
        await res.text()
        toast.error(`Failed to load categories (${res.status})`)
        setCategories([])
        return
      }

      const data = (await res.json()) as DbCategory[]
      setCategories(data ?? [])
    } catch (err: any) {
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
      <section className="relative min-h-[480px] md:min-h-[560px] flex items-center overflow-hidden">
        <div className="absolute inset-0 z-0">
          <img src={heroImage} alt="Store" className="w-full h-full object-cover" />
          <div className="absolute inset-0 hero-gradient opacity-85" />
        </div>

        <div className="container-custom relative z-10 px-4 md:px-0 py-10 md:py-0">
          <div className="max-w-3xl mx-auto text-center text-primary-foreground">
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-extrabold mb-5 md:mb-6 leading-tight tracking-tight drop-shadow-lg">
              {t("home.welcome")}
            </h1>

            <p className="text-lg md:text-xl mb-8 md:mb-10 font-semibold leading-relaxed drop-shadow-md">
              {t("home.subtitle")}
            </p>

            <div className="flex flex-col sm:flex-row gap-3 md:gap-5 justify-center">
              <Link to="/products">
                <Button size="lg" variant="secondary" className="gap-2 px-6 md:px-8 py-2.5 md:py-3 text-base md:text-lg font-bold shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-105">
                  {t("home.view_all")} <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>

              {/* WhatsApp Order Button */}
              <a
                href="https://wa.me/919542071259?text=Hi%20I%20want%20to%20order%20from%20Sri%20Veera%20Venkateswara%20Fancy%20and%20General%20Stores"
                target="_blank"
                rel="noreferrer"
              >
                <Button size="lg" variant="outline" className="gap-2 px-6 md:px-8 py-2.5 md:py-3 text-base md:text-lg font-bold shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-105">
                  {t("home.whatsapp_order")}
                </Button>
              </a>
            </div>

            {/* ✅ Search bar (UI simple, not changing layout much) */}
            <form onSubmit={onSearch} className="mt-8 md:mt-10">
              <div className="mx-auto flex max-w-2xl gap-2.5 px-4 md:px-0">
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("products.search")}
                  className="bg-background text-foreground text-sm md:text-base py-2.5 md:py-3 rounded-lg shadow-lg"
                />
                <Button type="submit" variant="secondary" className="px-5 md:px-6 py-2.5 md:py-3 font-bold shadow-lg hover:shadow-xl transition-all">
                  {t("common.search")}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* Categories Section */}
      <section className="py-10 md:py-16 bg-background relative overflow-hidden">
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
        
        <div className="container-custom relative z-10 px-4 md:px-0">
          <div className="text-center mb-12 md:mb-14">
            <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold mb-4 tracking-tight">
              {t("home.featured")}
            </h2>
            <p className="text-muted-foreground text-base md:text-lg font-medium max-w-2xl mx-auto">
              {t("home.daily_items")}
            </p>
          </div>

          {loadingCats ? (
            <div className="p-6 text-center text-muted-foreground">
              {t("common.loading")}
            </div>
          ) : !categoryCards.length ? (
            <div className="p-6 text-center text-muted-foreground">
              {t("home.no_products")}
              <div className="mt-4">
                <Button variant="outline" onClick={fetchCategories}>
                  {t("home.retry")}
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 md:gap-5">
              {categoryCards.map((category) => {
                const slugOrName = category.slug?.trim() || category.name
                const fallbackIcon = fallbackIconByName[category.name] ?? "🛍️"

                return (
                  <Link
                    key={category.id}
                    to={`/products?category=${encodeURIComponent(slugOrName)}`}
                    className="transform transition-all duration-300 hover:scale-105"
                  >
                    <Card className="h-full shadow-lg hover:shadow-xl transition-shadow duration-300 rounded-2xl overflow-hidden border-0">
                      <CardContent className="p-5 md:p-6 text-center flex flex-col items-center justify-center min-h-[180px]">
                        {/* ✅ Bigger image */}
                        <div className="mb-3 flex justify-center">
                          {category.image_url ? (
                            <img
                              src={category.image_url}
                              alt={category.name}
                              className="h-20 w-20 md:h-24 md:w-24 object-contain drop-shadow-md"
                              loading="lazy"
                            />
                          ) : (
                            <div className="text-5xl md:text-6xl drop-shadow-md">{fallbackIcon}</div>
                          )}
                        </div>

                        <h3 className="font-bold text-sm md:text-base text-foreground line-clamp-2">{category.name}</h3>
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
      <section className="py-10 md:py-16 bg-secondary relative overflow-hidden">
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
        
        <div className="container-custom relative z-10 px-4 md:px-0">
          <div className="text-center mb-12 md:mb-14">
            <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold mb-4 tracking-tight">
              {t("home.why_choose")}
            </h2>
            <p className="text-muted-foreground text-base md:text-lg font-medium max-w-2xl mx-auto">
              {t("home.best_service")}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
            {features.map((feature) => (
              <Card key={feature.titleKey} className="shadow-lg hover:shadow-xl transition-all duration-300 rounded-2xl border-0 hover:scale-105 transform">
                <CardContent className="p-6 md:p-7 text-center flex flex-col items-center">
                  <div className="h-12 w-12 md:h-14 md:w-14 rounded-full bg-primary/10 flex items-center justify-center mb-4 shadow-md">
                    <feature.icon className="h-6 w-6 md:h-7 md:w-7 text-primary" />
                  </div>
                  <h3 className="font-bold text-base md:text-lg mb-2 text-foreground">{t(feature.titleKey)}</h3>
                  <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
                    {t(feature.descKey)}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Spacing */}
      <div className="h-4 md:h-8" />

      {/* CTA Section */}
      <section className="py-10 md:py-16 bg-background relative overflow-hidden">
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
        
        <div className="container-custom relative z-10 px-4 md:px-0">
          <Card className="border-0 shadow-2xl rounded-3xl overflow-hidden bg-gradient-to-br from-primary/5 via-background to-secondary/5">
            <CardContent className="p-8 md:p-12 text-center">
              <h2 className="text-2xl md:text-3xl lg:text-4xl font-extrabold mb-5 tracking-tight">
                {t("home.visit_store")}
              </h2>
              <p className="mb-8 text-base md:text-lg text-muted-foreground font-medium leading-relaxed max-w-3xl mx-auto">
                {t("home.visit_desc")}
              </p>
              <div className="flex flex-col sm:flex-row gap-4 md:gap-5 justify-center">
                <Link to="/gallery">
                  <Button size="lg" variant="secondary" className="px-6 md:px-8 py-2.5 md:py-3 text-base md:text-lg font-bold shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-105">
                    {t("nav.gallery")}
                  </Button>
                </Link>
                <Link to="/contact">
                  <Button size="lg" variant="outline" className="px-6 md:px-8 py-2.5 md:py-3 text-base md:text-lg font-bold shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-105">
                    {t("nav.contact")}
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