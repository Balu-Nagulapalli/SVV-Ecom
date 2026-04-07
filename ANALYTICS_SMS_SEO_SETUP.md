# 📊 Analytics, SMS & SEO Setup Guide

This document explains how to set up and use the three new features:
1. **SMS Notifications** - Send order updates via SMS (using MSG91)
2. **Google Analytics 4** - Track website traffic and user behavior
3. **SEO Optimization** - Improve search engine ranking

---

## 1️⃣ SMS Notifications Setup

### Requirements:
- MSG91 account (you already have this configured for OTP!)
- MSG91 Auth Key
- Optional: Custom SMS Template ID

### Setup Steps:

1. **Get your MSG91 credentials:**
   - Go to [MSG91.com](https://www.msg91.com)
   - Find your **Auth Key** in Settings
   - Note your account's template IDs

2. **Add Environment Variables in Supabase:**
   - Go to: Supabase Dashboard → Settings → Edge Functions → Environment variables
   - Add these:
     ```
     MSG91_AUTH_KEY=your_auth_key_here
     MSG91_ORDER_SMS_TEMPLATE_ID=your_template_id_here
     ```

3. **Deploy the SMS Function:**
   ```bash
   supabase functions deploy send-order-sms
   ```

4. **Use SMS in your code:**
   ```typescript
   import { sendOrderSMS } from "@/lib/sms"

   // Send SMS when order is confirmed
   await sendOrderSMS({
     orderId: order.id,
     customerPhone: order.customer_phone,
     orderCode: order.order_code,
     status: "confirmed",
     amount: order.total_amount,
   })
   ```

### SMS Usage Example (in OrderSuccess.tsx):
```typescript
import { sendOrderSMS } from "@/lib/sms"

const handleSendSMS = async () => {
  const success = await sendOrderSMS({
    orderId: order.id,
    customerPhone: order.customer_phone,
    orderCode: order.order_code,
    status: "confirmed",
    amount: order.total_amount,
  })
  
  if (success) {
    toast.success("SMS sent to customer!")
  }
}
```

---

## 2️⃣ Google Analytics 4 Setup

### Requirements:
- Google Analytics 4 account (free)
- Measurement ID

### Setup Steps:

1. **Create Google Analytics 4 Property:**
   - Go to [Google Analytics](https://analytics.google.com)
   - Create a new Property
   - Set up a Web data stream
   - Copy your **Measurement ID** (format: `G-XXXXXXXXXX`)

2. **Add Measurement ID to index.html:**
   - Open `index.html`
   - Find the GA4 script (lines with `G-XXXXXXXXXX`)
   - Replace both occurrences with your actual Measurement ID
   ```html
   <script async src="https://www.googletagmanager.com/gtag/js?id=G-YOUR_ID"></script>
   <script>
     gtag('config', 'G-YOUR_ID', {
       'anonymize_ip': true,
       'allow_google_signals': false
     });
   </script>
   ```

3. **Done!** Google Analytics is now tracking:
   - ✅ Page views automatically
   - ✅ User activity
   - ✅ Events (add to cart, purchase, search)

### Track Custom Events:
```typescript
import { trackAddToCart, trackPurchase, trackSearch, trackEvent } from "@/lib/analytics"

// Track product added to cart
trackAddToCart(product.id, product.name, product.price, 1)

// Track purchase
trackPurchase(order.id, order.total_amount, items)

// Track search
trackSearch("blue shirt")

// Track custom event
trackEvent("contact_form_submitted", {
  email: "customer@example.com"
})
```

### View Analytics:
- Go to Google Analytics → Reports → Pages and Screens
- See real-time visitor count in Real-time dashboard
- Track conversions, events, user flow

---

## 3️⃣ SEO Optimization (Already Done!)

### What's Configured:

✅ **Meta Tags:**
- Title, description, keywords
- Open Graph tags (for WhatsApp/Facebook sharing)
- Twitter card tags

✅ **Structured Data:**
- LocalBusiness schema (helps in Google Maps)
- Organization schema
- Product schema

✅ **Technical SEO:**
- Favicon configured
- Sitemap (`/sitemap.xml`)
- Robots.txt (`/robots.txt`)
- Canonical URL
- Mobile-friendly viewport

### How to Optimize Further:

1. **Update Product Pages Meta Tags:**
   ```typescript
   // In ProductDetails.tsx
   useEffect(() => {
     document.title = `${product.name} - SVV Fancy Stores`
     
     // Update meta description
     const metaDescription = document.querySelector("meta[name='description']")
     if (metaDescription) {
       metaDescription.setAttribute(
         "content", 
         `Buy ${product.name} at SVV Fancy Stores in Gollavilli. Price: ₹${product.price}`
       )
     }
   }, [product])
   ```

2. **Add Image Alt Text:**
   ```typescript
   <img 
     src={product.image}
     alt={`${product.name} - High quality fancy item`}
   />
   ```

3. **Optimize Page Content:**
   - Use H1, H2 tags properly
   - Add descriptive image alt text
   - Keep paragraphs short
   - Use bullet points

4. **Submit Sitemap to Google:**
   - Go to Google Search Console
   - Add property: https://svvfancystores.app
   - Submit sitemap: https://svvfancystores.app/sitemap.xml

5. **Add Local SEO:**
   - The schema.org LocalBusiness data helps with local search
   - Make sure business info is accurate (hours, phone, address)

---

## 📱 Testing

### Test SMS:
```bash
# Use in browser console
import { sendOrderSMS } from "/src/lib/sms.ts"

sendOrderSMS({
  orderId: "test-123",
  customerPhone: "+919949854891",
  orderCode: "SVV-001",
  status: "confirmed",
  amount: 500
})
```

### Test Analytics:
- Visit http://localhost:8080
- Open DevTools → Console
- Check Google Analytics dashboard in real-time

---

## 🔧 Troubleshooting

### SMS not sending?
- Check MSG91_AUTH_KEY is set in Supabase
- Verify phone number format (+91XXXXXXXXXX)
- Check Supabase function logs

### Analytics not tracking?
- Replace `G-XXXXXXXXXX` with your actual ID
- Wait 24-48 hours for data to appear
- Check Google Analytics real-time dashboard

### SEO not improving?
- Submit sitemap to Google Search Console
- Wait 2-4 weeks for indexing
- Check Google Search Console for errors

---

## 📝 Next Steps:

1. ✅ Deploy migrations: `supabase db push`
2. ✅ Add MSG91 credentials to Supabase
3. ✅ Deploy SMS function: `supabase functions deploy send-order-sms`
4. ✅ Add GA4 Measurement ID to index.html
5. ✅ Test everything!
6. ✅ Submit sitemap to Google Search Console

Happy tracking! 📊🚀
