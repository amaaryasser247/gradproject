import { memo, useDeferredValue, useMemo, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { Armchair, Search, Sparkles, Star } from "lucide-react"
import BrandLogo from "@/components/BrandLogo"
import NavbarUserMenu from "@/components/NavbarUserMenu"
import { prefetchUploadRoute } from "@/queries/prefetch"
import { useProductsQuery } from "@/queries/products"
import { useCategoriesQuery } from "@/queries/categories"
import { optimizeImage } from "@/utils/image"
import type { Product } from "@/schemas/api"

const BADGE_STYLES: Record<string, string> = {
  Popular: "bg-accent text-white",
  "Best Seller": "bg-[#5e6b5f] text-white",
  New: "bg-accent/20 text-accent",
}

interface StarRatingProps {
  rating: number
}

function StarRating({ rating }: StarRatingProps) {
  return (
    <div className="flex items-center gap-1">
      <Star size={15} className="text-accent fill-accent" aria-hidden="true" />
      <span className="text-sm font-semibold text-foreground">{rating}</span>
    </div>
  )
}

interface ProductCardProps {
  product: Product
}

const ProductCard = memo(function ProductCard({ product }: ProductCardProps) {
  const navigate = useNavigate()
  return (
    <div
      className="bg-card rounded-2xl overflow-hidden shadow-md hover:-translate-y-2 hover:shadow-xl transition-all duration-300 group"
      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 340px" }}
    >
      <div
        className="relative overflow-hidden h-52 cursor-pointer"
        onClick={() => navigate("/vendor/product-preview", { state: product })}
      >
        <img
          src={optimizeImage(product.storeImage, 400)}
          alt={product.name}
          width={400}
          height={208}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        {product.badge && (
          <span
            className={`absolute top-3 left-3 text-xs font-semibold px-3 py-1 rounded-full ${
              BADGE_STYLES[product.badge] ?? ""
            }`}
          >
            {product.badge}
          </span>
        )}

        <span className="absolute top-3 right-3 bg-card/80 backdrop-blur-sm text-foreground text-xs font-medium px-3 py-1 rounded-full">
          {product.category}
        </span>
      </div>

      <div className="p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-foreground leading-snug">
            {product.name}
          </h3>
          <span className="shrink-0 bg-muted text-accent font-bold text-sm px-3 py-1 rounded-lg">
            {product.price.toLocaleString()} EGP
          </span>
        </div>

        <div className="mt-3 flex items-center justify-between">
          <StarRating rating={product.rating} />
          <span className="text-xs text-muted-foreground">
            ({product.votes} votes)
          </span>
        </div>

        <button className="mt-4 w-full py-2.5 rounded-xl text-sm font-semibold border-2 border-[#d97757] text-accent hover:bg-accent hover:text-white transition-all duration-200">
          Add to Cart
        </button>
      </div>
    </div>
  )
})

export default function Store() {
  const [searchParams] = useSearchParams()
  const [activeCategory, setActiveCategory] = useState(
    () => searchParams.get("category") || "All"
  )
  const [search, setSearch] = useState(() => searchParams.get("q") || "")
  const deferredSearch = useDeferredValue(search)
  const [sortBy, setSortBy] = useState("default")

  const { data: products = [] } = useProductsQuery()
  const { data: apiCategories = [] } = useCategoriesQuery()

  const categories = useMemo(
    () =>
      apiCategories.length > 0
        ? ["All", ...apiCategories.map((c) => c.name)]
        : ["All"],
    [apiCategories]
  )

  const filtered = useMemo(() => {
    const query = deferredSearch.toLowerCase()
    return products
      .filter(
        (p) =>
          (activeCategory === "All" || p.category === activeCategory) &&
          p.name.toLowerCase().includes(query)
      )
      .sort((a, b) => {
        if (sortBy === "price-asc") return a.price - b.price
        if (sortBy === "price-desc") return b.price - a.price
        if (sortBy === "rating") return b.rating - a.rating
        return 0
      })
  }, [products, activeCategory, deferredSearch, sortBy])

  return (
    <div className="bg-background min-h-screen font-sans text-foreground">
      <nav className="sticky top-0 z-50 bg-card/95 backdrop-blur-md border-b border-border/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 sm:gap-4">
          <BrandLogo size="sm" />

          <ul className="hidden md:flex items-center gap-8 text-muted-foreground font-medium text-sm">
            <li>
              <Link to="/" className="hover:text-black transition">
                Home
              </Link>
            </li>
            <li>
              <Link to="/vendor/store" className="text-accent font-semibold">
                Store
              </Link>
            </li>
            <li>
              <Link
                to="/dashboard/upload"
                onMouseEnter={prefetchUploadRoute}
                onFocus={prefetchUploadRoute}
                className="hover:text-black transition"
              >
                AI Studio
              </Link>
            </li>
          </ul>

          <div className="flex items-center gap-3">
            <Link
              to="/dashboard/upload"
              onMouseEnter={prefetchUploadRoute}
              onFocus={prefetchUploadRoute}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-accent/10 hover:bg-accent text-accent hover:text-white px-4 py-1.5 text-sm font-semibold transition whitespace-nowrap"
            >
              <Sparkles size={14} aria-hidden="true" />
              AI Studio
            </Link>
            <NavbarUserMenu />
          </div>
        </div>

        {/* Mobile Quick Switcher: AI Studio (2D -> 3D) vs Store */}
        <div className="sm:hidden grid grid-cols-2 gap-2 px-4 pb-2.5">
          <Link
            to="/dashboard/upload"
            onTouchStart={prefetchUploadRoute}
            onFocus={prefetchUploadRoute}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-accent text-white py-2 px-3 text-xs font-semibold shadow-xs active:scale-[0.98] transition"
          >
            <Sparkles size={13} aria-hidden="true" />
            AI Studio (2D → 3D)
          </Link>
          <Link
            to="/vendor/store"
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-muted text-accent py-2 px-3 text-xs font-semibold border border-accent/30"
          >
            Furniture Store
          </Link>
        </div>
      </nav>

      <div className="bg-muted border-b border-border py-14 text-center px-6">
        <div className="inline-flex items-center gap-2 bg-white border border-border text-accent px-4 py-1.5 rounded-full text-xs font-semibold mb-4">
          <Sparkles size={14} aria-hidden="true" />
          Verified Egyptian Furniture Vendors
        </div>
        <h1 className="text-3xl md:text-5xl font-bold text-foreground">
          Furniture Store
        </h1>
        <p className="mt-3 text-muted-foreground text-base max-w-xl mx-auto">
          Browse real products with real prices from trusted suppliers
        </p>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-10">
        <div className="flex flex-col sm:flex-row gap-4 mb-8">
          <div className="relative flex-1">
            <Search
              size={17}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="text"
              aria-label="Search store products"
              placeholder="Search products..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-card rounded-xl shadow-xs border border-border focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 text-foreground"
            />
          </div>

          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-5 py-3 bg-card rounded-xl shadow-xs border border-border focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 text-foreground font-medium"
          >
            <option value="default">Sort: Default</option>
            <option value="price-asc">Price: Low → High</option>
            <option value="price-desc">Price: High → Low</option>
            <option value="rating">Top Rated</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-3 mb-10">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-5 py-2 rounded-full text-sm font-semibold transition-all duration-200 ${
                activeCategory === cat
                  ? "bg-accent text-white shadow-md"
                  : "bg-card text-muted-foreground hover:bg-accent/20 hover:text-accent"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <p className="text-sm text-muted-foreground mb-6">
          Showing{" "}
          <span className="font-semibold text-foreground">{filtered.length}</span>{" "}
          products
        </p>

        {filtered.length > 0 ? (
          <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
            {filtered.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="text-center py-24 text-muted-foreground">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-muted flex items-center justify-center text-accent">
              <Armchair size={32} aria-hidden="true" />
            </div>
            <p className="text-lg font-semibold text-foreground">
              No products found
            </p>
            <p className="text-sm mt-1">Try a different search or category</p>
          </div>
        )}
      </div>

      <div className="mt-20 py-8 text-center text-muted-foreground text-xs border-t border-border bg-muted">
        © 2026 CASA MOOD. All rights reserved.
      </div>
    </div>
  )
}
