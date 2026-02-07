import { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, ShoppingCart as CartIcon } from 'lucide-react';

import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

import { products, categories } from '@/data/products';
import { useCart } from '@/contexts/CartContext';

export default function Products() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState('');
  const { addToCart } = useCart();

  const selectedCategory = searchParams.get('category') || 'All';

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesCategory =
        selectedCategory === 'All' || product.category === selectedCategory;

      const matchesSearch =
        product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (product.description || '')
          .toLowerCase()
          .includes(searchQuery.toLowerCase());

      return matchesCategory && matchesSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  const handleCategoryChange = (category: string) => {
    const newParams = new URLSearchParams(searchParams);

    if (category === 'All') {
      newParams.delete('category');
    } else {
      newParams.set('category', category);
    }

    setSearchParams(newParams);
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="hero-gradient text-primary-foreground py-12 md:py-16">
        <div className="container-custom">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-3xl md:text-4xl font-bold mb-4 animate-fade-in">
              Our Products
            </h1>
            <p className="text-lg text-primary-foreground/90 animate-fade-in">
              Browse our wide selection of quality products
            </p>
          </div>
        </div>
      </section>

      {/* Filters Section */}
      <section className="py-6 bg-card border-b border-border sticky top-16 md:top-20 z-40">
        <div className="container-custom">
          {/* Search Bar */}
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search products..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 max-w-md"
            />
          </div>

          {/* Category Filters */}
          <div className="flex flex-wrap gap-2">
            <Badge
              variant={selectedCategory === 'All' ? 'default' : 'outline'}
              className="cursor-pointer hover:bg-primary/90 transition-colors"
              onClick={() => handleCategoryChange('All')}
            >
              All Products
            </Badge>

            {categories.map((category) => (
              <Badge
                key={category.name}
                variant={
                  selectedCategory === category.name ? 'default' : 'outline'
                }
                className="cursor-pointer hover:bg-primary/90 transition-colors"
                onClick={() => handleCategoryChange(category.name)}
              >
                {category.icon} {category.name}
              </Badge>
            ))}
          </div>
        </div>
      </section>

      {/* Products Grid */}
      <section className="section-padding bg-background">
        <div className="container-custom">
          {filteredProducts.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground text-lg">
                No products found matching your criteria.
              </p>
            </div>
          ) : (
            <>
              <p className="text-sm text-muted-foreground mb-6">
                Showing {filteredProducts.length} product
                {filteredProducts.length !== 1 ? 's' : ''}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {filteredProducts.map((product) => (
                  <Card
                    key={product.id}
                    className="card-hover overflow-hidden group"
                  >
                    <div className="aspect-square bg-secondary relative overflow-hidden">
                      <img
                        src={product.image}
                        alt={product.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <Badge className="absolute top-3 left-3 bg-primary/90">
                        {product.category.split(' ')[0]}
                      </Badge>
                    </div>

                    <CardContent className="p-4">
                      <h3 className="font-semibold text-foreground mb-1 line-clamp-1">
                        {product.name}
                      </h3>

                      <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                        {product.description}
                      </p>

                      <div className="flex items-center justify-between">
                        <span className="text-lg font-bold text-primary">
                          ₹{product.price}
                        </span>

                        <Button
                          size="sm"
                          onClick={() => addToCart(product)}
                          className="gap-1"
                        >
                          <CartIcon className="h-4 w-4" />
                          Add
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
