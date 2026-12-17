import type { BoundingBox, MatchedProduct } from "@/schemas/api"

export type FurnitureType =
  | "bed"
  | "wardrobe"
  | "sofa"
  | "armchair"
  | "chair"
  | "stool"
  | "coffee_table"
  | "dining_table"
  | "nightstand"
  | "desk"
  | "dresser"
  | "bookshelf"
  | "tv_stand"
  | "tv"
  | "lamp"
  | "floor_lamp"
  | "chandelier"
  | "vase"
  | "plant"
  | "mirror"
  | "painting"
  | "rug"
  | "window"
  | "curtain"
  | "door"

export type PlacementMode = "floor" | "tabletop" | "wall" | "ceiling" | "rug"

export type ObjectMaterialStyle =
  | "photo"
  | "fabric"
  | "wood"
  | "marble"
  | "ceramic"
  | "metal"
  | "leather"

export interface DetectedRoomElement {
  id: string
  type: FurnitureType
  label: string
  confidence: number
  box: BoundingBox
  colorHex: number
  secondaryColorHex: number
  source: "ai-vision" | "backend" | "user-added"
  matchedProduct?: MatchedProduct
}

export interface RoomPhotoAnalysis {
  elements: DetectedRoomElement[]
  wallColor: string
  accentWallColor: string
  floorColor: string
  ceilingColor: string
  isWarmMood: boolean
  imageWidth: number
  imageHeight: number
  /** Normalized Y (0..1) where the back wall meets the floor, inferred from SegFormer wall+floor masks */
  backWallFloorY: number
}

export type WallStyleId =
  | "plaster"
  | "concrete"
  | "wood_slats"
  | "wainscot"
  | "brick"

export type FloorTypeId =
  | "ceramic"
  | "marble"
  | "parquet"
  | "oak"
  | "walnut"
  | "terrazzo"

export type TileSizeId = "small" | "medium" | "large"

export type LightingMoodId = "warm" | "daylight" | "studio" | "night"

export type CameraPresetId = "inside" | "cutaway" | "top"

export interface RoomFinishSettings {
  wallColor: string
  accentWallColor: string
  wallStyle: WallStyleId
  baseboardColor: string
  floorType: FloorTypeId
  floorColor: string
  floorGloss: number
  tileSize: TileSizeId
  ceilingColor: string
  ceilingCoveLed: boolean
  lightingMood: LightingMoodId
  brightness: number
}

export interface RoomDimensions {
  width: number
  depth: number
  height: number
}

export interface Placed3DObject {
  element: DetectedRoomElement
  position: { x: number; y: number; z: number }
  rotationY: number
  scale: number
  dimensions: { width: number; depth: number; height: number }
  placement: PlacementMode
  wallSide?: "north" | "west" | "east"
  hostId?: string
}

export interface ObjectOverride {
  x?: number
  y?: number
  z?: number
  rotY?: number
  scale?: number
  colorHex?: number
  materialStyle?: ObjectMaterialStyle
}

export const FURNITURE_LABELS: Record<FurnitureType, string> = {
  bed: "Bed",
  wardrobe: "Wardrobe",
  sofa: "Sofa",
  armchair: "Armchair",
  chair: "Chair",
  stool: "Stool",
  coffee_table: "Coffee Table",
  dining_table: "Dining Table",
  nightstand: "Nightstand",
  desk: "Desk",
  dresser: "Dresser / Vanity",
  bookshelf: "Bookshelf",
  tv_stand: "TV Console",
  tv: "TV",
  lamp: "Table Lamp",
  floor_lamp: "Floor Lamp",
  chandelier: "Chandelier",
  vase: "Vase",
  plant: "Indoor Plant",
  mirror: "Mirror",
  painting: "Wall Art",
  rug: "Area Rug",
  window: "Window",
  curtain: "Curtain",
  door: "Door",
}

export function getPlacementMode(type: FurnitureType): PlacementMode {
  if (type === "chandelier") return "ceiling"
  if (type === "rug") return "rug"
  if (
    type === "window" ||
    type === "curtain" ||
    type === "door" ||
    type === "mirror" ||
    type === "painting" ||
    type === "tv"
  ) {
    return "wall"
  }
  if (type === "vase" || type === "lamp") return "tabletop"
  return "floor"
}

export function mapRawLabelToFurnitureType(raw: string): FurnitureType | null {
  const s = raw.trim().toLowerCase()
  if (/\b(bed|mattress|bunk|headboard)\b/.test(s)) return "bed"
  if (/\b(wardrobe|closet|armoire|cupboard)\b/.test(s)) return "wardrobe"
  if (/\b(sofa|couch|sectional|loveseat|settee)\b/.test(s)) return "sofa"
  if (/\b(armchair|recliner|lounge chair)\b/.test(s)) return "armchair"
  if (/\b(stool|ottoman|pouf|bench)\b/.test(s)) return "stool"
  if (/\b(chair|seating)\b/.test(s)) return "chair"
  if (/\b(nightstand|bedside table|side table|end table)\b/.test(s)) {
    return "nightstand"
  }
  if (/\b(coffee table|center table)\b/.test(s)) return "coffee_table"
  if (/\b(dining table|kitchen table|table)\b/.test(s)) return "dining_table"
  if (/\b(dresser|vanity|chest of drawers|dressing table|cabinet|sideboard)\b/.test(s)) {
    return "dresser"
  }
  if (/\b(desk|workstation|study)\b/.test(s)) return "desk"
  if (/\b(bookshelf|bookcase|shelf|shelving)\b/.test(s)) return "bookshelf"
  if (/\b(tv stand|media console|tv unit|console)\b/.test(s)) return "tv_stand"
  if (/\b(television|tv|monitor|screen)\b/.test(s)) return "tv"
  if (/\b(chandelier|ceiling light|pendant light|pendant)\b/.test(s)) {
    return "chandelier"
  }
  if (/\b(floor lamp|standing lamp)\b/.test(s)) return "floor_lamp"
  if (/\b(lamp|lighting|sconce|table lamp)\b/.test(s)) return "lamp"
  if (/\b(vase|flower pot|ceramic pot|urn|jug)\b/.test(s)) return "vase"
  if (/\b(plant|potted plant|houseplant|tree|foliage|flower)\b/.test(s)) {
    return "plant"
  }
  if (/\b(mirror)\b/.test(s)) return "mirror"
  if (/\b(painting|artwork|framed picture|frame|poster|wall art)\b/.test(s)) {
    return "painting"
  }
  if (/\b(rug|carpet|mat)\b/.test(s)) return "rug"
  if (/\b(curtain|drape|blind)\b/.test(s)) return "curtain"
  if (/\b(window)\b/.test(s)) return "window"
  if (/\b(door|doorway)\b/.test(s)) return "door"
  return null
}
