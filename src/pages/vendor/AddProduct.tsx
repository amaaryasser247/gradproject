import { useEffect, useState, type ChangeEvent } from "react"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useNavigate } from "react-router-dom"
import { getApiErrorMessage } from "@/services/api"
import { useCreateProductMutation } from "@/queries/products"
import { compressImage } from "@/utils/image"
import {
  addProductSchema,
  getCategoryId,
  PRODUCT_CATEGORIES,
  type AddProductInput,
  type AddProductValues,
} from "@/schemas/product.schema"

export default function AddProduct() {
  const navigate = useNavigate()
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState("")
  const createProductMutation = useCreateProductMutation()

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<AddProductInput, unknown, AddProductValues>({
    resolver: zodResolver(addProductSchema),
    defaultValues: {
      name: "",
      category: "Seating",
      price: "",
      material: "",
      length: "",
      width: "",
      height: "",
      stock: "",
      description: "",
    },
  })

  const previewName = useWatch({ control, name: "name" })
  const previewCategory = useWatch({ control, name: "category" })
  const previewPrice = useWatch({ control, name: "price" })

  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview)
    }
  }, [imagePreview])

  const handleImage = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (imagePreview) URL.revokeObjectURL(imagePreview)
    setImagePreview(URL.createObjectURL(file))
    setValue("image", file, { shouldValidate: true })
  }

  const onSubmit = async (values: AddProductValues) => {
    setSubmitError("")

    const formData = new FormData()
    formData.append("Name", values.name)
    formData.append("Price", String(values.price))
    formData.append("Material", values.material || "")
    formData.append("Length", String(values.length ?? 0))
    formData.append("Width", String(values.width ?? 0))
    formData.append("Height", String(values.height ?? 0))
    formData.append("Stock", String(values.stock))
    formData.append("Description", values.description || "")
    formData.append("CategoryId", String(getCategoryId(values.category)))
    const uploadImage = await compressImage(values.image)
    formData.append("Image", uploadImage)

    try {
      await createProductMutation.mutateAsync(formData)
      navigate("/vendor/products")
    } catch (error: unknown) {
      setSubmitError(
        getApiErrorMessage(error, "Unable to create product. Please try again.")
      )
    }
  }

  return (
    <div className="flex">
      <div className="w-full bg-background min-h-screen p-8">
        <h1 className="text-3xl font-bold mb-6 text-[#2f2f2f]">
          Add New Product
        </h1>

        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="grid grid-cols-3 gap-6"
        >
          <div className="col-span-2 space-y-6">
            <div className="bg-card p-6 rounded-2xl shadow-md border border-[#f0e6e0]">
              <h2 className="font-semibold mb-4">Basic Information</h2>

              <div className="mb-4">
                <input
                  placeholder="Product Name"
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? "add-name-error" : undefined}
                  {...register("name")}
                  className={`w-full bg-[#fffaf7] border p-3 rounded-lg outline-none focus:border-[#d97757] ${
                    errors.name ? "border-red-400 ring-1 ring-red-400" : "border-[#f0e6e0]"
                  }`}
                />
                {errors.name && (
                  <p id="add-name-error" className="text-red-500 text-xs mt-1">
                    {errors.name.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <select
                    aria-invalid={!!errors.category}
                    {...register("category")}
                    className="w-full bg-[#fffaf7] border p-3 rounded-lg"
                  >
                    {PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <input
                    placeholder="Price (EGP)"
                    aria-invalid={!!errors.price}
                    aria-describedby={errors.price ? "add-price-error" : undefined}
                    {...register("price")}
                    className={`w-full bg-[#fffaf7] border p-3 rounded-lg ${
                      errors.price ? "border-red-400 ring-1 ring-red-400" : ""
                    }`}
                  />
                  {errors.price && (
                    <p id="add-price-error" className="text-red-500 text-xs mt-1">
                      {errors.price.message}
                    </p>
                  )}
                </div>
              </div>

              <input
                placeholder="Material"
                {...register("material")}
                className="w-full bg-[#fffaf7] border p-3 rounded-lg"
              />
            </div>

            <div className="bg-card p-6 rounded-2xl shadow-md border">
              <h2 className="font-semibold mb-4">Dimensions (cm)</h2>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <input
                    placeholder="Length"
                    aria-invalid={!!errors.length}
                    aria-describedby={errors.length ? "add-length-error" : undefined}
                    {...register("length")}
                    className={`w-full border p-3 rounded-lg ${
                      errors.length ? "border-red-400 ring-1 ring-red-400" : ""
                    }`}
                  />
                  {errors.length && (
                    <p id="add-length-error" className="text-red-500 text-xs mt-1">
                      {errors.length.message}
                    </p>
                  )}
                </div>
                <div>
                  <input
                    placeholder="Width"
                    aria-invalid={!!errors.width}
                    aria-describedby={errors.width ? "add-width-error" : undefined}
                    {...register("width")}
                    className={`w-full border p-3 rounded-lg ${
                      errors.width ? "border-red-400 ring-1 ring-red-400" : ""
                    }`}
                  />
                  {errors.width && (
                    <p id="add-width-error" className="text-red-500 text-xs mt-1">
                      {errors.width.message}
                    </p>
                  )}
                </div>
                <div>
                  <input
                    placeholder="Height"
                    aria-invalid={!!errors.height}
                    aria-describedby={errors.height ? "add-height-error" : undefined}
                    {...register("height")}
                    className={`w-full border p-3 rounded-lg ${
                      errors.height ? "border-red-400 ring-1 ring-red-400" : ""
                    }`}
                  />
                  {errors.height && (
                    <p id="add-height-error" className="text-red-500 text-xs mt-1">
                      {errors.height.message}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-card p-6 rounded-2xl shadow-md border">
              <h2 className="font-semibold mb-4">Product Images</h2>

              <label
                className={`w-40 h-40 border border-dashed bg-[#fffaf7] flex items-center justify-center rounded-2xl cursor-pointer hover:bg-[#fff7f4] transition ${
                  errors.image
                    ? "border-red-400 ring-1 ring-red-400"
                    : "border-[#d97757]/30"
                }`}
              >
                +
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  aria-invalid={!!errors.image}
                  aria-describedby={errors.image ? "add-image-error" : undefined}
                  onChange={handleImage}
                />
              </label>
              {errors.image && (
                <p id="add-image-error" className="text-red-500 text-xs mt-2">
                  {errors.image.message}
                </p>
              )}
            </div>

            <div className="bg-card p-6 rounded-2xl shadow-md border">
              <h2 className="font-semibold mb-4">Additional Details</h2>

              <div className="mb-4">
                <input
                  placeholder="Stock Quantity"
                  aria-invalid={!!errors.stock}
                  aria-describedby={errors.stock ? "add-stock-error" : undefined}
                  {...register("stock")}
                  className={`border p-3 rounded-lg w-full ${
                    errors.stock ? "border-red-400 ring-1 ring-red-400" : ""
                  }`}
                />
                {errors.stock && (
                  <p id="add-stock-error" className="text-red-500 text-xs mt-1">
                    {errors.stock.message}
                  </p>
                )}
              </div>

              <textarea
                placeholder="Description"
                className="w-full border p-3 rounded-lg"
                rows={4}
                {...register("description")}
              />
            </div>
          </div>

          <div className="bg-card p-6 rounded-2xl shadow-md border h-fit">
            <h2 className="font-semibold mb-4">Product Preview</h2>

            <div className="w-full h-48 bg-[#fffaf7] rounded-xl flex items-center justify-center mb-4 overflow-hidden">
              {imagePreview ? (
                <img
                  src={imagePreview}
                  alt={previewName || "Product preview"}
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span>No image</span>
              )}
            </div>

            <p className="text-sm text-muted-foreground">{previewCategory}</p>
            <h3 className="font-semibold">{previewName || "Product Name"}</h3>
            <p className="text-accent font-bold">
              {String(previewPrice || 0)} EGP
            </p>

            {submitError && (
              <p className="mt-3 text-sm text-red-500">{submitError}</p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full mt-4 py-3 rounded-xl text-white bg-accent disabled:opacity-60"
            >
              {isSubmitting ? "Adding..." : "+ Add Product"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
