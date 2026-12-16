import { memo } from "react"
import { Camera, Trash2 } from "lucide-react"
import { formatCurrency, type CatalogProduct } from "@/services/catalogService"
import { optimizeImage } from "@/utils/image"

interface CatalogProductCardProps {
  product: CatalogProduct
  onUpdateQuantity: (productId: string, rawQuantity: string) => void
  onRemoveProduct: (productId: string) => void
  onUpdateImage: (productId: string, file: File | undefined) => void
}

const CatalogProductCard = memo(function CatalogProductCard({
  product,
  onUpdateQuantity,
  onRemoveProduct,
  onUpdateImage,
}: CatalogProductCardProps) {
  return (
    <article className="overflow-hidden rounded-2xl border bg-card shadow-sm">
      <div className="relative">
        <img
          src={optimizeImage(product.image, 600)}
          alt={product.name}
          width={600}
          height={256}
          loading="lazy"
          decoding="async"
          className="h-64 w-full object-cover"
        />
        <label className="no-print absolute bottom-4 right-4 flex cursor-pointer items-center gap-2 rounded-full bg-card/95 px-4 py-2 text-sm font-semibold text-accent shadow-sm transition hover:bg-[#fff7f4]">
          <Camera size={16} />
          Change Image
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) =>
              onUpdateImage(product.id, event.target.files?.[0])
            }
          />
        </label>
      </div>
      <div className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-accent">
              {product.category || "Product"}
              {product.matchScore > 0 && (
                <span className="ml-2 bg-green-100 text-green-700 px-2 py-0.5 rounded-full text-[10px]">
                  {product.matchScore}% Match
                </span>
              )}
            </p>
            <h3 className="text-lg font-bold text-foreground">{product.name}</h3>
            {product.matchedName && (
              <p className="text-xs text-blue-600 font-medium italic">
                Matched: {product.matchedName}
              </p>
            )}
            <p className="text-sm text-muted-foreground">
              by {product.vendor || "Vendor"}
            </p>
          </div>
          <button
            onClick={() => onRemoveProduct(product.id)}
            className="no-print rounded-full border p-2 text-red-500 hover:bg-red-50 transition"
            aria-label={`Remove ${product.name}`}
          >
            <Trash2 size={16} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-y-2 text-sm text-muted-foreground">
          <span>SKU</span>
          <span className="text-right text-foreground">
            {product.sku || "N/A"}
          </span>
          <span>Material</span>
          <span className="text-right text-foreground">
            {product.material || "N/A"}
          </span>
          <span>Dimensions</span>
          <span className="text-right text-foreground">
            {product.dimensions || "N/A"}
          </span>
        </div>

        <div className="grid gap-3 rounded-2xl bg-[#fffaf7] p-4 sm:grid-cols-3">
          <div>
            <p className="text-xs text-muted-foreground">Est. Price</p>
            <p className="font-bold text-accent">
              {formatCurrency(product.price)}
            </p>
          </div>
          <label>
            <span className="text-xs text-muted-foreground">
              Quantity ({product.unit || "unit"})
            </span>
            <input
              type="number"
              min="1"
              value={product.quantity}
              onChange={(event) =>
                onUpdateQuantity(product.id, event.target.value)
              }
              className="mt-1 w-full rounded-xl border bg-card px-3 py-2 font-semibold outline-none focus:border-[#C1714A]"
            />
          </label>
          <div>
            <p className="text-xs text-muted-foreground">Line total</p>
            <p className="font-bold text-foreground">
              {formatCurrency(product.price * product.quantity)}
            </p>
          </div>
        </div>
      </div>
    </article>
  )
})

export default CatalogProductCard
