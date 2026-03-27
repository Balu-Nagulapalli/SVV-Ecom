import { useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';

// Import gallery images
import heroStoreImg from '@/assets/hero-store.jpg';
import storeFrontImg from '@/assets/gallery/store-front.jpg';
import stationerySectionImg from '@/assets/gallery/stationery-section.jpg';
import electricalSectionImg from '@/assets/gallery/electrical-section.jpg';
import footwearSectionImg from '@/assets/gallery/footwear-section.jpg';

const galleryImages = [
  { id: 1, title: 'Store Front', category: 'Store', image: storeFrontImg },
  { id: 2, title: 'Store Interior', category: 'Store', image: heroStoreImg },
  { id: 3, title: 'Stationery Section', category: 'Products', image: stationerySectionImg },
  { id: 4, title: 'Electrical Products', category: 'Products', image: electricalSectionImg },
  { id: 5, title: 'Footwear Collection', category: 'Products', image: footwearSectionImg },
  { id: 6, title: 'Products Display', category: 'Products', image: heroStoreImg },
  { id: 7, title: 'Colorful Stationery', category: 'Products', image: stationerySectionImg },
  { id: 8, title: 'Sandals & Slippers', category: 'Products', image: footwearSectionImg },
];

export default function Gallery() {
  const { t } = useLanguage()
  const [selectedImage, setSelectedImage] = useState<typeof galleryImages[0] | null>(null);

  return (
    <div>
      {/* Hero Section */}
      <section className="hero-gradient text-primary-foreground py-12 md:py-16">
        <div className="container-custom">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-3xl md:text-4xl font-bold mb-4 animate-fade-in">
              Gallery
            </h1>
            <p className="text-lg text-primary-foreground/90 animate-fade-in">
              Take a virtual tour of our store and products
            </p>
          </div>
        </div>
      </section>

      {/* Gallery Grid */}
      <section className="section-padding bg-background">
        <div className="container-custom">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {galleryImages.map((image) => (
              <Card
                key={image.id}
                className="overflow-hidden cursor-pointer card-hover group"
                onClick={() => setSelectedImage(image)}
              >
                <div className="aspect-square bg-secondary relative overflow-hidden">
                  <img
                    src={image.image}
                    alt={image.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-foreground/70 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                    <div className="absolute bottom-4 left-4 right-4">
                      <p className="text-primary-foreground font-medium">{image.title}</p>
                      <p className="text-primary-foreground/80 text-sm">{image.category}</p>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Image Modal */}
      <Dialog open={!!selectedImage} onOpenChange={() => setSelectedImage(null)}>
        <DialogContent className="max-w-3xl p-0 overflow-hidden">
          <VisuallyHidden>
            <DialogTitle>{selectedImage?.title}</DialogTitle>
          </VisuallyHidden>
          {selectedImage && (
            <div>
              <img
                src={selectedImage.image}
                alt={selectedImage.title}
                className="w-full aspect-video object-cover"
              />
              <div className="p-4">
                <h3 className="font-semibold text-lg">{selectedImage.title}</h3>
                <p className="text-muted-foreground">{selectedImage.category}</p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
