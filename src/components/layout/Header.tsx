import { Link, useLocation, useNavigate } from "react-router-dom"
import { useEffect, useMemo, useRef, useState } from "react"
import { Menu, X, ShoppingCart, User, LogOut, ChevronDown, QrCode } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { useCart } from "@/contexts/CartContext"
import { useLanguage } from "@/contexts/LanguageContext"
import { LanguageSelector } from "@/components/LanguageSelector"
import { supabase } from "@/lib/supabase"
import { toast } from "sonner"
import { isAdminEmail } from "@/lib/auth"

const navLinksBase = [
  { to: "/", translationKey: "nav.home" },
  { to: "/products", translationKey: "nav.products" },
  { to: "/track-order", translationKey: "nav.track_order" },
  { to: "/gallery", translationKey: "nav.gallery" },
  { to: "/contact", translationKey: "nav.contact" },
  { to: "/about", translationKey: "nav.about" },
]

export function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isProfileOpen, setIsProfileOpen] = useState(false)
  const profileRef = useRef<HTMLDivElement>(null)
  
  const location = useLocation()
  const navigate = useNavigate()
  const { totalItems, clearCart } = useCart()
  const { t } = useLanguage()

  const [userName, setUserName] = useState<string | null>(null)
  const [userEmail, setUserEmail] = useState<string | null>(null)
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  useEffect(() => {
    const loadSession = async () => {
      const { data } = await supabase.auth.getSession()
      const user = data.session?.user
      setUserEmail(user?.email ?? null)
      setUserName((user?.user_metadata?.full_name as string) ?? null)
    }

    loadSession()

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user
      setUserEmail(user?.email ?? null)
      setUserName((user?.user_metadata?.full_name as string) ?? null)
    })

    return () => {
      sub.subscription.unsubscribe()
    }
  }, [])

  // Close profile dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setIsProfileOpen(false)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const displayName = userName || userEmail || null
  const isAdmin = useMemo(() => isAdminEmail(userEmail), [userEmail])

  const isActive = (path: string) => location.pathname === path

  const handleLogout = async () => {
    if (isLoggingOut) return
    setIsLoggingOut(true)

    try {
      const { error } = await supabase.auth.signOut({ scope: "local" })
      if (error) {
        console.error("Logout error:", error)
        toast.error("Logout failed: " + error.message)
        return
      }

      // Clear user state and cart
      setUserName(null)
      setUserEmail(null)
      setIsProfileOpen(false)
      await clearCart()

      toast.success("Logged out ✅")

      navigate("/", { replace: true })
    } catch (err: any) {
      console.error("Logout error:", err)
      toast.error("Logout failed: " + (err?.message || "Unknown error"))
    } finally {
      setIsLoggingOut(false)
    }
  }

  const ordersPath = isAdmin ? "/admin/orders" : "/orders"
  const ordersLabel = isAdmin ? "Admin Orders" : "My Orders"

  const adminProductsPath = "/admin/products"
  const adminProductsLabel = "Admin Products"

  const adminCategoriesPath = "/admin/categories"
  const adminCategoriesLabel = "Admin Categories"

  const adminReportsPath = "/admin/reports"
  const adminReportsLabel = "Reports"

  const adminCouponsPath = "/admin/coupons"
  const adminCouponsLabel = "Coupons"

  return (
    <header className="sticky top-0 z-50 bg-card shadow-md border-b border-border/20">
      <div className="container-custom">
        <div className="flex items-center justify-between h-16 md:h-20 px-2 md:px-0">
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-2 flex-shrink-0">
            <div className="hero-gradient text-primary-foreground font-bold text-xs md:text-lg px-3 md:px-3.5 py-2 md:py-2.5 rounded-xl shadow-lg">
              SVVF
            </div>
            <div className="hidden sm:block">
              <h1 className="text-sm md:text-xl font-bold text-foreground leading-tight tracking-tight">
                Sri Veera Venkateswara
              </h1>
              <p className="text-[10px] md:text-sm text-muted-foreground font-medium">Fancy & General Stores</p>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center space-x-1">
            {navLinksBase.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive(link.to)
                    ? "bg-primary text-primary-foreground"
                    : "text-foreground hover:bg-secondary"
                }`}
              >
                {t(link.translationKey)}
              </Link>
            ))}
          </nav>

          {/* Action Buttons */}
          <div className="flex items-center space-x-2.5 md:space-x-4">
            {/* Language Selector */}
            <LanguageSelector />

            {/* ✅ Hide cart for admin */}
            {!isAdmin && (
              <Link to="/cart" className="relative">
                <Button variant="ghost" size="icon" className="relative h-11 w-11 md:h-12 md:w-12 hover:bg-secondary transition-all">
                  <ShoppingCart className="h-5.5 md:h-6 w-5.5 md:w-6" />
                  {totalItems > 0 && (
                    <span className="absolute -top-2 -right-2 bg-primary text-primary-foreground text-xs font-bold rounded-full h-6 w-6 flex items-center justify-center shadow-lg">
                      {totalItems}
                    </span>
                  )}
                </Button>
              </Link>
            )}

            {/* Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              {displayName ? (
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setIsProfileOpen(!isProfileOpen)}
                    disabled={isLoggingOut}
                    className="relative group p-0"
                  >
                    <Avatar className="h-11 w-11 md:h-12 md:w-12 bg-gradient-to-br from-primary/30 to-primary/10 shadow-md hover:shadow-lg transition-all cursor-pointer">
                      <AvatarFallback className="bg-gradient-to-br from-primary/30 to-primary/10 text-primary font-bold">
                        {(displayName?.[0] ?? "U").toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  </Button>

                  {/* Profile Dropdown Menu */}
                  {isProfileOpen && (
                    <div className="absolute right-0 mt-2.5 w-56 bg-card rounded-lg shadow-xl border border-border overflow-hidden animate-fade-in z-50">
                      {/* User Info Header */}
                      <div className="bg-gradient-to-r from-primary/15 to-primary/5 p-4 border-b border-border">
                        <p className="text-xs text-muted-foreground font-medium">Logged in as</p>
                        <p className="font-semibold text-foreground line-clamp-1">{displayName}</p>
                        {isAdmin && (
                          <span className="inline-block mt-2 text-[10px] px-2 py-0.5 rounded-full bg-destructive text-destructive-foreground font-bold">
                            ADMIN
                          </span>
                        )}
                      </div>

                      {/* Menu Items */}
                      <div className="py-2">
                        {/* Profile Data */}
                        <button
                          onClick={() => {
                            navigate("/profile")
                            setIsProfileOpen(false)
                          }}
                          className="w-full px-5 py-3.5 text-sm text-left text-foreground hover:bg-secondary/60 flex items-center gap-3 transition-colors duration-200 font-medium"
                        >
                          <User className="h-5 w-5 text-primary" />
                          Profile Data
                        </button>

                        {/* My Orders */}
                        <Link
                          to={ordersPath}
                          onClick={() => setIsProfileOpen(false)}
                          className="block w-full"
                        >
                          <button className="w-full px-5 py-3.5 text-sm text-left text-foreground hover:bg-secondary/60 flex items-center gap-3 transition-colors duration-200 font-medium">
                            <ShoppingCart className="h-5 w-5 text-primary" />
                            {ordersLabel}
                          </button>
                        </Link>

                        {/* Admin Links */}
                        {isAdmin && (
                          <>
                            <div className="border-t border-border my-2"></div>
                            <Link
                              to={adminProductsPath}
                              onClick={() => setIsProfileOpen(false)}
                              className="block w-full"
                            >
                              <button className="w-full px-5 py-3 text-sm text-left text-foreground hover:bg-secondary/60 flex items-center gap-3 transition-colors duration-200 font-medium">
                                📦 {adminProductsLabel}
                              </button>
                            </Link>

                            <Link
                              to={adminCategoriesPath}
                              onClick={() => setIsProfileOpen(false)}
                              className="block w-full"
                            >
                              <button className="w-full px-5 py-3 text-sm text-left text-foreground hover:bg-secondary/60 flex items-center gap-3 transition-colors duration-200 font-medium">
                                🏷️ {adminCategoriesLabel}
                              </button>
                            </Link>

                            <Link
                              to={adminReportsPath}
                              onClick={() => setIsProfileOpen(false)}
                              className="block w-full"
                            >
                              <button className="w-full px-5 py-3 text-sm text-left text-foreground hover:bg-secondary/60 flex items-center gap-3 transition-colors duration-200 font-medium">
                                📊 {adminReportsLabel}
                              </button>
                            </Link>

                            <Link
                              to={adminCouponsPath}
                              onClick={() => setIsProfileOpen(false)}
                              className="block w-full"
                            >
                              <button className="w-full px-5 py-3 text-sm text-left text-foreground hover:bg-secondary/60 flex items-center gap-3 transition-colors duration-200 font-medium">
                                🎟️ {adminCouponsLabel}
                              </button>
                            </Link>

                            <Link
                              to="/admin/scanner"
                              onClick={() => setIsProfileOpen(false)}
                              className="block w-full"
                            >
                              <button className="w-full px-5 py-3 text-sm text-left text-foreground hover:bg-secondary/60 flex items-center gap-3 transition-colors duration-200 font-medium">
                                <QrCode className="h-5 w-5 text-primary" />
                                Scan QR
                              </button>
                            </Link>
                          </>
                        )}

                        <div className="border-t border-border my-2"></div>

                        {/* Logout */}
                        <button
                          onClick={handleLogout}
                          disabled={isLoggingOut}
                          className="w-full px-5 py-3.5 text-sm text-left text-destructive hover:bg-destructive/10 flex items-center gap-3 transition-colors duration-200 font-medium"
                        >
                          <LogOut className="h-5 w-5" />
                          {isLoggingOut ? "Logging out..." : "Logout"}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <Link to="/auth">
                  <Button variant="outline" size="sm" className="gap-2">
                    <User className="h-4 w-4" />
                    <span className="hidden sm:inline">Login</span>
                  </Button>
                </Link>
              )}
            </div>

            {/* Mobile Menu Toggle */}
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden h-11 w-11 md:h-12 md:w-12 hover:bg-secondary"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
            >
              {isMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </Button>
          </div>
        </div>

        {isMenuOpen && (
          <nav className="lg:hidden py-4 border-t border-border/20 animate-fade-in bg-secondary/30">
            <div className="flex flex-col space-y-1">
              {navLinksBase.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setIsMenuOpen(false)}
                  className={`px-4 py-3 rounded-lg text-sm font-semibold transition-all duration-200 ${
                    isActive(link.to)
                      ? "bg-primary text-primary-foreground shadow-md"
                      : "text-foreground hover:bg-secondary/70"
                  }`}
                >
                  {t(link.translationKey)}
                </Link>
              ))}
            </div>
          </nav>
        )}
      </div>
    </header>
  )
}
