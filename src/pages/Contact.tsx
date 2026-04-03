import { useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { Phone, Mail, MapPin, Clock, Send, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

interface ContactFormData {
  name: string;
  email: string;
  message: string;
}

export default function Contact() {
  const { t } = useLanguage()
  const [formData, setFormData] = useState<ContactFormData>({
    name: "",
    email: "",
    message: "",
  });

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name || !formData.email || !formData.message) {
      toast.error("Please fill in all fields");
      return;
    }

    setIsSubmitting(true);

    try {
      // Get the Supabase URL from environment
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      
      if (!supabaseUrl) {
        console.error("VITE_SUPABASE_URL not configured");
        toast.error("Configuration error. Please contact admin.");
        setIsSubmitting(false);
        return;
      }

      const functionUrl = `${supabaseUrl}/functions/v1/send-contact-message`;
      console.log("Calling function:", functionUrl);

      const response = await fetch(functionUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          message: formData.message,
        }),
      });

      const result = await response.json();
      console.log("Response status:", response.status, "Result:", result);

      if (!response.ok) {
        toast.error(result.error || "Failed to send message. Please try again.");
        setIsSubmitting(false);
        return;
      }

      toast.success("Message sent successfully! We'll get back to you soon.");
      setFormData({ name: "", email: "", message: "" });
    } catch (error) {
      console.error("Error sending contact message:", error);
      toast.error("Failed to send message. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="py-14 text-center bg-primary text-primary-foreground">
        <h1 className="text-3xl md:text-4xl font-bold">Contact Us</h1>
        <p className="mt-2 text-lg">
          Sri Veera Venkateswara Fancy & General Stores
        </p>
      </section>

      {/* Main Section */}
      <section className="py-12 container mx-auto px-4 grid grid-cols-1 lg:grid-cols-2 gap-8">

        {/* Contact Form */}
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle>Send us a Message</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">

              <div>
                <Label htmlFor="name">Your Name</Label>
                <Input
                  id="name"
                  name="name"
                  placeholder="Enter your name"
                  value={formData.name}
                  onChange={handleChange}
                />
              </div>

              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="Enter your email"
                  value={formData.email}
                  onChange={handleChange}
                />
              </div>

              <div>
                <Label htmlFor="message">Message</Label>
                <Textarea
                  id="message"
                  name="message"
                  rows={5}
                  placeholder="Write your message..."
                  value={formData.message}
                  onChange={handleChange}
                />
              </div>

              <Button className="w-full gap-2" disabled={isSubmitting}>
                <Send size={16} />
                {isSubmitting ? "Sending..." : "Send Message"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Contact Info */}
        <div className="space-y-6">

          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle>Contact Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">

              <div className="flex gap-3">
                <Phone />
                <a href="tel:+919949854891" className="underline">
                  +91 99498 54891
                </a>
              </div>

              <div className="flex gap-3">
                <MessageCircle className="text-green-500" />
                <a
                  href="https://wa.me/919542071259"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-green-600"
                >
                  Chat on WhatsApp
                </a>
              </div>

              <div className="flex gap-3">
                <Mail />
                <a href="mailto:svvfancystores@gmail.com" className="underline">
                  svvfancystores@gmail.com
                </a>
              </div>

              <div className="flex gap-3">
                <MapPin />
                <p>
                  Main Road, Gollavilli,<br />
                  Opposite Shivalayam
                </p>
              </div>

              <div className="flex gap-3">
                <Clock />
                <p>Daily: 8:30 AM – 10:00 PM</p>
              </div>

            </CardContent>
          </Card>

          {/* Map */}
          <Card className="shadow-lg overflow-hidden">
            <CardHeader>
              <CardTitle>Find Us</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <iframe
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3824.368600461176!2d82.08631127519203!3d16.557943884194632!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3a37fb7f1b94142d%3A0x5d24845fa4662bb7!2sSri%20Veera%20Venkateswara%20Fancy%20and%20General%20Stores!5e0!3m2!1sen!2sin!4v1710000000000"
                width="100%"
                height="300"
                style={{ border: 0 }}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                title="Store Location"
              ></iframe>
            </CardContent>
          </Card>

        </div>
      </section>
    </div>
  );
}
