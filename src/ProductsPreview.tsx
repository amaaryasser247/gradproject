import { useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { optimizeImage } from "@/utils/image"

interface PreviewProductState {
  id?: string | number
  name: string
  category?: string
  size?: string
  price: string | number
  stock?: number
  image: string
}

export default function ProductPreview() {
  const { state } = useLocation()
  const product = state as PreviewProductState | null
  const navigate = useNavigate()
  const [imgLoaded, setImgLoaded] = useState(false)

  if (!product) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <p className="text-gray-400 text-lg">No product selected.</p>
      </div>
    )
  }

  const stockCount = product.stock ?? 0
  const stockColor =
    stockCount > 20
      ? { bg: "bg-green-100", text: "text-green-600", label: "In Stock" }
      : stockCount > 5
      ? { bg: "bg-yellow-100", text: "text-yellow-600", label: "Low Stock" }
      : { bg: "bg-red-100", text: "text-red-500", label: "Very Low" }

  const details = [
    { label: "Category", value: product.category ?? "Uncategorized" },
    { label: "Size", value: product.size ?? "N/A" },
    { label: "Price", value: product.price },
    { label: "Stock", value: `${stockCount} units` },
    { label: "Status", value: stockColor.label },
    { label: "Last Updated", value: "Recently" },
  ]

  return (
    <div className="flex">

      
      

      
      <div className=" w-full bg-background min-h-screen p-8">

        
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-accent mb-8 hover:opacity-75 transition group"
        >
          <svg
            className="w-4 h-4 group-hover:-translate-x-1 transition-transform"
            fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          <span className="text-sm font-semibold tracking-wide uppercase">Back to Products</span>
        </button>

        
        <div className="bg-card rounded-3xl shadow-sm border border-[#eee] overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-2">

            
            <div className="relative bg-[#faf7f4] flex items-center justify-center p-10 min-h-120">

              
              <div className="absolute inset-8 rounded-2xl border border-[#f0e6e0] opacity-60 pointer-events-none" />

              
              {!imgLoaded && (
                <div className="absolute inset-10 rounded-2xl bg-[#f0e6e0] animate-pulse" />
              )}

              <img
                src={optimizeImage(product.image, 600)}
                alt={product.name}
                width={384}
                height={288}
                decoding="async"
                fetchPriority="high"
                onLoad={() => setImgLoaded(true)}
                className={`relative z-10 w-full max-w-sm h-72 object-cover rounded-2xl shadow-lg transition-opacity duration-500 ${
                  imgLoaded ? "opacity-100" : "opacity-0"
                }`}
              />

              
              <span className={`absolute top-6 right-6 px-3 py-1.5 rounded-full text-xs font-semibold ${stockColor.bg} ${stockColor.text}`}>
                {product.stock} in stock
              </span>
            </div>

            
            <div className="p-10 flex flex-col justify-between">

              
              <div>
                <span className="inline-block bg-[#f7e8e2] text-accent px-3 py-1 rounded-full text-xs font-semibold mb-4">
                  {product.category}
                </span>

                <h1 className="text-4xl font-bold text-[#2f2f2f] leading-tight mb-2">
                  {product.name}
                </h1>

                <p className="text-accent text-3xl font-bold mt-4 mb-8">
                  {product.price}
                </p>

                
                <div className="h-px bg-[#f0e6e0] mb-8" />

                
                <div className="grid grid-cols-2 gap-y-6 gap-x-8">
                  {details.map(({ label, value }) => (
                    <div key={label}>
                      <p className="text-xs text-gray-400 uppercase tracking-widest mb-1">{label}</p>
                      <p className="text-[#2f2f2f] font-semibold">{value}</p>
                    </div>
                  ))}
                </div>
              </div>

              
              <div className="flex gap-3 mt-10">
                <button
                  onClick={() => navigate("/vendor/edit-product", { state: product })}
                  className="flex items-center gap-2 bg-accent text-white px-6 py-3 rounded-xl font-semibold hover:bg-[#c9673f] hover:scale-105 transition-all shadow"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
                  </svg>
                  Edit Product
                </button>

                <button
                  onClick={() => navigate(-1)}
                  className="flex items-center gap-2 border border-[#f0e6e0] text-[#2f2f2f] px-6 py-3 rounded-xl font-semibold hover:bg-[#faf7f4] transition-all"
                >
                  Close Preview
                </button>
              </div>

            </div>
          </div>
        </div>

      </div>
    </div>
  )
}