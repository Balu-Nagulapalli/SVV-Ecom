# PWA Setup Documentation

## Overview

This project is configured as a **Progressive Web App (PWA)**, allowing users to:
- Install the app on their home screen (mobile & desktop)
- Use the app offline with cached assets
- Receive automatic updates in the background
- Enjoy app-like experience with standalone display mode

## Features

### ✅ Install Prompt
Users can install the app from the browser's install button or custom install prompt component.

**Usage in your App component:**
```tsx
import { PWAInstallPrompt } from '@/components/PWAInstallPrompt'

export default function App() {
  return (
    <>
      <PWAInstallPrompt />
      {/* Rest of your app */}
    </>
  )
}
```

### ✅ Update Notifications
Automatically notifies users when a new version is available.

**Usage in your App component:**
```tsx
import { PWAUpdatePrompt } from '@/components/PWAUpdatePrompt'

export default function App() {
  return (
    <>
      <PWAUpdatePrompt />
      {/* Rest of your app */}
    </>
  )
}
```

### ✅ Manual Installation Hook
For custom install button UI:

```tsx
import { usePWAInstall } from '@/hooks/usePWAInstall'

export function CustomInstallButton() {
  const { isInstallable, promptInstall } = usePWAInstall()

  if (!isInstallable) return null

  return (
    <button onClick={promptInstall}>
      Install App
    </button>
  )
}
```

## File Structure

```
project/
├── public/
│   ├── manifest.json          # PWA metadata & icons
│   └── sw.js                  # Service worker (auto-generated)
├── src/
│   ├── components/
│   │   ├── PWAInstallPrompt.tsx    # Installation UI
│   │   └── PWAUpdatePrompt.tsx     # Update notification UI
│   ├── hooks/
│   │   └── usePWAInstall.ts        # Installation hook
│   ├── types/
│   │   └── pwa.d.ts               # PWA type definitions
│   └── main.tsx               # Service worker registration
├── vite.config.ts             # PWA plugin configuration
└── index.html                 # PWA meta tags & manifest link
```

## Configuration

### manifest.json
Located in `public/manifest.json`, defines:
- App name, icon, theme colors
- App shortcuts (deep links)
- App categories & screenshots

**Edit for your store:**
- Update `name` and `short_name`
- Update `description` with your store info
- Update `start_url` if needed
- Replace `theme_color` and `background_color`

### Service Worker (sw.js)
Handles offline functionality with:
- **Install**: Caches essential assets
- **Fetch**: Network-first strategy with cache fallback
- **API calls**: Always network (Supabase calls not cached)

### vite.config.ts
PWA plugin settings:
- `registerType: 'autoUpdate'` - Auto-update service workers
- `workbox` - Advanced caching strategies:
  - Static assets: Cache for 30 days
  - Images: Cache for 30 days
  - API calls: Cache for 5 minutes

## Cache Strategies

The app uses different cache strategies for different resources:

| Resource Type | Strategy | Cache Duration |
|---|---|---|
| JS, CSS, HTML | Cache First | 30 days |
| Images | Cache First | 30 days |
| API (`/rest/v1/`) | Network First | 5 minutes |
| Supabase Functions | Network First | No cache |

## Browser Support

PWA features are supported on:
- ✅ Chrome/Edge (all versions)
- ✅ Firefox (55+)
- ✅ Safari (11.1+, limited offline)
- ✅ Samsung Internet (5+)

## Testing Locally

### Development Mode
```bash
npm run dev
# PWA features disabled in dev for faster rebuilds
```

### Production Build
```bash
npm run build
npm run preview
# Visit http://localhost:5000
# App is installable in production build
```

### Install the App (Desktop)
1. Build the app: `npm run build`
2. Preview: `npm run preview`
3. Look for **install button** in address bar
4. Click and install as app
5. Open from applications menu

### Install the App (Mobile)
1. Open app in mobile browser (Chrome/Edge)
2. Tap **⋮ menu** → **Install app** (or address bar)
3. Confirm installation
4. App appears on home screen

### Offline Testing
1. Build and preview the app
2. Open DevTools (F12)
3. Go to **Application** tab
4. Check **Offline** checkbox
5. Navigate through the app - should work offline

### Clear Cache
**In DevTools (Application tab):**
- Left sidebar → **Cache Storage**
- Right-click cache → **Delete**
- Refresh page

## Customization

### Change Theme Colors
Edit `public/manifest.json`:
```json
{
  "theme_color": "#000000",      // Status bar color
  "background_color": "#ffffff"   // Splash screen
}
```

### Update Icons
Replace assets in `public/`:
- `favicon.svg` (primary icon)
- `favicon.ico` (fallback)

Update icon paths in `public/manifest.json` and `index.html`.

### Adjust Cache Duration
Edit `vite.config.ts` → `workbox.runtimeCaching`:
```ts
expiration: {
  maxEntries: 60,
  maxAgeSeconds: 60 * 60 * 24 * 30  // 30 days in seconds
}
```

### Add Custom Caching Rules
In `vite.config.ts`:
```ts
{
  urlPattern: /^https:\/\/api\.example\.com\//,
  handler: 'StaleWhileRevalidate',
  options: {
    cacheName: 'custom-cache',
    expiration: { maxAgeSeconds: 60 * 60 * 24 }
  }
}
```

## Monitoring

### Check Service Worker Status
```javascript
// In browser console
navigator.serviceWorker.getRegistrations()
  .then(registrations => console.log(registrations))
```

### View Caches
DevTools → Application → Cache Storage → Select cache name

### Check Network Activity
DevTools → Network tab → Filter by "XHR", "CSS", etc.

## Common Issues

### App Won't Install
- ✅ Must be HTTPS (localhost works for dev)
- ✅ Valid manifest.json
- ✅ Valid icon (SVG or PNG)
- ✅ Service worker must respond successfully

### Offline Pages Show 503
- Service worker is working correctly
- Page wasn't cached before going offline
- Add more pages to cache in `sw.js`

### Updates Not Applying
- Clear browser cache (Ctrl+Shift+Delete)
- Check DevTools → Application → Clear storage
- Delete old cache versions
- Hard refresh (Ctrl+Shift+R)

### Supabase Calls Failing Offline
- ✅ Expected behavior - API calls can't work offline
- Implement offline-first logic in your components
- Sync data when online again

## Best Practices

1. **Always upgrade gracefully** - Notify users about major updates
2. **Cache strategically** - Don't cache sensitive/frequently changing data
3. **Test on real devices** - PWA behavior differs across browsers
4. **Monitor cache size** - Remove old cache entries periodically
5. **Handle offline states** - Show feedback when offline
6. **Use meaningful icons** - Helps users recognize your app
7. **Keep manifest updated** - Ensure shortcuts and info are accurate

## Deployment

### Vercel
PWA works out-of-the-box on Vercel with HTTPS support.

### Other Platforms
Ensure:
- HTTPS enabled (required for PWA)
- Custom headers configured (Service-Worker-Allowed)
- Manifest.json served with correct MIME type
- Static files cached appropriately

## Resources

- [MDN: Progressive Web Apps](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps)
- [Web.dev: PWA Checklist](https://web.dev/pwa-checklist/)
- [Workbox Documentation](https://developers.google.com/web/tools/workbox)
- [vite-plugin-pwa](https://vite-plugin-pwa.netlify.app/)

## Support

For issues or questions about PWA implementation:
1. Check browser console for errors
2. Review DevTools → Application tab
3. Check service worker registration status
4. Test in production build (`npm run build && npm run preview`)
