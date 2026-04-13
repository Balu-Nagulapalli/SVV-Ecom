import { BrowserRouter as Router, Routes, Route, useLocation } from "react-router-dom"
import { AnimatePresence, motion } from "framer-motion"
import { useEffect, useRef, useState } from "react"
import { trackPageView } from "@/lib/analytics"
import { auth } from "@/firebase"

import AuthCallback from "@/pages/AuthCallback"
import PrivacyPolicy from "./pages/PrivacyPolicy"
import RefundPolicy from "./pages/RefundPolicy"
import Terms from "./pages/Terms"
import ProductDetails from "@/pages/ProductDetails"
import AdminReports from "@/pages/AdminReports"
import AdminCategories from "@/pages/AdminCategories"
import AdminProducts from "@/pages/AdminProducts"
import AdminCoupons from "@/pages/AdminCoupons"
import AdminScanner from "@/pages/AdminScanner"
import Gallery from "@/pages/Gallery"
import Contact from "@/pages/Contact"
import About from "@/pages/About"

import Home from "@/pages/Home"
import Products from "@/pages/Products"
import Cart from "@/pages/Cart"
import Checkout from "@/pages/Checkout"
import Profile from "@/pages/Profile"
import MyOrders from "@/pages/MyOrders"
import OrderSuccess from "@/pages/OrderSuccess"
import TrackOrder from "@/pages/TrackOrder"
import Auth from "@/pages/Auth"
import AdminOrders from "@/pages/AdminOrders"
import ScanProductEditor from "@/pages/ScanProductEditor"
import NotFound from "@/pages/NotFound"

import { CartProvider } from "@/contexts/CartContext"
import { LanguageProvider } from "@/contexts/LanguageContext"
import { Layout } from "@/components/layout/Layout"

import ProtectedRoute from "@/components/ProtectedRoute"
import AdminRoute from "@/components/AdminRoute"
import { PWAInstallPrompt } from "@/components/PWAInstallPrompt"
import { PWAUpdatePrompt } from "@/components/PWAUpdatePrompt"

function ScrollToTop() {
  const location = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" })
    // Track page view with Google Analytics
    trackPageView(location.pathname, document.title)
  }, [location.pathname])
  return null
}

/**
 * Premium top loader (no extra libs)
 */
function RouteTopLoader() {
  const location = useLocation()
  const [visible, setVisible] = useState(false)
  const [progress, setProgress] = useState(0)

  const timers = useRef<number[]>([])

  useEffect(() => {
    // reset any old timers
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = []

    // start loader
    setVisible(true)
    setProgress(12)

    timers.current.push(
      window.setTimeout(() => setProgress(45), 120),
      window.setTimeout(() => setProgress(72), 260),
      window.setTimeout(() => setProgress(88), 420),
      window.setTimeout(() => {
        setProgress(100)
        timers.current.push(
          window.setTimeout(() => setVisible(false), 180),
          window.setTimeout(() => setProgress(0), 260)
        )
      }, 560)
    )

    return () => {
      timers.current.forEach((t) => window.clearTimeout(t))
      timers.current = []
    }
  }, [location.pathname])

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            height: 3,
            zIndex: 9999,
            pointerEvents: "none",
          }}
        >
          <motion.div
            initial={{ width: "0%" }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.2 }}
            style={{
              height: "100%",
              background: "linear-gradient(90deg, #60a5fa, #a78bfa, #34d399)",
              boxShadow: "0 0 12px rgba(96,165,250,0.6)",
            }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

const pageTransition = {
  initial: { opacity: 0, y: 12, scale: 0.99, filter: "blur(6px)" },
  animate: { opacity: 1, y: 0, scale: 1, filter: "blur(0px)" },
  exit: { opacity: 0, y: -12, scale: 0.99, filter: "blur(6px)" },
}

const pageTransitionConfig = {
  duration: 0.28,
  ease: [0.22, 1, 0.36, 1] as const, // ✅ TS-safe easing tuple
}

function AnimatedRoutes() {
  const location = useLocation()

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={location.pathname}
        variants={pageTransition}
        initial="initial"
        animate="animate"
        exit="exit"
        transition={pageTransitionConfig}
        style={{ willChange: "transform, opacity, filter", minHeight: "100vh" }}
      >
        <Routes location={location}>
          <Route path="/" element={<Home />} />
          <Route path="/products" element={<Products />} />
          <Route path="/product/:id" element={<ProductDetails />} />
          <Route path="/scan/:id" element={<ScanProductEditor />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/auth/callback" element={<AuthCallback />} />

          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />

          <Route path="/gallery" element={<Gallery />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/about" element={<About />} />

          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/refund-policy" element={<RefundPolicy />} />

          <Route path="/checkout" element={<Checkout />} />

          <Route
            path="/orders"
            element={
              <ProtectedRoute>
                <MyOrders />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin/orders"
            element={
              <AdminRoute>
                <AdminOrders />
              </AdminRoute>
            }
          />

          <Route
            path="/admin/products"
            element={
              <AdminRoute>
                <AdminProducts />
              </AdminRoute>
            }
          />

          <Route
            path="/admin/categories"
            element={
              <AdminRoute>
                <AdminCategories />
              </AdminRoute>
            }
          />

          <Route
            path="/admin/reports"
            element={
              <AdminRoute>
                <AdminReports />
              </AdminRoute>
            }
          />

          <Route
            path="/admin/coupons"
            element={
              <AdminRoute>
                <AdminCoupons />
              </AdminRoute>
            }
          />

          <Route path="/admin/scanner" element={<AdminScanner />} />

          <Route path="/order-success/:orderId" element={<OrderSuccess />} />
          <Route path="/track-order" element={<TrackOrder />} />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  )
}

export default function App() {
  useEffect(() => {
    console.log("Firebase Auth Connected", auth)
  }, [])

  return (
    <LanguageProvider>
      <CartProvider>
        <Router>
          <RouteTopLoader />
          <PWAInstallPrompt />
          <PWAUpdatePrompt />
          <ScrollToTop />
          <Layout>
            <AnimatedRoutes />
          </Layout>
        </Router>
      </CartProvider>
    </LanguageProvider>
  )
}