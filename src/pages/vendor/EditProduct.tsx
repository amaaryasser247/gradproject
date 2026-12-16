import { useEffect, useRef, useState, type ChangeEvent } from "react"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useLocation, useNavigate } from "react-router-dom"
import { getApiErrorMessage } from "@/services/api"
import { useUpdateProductMutation } from "@/queries/products"
import { compressImage, optimizeImage } from "@/utils/image"
import {
  editProductSchema,
  getCategoryId,
  type EditProductInput,
  type EditProductValues,
} from "@/schemas/product.schema"

interface EditProductLocationState {
  id: string | number
  name?: string
  price?: string | number
  category?: string
  size?: string
  stock?: string | number
  image?: string
}

function parseNumericPrice(raw: string | number | undefined): string {
  if (raw === undefined || raw === null) return ""
  if (typeof raw === "number") return String(raw)
  return raw.replace(/[^0-9.]+/g, "")
}

export default function EditProduct() {
  const location = useLocation()
  const navigate = useNavigate()

  const product = location.state as EditProductLocationState | null
  const [image, setImage] = useState(product?.image || "")
  const blobUrlRef = useRef<string | null>(null)
  const [submitError, setSubmitError] = useState("")
  const updateProductMutation = useUpdateProductMutation()

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<EditProductInput, unknown, EditProductValues>({
    resolver: zodResolver(editProductSchema),
    defaultValues: {
      name: product?.name || "",
      price: parseNumericPrice(product?.price),
      category: product?.category || "",
      size: product?.size || "",
      stock: product?.stock != null ? String(product.stock) : "",
    },
  })

  const watchedName = useWatch({ control, name: "name" })

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current)
    }
  }, [])

  if (!product) {
    return (
      <div className="p-10">
        <h2 className="text-xl font-semibold mb-4">No product data</h2>
        <button
          onClick={() => navigate("/vendor/products")}
          className="bg-accent text-white px-6 py-2 rounded-full"
        >
          Go Back
        </button>
      </div>
    )
  }

  const handleImageChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current)
    const preview = URL.createObjectURL(file)
    blobUrlRef.current = preview
    setImage(preview)
    setValue("image", file, { shouldValidate: true })
  }

  const onSubmit = async (values: EditProductValues) => {
    setSubmitError("")

    const formData = new FormData()
    formData.append("Name", values.name)
    formData.append("Price", String(values.price))
    formData.append("Stock", String(values.stock))
    if (values.category) {
      formData.append("CategoryId", String(getCategoryId(values.category)))
    }
    if (values.size) {
      formData.append("Dimensions", values.size)
    }
    if (values.image) {
      const uploadImage = await compressImage(values.image)
      formData.append("Image", uploadImage)
    }

    try {
      await updateProductMutation.mutateAsync({ id: product.id, formData })
      navigate("/vendor/products")
    } catch (error: unknown) {
      setSubmitError(
        getApiErrorMessage(error, "Unable to update product. Please try again.")
      )
    }
  }

  return (
    <div className="flex">
      <div className="w-full bg-background min-h-screen p-10">
        <button
          onClick={() => navigate("/vendor/products")}
          className="flex items-center gap-2 text-accent mb-8 hover:opacity-75 transition group"
        >
          <svg
            className="w-4 h-4 group-hover:-translate-x-1 transition-transform"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M15 19l-7-7 7-7"
            />
          </svg>
          <span className="text-sm font-semibold tracking-wide uppercase">
            Back to Products
          </span>
        </button>

        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="max-w-6xl mx-auto bg-card rounded-2xl shadow p-10"
        >
          <h2 className="text-2xl font-bold mb-6 text-[#2f2f2f]">
            Edit Product
          </h2>

          <div className="grid md:grid-cols-2 gap-8">
            <div className="relative">
              <img
                src={optimizeImage(image, 800)}
                alt={watchedName || "Product"}
                decoding="async"
                className="w-full h-100 md:h-125 object-cover rounded-xl shadow"
              />
              <label className="absolute bottom-4 right-4 bg-linear-to-r from-[#d97757] to-[#e38b73] text-white px-5 py-2 rounded-full shadow-md cursor-pointer hover:scale-105 transition text-sm font-medium">
                Change Image
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageChange}
                  className="hidden"
                />
              </label>
              {errors.image && (
                <p className="text-red-500 text-xs mt-2">
                  {errors.image.message}
                </p>
              )}
            </div>

            <div className="space-y-5">
              <div>
                <label
                  htmlFor="edit-name"
                  className="text-sm text-muted-foreground"
                >
                  Product Name
                </label>
                <input
                  id="edit-name"
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? "edit-name-error" : undefined}
                  {...register("name")}
                  className={`w-full border p-3 rounded-xl mt-1 outline-none focus:border-[#d97757] ${
                    errors.name ? "border-red-400 ring-1 ring-red-400" : ""
                  }`}
                />
                {errors.name && (
                  <p id="edit-name-error" className="text-red-500 text-xs mt-1">
                    {errors.name.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="edit-price"
                  className="text-sm text-muted-foreground"
                >
                  Price
                </label>
                <input
                  id="edit-price"
                  aria-invalid={!!errors.price}
                  aria-describedby={errors.price ? "edit-price-error" : undefined}
                  {...register("price")}
                  className={`w-full border p-3 rounded-xl mt-1 outline-none focus:border-[#d97757] ${
                    errors.price ? "border-red-400 ring-1 ring-red-400" : ""
                  }`}
                />
                {errors.price && (
                  <p id="edit-price-error" className="text-red-500 text-xs mt-1">
                    {errors.price.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="edit-category"
                  className="text-sm text-muted-foreground"
                >
                  Category
                </label>
                <input
                  id="edit-category"
                  aria-invalid={!!errors.category}
                  aria-describedby={
                    errors.category ? "edit-category-error" : undefined
                  }
                  {...register("category")}
                  className={`w-full border p-3 rounded-xl mt-1 outline-none focus:border-[#d97757] ${
                    errors.category ? "border-red-400 ring-1 ring-red-400" : ""
                  }`}
                />
                {errors.category && (
                  <p
                    id="edit-category-error"
                    className="text-red-500 text-xs mt-1"
                  >
                    {errors.category.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="edit-size"
                  className="text-sm text-muted-foreground"
                >
                  Size
                </label>
                <input
                  id="edit-size"
                  {...register("size")}
                  className="w-full border p-3 rounded-xl mt-1 outline-none focus:border-[#d97757]"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-stock"
                  className="text-sm text-muted-foreground"
                >
                  Stock
                </label>
                <input
                  id="edit-stock"
                  aria-invalid={!!errors.stock}
                  aria-describedby={errors.stock ? "edit-stock-error" : undefined}
                  {...register("stock")}
                  className={`w-full border p-3 rounded-xl mt-1 outline-none focus:border-[#d97757] ${
                    errors.stock ? "border-red-400 ring-1 ring-red-400" : ""
                  }`}
                />
                {errors.stock && (
                  <p id="edit-stock-error" className="text-red-500 text-xs mt-1">
                    {errors.stock.message}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-4 mt-8">
            {submitError && (
              <p className="mr-auto text-sm text-red-500 self-center">
                {submitError}
              </p>
            )}
            <button
              type="button"
              onClick={() => navigate("/vendor/products")}
              className="px-6 py-2 rounded-full border hover:bg-gray-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="bg-accent text-white px-8 py-3 rounded-full shadow hover:opacity-90 disabled:opacity-60"
            >
              {isSubmitting ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
