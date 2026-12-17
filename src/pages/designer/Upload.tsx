import {
  useEffect,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useNavigate } from "react-router-dom"
import {
  BedDouble,
  Briefcase,
  DollarSign,
  Sofa,
  Sparkles,
  UploadCloud,
  UtensilsCrossed,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react"
import { getApiErrorMessage } from "@/services/api"
import {
  cacheProjectPhoto,
  prepareProjectPhoto,
} from "@/utils/room3d/uploadedPhotoCache"
import {
  prefetchRoomPhotoAnalysis,
  prewarmVisionModel,
} from "@/utils/room3d/visionAnalyzer"
import { useCreateProjectMutation } from "@/queries/projects"
import {
  createProjectSchema,
  ROOM_TYPES,
  type CreateProjectInput,
  type CreateProjectValues,
  type RoomType,
} from "@/schemas/project.schema"

const ROOM_ICONS: Record<RoomType, LucideIcon> = {
  "Living Room": Sofa,
  Bedroom: BedDouble,
  Office: Briefcase,
  Kitchen: UtensilsCrossed,
}

export default function Upload() {
  const navigate = useNavigate()
  const [submitError, setSubmitError] = useState("")
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const createProjectMutation = useCreateProjectMutation()

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<CreateProjectInput, unknown, CreateProjectValues>({
    resolver: zodResolver(createProjectSchema),
    defaultValues: {
      name: "",
      roomType: "Living Room",
      budget: 45000,
    },
  })

  const selectedFile = useWatch({ control, name: "image" })
  const selectedRoom = useWatch({ control, name: "roomType" })
  const budgetValue = useWatch({ control, name: "budget" })

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  function applyFile(file: File | undefined) {
    if (!file) return
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(URL.createObjectURL(file))
    setValue("image", file, { shouldValidate: true })
    // Pre-warm AI model & pre-analyze the room photo silently while user fills form details
    prewarmVisionModel()
    void prepareProjectPhoto(file).then((dataUrl) => {
      if (dataUrl) prefetchRoomPhotoAnalysis(dataUrl, [])
    })
  }

  function handleFile(e: ChangeEvent<HTMLInputElement>) {
    applyFile(e.target.files?.[0])
  }

  function handleDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault()
    setIsDragging(false)
    applyFile(e.dataTransfer.files?.[0])
  }

  function clearFile() {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(null)
    setValue("image", undefined as unknown as File, { shouldValidate: true })
  }

  async function onSubmit(values: CreateProjectValues) {
    setSubmitError("")
    try {
      const data = await createProjectMutation.mutateAsync({
        name: values.name,
        roomType: values.roomType,
        budget: values.budget,
        image: values.image,
      })
      if (!data.id) {
        setSubmitError("Project was created, but no project ID was returned.")
        return
      }
      await cacheProjectPhoto(data.id, values.image)
      navigate(`/dashboard/project/${data.id}`)
    } catch (err: unknown) {
      if (import.meta.env.DEV) {
        console.error("[Upload] POST /Projects failed:", err)
      }
      setSubmitError(
        getApiErrorMessage(err, "Error during AI analysis. Please try again.")
      )
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="max-w-5xl mx-auto space-y-8 w-full"
      >
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
            AI Design Studio
          </p>
          <h1 className="text-3xl font-bold text-foreground mt-1">
            New Design Project
          </h1>
          <p className="text-muted-foreground mt-1">
            Upload a 2D room design to detect furniture and estimate real market
            costs.
          </p>
        </div>

        {/* Image Upload Card */}
        <div className="bg-card rounded-2xl p-6 sm:p-8 border border-border/80 shadow-xs">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-lg font-semibold text-foreground">
                Design Image
              </h2>
              <p className="text-sm text-muted-foreground">
                Upload a high-quality 2D design image (PNG, JPG — Max 10MB)
              </p>
            </div>
            {selectedFile instanceof File && (
              <button
                type="button"
                onClick={clearFile}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-red-600 px-3 py-1.5 rounded-full border border-border hover:border-red-200 hover:bg-red-50 transition"
              >
                <X size={14} />
                Remove
              </button>
            )}
          </div>

          <label
            onDragOver={(e) => {
              e.preventDefault()
              setIsDragging(true)
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`relative border-2 border-dashed rounded-2xl p-8 sm:p-12 flex flex-col items-center justify-center cursor-pointer transition-all ${
              isDragging
                ? "border-accent bg-accent/5 scale-[1.005]"
                : errors.image
                  ? "border-red-400 bg-red-50/30 ring-1 ring-red-400"
                  : "border-accent/30 bg-[#fffaf7] hover:border-accent/60 hover:bg-[#fff6f1]"
            }`}
          >
            {previewUrl && selectedFile instanceof File ? (
              <div className="w-full max-w-md text-center space-y-4">
                <img
                  src={previewUrl}
                  alt="Selected design preview"
                  decoding="async"
                  className="w-full max-h-64 object-contain rounded-xl border border-border bg-card shadow-xs mx-auto"
                />
                <div className="inline-flex items-center gap-2 rounded-full bg-green-50 border border-green-200 px-4 py-1.5 text-xs font-semibold text-green-700">
                  <span>{selectedFile.name}</span>
                  <span className="text-green-600/70">
                    ({(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Click or drop another image to replace
                </p>
              </div>
            ) : (
              <>
                <div className="w-14 h-14 rounded-2xl bg-accent/10 text-accent flex items-center justify-center mb-4">
                  <UploadCloud size={28} aria-hidden="true" />
                </div>
                <p className="text-foreground font-medium text-center">
                  Drop your design here, or{" "}
                  <span className="text-accent font-semibold underline underline-offset-4">
                    browse files
                  </span>
                </p>
                <p className="text-xs text-muted-foreground mt-2">
                  Supports: JPG, PNG (Max 10MB)
                </p>
              </>
            )}

            <input
              type="file"
              accept="image/png, image/jpeg"
              className="hidden"
              aria-invalid={!!errors.image}
              aria-describedby={errors.image ? "upload-image-error" : undefined}
              onChange={handleFile}
            />
          </label>

          {errors.image && (
            <p id="upload-image-error" className="mt-3 text-xs text-red-500">
              {errors.image.message}
            </p>
          )}
        </div>

        {/* Project Details Card */}
        <div className="bg-card rounded-2xl p-6 sm:p-8 border border-border/80 shadow-xs space-y-7">
          <div>
            <label
              htmlFor="upload-project-name"
              className="block text-sm font-medium text-muted-foreground mb-2"
            >
              Project Name
            </label>
            <input
              id="upload-project-name"
              type="text"
              placeholder="e.g. Zamalek Modern Living Room"
              {...register("name")}
              className="text-xl sm:text-2xl font-semibold w-full outline-none border-b border-border focus:border-accent pb-2.5 bg-transparent transition-colors"
            />
          </div>

          <div>
            <p className="text-sm font-medium text-muted-foreground mb-3">
              Room Type
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {ROOM_TYPES.map((r) => {
                const Icon = ROOM_ICONS[r]
                const isSelected = selectedRoom === r
                return (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() =>
                      setValue("roomType", r, { shouldValidate: true })
                    }
                    className={`flex items-center justify-center gap-2.5 px-4 py-3.5 rounded-xl border text-sm font-semibold transition-all ${
                      isSelected
                        ? "border-accent text-accent bg-accent/10 shadow-xs"
                        : "border-border text-foreground bg-background/50 hover:border-accent/40 hover:bg-muted/50"
                    }`}
                  >
                    <Icon size={17} aria-hidden="true" />
                    {r}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1fr_240px] lg:items-end">
            <label>
              <span className="block text-sm font-medium text-muted-foreground mb-2">
                Available Budget
              </span>
              <div
                className={`flex items-center gap-3 rounded-xl border bg-[#fffaf7] px-4 py-3.5 transition-colors focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20 ${
                  errors.budget
                    ? "border-red-400 ring-1 ring-red-400"
                    : "border-border"
                }`}
              >
                <span className="font-semibold text-accent text-sm">EGP</span>
                <input
                  type="number"
                  min="0"
                  placeholder="Enter your budget"
                  aria-invalid={!!errors.budget}
                  aria-describedby={
                    errors.budget ? "upload-budget-error" : undefined
                  }
                  {...register("budget")}
                  className="w-full bg-transparent text-lg font-semibold text-foreground outline-none"
                />
              </div>
              {errors.budget && (
                <p
                  id="upload-budget-error"
                  className="text-red-500 text-xs mt-1"
                >
                  {errors.budget.message}
                </p>
              )}
            </label>

            <div className="rounded-xl bg-muted/80 border border-border/60 px-5 py-3.5">
              <p className="text-xs text-muted-foreground">Target Budget</p>
              <p className="text-xl font-bold text-accent">
                {(Number(budgetValue) || 0).toLocaleString()} EGP
              </p>
            </div>
          </div>

          {submitError && (
            <p className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-medium text-red-700">
              {submitError}
            </p>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 py-4 px-8 rounded-full text-white text-base font-semibold shadow-md bg-linear-to-r from-[#d97757] to-[#5e6b5f] hover:opacity-95 transition flex items-center justify-center gap-2.5 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <Sparkles size={18} aria-hidden="true" />
              {isSubmitting ? "Analyzing Image..." : "Analyze with AI"}
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-full border border-border bg-card px-6 py-4 text-sm font-semibold text-foreground hover:border-accent/50 hover:text-accent transition disabled:opacity-60"
            >
              Create Project
            </button>
          </div>
        </div>

        {/* Highlights */}
        <div className="grid md:grid-cols-3 gap-5">
          <div className="bg-card rounded-2xl p-5 border border-border/70 shadow-xs flex gap-4 items-start">
            <div className="w-11 h-11 rounded-xl bg-accent/10 text-accent flex items-center justify-center shrink-0">
              <Sparkles size={20} aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-semibold text-sm text-foreground">
                AI Detection
              </h3>
              <p className="text-muted-foreground text-xs mt-1 leading-relaxed">
                Automatically identifies all furniture and decor pieces
              </p>
            </div>
          </div>

          <div className="bg-card rounded-2xl p-5 border border-border/70 shadow-xs flex gap-4 items-start">
            <div className="w-11 h-11 rounded-xl bg-[#5e6b5f]/15 text-[#5e6b5f] flex items-center justify-center shrink-0">
              <DollarSign size={20} aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-semibold text-sm text-foreground">
                Real Pricing
              </h3>
              <p className="text-muted-foreground text-xs mt-1 leading-relaxed">
                Get accurate EGP prices from verified Egyptian vendors
              </p>
            </div>
          </div>

          <div className="bg-card rounded-2xl p-5 border border-border/70 shadow-xs flex gap-4 items-start">
            <div className="w-11 h-11 rounded-xl bg-accent/10 text-accent flex items-center justify-center shrink-0">
              <Zap size={20} aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-semibold text-sm text-foreground">
                Instant Results
              </h3>
              <p className="text-muted-foreground text-xs mt-1 leading-relaxed">
                Complete analysis and product matching in under 30s
              </p>
            </div>
          </div>
        </div>
      </form>
    </div>
  )
}
