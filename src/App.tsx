import PrivacyPolicy from "./pages/PrivacyPolicy"
import RefundPolicy from "./pages/RefundPolicy"
import Terms from "./pages/Terms"
import ProductDetails from "@/pages/ProductDetails"
import AdminReports from "@/pages/AdminReports"
import AdminCategories from "@/pages/AdminCategories"
import AdminProducts from "@/pages/AdminProducts"
import Gallery from "@/pages/Gallery"
import Contact from "@/pages/Contact"
import About from "@/pages/About"
import { BrowserRouter as Router, Routes, Route } from "react-router-dom"

import Home from "@/pages/Home"
import Products from "@/pages/Products"
import Cart from "@/pages/Cart"
import Checkout from "@/pages/Checkout"
import MyOrders from "@/pages/MyOrders"
import OrderSuccess from "@/pages/OrderSuccess"
import Auth from "@/pages/Auth"
import AdminOrders from "@/pages/AdminOrders"
import NotFound from "@/pages/NotFound"

import { CartProvider } from "@/contexts/CartContext"
import { Layout } from "@/components/layout/Layout"

import ProtectedRoute from "@/components/ProtectedRoute"
import AdminRoute from "@/components/AdminRoute"

export default function App() {
  return (
    <CartProvider>
      <Router>
        <Layout>
          <Routes>
  <Route path="/" element={<Home />} />
  <Route path="/products" element={<Products />} />
  <Route path="/product/:id" element={<ProductDetails />} />
  <Route path="/cart" element={<Cart />} />
  <Route path="/auth" element={<Auth />} />

  <Route path="/gallery" element={<Gallery />} />
  <Route path="/contact" element={<Contact />} />
  <Route path="/about" element={<About />} />

    <Route path="/privacy-policy" element={<PrivacyPolicy />} />
    <Route path="/terms" element={<Terms />} />
    <Route path="/refund-policy" element={<RefundPolicy />} />
  <Route
    path="/checkout"
    element={
      <ProtectedRoute>
        <Checkout />
      </ProtectedRoute>
    }
  />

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
    path="/order-success/:orderId"
    element={
      <ProtectedRoute>
        <OrderSuccess />
      </ProtectedRoute>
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


  <Route path="*" element={<NotFound />} />
</Routes>

        </Layout>
      </Router>
    </CartProvider>
  )
}
