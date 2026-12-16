import { memo } from "react"
import { ChevronDown, ChevronUp, Eye } from "lucide-react"
import { formatCurrency } from "@/services/catalogService"
import { optimizeImage } from "@/utils/image"
import type { DetectedObjectItem, MatchedProduct } from "@/schemas/api"

interface MatchedProductRowProps {
  detectedId: string
  product: MatchedProduct
  isChecked: boolean
  quantity: number
  onToggle: (detectedId: string, product: MatchedProduct) => void
  onUpdateQuantity: (productId: string, delta: number) => void
  onViewProduct: (product: MatchedProduct) => void
}

const MatchedProductRow = memo(function MatchedProductRow({
  detectedId,
  product,
  isChecked,
  quantity,
  onToggle,
  onUpdateQuantity,
  onViewProduct,
}: MatchedProductRowProps) {
  return (
    <div
      className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${
        isChecked
          ? "border-[#d97757] bg-accent/5"
          : "border-border bg-gray-50"
      }`}
    >
      <input
        type="checkbox"
        checked={isChecked}
        onChange={() => onToggle(detectedId, product)}
        className="w-4 h-4 accent-[#d97757] shrink-0 cursor-pointer"
      />
      <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 border border-border">
        <img
          src={optimizeImage(product.image, 96)}
          alt={product.name}
          width={40}
          height={40}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover"
        />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-foreground truncate">
          {product.name}
        </p>
        <p className="text-xs text-gray-400">{product.vendor}</p>
      </div>
      <span className="text-sm font-bold text-accent shrink-0">
        {formatCurrency(product.price)}
      </span>
      {isChecked && (
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onUpdateQuantity(product.id, -1)}
            className="w-6 h-6 rounded-md border border-border bg-card text-muted-foreground hover:border-[#d97757] hover:text-accent transition text-sm font-bold flex items-center justify-center"
          >
            −
          </button>
          <span className="w-6 text-center text-sm font-semibold text-foreground">
            {quantity}
          </span>
          <button
            type="button"
            onClick={() => onUpdateQuantity(product.id, 1)}
            className="w-6 h-6 rounded-md border border-border bg-card text-muted-foreground hover:border-[#d97757] hover:text-accent transition text-sm font-bold flex items-center justify-center"
          >
            +
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={() => onViewProduct(product)}
        className="p-1.5 rounded-lg border border-border text-gray-400 hover:text-accent hover:border-[#d97757] transition shrink-0"
        aria-label={`View details for ${product.name}`}
      >
        <Eye size={15} />
      </button>
    </div>
  )
})

interface DetectedItemsListProps {
  items: DetectedObjectItem[]
  expandedItem: string | null
  selectedMatched: Record<string, boolean>
  quantitiesById: Record<string, number>
  onToggleExpand: (id: string) => void
  onToggleProduct: (detectedId: string, product: MatchedProduct) => void
  onUpdateQuantity: (productId: string, delta: number) => void
  onViewProduct: (product: MatchedProduct) => void
}

const DetectedItemsList = memo(function DetectedItemsList({
  items,
  expandedItem,
  selectedMatched,
  quantitiesById,
  onToggleExpand,
  onToggleProduct,
  onUpdateQuantity,
  onViewProduct,
}: DetectedItemsListProps) {
  return (
    <div className="divide-y overflow-y-auto" style={{ maxHeight: "420px" }}>
      {items.map((item) => {
        const isExpanded = expandedItem === item.id
        const selectedCount = item.matchedProducts.filter(
          (mp) => selectedMatched[`${item.id}-${mp.id}`]
        ).length

        return (
          <div key={item.id} className="p-5">
            <div
              className="flex items-center gap-4 cursor-pointer select-none"
              onClick={() => onToggleExpand(item.id)}
            >
              <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-border shrink-0 bg-gray-100">
                {item.cropUrl ? (
                  <img
                    src={optimizeImage(item.cropUrl, 128)}
                    alt={`croppedimg-${item.label}`}
                    width={64}
                    height={64}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full animate-pulse bg-gray-200 rounded-xl" />
                )}
                <div className="absolute inset-0 border-2 border-[#d97757] rounded-xl opacity-50 pointer-events-none" />
              </div>

              <div className="flex-1 min-w-0">
                <p className="font-semibold text-foreground">{item.label}</p>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <span className="text-xs bg-gray-100 text-muted-foreground px-2 py-0.5 rounded-full">
                    {item.category}
                  </span>
                  {selectedCount > 0 && (
                    <span className="text-xs bg-accent/10 text-accent font-semibold px-2 py-0.5 rounded-full">
                      {selectedCount} selected
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-sm text-accent font-medium shrink-0">
                <span>{item.matchedProducts.length} matches</span>
                {isExpanded ? (
                  <ChevronUp size={16} />
                ) : (
                  <ChevronDown size={16} />
                )}
              </div>
            </div>

            {isExpanded && (
              <div className="mt-4 ml-20 space-y-2">
                {item.matchedProducts.length === 0 ? (
                  <div className="p-4 text-center rounded-xl border border-dashed border-border bg-gray-50/50">
                    <p className="text-sm text-gray-400 italic">
                      No high-confidence matches found (Similarity {">"} 50%)
                    </p>
                  </div>
                ) : (
                  item.matchedProducts.map((mp) => {
                    const key = `${item.id}-${mp.id}`
                    const isChecked = !!selectedMatched[key]
                    return (
                      <MatchedProductRow
                        key={mp.id}
                        detectedId={item.id}
                        product={mp}
                        isChecked={isChecked}
                        quantity={quantitiesById[mp.id] ?? 1}
                        onToggle={onToggleProduct}
                        onUpdateQuantity={onUpdateQuantity}
                        onViewProduct={onViewProduct}
                      />
                    )
                  })
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
})

export default DetectedItemsList
