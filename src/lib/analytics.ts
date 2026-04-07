/**
 * Google Analytics 4 Tracking Utility
 * Replace 'G-XXXXXXXXXX' with your actual GA4 Measurement ID
 */

export function trackPageView(pagePath: string, pageTitle: string) {
  if (typeof gtag !== 'undefined') {
    gtag('event', 'page_view', {
      page_path: pagePath,
      page_title: pageTitle,
    });
  }
}

export function trackEvent(eventName: string, eventData?: Record<string, any>) {
  if (typeof gtag !== 'undefined') {
    gtag('event', eventName, eventData || {});
  }
}

// E-commerce tracking
export function trackAddToCart(productId: string, productName: string, price: number, quantity: number = 1) {
  trackEvent('add_to_cart', {
    currency: 'INR',
    items: [
      {
        item_id: productId,
        item_name: productName,
        price: price,
        quantity: quantity,
      },
    ],
  });
}

export function trackPurchase(orderId: string, totalValue: number, items: any[]) {
  trackEvent('purchase', {
    currency: 'INR',
    transaction_id: orderId,
    value: totalValue,
    items: items,
  });
}

export function trackSearch(searchTerm: string) {
  trackEvent('search', {
    search_term: searchTerm,
  });
}

// Declare gtag for TypeScript
declare function gtag(...args: any[]): void;
