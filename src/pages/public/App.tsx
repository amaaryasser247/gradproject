import { useState, type FormEvent } from "react"
import { Link, useNavigate } from "react-router-dom"
import { ArrowRight, Search, Sparkles, UploadCloud } from "lucide-react"
import BrandLogo from "@/components/BrandLogo"
import NavbarUserMenu from "@/components/NavbarUserMenu"
import {
  prefetchStoreRoute,
  prefetchUploadRoute,
} from "@/queries/prefetch"
import { optimizeImage } from "@/utils/image"

const ROOMS = [
  {
    name: "Living Room",
    image: "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6",
    category: "Seating",
  },
  {
    name: "Bedroom",
    image: "https://images.unsplash.com/photo-1616594039964-ae9021a400a0",
    category: "All",
  },
  {
    name: "Home Office",
    image: "https://images.unsplash.com/photo-1524758631624-e2822e304c36",
    category: "Tables",
  },
  {
    name: "Dining & Kitchen",
    image: "https://images.unsplash.com/photo-1604578762246-41134e37f9cc",
    category: "Tables",
  },
]

const SHOWROOM_PICKS = [
  {
    name: "Modern 3-Seater Sofa",
    category: "Seating",
    price: "18,500 EGP",
    image: "https://images.unsplash.com/photo-1586023492125-27b2c045efd7",
  },
  {
    name: "Marble Coffee Table",
    category: "Tables",
    price: "4,200 EGP",
    image: "https://images.unsplash.com/photo-1615874959474-d609969a20ed",
  },
  {
    name: "Arc Floor Lamp",
    category: "Lighting",
    price: "2,800 EGP",
    image: "https://images.unsplash.com/photo-1540932239986-30128078f3c5",
  },
  {
    name: "Woven Area Rug",
    category: "Decor",
    price: "5,500 EGP",
    image: "https://images.unsplash.com/photo-1600166898405-da9535204843",
  },
]

const STEPS = [
  {
    num: "01",
    title: "Upload Your Design",
    desc: "Drop any 2D room render and set your target budget.",
  },
  {
    num: "02",
    title: "AI Matches Real Pieces",
    desc: "We detect each item and match verified Egyptian vendors.",
  },
  {
    num: "03",
    title: "Export Client Catalog",
    desc: "Get live EGP totals and a clean print-ready PDF.",
  },
]

export default function App() {
  const navigate = useNavigate()
  const [searchQuery, setSearchQuery] = useState("")

  const handleSearch = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = searchQuery.trim()
    navigate(
      trimmed
        ? `/vendor/store?q=${encodeURIComponent(trimmed)}`
        : "/vendor/store"
    )
  }

  return (
    <div className="bg-background text-foreground font-sans min-h-screen">
      {/* Single Clean Sticky Header */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-3 sm:gap-6">
          <BrandLogo size="sm" />

          <form
            onSubmit={handleSearch}
            className="hidden md:flex flex-1 max-w-md items-center bg-muted rounded-full px-4 py-2.5 transition focus-within:ring-2 focus-within:ring-accent/30"
          >
            <Search
              size={16}
              className="text-muted-foreground mr-2.5 shrink-0"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search furniture..."
              aria-label="Search furniture store"
              className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
            />
          </form>

          <div className="flex items-center gap-3 sm:gap-5">
            <Link
              to="/vendor/store"
              onMouseEnter={prefetchStoreRoute}
              onFocus={prefetchStoreRoute}
              className="hidden sm:inline text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              Store
            </Link>
            <Link
              to="/dashboard/upload"
              onMouseEnter={prefetchUploadRoute}
              onFocus={prefetchUploadRoute}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-accent/10 hover:bg-accent text-accent hover:text-white px-4 py-1.5 text-sm font-semibold transition-colors whitespace-nowrap"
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
            onTouchStart={prefetchStoreRoute}
            onFocus={prefetchStoreRoute}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-muted text-foreground py-2 px-3 text-xs font-semibold border border-border/80 active:scale-[0.98] transition"
          >
            Furniture Store
          </Link>
        </div>
      </header>

      {/* Clean Full-Width Showroom Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-20">
        <div className="relative rounded-3xl overflow-hidden bg-muted min-h-[440px] sm:min-h-[520px] flex items-end sm:items-center">
          <img
            src={optimizeImage(
              "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6",
              1400
            )}
            alt="Modern living room furniture showroom"
            width={1400}
            height={560}
            decoding="async"
            fetchPriority="high"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/35 to-transparent" />

          <div className="relative z-10 max-w-xl p-8 sm:p-14 text-white">
            <h1 className="text-3xl sm:text-5xl font-bold leading-[1.12] text-white">
              Design your room. <br />
              Know the real price.
            </h1>

            <p className="mt-4 text-base text-white/85 leading-relaxed">
              Upload a 2D interior design to detect furniture and get instant
              pricing from verified Egyptian vendors.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/dashboard/upload"
                onMouseEnter={prefetchUploadRoute}
                onFocus={prefetchUploadRoute}
                onTouchStart={prefetchUploadRoute}
                className="inline-flex items-center gap-2 rounded-full bg-accent hover:bg-accent-hover text-white font-semibold px-7 py-3.5 text-sm transition-colors"
              >
                <UploadCloud size={17} aria-hidden="true" />
                Upload Design (2D → 3D)
              </Link>

              <Link
                to="/vendor/store"
                onMouseEnter={prefetchStoreRoute}
                onFocus={prefetchStoreRoute}
                className="inline-flex items-center gap-2 rounded-full bg-white hover:bg-muted text-foreground font-semibold px-7 py-3.5 text-sm transition-colors"
              >
                Browse Store
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Shop by Room — Minimal Clean Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-24">
        <div className="flex items-baseline justify-between mb-8">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
            Shop by Room
          </h2>
          <Link
            to="/vendor/store"
            onMouseEnter={prefetchStoreRoute}
            className="text-sm font-medium text-accent hover:underline inline-flex items-center gap-1"
          >
            View all
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          {ROOMS.map((room) => (
            <Link
              key={room.name}
              to={
                room.category !== "All"
                  ? `/vendor/store?category=${encodeURIComponent(room.category)}`
                  : "/vendor/store"
              }
              onMouseEnter={prefetchStoreRoute}
              className="group block"
            >
              <div className="rounded-2xl overflow-hidden bg-muted aspect-[4/5]">
                <img
                  src={optimizeImage(room.image, 600)}
                  alt={room.name}
                  width={400}
                  height={500}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
              <p className="mt-3 text-base font-semibold text-foreground group-hover:text-accent transition-colors">
                {room.name}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* How AI Works — Calm Soft Strip */}
      <section className="bg-muted py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="max-w-xl mb-12">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              AI Cost Estimator
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-foreground">
              From 2D design to real quote in 3 steps
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-10">
            {STEPS.map((step) => (
              <div key={step.num}>
                <span className="font-serif text-3xl font-bold text-accent">
                  {step.num}
                </span>
                <h3 className="mt-3 text-lg font-semibold text-foreground">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Furniture — Pure Minimal Showroom Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-24">
        <div className="flex items-baseline justify-between mb-8">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
            Featured Pieces
          </h2>
          <Link
            to="/vendor/store"
            onMouseEnter={prefetchStoreRoute}
            className="text-sm font-medium text-accent hover:underline inline-flex items-center gap-1"
          >
            Explore store
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          {SHOWROOM_PICKS.map((item) => (
            <Link
              key={item.name}
              to={`/vendor/store?category=${encodeURIComponent(item.category)}`}
              onMouseEnter={prefetchStoreRoute}
              className="group block"
            >
              <div className="rounded-2xl overflow-hidden bg-muted aspect-square">
                <img
                  src={optimizeImage(item.image, 500)}
                  alt={item.name}
                  width={400}
                  height={400}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
              <div className="mt-3.5">
                <p className="text-xs text-muted-foreground">{item.category}</p>
                <h3 className="text-base font-semibold text-foreground mt-0.5 group-hover:text-accent transition-colors">
                  {item.name}
                </h3>
                <p className="text-sm font-bold text-accent mt-1">
                  {item.price}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Minimal Unified Footer */}
      <footer className="bg-muted border-t border-border py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div>
            <BrandLogo />
            <p className="mt-3 text-sm text-muted-foreground max-w-sm">
              AI interior design cost estimation &amp; furniture showroom for
              Egypt.
            </p>
          </div>

          <div className="flex flex-wrap gap-8 text-sm text-muted-foreground">
            <Link to="/vendor/store" className="hover:text-foreground transition">
              Store
            </Link>
            <Link
              to="/dashboard/upload"
              className="hover:text-foreground transition"
            >
              Upload Design
            </Link>
            <Link
              to="/dashboard/projects"
              className="hover:text-foreground transition"
            >
              My Projects
            </Link>
            <Link
              to="/dashboard/catalogs"
              className="hover:text-foreground transition"
            >
              My Catalogs
            </Link>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-10 pt-6 border-t border-border text-xs text-muted-foreground">
          © 2026 CASA MOOD. All rights reserved.
        </div>
      </footer>
    </div>
  )
}
