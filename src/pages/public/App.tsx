import { Link, useNavigate } from "react-router-dom"
import {
  ArrowRight,
  Clock,
  FileText,
  Layers,
  PiggyBank,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
  Upload,
  type LucideIcon,
} from "lucide-react"
import NavbarUserMenu from "@/components/NavbarUserMenu"
import { useAuth } from "@/auth/useAuth"
import {
  prefetchStoreRoute,
  prefetchUploadRoute,
} from "@/queries/prefetch"
import { optimizeImage } from "@/utils/image"

interface FeatureCardProps {
  icon: LucideIcon
  title: string
  desc: string
}

function FeatureCard({ icon: Icon, title, desc }: FeatureCardProps) {
  return (
    <div className="bg-card rounded-2xl p-8 text-left border border-border/70 shadow-sm hover:-translate-y-1 hover:shadow-lg hover:border-accent/40 transition-all duration-200">
      <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-6 bg-accent/10 text-accent">
        <Icon size={24} aria-hidden="true" />
      </div>
      <h3 className="text-xl font-semibold text-foreground">{title}</h3>
      <p className="mt-3 text-muted-foreground leading-relaxed text-[15px]">
        {desc}
      </p>
    </div>
  )
}

const FEATURES: FeatureCardProps[] = [
  {
    icon: Layers,
    title: "AI-Powered Detection",
    desc: "Advanced AI automatically identifies furniture and decor items from your 2D design images.",
  },
  {
    icon: TrendingUp,
    title: "Real Market Prices",
    desc: "Get accurate, up-to-date pricing from verified Egyptian furniture vendors in real time.",
  },
  {
    icon: FileText,
    title: "Professional Catalogs",
    desc: "Generate clean, print-ready PDF catalogs with live VAT and delivery breakdowns.",
  },
  {
    icon: ShieldCheck,
    title: "Vendor Verified",
    desc: "Every vendor is a verified, trusted furniture supplier across the Egyptian market.",
  },
  {
    icon: Clock,
    title: "Save Time",
    desc: "Compress project cost estimation and client proposal prep from days into minutes.",
  },
  {
    icon: PiggyBank,
    title: "Budget Optimization",
    desc: "Track remaining budget live as you swap pieces or adjust quantities for your client.",
  },
]

const STEPS = [
  {
    num: "01",
    title: "Upload Your Design",
    desc: "Drag and drop your 2D interior design render and set your client's room type and budget.",
  },
  {
    num: "02",
    title: "AI Detects Furniture",
    desc: "Our vision model isolates every sofa, table, lamp, and decor piece and matches real SKUs.",
  },
  {
    num: "03",
    title: "Get Cost & Catalog",
    desc: "Review live EGP totals, customize selections, and export a print-ready client catalog.",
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
    role: "Interior Designer",
    image: "https://images.unsplash.com/photo-1544005313-94ddf0286df2",
    quote:
      "CASA MOOD has transformed how I present projects to clients. What used to take days of spreadsheets now takes minutes.",
  },
  {
    name: "Khaled Ibrahim",
    role: "Design Studio Owner",
    image: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d",
    quote:
      "The accuracy of the AI detection and real Egyptian market pricing has elevated our proposals and client trust.",
  },
]

function App() {
  const navigate = useNavigate()
  const { isAuthenticated, user } = useAuth()
  const ctaPath = !isAuthenticated
    ? "/signup"
    : user?.role === "vendor"
      ? "/vendor/products"
      : "/dashboard/upload"

  return (
    <div className="bg-background text-foreground font-sans min-h-screen">
      {/* Glassmorphic Sticky Navbar */}
      <nav className="sticky top-0 z-50 bg-card/85 backdrop-blur-md border-b border-border/80">
        <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3 shrink-0">
            <div className="w-10 h-10 bg-accent/15 rounded-full flex items-center justify-center text-accent font-bold">
              ✦
            </div>
            <span className="font-serif text-lg font-bold tracking-wider text-foreground">
              CASA MOOD
            </span>
          </Link>

          <ul className="hidden lg:flex items-center gap-8 text-sm font-medium text-muted-foreground">
            <li>
              <a
                href="#features"
                className="hover:text-accent transition-colors"
              >
                Features
              </a>
            </li>
            <li>
              <a href="#how" className="hover:text-accent transition-colors">
                How It Works
              </a>
            </li>
            <li>
              <Link
                to="/vendor/store"
                onMouseEnter={prefetchStoreRoute}
                onFocus={prefetchStoreRoute}
                className="text-accent font-semibold hover:text-accent-hover transition-colors"
              >
                Store
              </Link>
            </li>
            <li>
              <a
                href="#vendors"
                className="hover:text-accent transition-colors"
              >
                Vendors
              </a>
            </li>
            <li>
              <a
                href="#testimonials"
                className="hover:text-accent transition-colors"
              >
                Testimonials
              </a>
            </li>
          </ul>

          <NavbarUserMenu />
        </div>
      </nav>

      {/* Editorial Split Hero */}
      <section
        id="hero"
        className="max-w-7xl mx-auto px-6 pt-14 pb-20 lg:pt-20 lg:pb-28"
      >
        <div className="grid lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 bg-card border border-border px-4 py-2 rounded-full shadow-xs text-sm font-medium text-foreground mb-6">
              <Sparkles size={15} className="text-accent" aria-hidden="true" />
              AI-Powered Interior Design Platform
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.12] text-foreground">
              Turn Interior Designs <br />
              Into <span className="text-accent">Real Market</span> <br />
              <span className="text-muted-foreground">Costs</span> Instantly
            </h1>

            <p className="mt-6 text-lg text-muted-foreground max-w-xl leading-relaxed">
              Upload your 2D design, let AI detect furniture automatically, and
              get matched with real products from Egyptian market vendors.
              Generate professional catalogs in minutes, not days.
            </p>

            <div className="mt-9 flex flex-col sm:flex-row gap-4">
              <Link
                to="/dashboard/upload"
                onMouseEnter={prefetchUploadRoute}
                onFocus={prefetchUploadRoute}
                className="inline-flex items-center justify-center gap-2.5 bg-accent hover:bg-accent-hover text-white px-7 py-3.5 rounded-xl font-semibold shadow-md hover:shadow-lg transition-all"
              >
                <Upload size={18} aria-hidden="true" />
                Upload Design
              </Link>

              <button
                type="button"
                onClick={() => navigate("/vendor/store")}
                onMouseEnter={prefetchStoreRoute}
                onFocus={prefetchStoreRoute}
                className="inline-flex items-center justify-center gap-2 bg-card border border-border hover:border-accent/50 text-foreground px-7 py-3.5 rounded-xl font-semibold shadow-xs hover:shadow-md transition-all"
              >
                Explore Vendors
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </div>

            <div className="mt-12 pt-8 border-t border-border/80 grid grid-cols-3 gap-6 max-w-lg">
              <div>
                <p className="font-serif text-2xl font-bold text-foreground">
                  500+
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Egyptian Designers
                </p>
              </div>
              <div>
                <p className="font-serif text-2xl font-bold text-foreground">
                  1,000+
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Verified Products
                </p>
              </div>
              <div>
                <p className="font-serif text-2xl font-bold text-accent">
                  &lt; 30s
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  AI Cost Estimate
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative rounded-3xl overflow-hidden shadow-xl border border-border bg-card">
              <img
                src={optimizeImage(
                  "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6",
                  800
                )}
                alt="Curated warm modern living room interior"
                width={640}
                height={520}
                decoding="async"
                fetchPriority="high"
                className="w-full h-[380px] sm:h-[440px] object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-foreground/60 via-transparent to-transparent pointer-events-none" />

              <div className="absolute bottom-5 left-5 right-5 bg-card/95 backdrop-blur-md rounded-2xl p-4 shadow-lg border border-border/80 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                    AI Estimate Ready
                  </p>
                  <p className="font-serif font-bold text-foreground text-base mt-0.5">
                    Modern Living Room
                  </p>
                  <p className="text-xs text-muted-foreground">
                    4 matched pieces · Verified vendors
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs text-muted-foreground">Est. Total</p>
                  <p className="font-bold text-accent text-lg">31,000 EGP</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how" className="py-24 bg-card border-y border-border/60">
        <div className="max-w-7xl mx-auto px-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
            Simple Workflow
          </p>
          <h2 className="mt-2 text-3xl md:text-5xl font-bold text-foreground">
            How It Works
          </h2>
          <p className="mt-4 text-muted-foreground max-w-xl mx-auto">
            Transform your interior design workflow in three streamlined steps
          </p>

          <div className="mt-16 grid md:grid-cols-3 gap-8">
            {STEPS.map((step) => (
              <div
                key={step.num}
                className="bg-background rounded-2xl p-9 text-left border border-border/70 hover:border-accent/40 hover:shadow-lg transition-all duration-200"
              >
                <span className="inline-block font-serif text-4xl font-bold text-accent/90">
                  {step.num}
                </span>
                <h3 className="mt-5 text-xl font-semibold text-foreground">
                  {step.title}
                </h3>
                <p className="mt-3 text-muted-foreground leading-relaxed text-[15px]">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why CASA MOOD */}
      <section id="features" className="py-24 bg-muted/60">
        <div className="max-w-7xl mx-auto px-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
            Built For Designers
          </p>
          <h2 className="mt-2 text-3xl md:text-5xl font-bold text-foreground">
            Why CASA MOOD
          </h2>
          <p className="mt-4 text-muted-foreground max-w-xl mx-auto">
            Everything you need to move from 2D concept to verified client quote
          </p>

          <div className="mt-16 grid md:grid-cols-2 lg:grid-cols-3 gap-7">
            {FEATURES.map((f) => (
              <FeatureCard key={f.title} {...f} />
            ))}
          </div>
        </div>
      </section>

      {/* Featured Vendors */}
      <section id="vendors" className="py-24 bg-background">
        <div className="max-w-7xl mx-auto px-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
            Egyptian Market Network
          </p>
          <h2 className="mt-2 text-3xl md:text-5xl font-bold text-foreground">
            Featured Vendors
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Trusted Egyptian furniture suppliers with verified products
          </p>

          <div className="mt-16 grid sm:grid-cols-2 lg:grid-cols-4 gap-7">
            {FEATURED_VENDORS.map((vendor) => (
              <div
                key={vendor.name}
                className="bg-card rounded-2xl p-9 border border-border/70 shadow-xs hover:shadow-lg hover:-translate-y-1 transition-all duration-200"
              >
                <div
                  className="w-16 h-16 mx-auto rounded-full flex items-center justify-center text-white text-xl font-serif font-bold mb-5 shadow-sm"
                  style={{
                    background: "linear-gradient(135deg,#d97757,#5e6b5f)",
                  }}
                >
                  {vendor.initials}
                </div>
                <h3 className="text-lg font-semibold text-foreground">
                  {vendor.name}
                </h3>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  {vendor.products}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section id="testimonials" className="py-24 bg-muted/60">
        <div className="max-w-7xl mx-auto px-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
            Social Proof
          </p>
          <h2 className="mt-2 text-3xl md:text-5xl font-bold text-foreground">
            What Designers Say
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Join hundreds of interior designers who trust CASA MOOD
          </p>

          <div className="mt-16 grid md:grid-cols-2 gap-8">
            {TESTIMONIALS.map((t) => (
              <div
                key={t.name}
                className="bg-card rounded-2xl p-9 border border-border/70 shadow-xs hover:shadow-lg transition-all duration-200 text-left flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-1 text-accent mb-5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        size={16}
                        className="fill-accent text-accent"
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  <p className="text-foreground text-base leading-relaxed italic">
                    &ldquo;{t.quote}&rdquo;
                  </p>
                </div>

                <div className="mt-7 pt-6 border-t border-border/70 flex items-center gap-4">
                  <img
                    src={optimizeImage(t.image, 128)}
                    alt={t.name}
                    width={56}
                    height={56}
                    loading="lazy"
                    decoding="async"
                    className="w-14 h-14 rounded-full object-cover border border-border"
                  />
                  <div>
                    <h3 className="text-base font-semibold text-foreground">
                      {t.name}
                    </h3>
                    <p className="text-sm text-muted-foreground">{t.role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section
        className="py-24 text-center"
        style={{
          background: "linear-gradient(135deg,#c76f56,#5e6b5f)",
        }}
      >
        <div className="max-w-4xl mx-auto px-6">
          <h2 className="text-3xl md:text-5xl font-bold text-white">
            Ready to Transform Your Workflow?
          </h2>
          <p className="mt-5 text-lg text-white/90 max-w-2xl mx-auto">
            Join CASA MOOD today and start creating accurate, print-ready
            catalogs in minutes.
          </p>
          <button
            type="button"
            onClick={() => navigate(ctaPath)}
            className="mt-10 inline-flex items-center gap-2 bg-card text-accent px-9 py-4 rounded-full text-base font-semibold shadow-xl hover:scale-105 transition duration-200"
          >
            Get Started Free
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-background pt-16 pb-10 border-t border-border/80">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-10">
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center text-white font-bold"
                  style={{
                    background: "linear-gradient(135deg,#c76f56,#5e6b5f)",
                  }}
                >
                  ✦
                </div>
                <span className="font-serif text-lg font-bold text-foreground">
                  CASA MOOD
                </span>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                AI-powered interior design cost estimation platform for the
                Egyptian furniture market.
              </p>
            </div>

            <div>
              <h4 className="font-semibold text-foreground mb-4">Product</h4>
              <ul className="space-y-2.5 text-sm text-muted-foreground">
                <li>
                  <a href="#features" className="hover:text-accent transition">
                    Features
                  </a>
                </li>
                <li>
                  <a href="#how" className="hover:text-accent transition">
                    How It Works
                  </a>
                </li>
                <li>
                  <Link
                    to="/vendor/store"
                    className="hover:text-accent transition"
                  >
                    Store
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-foreground mb-4">Workspace</h4>
              <ul className="space-y-2.5 text-sm text-muted-foreground">
                <li>
                  <Link
                    to="/dashboard/upload"
                    className="hover:text-accent transition"
                  >
                    Upload Design
                  </Link>
                </li>
                <li>
                  <Link
                    to="/dashboard/projects"
                    className="hover:text-accent transition"
                  >
                    My Projects
                  </Link>
                </li>
                <li>
                  <Link
                    to="/dashboard/catalogs"
                    className="hover:text-accent transition"
                  >
                    My Catalogs
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-foreground mb-4">Legal</h4>
              <ul className="space-y-2.5 text-sm text-muted-foreground">
                <li>Privacy Policy</li>
                <li>Terms of Service</li>
              </ul>
            </div>
          </div>

          <div className="border-t border-border mt-12 pt-6 text-center text-sm text-muted-foreground">
            © 2026 CASA MOOD. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  )
}

export default App
