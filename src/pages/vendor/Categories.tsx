import { useMemo, useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  Sofa,
  Armchair,
  Table,
  BedDouble,
  Lamp,
  Sparkles,
  Boxes,
  TreePalm,
  Package,
  Trash2,
  Image as ImageIcon,
  Wind,
  type LucideIcon,
} from "lucide-react"
import { getApiErrorMessage } from "@/services/api"
import {
  useCategoriesQuery,
  useCreateCategoryMutation,
} from "@/queries/categories"
import type { Category } from "@/schemas/api"
import {
  categoryModalSchema,
  type CategoryModalInput,
  type CategoryModalValues,
} from "@/schemas/forms.schema"

const fallbackCategories: Category[] = [
  { id: 1, name: "Sofas", products: 245, growth: 12 },
  { id: 2, name: "Chairs", products: 312, growth: 8 },
  { id: 3, name: "Tables", products: 189, growth: 15 },
  { id: 4, name: "Beds", products: 156, growth: 5 },
  { id: 5, name: "Lighting", products: 203, growth: 18 },
  { id: 6, name: "Decor", products: 179, growth: 7 },
  { id: 7, name: "Storage", products: 124, growth: 10 },
  { id: 8, name: "Outdoor", products: 98, growth: 22 },
]

const iconMap: Record<string, LucideIcon> = {
  Sofas: Sofa,
  Chairs: Armchair,
  Tables: Table,
  Beds: BedDouble,
  Lighting: Lamp,
  Decor: Sparkles,
  Storage: Boxes,
  Outdoor: TreePalm,
  Mirrors: ImageIcon,
  Curtains: Wind,
}

function getIconForCategory(name: string): LucideIcon {
  const normalizedName = (name || "").trim().toLowerCase()
  for (const [key, Icon] of Object.entries(iconMap)) {
    if (key.toLowerCase() === normalizedName) {
      return Icon
    }
  }
  return Package
}

function createLocalCategory(name: string): Category {
  return {
    id: Date.now(),
    name,
    products: 0,
    growth: 0,
  }
}

export default function Categories() {
  const [hovered, setHovered] = useState<string | number | null>(null)
  const [showModal, setShowModal] = useState(false)
  const [addedCategories, setAddedCategories] = useState<Category[]>([])
  const [deletedIds, setDeletedIds] = useState<Set<string | number>>(
    () => new Set()
  )

  const { data: apiCategories = [], error: queryError } = useCategoriesQuery()
  const createCategoryMutation = useCreateCategoryMutation()

  const error = queryError
    ? getApiErrorMessage(
        queryError,
        "Showing sample categories because categories could not be loaded."
      )
    : ""

  const catList = useMemo(() => {
    const base = apiCategories.length > 0 ? apiCategories : fallbackCategories
    const existingNames = new Set(base.map((c) => c.name.trim().toLowerCase()))
    const merged = [
      ...base,
      ...addedCategories.filter(
        (c) => !existingNames.has(c.name.trim().toLowerCase())
      ),
    ]
    return merged.filter((c) => !deletedIds.has(c.id))
  }, [apiCategories, addedCategories, deletedIds])

  const {
    register,
    handleSubmit,
    reset,
    setError: setFormError,
    formState: { errors, isSubmitting },
  } = useForm<CategoryModalInput, unknown, CategoryModalValues>({
    resolver: zodResolver(categoryModalSchema),
    defaultValues: { name: "" },
  })

  const onAddCategory = async (values: CategoryModalValues) => {
    const trimmed = values.name.trim()
    const isDuplicate = catList.some(
      (c) => c.name.trim().toLowerCase() === trimmed.toLowerCase()
    )
    if (isDuplicate) {
      setFormError("name", { message: "This category already exists." })
      return
    }

    const existingDefault = fallbackCategories.find(
      (c) => c.name.toLowerCase() === trimmed.toLowerCase()
    )

    if (!existingDefault) {
      try {
        await createCategoryMutation.mutateAsync(trimmed)
      } catch {
        // Keep adding to UI even if the API call fails
      }
    }

    const category: Category = existingDefault ?? createLocalCategory(trimmed)

    setAddedCategories((prev) => [...prev, category])
    setDeletedIds((prev) => {
      if (!prev.has(category.id)) return prev
      const next = new Set(prev)
      next.delete(category.id)
      return next
    })
    reset()
    setShowModal(false)
  }

  const handleDelete = (id: string | number) => {
    setDeletedIds((prev) => {
      const next = new Set(prev)
      next.add(id)
      return next
    })
  }

  return (
    <div className="flex">
      <div className="w-full min-h-screen bg-background py-10 px-10">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-foreground">
            Product Categories
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Organize and manage your product categories
          </p>
          {error && <p className="text-sm text-red-500 mt-3">{error}</p>}
        </div>

        <div className="bg-card rounded-2xl px-8 py-7 flex justify-between items-center border shadow-sm mb-10">
          <div>
            <h2 className="font-bold mb-1">Category Management</h2>
            <p className="text-sm text-muted-foreground">
              Add or manage categories
            </p>
          </div>

          <button
            onClick={() => {
              reset({ name: "" })
              setShowModal(true)
            }}
            className="bg-accent text-white px-6 py-3 rounded-lg hover:bg-[#a15f3e] transition"
          >
            + Add Category
          </button>
        </div>

        <div className="grid grid-cols-3 gap-6 mb-10">
          {catList.map((cat, index) => {
            const Icon = getIconForCategory(cat.name)

            return (
              <div
                key={`${cat.id}-${index}`}
                onMouseEnter={() => setHovered(cat.id)}
                onMouseLeave={() => setHovered(null)}
                className={`bg-card rounded-2xl p-6 border border-[#C1714A1A] transition ${
                  hovered === cat.id ? "shadow-xl -translate-y-1" : "shadow-sm"
                } ${index >= 6 ? "col-span-1 md:col-span-1 lg:col-span-1" : ""}`}
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="w-12 h-12 flex items-center justify-center rounded-xl bg-[#F3E8E2]">
                    <Icon className="text-accent" size={22} />
                  </div>

                  {hovered === cat.id && (
                    <button
                      onClick={() => handleDelete(cat.id)}
                      className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition"
                      title="Delete Category"
                    >
                      <Trash2 size={18} />
                    </button>
                  )}
                </div>

                <h3 className="font-bold text-lg mb-2">{cat.name}</h3>

                <p className="text-sm text-muted-foreground">
                  {cat.products} products
                </p>

                {cat.growth > 0 && (
                  <p className="text-green-500 text-sm mt-1">+{cat.growth}%</p>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {showModal && (
        <div
          className="fixed inset-0 bg-black/40 flex items-center justify-center z-50"
          onClick={() => setShowModal(false)}
        >
          <form
            onSubmit={handleSubmit(onAddCategory)}
            noValidate
            className="bg-card p-8 rounded-2xl w-[400px]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-xl font-bold mb-4">Add New Category</h2>

            <label
              htmlFor="category-name-input"
              className="block text-sm font-medium mb-2"
            >
              Category Name
            </label>
            <input
              id="category-name-input"
              placeholder="e.g. Chairs, Lighting..."
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? "category-name-error" : undefined}
              {...register("name")}
              className={`border p-3 w-full rounded-lg outline-none focus:border-[#C1714A] ${
                errors.name ? "border-red-400 ring-1 ring-red-400" : "border-gray-300"
              }`}
              autoFocus
            />
            {errors.name && (
              <p id="category-name-error" className="text-red-500 text-xs mt-1.5">
                {errors.name.message}
              </p>
            )}

            <div className="flex gap-3 justify-end mt-6">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="bg-gray-100 text-muted-foreground px-4 py-2 rounded-lg hover:bg-gray-200 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="bg-accent text-white px-6 py-2 rounded-lg hover:bg-[#a15f3e] transition disabled:opacity-60"
              >
                Add
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
