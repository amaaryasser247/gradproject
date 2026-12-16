import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { getApiErrorMessage } from "./services/api"
import { deleteProduct, getProducts } from "./services/productService"

interface RawProduct {
  id?: string | number
  productId?: string | number
  name?: string
  productName?: string
  price?: number | string
  unitPrice?: number | string
  priceEgp?: number | string
  category?: string | { name?: string }
  categoryName?: string
  size?: string
  dimensions?: string
  length?: number | string
  width?: number | string
  height?: number | string
  stock?: number | string
  quantity?: number | string
  stockQuantity?: number | string
  image?: string
  imageUrl?: string
  photoUrl?: string
}

interface ProductItem {
  id: string | number
  name: string
  category: string
  price: string
  size: string
  stock: number
  image: string
}

function unwrapList(data: unknown): RawProduct[] {
  if (Array.isArray(data)) return data as RawProduct[]
  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>
    if (Array.isArray(obj.data)) return obj.data as RawProduct[]
    if (Array.isArray(obj.items)) return obj.items as RawProduct[]
    if (Array.isArray(obj.products)) return obj.products as RawProduct[]
  }
  return []
}

function normalizeProduct(product: RawProduct): ProductItem {
  const price = product.price ?? product.unitPrice ?? product.priceEgp ?? 0
  const size =
    product.size ||
    product.dimensions ||
    [product.length, product.width, product.height].filter(Boolean).join("x")

  const categoryName =
    typeof product.category === "object" && product.category !== null
      ? product.category.name
      : product.category

  return {
    id: product.id ?? product.productId ?? "",
    name: product.name ?? product.productName ?? "Untitled Product",
    category: categoryName ?? product.categoryName ?? "Uncategorized",
    price: typeof price === "number" ? `${price} EGP` : String(price),
    size: size || "N/A",
    stock: Number(product.stock ?? product.quantity ?? product.stockQuantity ?? 0),
    image:
      product.image ||
      product.imageUrl ||
      product.photoUrl ||
      "https://images.unsplash.com/photo-1586023492125-27b2c045efd7",
  }
}

export default function Products() {

  const navigate = useNavigate()

  const [search, setSearch] = useState("")
  const [category, setCategory] = useState("All Categories")
  const [stock, setStock] = useState("All Stock Status")

  const [products, setProducts] = useState<ProductItem[]>([])
  const [error, setError] = useState("")

  useEffect(() => {
    async function loadProducts() {
      try {
        const data = await getProducts()
        const apiProducts = unwrapList(data).map(normalizeProduct)

        if (apiProducts.length > 0) {
          setProducts(apiProducts)
        }
      } catch (error: unknown) {
        setError(getApiErrorMessage(error, "Showing sample products because products could not be loaded."))
      }
    }

    loadProducts()
  }, [])

  const categories = ["All Categories", ...new Set(products.map(p => p.category))]

  const filteredProducts = products.filter(p => {
    const matchSearch = p.name.toLowerCase().includes(search.toLowerCase())
    const matchCategory = category === "All Categories" || p.category === category

    const matchStock =
      stock === "All Stock Status" ||
      (stock === "In Stock" && p.stock > 5) ||
      (stock === "Low Stock" && p.stock <= 5)

    return matchSearch && matchCategory && matchStock
  })

  const handleDelete = async (id: string | number) => {
    setProducts(prev => prev.filter(p => p.id !== id))

    try {
      await deleteProduct(id)
    } catch (error: unknown) {
      setError(getApiErrorMessage(error, "Product was removed locally, but the API delete failed."))
    }
  }

  const handleEdit = (product: ProductItem) => {
    navigate("/vendor/edit-product", { state: product })
  }

  const handleView = (product: ProductItem) => {
    navigate("/vendor/product-preview", { state: product })
  }

  return (
    <div className="flex">

      

      <div className=" w-full bg-background min-h-screen p-8">

        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold text-[#2f2f2f]">Products</h1>

          <button
            onClick={() => navigate("/vendor/add-product")}
            className="bg-accent text-white px-5 py-2 rounded-xl shadow hover:scale-105 transition"
          >
            + Add Product
          </button>
        </div>

        {error && (
          <p className="mb-4 text-sm text-red-500">{error}</p>
        )}

        <div className="flex gap-4 mb-6">

          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products..."
            className="flex-1 bg-card border border-[#f0e6e0] p-3 rounded-xl outline-none focus:border-[#d97757]"
          />

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="bg-card border border-[#f0e6e0] p-3 rounded-xl"
          >
            {categories.map((c, i) => (
              <option key={i}>{c}</option>
            ))}
          </select>

          <select
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            className="bg-card border border-[#f0e6e0] p-3 rounded-xl"
          >
            <option>All Stock Status</option>
            <option>In Stock</option>
            <option>Low Stock</option>
          </select>

        </div>

        <div className="bg-card rounded-2xl shadow-sm border border-[#eee] overflow-hidden">

          <div className="grid grid-cols-6 px-6 py-4 text-sm text-muted-foreground bg-[#faf7f4]">
            <span>Product</span>
            <span>Category</span>
            <span>Price</span>
            <span>Size</span>
            <span>Stock</span>
            <span className="text-right">Actions</span>
          </div>

          {filteredProducts.map((p) => (
            <div
              key={p.id}
              className="grid grid-cols-6 px-6 py-5 items-center border-t hover:bg-[#faf7f4] transition"
            >

              <div className="flex items-center gap-3">
                <img src={p.image} alt={p.name} className="w-12 h-12 rounded-lg object-cover" />
                <div>
                  <p className="font-semibold text-[#2f2f2f]">{p.name}</p>
                  <p className="text-xs text-gray-400">Updated recently</p>
                </div>
              </div>

              <span className="bg-[#f7e8e2] text-accent px-3 py-1 rounded-full text-xs w-fit">
                {p.category}
              </span>

              <span className="font-semibold">{p.price}</span>

              <span className="text-muted-foreground">{p.size}</span>

              <span className={`px-3 py-1 rounded-full text-xs w-fit ${
                p.stock > 20
                  ? "bg-green-100 text-green-600"
                  : p.stock > 5
                  ? "bg-yellow-100 text-yellow-600"
                  : "bg-red-100 text-red-500"
              }`}>
                {p.stock} in stock
              </span>

              <div className="flex justify-end gap-4">

                
                <svg
                  onClick={() => handleView(p)}
                  className="w-5 h-5 cursor-pointer text-muted-foreground hover:text-accent"
                  fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"
                >
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>

                
                <svg
                  onClick={() => handleEdit(p)}
                  className="w-5 h-5 cursor-pointer text-muted-foreground hover:text-blue-500"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
                </svg>

                
                <svg
                  onClick={() => handleDelete(p.id)}
                  className="w-5 h-5 cursor-pointer text-muted-foreground hover:text-red-500"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-2 14H7L5 6" />
                  <path d="M10 11v6M14 11v6" />
                  <path d="M9 6V4h6v2" />
                </svg>

              </div>

            </div>
          ))}

        </div>

      </div>
    </div>
  )
}
