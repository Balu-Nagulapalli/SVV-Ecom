import { createContext, useContext, useState, useEffect, ReactNode } from "react"

type Language = "en" | "te"

type LanguageContextType = {
  language: Language
  setLanguage: (lang: Language) => void
  t: (key: string) => string
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined)

// Translation data
const translations: Record<Language, Record<string, string>> = {
  en: {
    // Header
    "nav.home": "Home",
    "nav.products": "Products",
    "nav.track_order": "Track Order",
    "nav.gallery": "Gallery",
    "nav.contact": "Contact",
    "nav.about": "About Us",

    // Home page
    "home.welcome": "Sri Veera Venkateswara Fancy and General Stores",
    "home.subtitle": "Your One-Stop Shop for Fancy Items, Stationery, Electrical, Plumbing & Footwear",
    "home.view_all": "View All Products",
    "home.featured": "Featured Categories",
    "home.daily_items": "We provide all daily use items in one store",
    "home.why_choose": "Why Choose Us?",
    "home.best_service": "Best service and best products for customers",
    "home.wide_selection": "Wide Selection",
    "home.wide_desc": "Fancy items, Stationery, Electrical, Plumbing and Footwear in one place",
    "home.quality": "Quality Products",
    "home.quality_desc": "We provide good quality products at affordable prices",
    "home.delivery": "Home Delivery",
    "home.delivery_desc": "Delivery available for bulk and local orders",
    "home.support": "Customer Support",
    "home.support_desc": "Available via WhatsApp and Direct Call",
    "home.visit_store": "Visit Our Store Today!",
    "home.visit_desc": "We welcome you to visit our store and explore a wide range of Fancy, Stationery, Electrical, Plumbing and Footwear items.",
    "home.retry": "Retry",
    "home.whatsapp_order": "Order on WhatsApp",
    "home.no_products": "No products available",

    // Products
    "products.title": "All Products",
    "products.search": "Search products...",
    "products.filter": "Filter by Category",
    "products.add_cart": "Add to Cart",
    "products.no_results": "No products found",

    // Cart
    "cart.title": "Shopping Cart",
    "cart.empty": "Your cart is empty",
    "cart.continue": "Continue Shopping",
    "cart.checkout": "Proceed to Checkout",

    // Checkout
    "checkout.title": "Checkout",
    "checkout.payment": "Payment Method",
    "checkout.place": "Place Order",
    "checkout.promo_code": "Promo Code",
    "checkout.apply_coupon": "Apply",
    "checkout.remove_coupon": "Remove",
    "checkout.coupon_applied": "Coupon applied!",
    "checkout.coupon_invalid": "Invalid coupon code",
    "checkout.coupon_expired": "Coupon has expired",
    "checkout.min_order_required": "Minimum order value required",

    // Common
    "common.logout": "Logout",
    "common.profile": "Profile",
    "common.orders": "My Orders",
    "common.admin_orders": "Admin Orders",
    "common.admin_products": "Admin Products",
    "common.admin_categories": "Admin Categories",
    "common.admin_coupons": "Coupons",
    "common.reports": "Reports",
    "common.loading": "Loading...",
    "common.error": "Error",
    "common.success": "Success",
    "common.cancel": "Cancel",
    "common.save": "Save",
    "common.delete": "Delete",
    "common.edit": "Edit",
    "common.close": "Close",
    "common.search": "Search",
    "common.gallery": "Gallery",
    "common.contact": "Contact Us",
    "common.about": "About Us",
    
    // Admin Products
    "admin_products.title": "Admin Products",
    "admin_products.add": "Add Product",
    "admin_products.refresh": "Refresh",
    "admin_products.search_label": "Search (Name / Category)",
    "admin_products.search_placeholder": "ex: Saree, Jewellery",
    "admin_products.page": "Page",
    "admin_products.prev": "Prev",
    "admin_products.next": "Next",
    "admin_products.edit": "Edit Product",
    "admin_products.create": "Create Product",
    "admin_products.name": "Name",
    "admin_products.category": "Category",
    "admin_products.select_category": "Select category",
    "admin_products.price": "Price",
    "admin_products.mrp": "MRP",
    "admin_products.stock": "Stock",
    "admin_products.description": "Description",
    "admin_products.sizes": "Sizes (comma separated)",
    "admin_products.image_url": "Image URL (manual)",
    "admin_products.images": "Extra Images (comma separated)",
    "admin_products.save": "Save Product",
    "admin_products.error": "Error:",
    "admin_products.no_products": "No products found",
    "admin_products.uploading": "Uploading...",
    "admin_products.saving": "Saving...",
    "admin_products.update": "Update",
    "admin_products.clear": "Clear",
    "admin_products.crop": "Crop",
    "admin_products.remove": "Remove",
    "admin_products.crop_title": "Crop Image - Drag to Select",
    "admin_products.crop_tip": "Drag on the image to select crop area. Grid shows thirds for composition guidance.",
    "admin_products.crop_reset": "↺ Reset",
    "admin_products.crop_confirm": "Confirm Crop",
    "admin_products.click_crop": "Click to crop",
    "admin_products.upload_extra": "Upload Extra Images (multiple files)",
    "admin_products.image_url_label": "Main Image URL (optional)",
    "admin_products.image_url_hint": "If you select a file above, upload will be used and this will be ignored.",
    "admin_products.extra_urls": "Extra Image URLs (comma separated)",
    "admin_products.extra_urls_hint": "If you upload extra files above, those URLs will be saved too.",
    "admin_products.description_label": "Description",
    "admin_products.clear_all": "Clear All",
    "admin_products.edit_product": "Edit Product",
    "admin_products.create_product": "Create Product",
    "admin_products.update_btn": "Update",
    "admin_products.create_btn": "Create",
    "admin_products.delete_btn": "Delete",
    
    // Auth page
    "auth.brand_title": "Sri Veera Venkateswara",
    "auth.access_title": "Customer Access",
    "auth.experience": "A simpler sign in experience for every order.",
    "auth.experience_desc": "Access your profile, order history, and future updates from one clean account flow.",
    "auth.value_1": "Fast sign in with mobile PIN or email",
    "auth.value_2": "Secure checkout history and saved profile",
    "auth.value_3": "Optional email alerts for orders and delivery",
    "auth.welcome_back": "Welcome back",
    "auth.create_account": "Create your account",
    "auth.add_email": "Add email for updates",
    "auth.login_desc": "Continue with your preferred sign in method.",
    "auth.register_desc": "Set up a secure account in a few quick steps.",
    "auth.email_desc": "You can add an email now to receive order, shipping, and delivery notifications.",
    "auth.phone_label": "Phone access",
    "auth.phone_desc": "Use your 10-digit mobile number and secure PIN.",
    "auth.email_label": "Email access",
    "auth.email_desc_form": "Use your email and password for account access.",
    "auth.returning": "Returning customer",
    "auth.new": "New customer",
    "auth.phone_tab": "Phone",
    "auth.email_tab": "Email",
    "auth.mobile_number": "Mobile Number",
    "auth.set_pin": "Set 4-digit PIN",
    "auth.enter_pin": "Enter 4-digit PIN",
    "auth.confirm_pin": "Confirm 4-digit PIN",
    "auth.full_name": "Full Name",
    "auth.email_address": "Email Address",
    "auth.password": "Password",
    "auth.create_password": "Create Password",
    "auth.confirm_password": "Confirm Password",
    "auth.login_btn": "Login",
    "auth.register_btn": "Register",
    "auth.or": "OR",
    "auth.google_signin": "Sign in with Google",
    "auth.have_account": "Already have an account?",
    "auth.no_account": "Don't have an account?",
    "auth.switch_login": "Sign in here",
    "auth.switch_register": "Create one here",
    "auth.save_email_btn": "Save Email",
    "auth.skip_link": "Skip for now",
    "auth.please_wait": "Please wait...",
    
    // Auth Callback
    "callback.verification": "Account Verification",
    "callback.confirmed": "Email Confirmed",
    "callback.success_msg": "Your email has been verified successfully. Your account is now ready to use.",
    "callback.redirecting": "Redirecting you to SVV Fancy Stores...",
  },
  te: {
    // Header
    "nav.home": "హోమ్",
    "nav.products": "ఉత్పత్తులు",
    "nav.track_order": "ఆర్డర్ ట్రాక్ చేయండి",
    "nav.gallery": "గ్యాలరీ",
    "nav.contact": "సంపర్కించండి",
    "nav.about": "మమ్మల్లについて",

    // Home page
    "home.welcome": "శ్రీ వీర వెంకటేశ్వర ఫాన్సీ మరియు జనరల్ స్టోర్‌లు",
    "home.subtitle": "ఫాన్సీ వస్తువులు, స్టేషనరీ, ఎలక్ట్రికల్, ప్లంబింగ్ & పాదరక్ష కోసం మీ ఒక-స్టాప్ దుకాణం",

    "home.featured": "ఫీచర్ చేసిన వర్గాలు",
    "home.daily_items": "మేము ఒక స్టోరుకు అన్ని రోజువారీ వస్తువులను అందిస్తాము",
    "home.view_all": "అన్ని ఉత్పత్తులను చూడండి",
    "home.why_choose": "ఎందుకు ఎంచుకోండి?",
    "home.best_service": "ఉత్తమ సేవ మరియు ఉత్తమ ఉత్పత్తులు",
    "home.wide_selection": "విస్తృత ఎంపిక",
    "home.wide_desc":
      "చాలా సరుకులు, స్టేషనరీ, ఎలక్ట్రికల్, ప్లంబింగ్ మరియు చేతి ఒక స్థానంలో",
    "home.quality": "నాణ్యమైన ఉత్పత్తులు",
    "home.quality_desc": "మేము సాశ్రయ ధామ ధరలకు మంచి నాణ్యమైన ఉత్పత్తులను అందిస్తాము",
    "home.delivery": "హోమ్ డెలివరీ",
    "home.delivery_desc": "బల్క్ మరియు స్థానిక ఆర్డర్ల కోసం డెలివరీ అందుబాటులో ఉంది",
    "home.support": "కస్టమర్ సపోర్ట్",
    "home.support_desc": "WhatsApp మరియు డైరెక్ట్ కాల్ ద్వారా అందుబాటులో ఉంది",
    "home.visit_store": "ఈ రోజు మా దుకాణాన్ని సందర్శించండి!",
    "home.visit_desc": "మీ దుకాణాన్ని సందర్శించమని మేము మీకు స్వాగతం చెప్పుతున్నాము మరియు చాలా సరుకులు, స్టేషనరీ, ఎలక్ట్రికల్, ప్లంబింగ్ మరియు చేతిలో విస్తారమైన శ్రేణిని అన్వేషించండి.",
    "home.retry": "మళ్లీ ప్రయత్నించండి",
    "home.whatsapp_order": "WhatsApp లో ఆర్డర్ చేయండి",

    "home.no_products": "ఉత్పత్తులు అందుబాటులో లేవు",

    // Products
    "products.title": "అన్ని ఉత్పత్తులు",
    "products.search": "ఉత్పత్తులను వెతకండి...",
    "products.filter": "వర్గం ద్వారా ఫిల్టర్",
    "products.add_cart": "కార్టుకు జోడించండి",
    "products.no_results": "ఉత్పత్తులు కనుగొనబడలేదు",

    // Cart
    "cart.title": "షాపింగ్ కార్ట్",
    "cart.empty": "మీ కార్ట్ ఖాళీగా ఉంది",
    "cart.continue": "కొనుగోలు కొనసాగించండి",
    "cart.checkout": "చెక్‌అవుట్‌కు సాగండి",

    // Checkout
    "checkout.title": "చెక్‌అవుట్",
    "checkout.payment": "చెల్లింపు పద్ధతి",
    "checkout.place": "ఆర్డర్ ఉంచండి",
    "checkout.promo_code": "ప్రమోషనల్ కోడ్",
    "checkout.apply_coupon": "దరఖాస్తు చేయండి",
    "checkout.remove_coupon": "తీసివేయండి",
    "checkout.coupon_applied": "కూపన్ వర్తించబడింది!",
    "checkout.coupon_invalid": "చెల్లని కూపన్ కోడ్",
    "checkout.coupon_expired": "కూపన్ గడువు ముగియింది",
    "checkout.min_order_required": "కనీస ఆర్డర్ విలువ అవసరం",

    // Common
    "common.logout": "లాగ్ అవుట్",
    "common.profile": "ప్రొఫైల్",
    "common.orders": "నా ఆర్డర్‌లు",
    "common.admin_orders": "అడ్మిన్ ఆర్డర్‌లు",
    "common.admin_products": "అడ్మిన్ ఉత్పత్తులు",
    "common.admin_categories": "అడ్మిన్ వర్గాలు",
    "common.admin_coupons": "కూపన్‌లు",
    "common.reports": "నివేదికలు",
    "common.loading": "లోడ్ చేస్తున్నారు...",
    "common.error": "లోపం",
    "common.success": "విజయం",
    "common.cancel": "రద్దు చేయండి",
    "common.save": "సేవ్ చేయండి",
    "common.delete": "తొలిగించండి",
    "common.edit": "సవరించండి",
    "common.close": "మూసివేయండి",
    "common.search": "వెతకండి",
    "common.gallery": "గ్యాలరీ",
    "common.contact": "మమ్మల్ని సంపర్కించండి",
    "common.about": "మమ్మల్ల గురించి",
    
    // Admin Products
    "admin_products.title": "అడ్మిన్ ఉత్పత్తులు",
    "admin_products.add": "ఉత్పత్తిని జోడించండి",
    "admin_products.refresh": "రిఫ్రెష్",
    "admin_products.search_label": "వెతకండి (పేరు / వర్గం)",
    "admin_products.search_placeholder": "ఉదా: సేరీ, జువెలరీ",
    "admin_products.page": "పేజీ",
    "admin_products.prev": "మునుపటి",
    "admin_products.next": "తరువాత",
    "admin_products.edit": "ఉత్పత్తిని సవరించండి",
    "admin_products.create": "ఉత్పత్తిని సృష్టించండి",
    "admin_products.name": "పేరు",
    "admin_products.category": "వర్గం",
    "admin_products.select_category": "వర్గాన్ని ఎంచుకోండి",
    "admin_products.price": "ధర",
    "admin_products.mrp": "MRP",
    "admin_products.stock": "స్టాక్",
    "admin_products.description": "వివరణ",
    "admin_products.sizes": "సైజులు (కామా ద్వారా విభజించబడింది)",
    "admin_products.image_url": "ఇమేజ్ URL (మానవ)",
    "admin_products.images": "అదనపు చిత్రాలు (కామా ద్వారా విభజించబడింది)",
    "admin_products.save": "ఉత్పత్తిని సేవ్ చేయండి",
    "admin_products.error": "లోపం:",
    "admin_products.no_products": "ఉత్పత్తులు కనుగొనబడలేదు",
    "admin_products.uploading": "అప్‌లోడ్ చేస్తున్నారు...",
    "admin_products.saving": "సేవ్ చేస్తున్నారు...",
    "admin_products.update": "నవీకరణ",
    "admin_products.clear": "క్లియర్",
    "admin_products.crop": "కట్టు",
    "admin_products.remove": "తీసివేయండి",
    "admin_products.crop_title": "చిత్రాన్ని కత్తిరించండి - ఎంచుకోవడానికి లాగండి",
    "admin_products.crop_tip": "చిత్రాన్ని లాగండి కత్తిరించిన ప్రాంతాన్ని ఎంచుకోండి. గ్రిడ్ కూర్పు మార్గదర్శకత్వం కోసం మూడింటను చూపుతుంది.",
    "admin_products.crop_reset": "↺ రీసెట్",
    "admin_products.crop_confirm": "కట్టిని నిర్ధారించండి",
    "admin_products.click_crop": "కట్టు చేయడానికి క్లిక్ చేయండి",
    "admin_products.upload_extra": "అందుబాటులో చిత్రాలను అప్‌లోడ్ చేయండి (బహుళ ఫైల్‌లు)",
    "admin_products.image_url_label": "ప్రధాన చిత్ర URL (ఐచ్ఛికమైన)",
    "admin_products.image_url_hint": "మీరు పైన ఒక ఫైల్ ఎంచుకుంటే, అప్‌లోడ్ ఉపయోగించబడుతుంది మరియు ఇది విస్మరించబడుతుంది.",
    "admin_products.extra_urls": "అదనపు చిత్ర URLs (కామా వేరుచేసిన)",
    "admin_products.extra_urls_hint": "మీరు పైన అదనపు ఫైల్‌లను అప్‌లోడ్ చేస్తే, ఆ URLs కూడా సేవ్ చేయబడుతాయి.",
    "admin_products.description_label": "వివరణ",
    "admin_products.clear_all": "అన్నీ క్లియర్ చేయండి",
    "admin_products.edit_product": "ఉత్పత్తిని సవరించండి",
    "admin_products.create_product": "ఉత్పత్తిని సృష్టించండి",
    "admin_products.update_btn": "నవీకరణ",
    "admin_products.create_btn": "సృష్టించండి",
    "admin_products.delete_btn": "తొలిగించండి",
    
    // Auth page
    "auth.brand_title": "శ్రీ వీర వెంకటేశ్వర",
    "auth.access_title": "కస్టమర్ ఆక్సెస్",
    "auth.experience": "ప్రతి ఆర్డర్ కోసం సరళ సైన్ ఇన్ అనుభవం.",
    "auth.experience_desc": "ఒక క్లీన్ ఖాతా ప్రవాహం నుండి మీ ప్రొఫైల్, ఆర్డర్ చరిత్ర మరియు భవిష్యత్ నవీకరణలను యాక్సెస్ చేయండి.",
    "auth.value_1": "మొబైల్ PIN లేదా ఇమెయిల్ ద్వారా వేగవంతమైన సైన్ ఇన్",
    "auth.value_2": "సురక్షిత చెక్‌అవుట్ చరిత్ర మరియు సేవ్ చేసిన ప్రొఫైల్",
    "auth.value_3": "ఆర్డర్‌లు మరియు డెలివరీ కోసం ఐచ్ఛిక ఇమెయిల్ అలర్టుകు",
    "auth.welcome_back": "తిరిగి స్వాగతం",
    "auth.create_account": "మీ ఖాతాను సృష్టించండి",
    "auth.add_email": "నవీకరణల కోసం ఇమెయిల్ జోడించండి",
    "auth.login_desc": "మీ ఇష్టపడిన సైన్ ఇన్ పద్ధతితో కొనసాగండి.",
    "auth.register_desc": "కొన్ని శీఘ్ర దశలలో సురక్షిత ఖాతాను సెటআప్ చేయండి.",
    "auth.email_desc": "ఆర్డర్, షిప్పింగ్ మరియు డెలివరీ నోటిఫికేషన్‌లను స్వీకరించడానికి మీరు ఇప్పుడు ఇమెయిల్ జోడించవచ్చు.",
    "auth.phone_label": "ఫోన్ ఆక్సెస్",
    "auth.phone_desc": "మీ 10-అంకెల మొబైల్ నంబర్ మరియు సురక్షిత PIN ఉపయోగించండి.",
    "auth.email_label": "ఇమెయిల్ ఆక్సెస్",
    "auth.email_desc_form": "ఖాతా ఆక్సెస్ కోసం మీ ఇమెయిల్ మరియు పాస్‌వర్డ్ ఉపయోగించండి.",
    "auth.returning": "తిరిగి వెళ్లే కస్టమర్",
    "auth.new": "నవీన కస్టమర్",
    "auth.phone_tab": "ఫోన్",
    "auth.email_tab": "ఇమెయిల్",
    "auth.mobile_number": "మొబైల్ నంబర్",
    "auth.set_pin": "4-అంకెల PIN సెట్ చేయండి",
    "auth.enter_pin": "4-అంకెల PIN నమోదు చేయండి",
    "auth.confirm_pin": "4-అంకెల PIN నిర్ధారించండి",
    "auth.full_name": "పూర్తి పేరు",
    "auth.email_address": "ఇమెయిల్ చిరునామా",
    "auth.password": "పాస్‌వర్డ్",
    "auth.create_password": "పాస్‌వర్డ్ సృష్టించండి",
    "auth.confirm_password": "పాస్‌వర్డ్ నిర్ధారించండి",
    "auth.login_btn": "లాగిన్",
    "auth.register_btn": "నిఘంటువు",
    "auth.or": "లేదా",
    "auth.google_signin": "Google తో సైన్ ఇన్ చేయండి",
    "auth.have_account": "ఇప్పటికే ఖాతా ఉందా?",
    "auth.no_account": "ఖాతా లేనిది?",
    "auth.switch_login": "ఇక్కడ సైన్ ఇన్ చేయండి",
    "auth.switch_register": "ఇక్కడ ఒకటి సృష్టించండి",
    "auth.save_email_btn": "ఇమెయిల్ సేవ్ చేయండి",
    "auth.skip_link": "ఇప్పుడు స్కిప్ చేయండి",
    "auth.please_wait": "దయచేసి వేచి ఉండండి...",
    
    // Auth Callback
    "callback.verification": "ఖాతా ధృవీకరణ",
    "callback.confirmed": "ఇమెయిల్ నిర్ధారించబడింది",
    "callback.success_msg": "మీ ఇమెయిల్ విజయవంతంగా ధృవీకరించబడింది. మీ ఖాతా ఇప్పుడు ఉపయోగానికి సిద్ధం.",
    "callback.redirecting": "SVV ఫ్యాన్సీ స్టోర్‌లకు మిమ్మల్ని రీడిరెక్ట్ చేస్తున్నారు...",
  },
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    // Get from localStorage or default to English
    const saved = localStorage.getItem("language")
    return (saved as Language) || "en"
  })

  // Save to localStorage when language changes
  useEffect(() => {
    localStorage.setItem("language", language)
  }, [language])

  const setLanguage = (lang: Language) => {
    setLanguageState(lang)
  }

  const t = (key: string): string => {
    return translations[language][key] || key
  }

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) {
    throw new Error("useLanguage must be used within LanguageProvider")
  }
  return context
}
