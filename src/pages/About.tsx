import { useLanguage } from '@/contexts/LanguageContext';
import { Card, CardContent } from '@/components/ui/card';
import { Users, Award, Heart, Target } from 'lucide-react';

const values = [
  {
    icon: Award,
    title: 'Quality First',
    description: 'We never compromise on the quality of our products. Every item in our store is carefully selected.',
  },
  {
    icon: Users,
    title: 'Customer Focused',
    description: 'Our customers are our family. We go the extra mile to ensure your satisfaction.',
  },
  {
    icon: Heart,
    title: 'Trust & Integrity',
    description: 'We believe in honest dealings and transparent pricing. No hidden costs, ever.',
  },
  {
    icon: Target,
    title: 'Convenience',
    description: 'Everything you need under one roof. Save time and effort by shopping with us.',
  },
];

export default function About() {
  const { t } = useLanguage()
  
  return (
    <div>
      {/* Hero Section */}
      <section className="hero-gradient text-primary-foreground py-16 md:py-24">
        <div className="container-custom">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold mb-6 animate-fade-in">
              About Us
            </h1>
            <p className="text-lg md:text-xl text-primary-foreground/90 animate-fade-in">
              Serving our community with quality products since years
            </p>
          </div>
        </div>
      </section>

      {/* Story Section */}
      <section className="section-padding bg-background">
        <div className="container-custom">
          <div className="max-w-4xl mx-auto">
            <Card className="border-0 shadow-lg">
              <CardContent className="p-8 md:p-12">
                <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-6 text-center">
                  Our Story
                </h2>
                <div className="prose prose-lg max-w-none text-muted-foreground space-y-4">
                  <p>
                    <strong className="text-foreground">Sri Veera Venkateswara Fancy and General Stores</strong> has been a trusted name in our community for providing quality products at affordable prices. What started as a small shop has grown into a comprehensive store serving hundreds of happy customers every day.
                  </p>
                  <p>
                    We understand that our customers have diverse needs, which is why we offer a wide range of products including <strong className="text-foreground">Fancy items, Stationery, Electrical goods, Hardware, Paints, Plumbing materials, and footwear</strong>. Our goal is to be your one-stop shop for all household and business needs.
                  </p>
                  <p>
                    Our dedicated team is always ready to assist you in finding the right products. We take pride in our customer service and ensure that every visitor leaves our store satisfied.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Values Section */}
      <section className="section-padding bg-secondary">
        <div className="container-custom">
          <div className="text-center mb-12">
            <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4">
              Our Values
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              The principles that guide everything we do
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {values.map((value) => (
              <Card key={value.title} className="card-hover border-0 shadow-md">
                <CardContent className="p-6 text-center">
                  <div className="w-14 h-14 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                    <value.icon className="h-7 w-7 text-primary" />
                  </div>
                  <h3 className="font-semibold text-foreground mb-2 text-lg">{value.title}</h3>
                  <p className="text-sm text-muted-foreground">{value.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Mission Section */}
      <section className="section-padding bg-background">
        <div className="container-custom">
          <div className="max-w-4xl mx-auto text-center">
            <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-6">
              Our Mission
            </h2>
            <p className="text-lg text-muted-foreground leading-relaxed">
              To provide our community with high-quality products at competitive prices, delivered with exceptional customer service. We strive to be the preferred shopping destination by offering convenience, variety, and value in every visit.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
