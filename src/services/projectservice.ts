import api from "./api"

export interface CreateProjectInput {
  name: string
  roomType: string
  budget: number | string
  image?: File | null
}

// POST /api/Projects
export async function createProject(
  projectData: CreateProjectInput
): Promise<{ success: true; data: unknown }> {
  const formData = new FormData()
  formData.append("Name", projectData.name)
  formData.append("RoomType", projectData.roomType)
  formData.append("Budget", String(projectData.budget))

  if (projectData.image) {
    formData.append("Image", projectData.image)
  }

  const { data } = await api.post<unknown>("/Projects", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  })

  return { success: true, data }
}

// GET /api/Projects
export async function getProjects(): Promise<{ success: true; data: unknown }> {
  const { data } = await api.get<unknown>("/Projects")
  return { success: true, data }
}

// GET /api/Projects/{projectId}
export async function getProjectById(
  projectId: string
): Promise<{ success: true; data: unknown }> {
  const { data } = await api.get<unknown>(`/Projects/${projectId}`)
  return { success: true, data }
}
