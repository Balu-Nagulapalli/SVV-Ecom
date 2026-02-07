import { Link } from "react-router-dom";
import { ArrowRight, ShoppingBag, Phone, Truck, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { categories } from "@/data/products";
import heroImage from "@/assets/hero-store.jpg";

const features = [
  {
    icon: ShoppingBag,
    title: "Wide Selection",
    description: "Fancy items, Stationery, Electrical, Plumbing and Footwear in one place",
  },
  {
    icon: Shield,
    title: "Quality Products",
    description: "We provide good quality products at affordable prices",
  },
  {
    icon: Truck,
    title: "Home Delivery",
    description: "Delivery available for bulk and local orders",
  },
  {
    icon: Phone,
    title: "Easy Contact",
    description: "Order easily through WhatsApp or phone call",
  },
];

export default function Home() {
  return (
    <div>
      {/* Hero Section */}
      <section className="relative min-h-[500px] md:min-h-[600px] flex items-center">
        <div className="absolute inset-0 z-0">
          <img
            src={heroImage}
            alt="Store"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 hero-gradient opacity-85" />
        </div>

        <div className="container-custom relative z-10">
          <div className="max-w-3xl mx-auto text-center text-primary-foreground">
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold mb-6">
              Sri Veera Venkateswara Fancy and General Stores
            </h1>

            <p className="text-lg md:text-xl mb-8">
              Your One-Stop Shop for Fancy Items, Stationery, Electrical, Plumbing & Footwear
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link to="/products">
                <Button size="lg" variant="secondary" className="gap-2">
                  View Products <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>

              {/* WhatsApp Order Button */}
              <a
                href="https://wa.me/919542071259?text=Hi%20I%20want%20to%20order%20from%20Sri%20Veera%20Venkateswara%20Fancy%20and%20General%20Stores"
                target="_blank"
              >
                <Button size="lg" variant="outline">
                  Order on WhatsApp
                </Button>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Categories Section */}
      <section className="section-padding bg-background">
        <div className="container-custom">
          <div className="text-center mb-12">
            <h2 className="text-2xl md:text-3xl font-bold mb-4">
              Our Product Categories
            </h2>
            <p className="text-muted-foreground">
              We provide all daily use items in one store
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
            {categories.map((category) => (
              <Link
                key={category.name}
                to={`/products?category=${encodeURIComponent(category.name)}`}
              >
                <Card className="h-full">
                  <CardContent className="p-6 text-center">
                    <div className="text-4xl mb-3">{category.icon}</div>
                    <h3 className="font-semibold">{category.name}</h3>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="section-padding bg-secondary">
        <div className="container-custom">
          <div className="text-center mb-12">
            <h2 className="text-2xl md:text-3xl font-bold mb-4">
              Why Choose Our Store?
            </h2>
            <p className="text-muted-foreground">
              Best service and best products for customers
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature) => (
              <Card key={feature.title}>
                <CardContent className="p-6 text-center">
                  <feature.icon className="h-6 w-6 mx-auto mb-3 text-primary" />
                  <h3 className="font-semibold mb-2">{feature.title}</h3>
                  <p className="text-sm text-muted-foreground">
                    {feature.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="section-padding bg-background">
        <div className="container-custom">
          <Card>
            <CardContent className="p-8 md:p-12 text-center">
              <h2 className="text-2xl md:text-3xl font-bold mb-4">
                Visit Our Store Today!
              </h2>
              <p className="mb-6">
                We welcome you to visit our store and explore a wide range of Fancy, Stationery, Electrical, Plumbing and Footwear items.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link to="/gallery">
                  <Button size="lg" variant="secondary">
                    View Gallery
                  </Button>
                </Link>
                <Link to="/contact">
                  <Button size="lg" variant="outline">
                    Contact Us
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
