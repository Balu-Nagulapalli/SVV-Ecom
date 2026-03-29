/**
 * Example: How to Integrate PWA Components into Your App
 * 
 * Copy this pattern into your src/App.tsx or relevant layout component
 */

import { PWAInstallPrompt } from '@/components/PWAInstallPrompt'
import { PWAUpdatePrompt } from '@/components/PWAUpdatePrompt'

// Your existing imports
// import Layout from '@/components/layout/Layout'
// import { useLanguage } from '@/contexts/LanguageContext'
// ... etc

export default function App() {
  // Your existing app logic
  // const { i18n } = useLanguage()
  // ... etc

  return (
    <>
      {/* PWA Components - Add these to show install & update prompts */}
      <PWAInstallPrompt />
      <PWAUpdatePrompt />

      {/* Your existing app structure */}
      {/* <Layout>
        <Routes>
          <Route path="/" element={<Home />} />
          ... more routes
        </Routes>
      </Layout> */}
    </>
  )
}

/**
 * Alternative: Use PWA Hook for Custom Install Button
 * 
 * If you want custom styling/logic for the install prompt:
 */

import { usePWAInstall } from '@/hooks/usePWAInstall'

export function CustomInstallButton() {
  const { isInstallable, isInstalled, promptInstall } = usePWAInstall()

  if (!isInstallable || isInstalled) return null

  return (
    <button
      onClick={promptInstall}
      className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
    >
      📱 Install App
    </button>
  )
}

/**
 * Alternative: Add to Header/Navbar
 * 
 * Example integration in your Header component:
 */

// In src/components/layout/Header.tsx

import { CustomInstallButton } from '@/components/CustomInstallButton'

export function Header() {
  return (
    <header className="bg-white shadow">
      <div className="container flex justify-between items-center p-4">
        <h1>SVV Fancy Stores</h1>
        <nav className="flex gap-4 items-center">
          <a href="/">Home</a>
          <a href="/shop">Shop</a>
          <CustomInstallButton />  {/* PWA Install button in header */}
        </nav>
      </div>
    </header>
  )
}
