import { useState, type ChangeEvent } from "react"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useNavigate } from "react-router-dom"
import { useCreateProjectMutation } from "@/queries/projects"
import {
  createProjectSchema,
  ROOM_TYPES,
  type CreateProjectInput,
  type CreateProjectValues,
} from "@/schemas/project.schema"

export default function Upload() {
  const navigate = useNavigate()
  const [submitError, setSubmitError] = useState("")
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

  function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0]
    if (selected) {
      setValue("image", selected, { shouldValidate: true })
    }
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
      navigate(`/dashboard/project/${data.id}`)
    } catch {
      setSubmitError("Error during AI analysis. Please try again.")
    }
  }

  return (
    <div className="min-h-screen flex bg-background">
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="max-w-6xl mx-auto space-y-10 w-full"
      >
        <div className="bg-card rounded-2xl p-10 shadow">
          <h2 className="text-xl font-semibold mb-2">Design Image</h2>

          <p className="text-muted-foreground mb-6">
            Upload a high-quality 2D design image (PNG, JPG)
          </p>

          <label
            className={`border border-dashed rounded-2xl p-16 flex flex-col items-center justify-center cursor-pointer bg-[#fffaf7] hover:bg-[#fff7f4] transition ${
              errors.image
                ? "border-red-400 ring-1 ring-red-400"
                : "border-[#d97757]/30"
            }`}
          >
            <div className="mb-4">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-12 h-12 text-accent"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1M12 3v12m0 0l4-4m-4 4l-4-4"
                />
              </svg>
            </div>

            <p className="text-foreground">
              Drop your design here, or{" "}
              <span className="text-accent">browse</span>
            </p>

            <p className="text-sm text-gray-400 mt-2">
              Supports: JPG, PNG (Max 10MB)
            </p>

            <input
              type="file"
              accept="image/png, image/jpeg"
              className="hidden"
              aria-invalid={!!errors.image}
              aria-describedby={errors.image ? "upload-image-error" : undefined}
              onChange={handleFile}
            />
          </label>

          {selectedFile instanceof File && (
            <p className="mt-4 text-green-600">Uploaded: {selectedFile.name}</p>
          )}
          {errors.image && (
            <p id="upload-image-error" className="mt-3 text-xs text-red-500">
              {errors.image.message}
            </p>
          )}
        </div>

        <div className="bg-card rounded-2xl p-10 shadow space-y-8">
          <input
            type="text"
            placeholder="Project Name"
            {...register("name")}
            className="text-2xl font-semibold w-full outline-none border-b border-gray-300 focus:border-[#d97757] pb-2"
          />

          <div>
            <p className="text-foreground mb-4">Room Type</p>

            <div className="flex gap-4 flex-wrap">
              {ROOM_TYPES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() =>
                    setValue("roomType", r, { shouldValidate: true })
                  }
                  className={`px-10 py-4 rounded-full border transition ${
                    selectedRoom === r
                      ? "border-[#d97757] text-accent bg-[#fff7f4]"
                      : "border-gray-300 text-foreground"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1fr_220px] lg:items-end">
            <label>
              <span className="block text-foreground mb-3">
                Available Budget
              </span>
              <div
                className={`flex items-center gap-3 rounded-2xl border bg-[#fffaf7] px-5 py-4 ${
                  errors.budget ? "border-red-400 ring-1 ring-red-400" : ""
                }`}
              >
                <span className="font-semibold text-accent">EGP</span>
                <input
                  type="number"
                  min="0"
                  placeholder="Enter your budget"
                  aria-invalid={!!errors.budget}
                  aria-describedby={
                    errors.budget ? "upload-budget-error" : undefined
                  }
                  {...register("budget")}
                  className="w-full bg-transparent text-lg font-semibold text-[#2f2f2f] outline-none"
                />
              </div>
              {errors.budget && (
                <p id="upload-budget-error" className="text-red-500 text-xs mt-1">
                  {errors.budget.message}
                </p>
              )}
            </label>

            <div className="rounded-2xl bg-muted px-5 py-4">
              <p className="text-xs text-muted-foreground">Current Budget</p>
              <p className="text-xl font-bold text-accent">
                {(Number(budgetValue) || 0).toLocaleString()} EGP
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {submitError && (
              <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                {submitError}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-full bg-accent px-6 py-3 font-semibold text-white shadow-sm transition hover:opacity-90 sm:ml-auto sm:w-fit disabled:opacity-60"
            >
              Create Project
            </button>
          </div>
        </div>

        <div className="mt-12">
          <button
            type="submit"
            disabled={isSubmitting}
            className={`w-full py-5 rounded-full text-white text-lg font-semibold shadow-lg
            bg-linear-to-r from-[#d97757] to-[#5e6b5f] hover:opacity-90 transition flex items-center justify-center gap-3
            ${isSubmitting ? "opacity-70 cursor-not-allowed" : ""}`}
          >
            {isSubmitting ? "Analyzing Image..." : "Analyze with AI"}
          </button>

          <div className="grid md:grid-cols-3 gap-6 mt-10">
            <div className="bg-card rounded-2xl p-6 shadow flex gap-4 items-start">
              <div className="w-12 h-12 rounded-full bg-[#f3e4df] flex items-center justify-center text-accent text-xl">
                ✦
              </div>
              <div>
                <h3 className="font-semibold">AI Detection</h3>
                <p className="text-muted-foreground text-sm">
                  Automatically identifies all furniture items
                </p>
              </div>
            </div>

            <div className="bg-card rounded-2xl p-6 shadow flex gap-4 items-start">
              <div className="w-12 h-12 rounded-full bg-[#e9efe9] flex items-center justify-center text-[#5e6b5f] text-xl">
                $
              </div>
              <div>
                <h3 className="font-semibold">Real Pricing</h3>
                <p className="text-muted-foreground text-sm">
                  Get accurate prices from Egyptian vendors
                </p>
              </div>
            </div>

            <div className="bg-card rounded-2xl p-6 shadow flex gap-4 items-start">
              <div className="w-12 h-12 rounded-full bg-[#f3e4df] flex items-center justify-center">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-6 h-6 text-accent"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1M12 3v12m0 0l4-4m-4 4l-4-4"
                  />
                </svg>
              </div>
              <div>
                <h3 className="font-semibold">Instant Results</h3>
                <p className="text-muted-foreground text-sm">
                  Complete analysis in under 30 seconds
                </p>
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  )
}
