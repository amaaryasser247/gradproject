import api from "./api"
import {
  createProjectResponseSchema,
  parseApiLenient,
  projectDetailSchema,
  projectsListSchema,
  type ProjectDetail,
  type ProjectSummary,
} from "@/schemas/api"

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
  const { data } = await api.post<unknown>("/Projects", formData)

  const parsed = parseApiLenient(
    createProjectResponseSchema,
    data,
    { id: "" },
    "projects.create"
  )

  return { success: true, data: parsed }
}

// GET /api/Projects
export async function getProjects(
  signal?: AbortSignal
): Promise<{ success: true; data: ProjectSummary[] }> {
  const { data } = await api.get<unknown>("/Projects", { signal })
  const parsed = parseApiLenient(projectsListSchema, data, [], "projects.getAll")
  return { success: true, data: parsed }
}

// GET /api/Projects/{projectId}
export async function getProjectById(
  projectId: string,
  signal?: AbortSignal
): Promise<{ success: true; data: ProjectDetail }> {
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
