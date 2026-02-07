import { MessageCircle } from 'lucide-react';

export function WhatsAppButton() {
  const phoneNumber = '919876543210'; // Replace with actual number
  const message = encodeURIComponent('Hello! I would like to inquire about your products.');
  const whatsappUrl = `https://wa.me/${phoneNumber}?text=${message}`;

  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed bottom-6 right-6 z-50 bg-whatsapp hover:bg-whatsapp/90 text-whatsapp-foreground p-4 rounded-full shadow-lg transition-all hover:scale-110 animate-pulse-gentle"
      aria-label="Chat on WhatsApp"
    >
      <MessageCircle className="h-6 w-6" />
    </a>
  );
}
