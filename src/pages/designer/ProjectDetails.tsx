import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type SyntheticEvent,
} from "react"
import { useNavigate, useParams } from "react-router-dom"
import { Box, Image as ImageIcon, Sparkles, X } from "lucide-react"
import {
  calculateCatalogTotals,
  formatCurrency,
} from "@/services/catalogService"
import { getApiErrorMessage } from "@/services/api"
import {
  useCreateProposalMutation,
  useProjectQuery,
} from "@/queries/projects"
import DetectedItemsList from "@/components/DetectedItemsList"
import { optimizeImage } from "@/utils/image"
import { getCachedProjectPhoto } from "@/utils/room3d/uploadedPhotoCache"
import { prefetchRoomPhotoAnalysis } from "@/utils/room3d/visionAnalyzer"
import type { MatchedProduct, ProjectSelectedProduct } from "@/schemas/api"

const Room3DViewer = lazy(() => import("@/components/Room3DViewer"))

function prefetchRoom3DViewer(): void {
  void import("@/components/Room3DViewer")
}

export default function ProjectDetails() {
  const navigate = useNavigate()
  const { id = "" } = useParams<{ id: string }>()

  const {
    data: project,
    isLoading: projectLoading,
    isError: isProjectError,
  } = useProjectQuery(id)

  const createProposalMutation = useCreateProposalMutation()
  const [mutationError, setMutationError] = useState<string | null>(null)
  const projectError =
    mutationError ?? (isProjectError ? "Failed to load project." : null)

  const [budgetOverride, setBudgetOverride] = useState<number | string | null>(null)
  const [productsOverride, setProductsOverride] = useState<
    ProjectSelectedProduct[] | null
  >(null)
  const [selectedMatchedOverride, setSelectedMatchedOverride] = useState<
    Record<string, boolean> | null
  >(null)
  const [expandedItem, setExpandedItem] = useState<string | null>(null)
  const [viewProduct, setViewProduct] = useState<MatchedProduct | null>(null)
  const [viewMode, setViewMode] = useState<"2d" | "3d">("2d")

  const initialSelectedMatched = useMemo(() => {
    const map: Record<string, boolean> = {}
    if (project?.selectedProducts) {
      for (const sp of project.selectedProducts) {
        map[sp.mapKey] = true
      }
    }
    return map
  }, [project])

  const budget = budgetOverride ?? project?.customerBudget ?? 0
  const products = useMemo(
    () => productsOverride ?? project?.selectedProducts ?? [],
    [productsOverride, project?.selectedProducts]
  )
  const selectedMatched = selectedMatchedOverride ?? initialSelectedMatched

  const detectedItems = useMemo(
    () => project?.detectedObjects ?? [],
    [project?.detectedObjects]
  )

  const roomSourceImageUrl =
    getCachedProjectPhoto(id) ||
    project?.imageUrl ||
    project?.detection_Image_Url

  // Start AI 3D scene analysis + warm the 3D viewer bundle silently in the background
  // as soon as the project loads so tapping "3D Room View" on mobile/desktop is instant!
  useEffect(() => {
    const timer = window.setTimeout(prefetchRoom3DViewer, 200)
    if (roomSourceImageUrl) {
      prefetchRoomPhotoAnalysis(roomSourceImageUrl, detectedItems)
    }
    return () => window.clearTimeout(timer)
  }, [roomSourceImageUrl, detectedItems])

  const quantitiesById = useMemo(() => {
    const map: Record<string, number> = {}
    for (const p of products) {
      map[p.id] = p.quantity
    }
    return map
  }, [products])

  const totals = useMemo(
    () => calculateCatalogTotals(products, budget),
    [budget, products]
  )

  const handleToggleExpand = useCallback((itemId: string) => {
    setExpandedItem((curr) => (curr === itemId ? null : itemId))
  }, [])

  const toggleMatchedProduct = useCallback(
    (detectedId: string, mp: MatchedProduct) => {
      const key = `${detectedId}-${mp.id}`
      setSelectedMatchedOverride((prev) => {
        const base = prev ?? initialSelectedMatched
        const updated = { ...base }
        if (updated[key]) {
          delete updated[key]
          setProductsOverride((curr) =>
            (curr ?? project?.selectedProducts ?? []).filter(
              (p) => p.id !== mp.id
            )
          )
        } else {
          updated[key] = true
          setProductsOverride((curr) => {
            const list = curr ?? project?.selectedProducts ?? []
            if (list.find((p) => p.id === mp.id)) return list
            return [
              ...list,
              {
                ...mp,
                quantity: 1,
                mapKey: key,
                sku: `MAT-${mp.id}`,
              },
            ]
          })
        }
        return updated
      })
    },
    [initialSelectedMatched, project?.selectedProducts]
  )

  const updateMatchedQuantity = useCallback(
    (mpId: string, delta: number) => {
      setProductsOverride((curr) =>
        (curr ?? project?.selectedProducts ?? []).map((p) =>
          p.id === mpId
            ? { ...p, quantity: Math.max(1, p.quantity + delta) }
            : p
        )
      )
    },
    [project?.selectedProducts]
  )

  const handleViewProduct = useCallback((mp: MatchedProduct) => {
    setViewProduct(mp)
  }, [])

  const generateCatalog = async () => {
    setMutationError(null)
    try {
      const proposalId = await createProposalMutation.mutateAsync({
        projectId: id,
        products: products.map((p) => ({
          id: p.id,
          quantity: p.quantity,
        })),
      })
      navigate(`/dashboard/catalog/${proposalId}`)
    } catch (err: unknown) {
      console.error(err)
      setMutationError(
        "Failed to create proposal. " + getApiErrorMessage(err, "Unknown error")
      )
    }
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-semibold text-accent">
            AI Analysis Complete
          </p>
          {projectLoading ? (
            <div className="h-9 w-64 bg-gray-200 rounded-xl animate-pulse mt-1" />
          ) : (
            <h1 className="text-3xl font-bold text-foreground">
              {project?.name || "Modern Living Room"}
            </h1>
          )}
          <p className="mt-1 text-muted-foreground">
            Project #{id}
            {project?.roomType ? ` | ${project.roomType}` : ""} | Select
            products and set your budget
          </p>
        </div>
        <button
          onClick={generateCatalog}
          className="rounded-full bg-accent px-6 py-3 font-semibold text-white shadow-sm transition hover:opacity-90"
        >
          Generate Catalog
        </button>
      </div>

      {projectError && (
        <div className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
          {projectError}
        </div>
      )}

      {/* AI Detection Results */}
      <div className="rounded-2xl bg-card p-6 shadow-sm">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <Sparkles size={18} aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-xl font-semibold">AI Detection Results</h2>
              <p className="text-sm text-muted-foreground">
                {detectedItems.length} items identified
              </p>
            </div>
          </div>

          <div
            className="inline-flex w-full sm:w-fit items-center rounded-full bg-muted p-1 border border-border"
            role="group"
            aria-label="Room visualization mode"
          >
            <button
              type="button"
              aria-pressed={viewMode === "2d"}
              onClick={() => setViewMode("2d")}
              className={`flex-1 sm:flex-initial justify-center inline-flex items-center gap-1.5 rounded-full px-4 py-2 sm:py-1.5 text-xs font-semibold transition ${
                viewMode === "2d"
                  ? "bg-accent text-white shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <ImageIcon size={14} aria-hidden="true" />
              2D Detection
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "3d"}
              onMouseEnter={prefetchRoom3DViewer}
              onFocus={prefetchRoom3DViewer}
              onTouchStart={prefetchRoom3DViewer}
              onClick={() => setViewMode("3d")}
              className={`flex-1 sm:flex-initial justify-center inline-flex items-center gap-1.5 rounded-full px-4 py-2 sm:py-1.5 text-xs font-semibold transition ${
                viewMode === "3d"
                  ? "bg-accent text-white shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Box size={14} aria-hidden="true" />
              3D Room View
            </button>
          </div>
        </div>

        <div className="relative">
          {projectLoading ? (
            <div className="w-full h-96 bg-gray-100 animate-pulse rounded-2xl flex flex-col items-center justify-center gap-3">
              <div className="w-12 h-12 rounded-full border-4 border-[#d97757] border-t-transparent animate-spin" />
              <p className="text-accent font-medium animate-pulse">
                Loading analysis image...
              </p>
            </div>
          ) : viewMode === "3d" ? (
            <Suspense
              fallback={
                <div className="w-full min-h-[380px] sm:aspect-video rounded-2xl bg-muted border border-border flex flex-col items-center justify-center gap-3">
                  <div className="w-10 h-10 rounded-full border-4 border-accent border-t-transparent animate-spin" />
                  <p className="text-sm font-medium text-muted-foreground">
                    Loading 3D Room Viewer...
                  </p>
                </div>
              }
            >
              <Room3DViewer
                roomType={project?.roomType}
                sourceImageUrl={roomSourceImageUrl}
                detectedItems={detectedItems}
                selectedProducts={products}
                onSelectProduct={handleViewProduct}
              />
            </Suspense>
          ) : (
            <div className="relative">
              <img
                src={optimizeImage(
                  project?.detection_Image_Url || project?.imageUrl,
                  1200
                )}
                alt="Detected room"
                decoding="async"
                fetchPriority="high"
                className="w-full h-auto aspect-video object-cover rounded-2xl shadow-inner border border-border"
                onError={(e: SyntheticEvent<HTMLImageElement>) => {
                  e.currentTarget.onerror = null
                  e.currentTarget.src =
                    "https://images.unsplash.com/photo-1505691938895-1758d7feb511?w=1200&q=70&auto=format&fit=crop"
                }}
              />
              <button
                type="button"
                onMouseEnter={prefetchRoom3DViewer}
                onTouchStart={prefetchRoom3DViewer}
                onClick={() => setViewMode("3d")}
                className="absolute bottom-3 right-3 inline-flex items-center gap-2 rounded-full bg-accent hover:bg-accent-hover text-white px-4 py-2 text-xs sm:text-sm font-semibold shadow-lg transition"
              >
                <Box size={15} aria-hidden="true" />
                <span>Open in 3D Room</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Grid */}
      <section className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {/* Matched Products */}
          <div className="rounded-2xl bg-card shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-6 py-5 border-b">
              <div>
                <h2 className="text-xl font-bold text-foreground">
                  Matched Products
                </h2>
                <p className="text-sm text-muted-foreground">
                  Products matched from detected items in your room photo
                </p>
              </div>
              <span className="bg-accent/10 text-accent text-xs font-bold px-3 py-1.5 rounded-full">
                {detectedItems.length} detected
              </span>
            </div>

            <DetectedItemsList
              items={detectedItems}
              expandedItem={expandedItem}
              selectedMatched={selectedMatched}
              quantitiesById={quantitiesById}
              onToggleExpand={handleToggleExpand}
              onToggleProduct={toggleMatchedProduct}
              onUpdateQuantity={updateMatchedQuantity}
              onViewProduct={handleViewProduct}
            />
          </div>
        </div>

        {/* Sidebar */}
        <aside className="space-y-6">
          <div className="rounded-2xl bg-card p-6 shadow-sm">
            <h2 className="text-xl font-bold text-foreground">Budget Input</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Enter the available budget for this catalog.
            </p>
            <label className="mt-5 flex items-center gap-3 rounded-2xl border bg-[#fffaf7] px-4 py-3">
              <span className="font-semibold text-accent">EGP</span>
              <input
                type="number"
                min="0"
                value={budget}
                onChange={(event) => setBudgetOverride(event.target.value)}
                className="w-full bg-transparent text-xl font-bold outline-none"
              />
            </label>
          </div>

          <div className="rounded-2xl bg-card p-6 shadow-sm">
            <h2 className="text-xl font-bold text-foreground">Live Pricing</h2>
            <div className="mt-5 space-y-3 text-sm">
              <SummaryRow
                label="Subtotal"
                value={formatCurrency(totals.subtotal)}
              />
              <SummaryRow
                label="VAT (14%)"
                value={formatCurrency(totals.tax)}
              />
              <SummaryRow
                label="Delivery & installation"
                value={formatCurrency(totals.fees)}
              />
              <hr />
              <SummaryRow
                label="Final total"
                value={formatCurrency(totals.total)}
                strong
              />
              <div
                className={`rounded-2xl p-4 font-bold ${
                  totals.isOverBudget
                    ? "bg-red-50 text-red-600"
                    : "bg-green-50 text-green-700"
                }`}
              >
                {totals.isOverBudget
                  ? `Over budget by ${formatCurrency(Math.abs(totals.remainingBudget))}`
                  : `${formatCurrency(totals.remainingBudget)} remaining`}
              </div>
            </div>
          </div>
        </aside>
      </section>

      {/* Product Detail Popup */}
      {viewProduct && (
        <div
          className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4"
          onClick={() => setViewProduct(null)}
        >
          <div
            className="bg-card rounded-2xl w-80 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b">
              <h3 className="font-bold text-foreground truncate pr-2">
                {viewProduct.name}
              </h3>
              <button
                onClick={() => setViewProduct(null)}
                className="rounded-full p-1 hover:bg-gray-100 transition text-gray-400"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <div className="w-full h-48 overflow-hidden bg-gray-100">
              <img
                src={optimizeImage(viewProduct.image, 400)}
                alt={viewProduct.name}
                width={320}
                height={192}
                decoding="async"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="px-5 py-4 space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Vendor</span>
                <span className="font-semibold text-foreground">
                  {viewProduct.vendor || "CASA MOOD"}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Category</span>
                <span className="text-foreground">
                  {viewProduct.category || "General"}
                </span>
              </div>
              {viewProduct.material && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Material</span>
                  <span className="text-foreground font-medium">
                    {viewProduct.material}
                  </span>
                </div>
              )}
              {viewProduct.dimensions && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Dimensions</span>
                  <span className="text-foreground font-medium">
                    {viewProduct.dimensions}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Price</span>
                <span className="font-bold text-accent">
                  {formatCurrency(viewProduct.price)}
                </span>
              </div>
              {viewProduct.description && (
                <div className="pt-2 border-t border-border">
                  <p className="text-gray-400 text-[10px] uppercase font-bold mb-1 tracking-wider">
                    Description
                  </p>
                  <p className="text-muted-foreground text-xs leading-relaxed max-h-24 overflow-y-auto">
                    {viewProduct.description}
                  </p>
                </div>
              )}
            </div>
            <div className="px-5 pb-5">
              <button
                onClick={() => setViewProduct(null)}
                className="w-full rounded-xl bg-accent py-2.5 text-sm font-semibold text-white hover:opacity-90 transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

interface SummaryRowProps {
  label: string
  value: string
  strong?: boolean
}

function SummaryRow({ label, value, strong = false }: SummaryRowProps) {
  return (
    <div
      className={`flex items-center justify-between gap-4 ${
        strong ? "text-lg font-bold text-accent" : ""
      }`}
    >
      <span>{label}</span>
      <span>{value}</span>
    </div>
  )
}
