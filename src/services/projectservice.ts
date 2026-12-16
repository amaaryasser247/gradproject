import axios from "axios"
import api from "./api"
import { getAllProducts } from "./productService"
import {
  createProjectResponseSchema,
  parseApiLenient,
  projectDetailSchema,
  projectsListSchema,
  type ProjectDetail,
  type ProjectSummary,
} from "@/schemas/api"
import {
  createLocalFallbackProject,
  getLocalProjectById,
  getLocalProjectSummaries,
  isLocalProjectId,
} from "@/utils/localProjects"

export interface CreateProjectInput {
  name: string
  roomType: string
  budget: number | string
  image?: File | null
}

// POST /api/Projects
export async function createProject(
  projectData: CreateProjectInput
): Promise<{ success: true; data: { id: string } }> {
  const formData = new FormData()
  formData.append("Name", projectData.name)
  formData.append("RoomType", projectData.roomType)
  formData.append("Budget", String(projectData.budget))

  if (projectData.image) {
    formData.append("Image", projectData.image)
  }

  // Let the browser/Axios set the multipart/form-data boundary automatically.
  try {
    const { data } = await api.post<unknown>("/Projects", formData)

    const parsed = parseApiLenient(
      createProjectResponseSchema,
      data,
      { id: "" },
      "projects.create"
    )

    if (parsed.id) {
      return { success: true, data: parsed }
    }
  } catch (err: unknown) {
    // Only fall back when the backend AI endpoint itself crashes (5xx) or is unreachable.
    // Auth errors (401/403) and validation errors (400) still surface normally.
    const status = axios.isAxiosError(err) ? err.response?.status : undefined
    if (status !== undefined && status < 500) {
      throw err
    }
  }

  let liveProducts: Awaited<ReturnType<typeof getAllProducts>> = []
  try {
    liveProducts = await getAllProducts()
  } catch {
    liveProducts = []
  }

  const localProject = await createLocalFallbackProject({
    name: projectData.name,
    roomType: projectData.roomType,
    budget: projectData.budget,
    image: projectData.image,
    liveProducts,
  })

  return { success: true, data: { id: localProject.id } }
}

// GET /api/Projects
export async function getProjects(
  signal?: AbortSignal
): Promise<{ success: true; data: ProjectSummary[] }> {
  const localProjects = getLocalProjectSummaries()
  try {
    const { data } = await api.get<unknown>("/Projects", { signal })
    const remoteProjects = parseApiLenient(
      projectsListSchema,
      data,
      [],
      "projects.getAll"
    )
    return { success: true, data: [...localProjects, ...remoteProjects] }
  } catch (err: unknown) {
    if (localProjects.length > 0) {
      return { success: true, data: localProjects }
    }
    throw err
  }
}

// GET /api/Projects/{projectId}
export async function getProjectById(
  projectId: string,
  signal?: AbortSignal
): Promise<{ success: true; data: ProjectDetail }> {
  if (isLocalProjectId(projectId)) {
    const local = getLocalProjectById(projectId)
    if (local) {
      return { success: true, data: local }
    }
  }

  const { data } = await api.get<unknown>(`/Projects/${projectId}`, { signal })
  const parsed = parseApiLenient(
    projectDetailSchema,
    data,
    {
      id: projectId,
      name: "Modern Living Room",
      roomType: "",
      imageUrl: "",
      detection_Image_Url: "",
      status: 0,
      customerBudget: 0,
      createdAt: "",
      detectedObjects: [],
      selectedProducts: [],
    },
    "projects.getById"
  )
  return { success: true, data: parsed }
}
