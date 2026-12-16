import { useState, type FormEvent } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  Briefcase,
  FileText,
  Lamp,
  Search,
  ShieldCheck,
  Sofa,
  Sparkles,
  Star,
  Table,
  UploadCloud,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react"
import BrandLogo from "@/components/BrandLogo"
import NavbarUserMenu from "@/components/NavbarUserMenu"
import { useAuth } from "@/auth/useAuth"
import {
  prefetchStoreRoute,
  prefetchUploadRoute,
} from "@/queries/prefetch"
import { optimizeImage } from "@/utils/image"

interface QuickCategory {
  label: string
  category?: string
  icon: LucideIcon
}

const QUICK_CATEGORIES: QuickCategory[] = [
  { label: "Seating", category: "Seating", icon: Sofa },
  { label: "Tables", category: "Tables", icon: Table },
  { label: "Lighting", category: "Lighting", icon: Lamp },
  { label: "Decor", category: "Decor", icon: Sparkles },
  { label: "Bedroom", category: "All", icon: BedDouble },
  { label: "Home Office", category: "All", icon: Briefcase },
  { label: "Kitchen", category: "All", icon: UtensilsCrossed },
]

const ROOM_SHOWCASE = [
  {
    name: "Living Room",
    subtitle: "Sofas, coffee tables & warm rugs",
    items: "180+ items",
    image: "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6",
    query: "Seating",
  },
  {
    name: "Bedroom",
    subtitle: "Calm beds, nightstands & lighting",
    items: "120+ items",
    image: "https://images.unsplash.com/photo-1616594039964-ae9021a400a0",
    query: "All",
  },
  {
    name: "Home Office",
    subtitle: "Minimal desks & ergonomic seating",
    items: "95+ items",
    image: "https://images.unsplash.com/photo-1524758631624-e2822e304c36",
    query: "Tables",
  },
  {
    name: "Dining & Kitchen",
    subtitle: "Solid wood tables & pendant lights",
    items: "110+ items",
    image: "https://images.unsplash.com/photo-1604578762246-41134e37f9cc",
    query: "Tables",
  },
]

const SHOWROOM_PICKS = [
  {
    name: "Modern 3-Seater Sofa",
    category: "Seating",
    vendor: "Mobilia",
    price: "18,500",
    badge: "Best Seller",
    image: "https://images.unsplash.com/photo-1586023492125-27b2c045efd7",
  },
  {
    name: "Marble Top Coffee Table",
    category: "Tables",
    vendor: "Home Center",
    price: "4,200",
    badge: "Popular",
    image: "https://images.unsplash.com/photo-1615874959474-d609969a20ed",
  },
  {
    name: "Designer Arc Floor Lamp",
    category: "Lighting",
    vendor: "Design Hub",
    price: "2,800",
    badge: "New",
    image: "https://images.unsplash.com/photo-1540932239986-30128078f3c5",
  },
  {
    name: "Persian Style Area Rug",
    category: "Decor",
    vendor: "Furniture Egypt",
    price: "5,500",
    badge: "Verified",
    image: "https://images.unsplash.com/photo-1600166898405-da9535204843",
  },
]

const PLANNER_STEPS = [
  {
    num: "01",
    title: "Upload 2D Design",
    desc: "Drop your room render, select room type, and enter your client budget.",
  },
  {
    num: "02",
    title: "AI Detects & Matches",
    desc: "Every piece is detected and matched with real Egyptian vendor products.",
  },
  {
    num: "03",
    title: "Export Client Catalog",
    desc: "Review live EGP totals + VAT and print a clean PDF proposal in seconds.",
  },
]

const FEATURED_VENDORS = [
  { initials: "M", name: "Mobilia", products: "150+ Products" },
  { initials: "HC", name: "Home Center", products: "300+ Products" },
  { initials: "FE", name: "Furniture Egypt", products: "200+ Products" },
  { initials: "DH", name: "Design Hub", products: "180+ Products" },
]

const TESTIMONIALS = [
  {
    name: "Sara Ahmed",
    role: "Interior Designer · Cairo",
    image: "https://images.unsplash.com/photo-1544005313-94ddf0286df2",
    quote:
      "CASA MOOD turned our quoting workflow from 3 days of spreadsheets into a 5-minute showroom catalog.",
  },
  {
    name: "Khaled Ibrahim",
    role: "Design Studio Owner · New Cairo",
    image: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d",
    quote:
      "Clients love seeing real Egyptian market prices matched directly to their 2D renders.",
  },
]

export default function App() {
  const navigate = useNavigate()
  const { isAuthenticated, user } = useAuth()
  const [searchQuery, setSearchQuery] = useState("")

  const ctaPath = !isAuthenticated
    ? "/signup"
    : user?.role === "vendor"
      ? "/vendor/products"
      : "/dashboard/upload"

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
      {/* Top Announcement Strip */}
      <div className="bg-[#111111] text-white text-xs py-2 px-4 text-center tracking-wide">
        AI Furniture Detection · Real Egyptian Market Prices · Print-Ready
        Client Catalogs
      </div>

      {/* IKEA-Style Sticky Header with Centered Pill Search */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-border">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <BrandLogo />

          <form
            onSubmit={handleSearch}
            className="hidden md:flex flex-1 max-w-xl items-center bg-muted hover:bg-[#ececec] focus-within:bg-white focus-within:ring-2 focus-within:ring-foreground/80 rounded-full px-4 py-2.5 transition-all"
          >
            <Search
              size={18}
              className="text-muted-foreground mr-3 shrink-0"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="What are you looking for? Sofas, tables, lamps..."
              aria-label="Search furniture store"
              className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
            />
          </form>

          <div className="flex items-center gap-3 sm:gap-4">
            <Link
              to="/vendor/store"
              onMouseEnter={prefetchStoreRoute}
              onFocus={prefetchStoreRoute}
              className="hidden xl:inline-flex text-sm font-semibold text-foreground hover:text-accent transition-colors"
            >
              Store
            </Link>

            <Link
              to="/dashboard/upload"
              onMouseEnter={prefetchUploadRoute}
              onFocus={prefetchUploadRoute}
              className="hidden sm:inline-flex items-center gap-2 rounded-full bg-foreground hover:bg-accent text-white text-xs font-semibold px-4 py-2.5 transition-colors"
            >
              <UploadCloud size={15} aria-hidden="true" />
              Upload Design
            </Link>

            <NavbarUserMenu />
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="md:hidden px-4 pb-3">
          <form
            onSubmit={handleSearch}
            className="flex items-center bg-muted rounded-full px-4 py-2"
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
              placeholder="Search sofas, tables, lamps..."
              aria-label="Search furniture store"
              className="w-full bg-transparent text-sm outline-none"
            />
          </form>
        </div>

        {/* Category Quick Strip */}
        <div className="border-t border-border/70 bg-white">
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-2.5 flex items-center gap-2 overflow-x-auto">
            <Link
              to="/vendor/store"
              onMouseEnter={prefetchStoreRoute}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-foreground text-white text-xs font-semibold px-4 py-1.5"
            >
              All Products
            </Link>
            {QUICK_CATEGORIES.map(({ label, category, icon: Icon }) => (
              <Link
                key={label}
                to={
                  category && category !== "All"
                    ? `/vendor/store?category=${encodeURIComponent(category)}`
                    : "/vendor/store"
                }
                onMouseEnter={prefetchStoreRoute}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-muted hover:bg-foreground hover:text-white text-foreground text-xs font-semibold px-4 py-1.5 transition-colors"
              >
                <Icon size={14} aria-hidden="true" />
                {label}
              </Link>
            ))}
            <a
              href="#ai-planner"
              className="shrink-0 ml-auto hidden lg:inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
            >
              <Sparkles size={14} aria-hidden="true" />
              AI Cost Estimator
            </a>
          </div>
        </div>
      </header>

      {/* Full-Bleed Showroom Editorial Hero */}
      <section className="max-w-[1400px] mx-auto px-4 sm:px-6 pt-6 pb-14">
        <div className="relative rounded-3xl overflow-hidden bg-[#111111] min-h-[460px] sm:min-h-[540px] flex items-end lg:items-center">
          <img
            src={optimizeImage(
              "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6",
              1400
            )}
            alt="Modern Egyptian living room furniture showroom"
            width={1400}
            height={600}
            decoding="async"
            fetchPriority="high"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-black/15" />

          <div className="relative z-10 max-w-2xl p-7 sm:p-12 lg:p-16 text-white">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 backdrop-blur-sm border border-white/20 px-4 py-1.5 text-xs font-semibold tracking-wider uppercase mb-5">
              <Sparkles size={14} className="text-[#f4a487]" aria-hidden="true" />
              AI Interior Showroom
            </span>

            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold leading-[1.08] text-white">
              Design your room. <br />
              Know the real price.
            </h1>

            <p className="mt-5 text-base sm:text-lg text-white/85 max-w-lg leading-relaxed">
              Upload any 2D interior design to detect furniture automatically,
              match verified Egyptian vendors, and build a client-ready catalog
              in minutes.
            </p>

            <div className="mt-8 flex flex-wrap gap-3.5">
              <Link
                to="/dashboard/upload"
                onMouseEnter={prefetchUploadRoute}
                onFocus={prefetchUploadRoute}
                className="inline-flex items-center gap-2.5 rounded-full bg-accent hover:bg-accent-hover text-white font-semibold px-7 py-3.5 text-sm shadow-lg transition-all"
              >
                <UploadCloud size={18} aria-hidden="true" />
                Upload 2D Design
              </Link>

              <Link
                to="/vendor/store"
                onMouseEnter={prefetchStoreRoute}
                onFocus={prefetchStoreRoute}
                className="inline-flex items-center gap-2 rounded-full bg-white hover:bg-muted text-foreground font-semibold px-7 py-3.5 text-sm shadow-lg transition-all"
              >
                Shop Furniture
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* IKEA-style Showroom Price Tag Callout */}
          <Link
            to="/vendor/store?category=Seating"
            onMouseEnter={prefetchStoreRoute}
            className="hidden lg:block absolute bottom-8 right-8 z-10 bg-white text-foreground rounded-2xl p-4 w-56 shadow-2xl border border-border hover:-translate-y-1 transition-transform"
          >
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-accent">
              <span>AI Matched Piece</span>
              <ArrowUpRight size={14} aria-hidden="true" />
            </div>
            <p className="font-semibold text-sm mt-1">Modern 3-Seater Sofa</p>
            <p className="text-xs text-muted-foreground">Mobilia · In Stock</p>
            <p className="mt-2 font-serif text-xl font-bold text-foreground">
              18,500 <span className="text-xs font-sans font-semibold">EGP</span>
            </p>
          </Link>
        </div>
      </section>

      {/* Shop by Room Visual Grid (IKEA Signature) */}
      <section className="max-w-[1400px] mx-auto px-4 sm:px-6 py-12">
        <div className="flex items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
              Shop by Room
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              Explore curated furniture collections tailored for every space
            </p>
          </div>
          <Link
            to="/vendor/store"
            onMouseEnter={prefetchStoreRoute}
            className="hidden sm:inline-flex items-center gap-1.5 text-sm font-semibold text-foreground hover:text-accent transition-colors"
          >
            View all rooms
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {ROOM_SHOWCASE.map((room) => (
            <Link
              key={room.name}
              to={
                room.query !== "All"
                  ? `/vendor/store?category=${encodeURIComponent(room.query)}`
                  : "/vendor/store"
              }
              onMouseEnter={prefetchStoreRoute}
              className="group relative rounded-2xl overflow-hidden bg-muted h-80 sm:h-96 flex items-end"
            >
              <img
                src={optimizeImage(room.image, 600)}
                alt={room.name}
                width={400}
                height={384}
                loading="lazy"
                decoding="async"
                className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />

              <div className="relative z-10 p-6 w-full flex items-end justify-between gap-3 text-white">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-white/80">
                    {room.items}
                  </span>
                  <h3 className="text-xl font-bold mt-0.5">{room.name}</h3>
                  <p className="text-xs text-white/80 mt-1">{room.subtitle}</p>
                </div>
                <span className="w-10 h-10 rounded-full bg-white text-foreground flex items-center justify-center shrink-0 group-hover:bg-accent group-hover:text-white transition-colors">
                  <ArrowRight size={17} aria-hidden="true" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Furniture Showroom Grid */}
      <section className="max-w-[1400px] mx-auto px-4 sm:px-6 py-12">
        <div className="flex items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
              Featured Showroom Pieces
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              Real pricing from verified Egyptian furniture suppliers
            </p>
          </div>
          <Link
            to="/vendor/store"
            onMouseEnter={prefetchStoreRoute}
            className="inline-flex items-center gap-1.5 rounded-full border border-foreground px-5 py-2 text-xs font-semibold text-foreground hover:bg-foreground hover:text-white transition-colors"
          >
            Browse Full Store
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {SHOWROOM_PICKS.map((item) => (
            <Link
              key={item.name}
              to={`/vendor/store?category=${encodeURIComponent(item.category)}`}
              onMouseEnter={prefetchStoreRoute}
              className="group bg-white rounded-2xl border border-border overflow-hidden hover:shadow-lg transition-all duration-200 flex flex-col"
            >
              <div className="relative bg-muted h-60 overflow-hidden">
                <img
                  src={optimizeImage(item.image, 500)}
                  alt={item.name}
                  width={400}
                  height={240}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <span className="absolute top-3 left-3 rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-foreground shadow-xs">
                  {item.badge}
                </span>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    {item.category} · {item.vendor}
                  </p>
                  <h3 className="font-semibold text-base text-foreground mt-1 group-hover:text-accent transition-colors">
                    {item.name}
                  </h3>
                </div>
                <div className="mt-4 pt-3 border-t border-border flex items-baseline justify-between">
                  <p className="font-serif text-xl font-bold text-foreground">
                    {item.price}{" "}
                    <span className="text-xs font-sans font-semibold text-muted-foreground">
                      EGP
                    </span>
                  </p>
                  <span className="text-xs font-semibold text-accent inline-flex items-center gap-1">
                    View
                    <ArrowRight size={13} aria-hidden="true" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* AI Room Estimator Banner (IKEA "Planning Tools" Style) */}
      <section
        id="ai-planner"
        className="max-w-[1400px] mx-auto px-4 sm:px-6 py-12"
      >
        <div className="rounded-3xl bg-muted border border-border p-7 sm:p-12 lg:p-14 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-white border border-border px-4 py-1.5 text-xs font-semibold text-accent">
              <Sparkles size={14} aria-hidden="true" />
              CasaMood AI Planning Tool
            </span>

            <h2 className="text-3xl sm:text-4xl font-bold text-foreground leading-tight">
              Turn any 2D room design into a priced catalog in under 30 seconds
            </h2>

            <div className="grid sm:grid-cols-3 gap-4 pt-2">
              {PLANNER_STEPS.map((step) => (
                <div
                  key={step.num}
                  className="bg-white rounded-2xl p-5 border border-border/80"
                >
                  <span className="font-serif text-2xl font-bold text-accent">
                    {step.num}
                  </span>
                  <h3 className="font-semibold text-sm text-foreground mt-2">
                    {step.title}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                    {step.desc}
                  </p>
                </div>
              ))}
            </div>

            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                to="/dashboard/upload"
                onMouseEnter={prefetchUploadRoute}
                onFocus={prefetchUploadRoute}
                className="inline-flex items-center gap-2 rounded-full bg-accent hover:bg-accent-hover text-white font-semibold px-7 py-3.5 text-sm shadow-md transition-all"
              >
                <UploadCloud size={18} aria-hidden="true" />
                Start AI Estimate
              </Link>
              <Link
                to="/dashboard/catalogs"
                className="inline-flex items-center gap-2 rounded-full bg-white border border-border hover:border-foreground text-foreground font-semibold px-6 py-3.5 text-sm transition-all"
              >
                <FileText size={16} aria-hidden="true" />
                My Catalogs
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white rounded-2xl p-6 border border-border shadow-md space-y-5">
              <div className="flex items-center justify-between border-b border-border pb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                    Sample Cost Summary
                  </p>
                  <h3 className="font-bold text-lg text-foreground mt-0.5">
                    Modern Living Room
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-green-50 text-green-700 text-xs font-semibold px-3 py-1">
                  <ShieldCheck size={14} aria-hidden="true" />
                  Within Budget
                </span>
              </div>

              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">4 Matched Products</span>
                  <span className="font-semibold">31,000 EGP</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">VAT (14%)</span>
                  <span className="font-semibold">4,340 EGP</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    Delivery &amp; Installation
                  </span>
                  <span className="font-semibold">500 EGP</span>
                </div>
                <div className="border-t border-border pt-3 flex justify-between text-base font-bold">
                  <span>Estimated Total</span>
                  <span className="text-accent">35,840 EGP</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Verified Vendors + Reviews */}
      <section className="max-w-[1400px] mx-auto px-4 sm:px-6 py-12 space-y-14">
        <div>
          <h2 className="text-2xl font-bold text-foreground mb-6">
            Verified Egyptian Vendors
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {FEATURED_VENDORS.map((vendor) => (
              <Link
                key={vendor.name}
                to="/vendor/store"
                onMouseEnter={prefetchStoreRoute}
                className="flex items-center gap-4 rounded-2xl border border-border bg-white p-5 hover:border-foreground transition-colors"
              >
                <div className="w-12 h-12 rounded-xl bg-muted text-foreground font-serif font-bold text-base flex items-center justify-center shrink-0">
                  {vendor.initials}
                </div>
                <div>
                  <h3 className="font-semibold text-sm text-foreground">
                    {vendor.name}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {vendor.products}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {TESTIMONIALS.map((t) => (
            <div
              key={t.name}
              className="rounded-2xl bg-muted p-7 flex flex-col justify-between gap-6"
            >
              <div>
                <div className="flex gap-1 text-accent mb-3">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      size={15}
                      className="fill-accent text-accent"
                      aria-hidden="true"
                    />
                  ))}
                </div>
                <p className="text-foreground text-base leading-relaxed">
                  &ldquo;{t.quote}&rdquo;
                </p>
              </div>
              <div className="flex items-center gap-3.5">
                <img
                  src={optimizeImage(t.image, 128)}
                  alt={t.name}
                  width={48}
                  height={48}
                  loading="lazy"
                  decoding="async"
                  className="w-12 h-12 rounded-full object-cover border border-border"
                />
                <div>
                  <p className="font-semibold text-sm text-foreground">
                    {t.name}
                  </p>
                  <p className="text-xs text-muted-foreground">{t.role}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom CTA Strip */}
      <section className="max-w-[1400px] mx-auto px-4 sm:px-6 pb-16 pt-4">
        <div className="rounded-3xl bg-[#111111] text-white px-8 py-12 sm:px-14 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              Ready to furnish your next project?
            </h2>
            <p className="text-sm sm:text-base text-white/75 mt-2">
              Join 500+ interior designers and furniture vendors across Egypt.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate(ctaPath)}
            className="inline-flex items-center gap-2 rounded-full bg-accent hover:bg-accent-hover text-white font-semibold px-8 py-3.5 text-sm transition-colors shrink-0"
          >
            Get Started Free
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Clean IKEA-Style Footer */}
      <footer className="bg-muted border-t border-border pt-14 pb-10">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6">
          <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-10">
            <div>
              <BrandLogo />
              <p className="mt-4 text-sm text-muted-foreground leading-relaxed">
                AI-powered interior design showroom &amp; cost estimation
                platform for the Egyptian furniture market.
              </p>
            </div>

            <div>
              <h4 className="font-semibold text-sm text-foreground mb-4">
                Shop
              </h4>
              <ul className="space-y-2.5 text-sm text-muted-foreground">
                <li>
                  <Link
                    to="/vendor/store"
                    className="hover:text-foreground transition"
                  >
                    All Products
                  </Link>
                </li>
                <li>
                  <Link
                    to="/vendor/store?category=Seating"
                    className="hover:text-foreground transition"
                  >
                    Seating
                  </Link>
                </li>
                <li>
                  <Link
                    to="/vendor/store?category=Tables"
                    className="hover:text-foreground transition"
                  >
                    Tables
                  </Link>
                </li>
                <li>
                  <Link
                    to="/vendor/store?category=Lighting"
                    className="hover:text-foreground transition"
                  >
                    Lighting
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-sm text-foreground mb-4">
                Designer Studio
              </h4>
              <ul className="space-y-2.5 text-sm text-muted-foreground">
                <li>
                  <Link
                    to="/dashboard/upload"
                    className="hover:text-foreground transition"
                  >
                    Upload 2D Design
                  </Link>
                </li>
                <li>
                  <Link
                    to="/dashboard/projects"
                    className="hover:text-foreground transition"
                  >
                    My Projects
                  </Link>
                </li>
                <li>
                  <Link
                    to="/dashboard/catalogs"
                    className="hover:text-foreground transition"
                  >
                    My Catalogs
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-sm text-foreground mb-4">
                Legal
              </h4>
              <ul className="space-y-2.5 text-sm text-muted-foreground">
                <li>Privacy Policy</li>
                <li>Terms of Service</li>
              </ul>
            </div>
          </div>

          <div className="border-t border-border mt-10 pt-6 text-center text-xs text-muted-foreground">
            © 2026 CASA MOOD. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  )
}
