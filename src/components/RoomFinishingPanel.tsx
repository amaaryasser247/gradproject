import { useState } from "react"
import {
  Grid2x2,
  Layers,
  Paintbrush,
  Plus,
  RotateCcw,
  Sun,
  Trash2,
  X,
} from "lucide-react"
import {
  FURNITURE_LABELS,
  type DetectedRoomElement,
  type FloorTypeId,
  type FurnitureType,
  type LightingMoodId,
  type RoomFinishSettings,
  type TileSizeId,
  type WallStyleId,
} from "@/utils/room3d/types"

interface RoomFinishingPanelProps {
  finish: RoomFinishSettings
  onChangeFinish: (patch: Partial<RoomFinishSettings>) => void
  onResetToPhotoPalette: () => void
  hasPhotoPalette: boolean
  elements: DetectedRoomElement[]
  selectedId: string | null
  onSelectElement: (id: string) => void
  onDeleteElement: (id: string) => void
  onAddElement: (type: FurnitureType) => void
  onClose: () => void
}

type StudioTab = "walls" | "floor" | "lighting" | "objects"

const WALL_SWATCHES = [
  { label: "Warm Cream", hex: "#efe8de" },
  { label: "Soft Taupe", hex: "#d6cabd" },
  { label: "Sand Beige", hex: "#e4d8c8" },
  { label: "Gallery White", hex: "#f5f4f0" },
  { label: "Sage Green", hex: "#d4dfd4" },
  { label: "Terracotta Mist", hex: "#dfbfb0" },
  { label: "Slate Blue", hex: "#c8d2dc" },
  { label: "Charcoal", hex: "#4a4846" },
]

const FLOOR_SWATCHES = [
  { label: "Ivory Ceramic", hex: "#ebe6de" },
  { label: "Warm Grey Tile", hex: "#c9c4bc" },
  { label: "Sandstone", hex: "#d6c5ae" },
  { label: "Light Oak", hex: "#cca87f" },
  { label: "Walnut", hex: "#7d593d" },
  { label: "Carrara White", hex: "#efede8" },
  { label: "Slate Ceramic", hex: "#6e7173" },
  { label: "Terracotta Tile", hex: "#b8775a" },
]

const WALL_STYLES: Array<{ id: WallStyleId; label: string }> = [
  { id: "plaster", label: "Smooth Paint" },
  { id: "concrete", label: "Concrete" },
  { id: "wood_slats", label: "Wood Slats" },
  { id: "wainscot", label: "Molding" },
  { id: "brick", label: "Brick" },
]

const FLOOR_TYPES: Array<{ id: FloorTypeId; label: string }> = [
  { id: "ceramic", label: "Ceramic Tiles" },
  { id: "marble", label: "Marble" },
  { id: "parquet", label: "Parquet" },
  { id: "oak", label: "Light Oak" },
  { id: "walnut", label: "Walnut" },
  { id: "terrazzo", label: "Terrazzo" },
]

const TILE_SIZES: Array<{ id: TileSizeId; label: string }> = [
  { id: "small", label: "Small" },
  { id: "medium", label: "Medium" },
  { id: "large", label: "Large" },
]

const LIGHTING_MOODS: Array<{ id: LightingMoodId; label: string }> = [
  { id: "warm", label: "Warm Glow" },
  { id: "daylight", label: "Daylight" },
  { id: "studio", label: "Studio" },
  { id: "night", label: "Cozy Night" },
]

const ADDABLE_ITEMS: FurnitureType[] = [
  "bed",
  "wardrobe",
  "sofa",
  "armchair",
  "chair",
  "nightstand",
  "coffee_table",
  "dining_table",
  "dresser",
  "desk",
  "bookshelf",
  "vase",
  "lamp",
  "floor_lamp",
  "chandelier",
  "plant",
  "mirror",
  "painting",
  "rug",
  "tv_stand",
  "tv",
  "window",
  "curtain",
  "door",
]

export default function RoomFinishingPanel({
  finish,
  onChangeFinish,
  onResetToPhotoPalette,
  hasPhotoPalette,
  elements,
  selectedId,
  onSelectElement,
  onDeleteElement,
  onAddElement,
  onClose,
}: RoomFinishingPanelProps) {
  const [tab, setTab] = useState<StudioTab>("walls")
  const [showAddPicker, setShowAddPicker] = useState(false)

  return (
    <aside
      className="absolute left-2.5 right-2.5 bottom-2.5 top-auto max-h-[58%] sm:left-auto sm:top-14 sm:right-3 sm:bottom-3 sm:max-h-none z-30 sm:w-80 rounded-2xl bg-card/95 backdrop-blur-md border border-border shadow-2xl flex flex-col overflow-hidden"
      aria-label="Room Finishing Studio"
    >
      {/* Panel Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
            Finishing Studio
          </h3>
          <p className="text-[11px] text-muted-foreground">
            Customize walls, ceramic, lighting & objects
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition"
          aria-label="Close finishing panel"
        >
          <X size={15} />
        </button>
      </div>

      {/* Category Tabs */}
      <div className="grid grid-cols-4 gap-1 p-2 border-b border-border bg-muted/40">
        <TabBtn
          active={tab === "walls"}
          onClick={() => setTab("walls")}
          icon={<Paintbrush size={13} />}
          label="Walls"
        />
        <TabBtn
          active={tab === "floor"}
          onClick={() => setTab("floor")}
          icon={<Grid2x2 size={13} />}
          label="Floor"
        />
        <TabBtn
          active={tab === "lighting"}
          onClick={() => setTab("lighting")}
          icon={<Sun size={13} />}
          label="Light"
        />
        <TabBtn
          active={tab === "objects"}
          onClick={() => setTab("objects")}
          icon={<Layers size={13} />}
          label={`Items (${elements.length})`}
        />
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
        {tab === "walls" && (
          <>
            {/* Main Wall Color */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold text-foreground">Wall Paint Color</span>
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] text-accent font-semibold">
                  <span>Custom</span>
                  <input
                    type="color"
                    value={finish.wallColor}
                    onChange={(e) =>
                      onChangeFinish({
                        wallColor: e.target.value,
                        accentWallColor: e.target.value,
                      })
                    }
                    className="w-6 h-6 rounded-md border border-border cursor-pointer bg-transparent"
                    aria-label="Custom wall color"
                  />
                </label>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {WALL_SWATCHES.map((s) => (
                  <button
                    key={s.hex}
                    type="button"
                    onClick={() =>
                      onChangeFinish({
                        wallColor: s.hex,
                        accentWallColor: s.hex,
                      })
                    }
                    className={`group flex flex-col items-center gap-1 p-1.5 rounded-xl border transition ${
                      finish.wallColor.toLowerCase() === s.hex.toLowerCase()
                        ? "border-accent bg-accent/10"
                        : "border-border/70 hover:bg-muted"
                    }`}
                    title={s.label}
                  >
                    <span
                      className="w-6 h-6 rounded-full border border-black/15 shadow-xs"
                      style={{ backgroundColor: s.hex }}
                    />
                    <span className="text-[10px] text-muted-foreground truncate w-full text-center">
                      {s.label.split(" ")[0]}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Accent Wall Color */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold text-foreground">
                  Back Feature Wall
                </span>
                <input
                  type="color"
                  value={finish.accentWallColor}
                  onChange={(e) =>
                    onChangeFinish({ accentWallColor: e.target.value })
                  }
                  className="w-7 h-6 rounded-md border border-border cursor-pointer bg-transparent"
                  aria-label="Back feature wall color"
                />
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {WALL_STYLES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onChangeFinish({ wallStyle: st.id })}
                    className={`rounded-xl px-2 py-2 text-[11px] font-medium border transition ${
                      finish.wallStyle === st.id
                        ? "border-accent bg-accent text-white"
                        : "border-border/80 text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Baseboard Trim */}
            <div className="flex items-center justify-between pt-1 border-t border-border/70">
              <span className="font-semibold text-foreground">Baseboard Trim</span>
              <input
                type="color"
                value={finish.baseboardColor}
                onChange={(e) =>
                  onChangeFinish({ baseboardColor: e.target.value })
                }
                className="w-7 h-6 rounded-md border border-border cursor-pointer bg-transparent"
                aria-label="Baseboard color"
              />
            </div>

            {hasPhotoPalette && (
              <button
                type="button"
                onClick={onResetToPhotoPalette}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-border px-3 py-2 text-[11px] font-semibold text-foreground hover:bg-muted transition"
              >
                <RotateCcw size={12} />
                Restore Uploaded Photo Colors
              </button>
            )}
          </>
        )}

        {tab === "floor" && (
          <>
            {/* Floor Material Type */}
            <div>
              <p className="font-semibold text-foreground mb-2">
                Floor Material (Ceramic / Wood)
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {FLOOR_TYPES.map((ft) => (
                  <button
                    key={ft.id}
                    type="button"
                    onClick={() =>
                      onChangeFinish({
                        floorType: ft.id,
                        floorGloss:
                          ft.id === "marble"
                            ? 0.85
                            : ft.id === "ceramic"
                              ? 0.68
                              : ft.id === "terrazzo"
                                ? 0.55
                                : 0.35,
                      })
                    }
                    className={`rounded-xl px-2.5 py-2 text-[11px] font-semibold border transition ${
                      finish.floorType === ft.id
                        ? "border-accent bg-accent text-white"
                        : "border-border/80 text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    {ft.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Floor / Ceramic Color */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold text-foreground">
                  Ceramic / Floor Color
                </span>
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] text-accent font-semibold">
                  <span>Custom</span>
                  <input
                    type="color"
                    value={finish.floorColor}
                    onChange={(e) =>
                      onChangeFinish({ floorColor: e.target.value })
                    }
                    className="w-6 h-6 rounded-md border border-border cursor-pointer bg-transparent"
                    aria-label="Custom floor color"
                  />
                </label>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {FLOOR_SWATCHES.map((s) => (
                  <button
                    key={s.hex}
                    type="button"
                    onClick={() => onChangeFinish({ floorColor: s.hex })}
                    className={`flex flex-col items-center gap-1 p-1.5 rounded-xl border transition ${
                      finish.floorColor.toLowerCase() === s.hex.toLowerCase()
                        ? "border-accent bg-accent/10"
                        : "border-border/70 hover:bg-muted"
                    }`}
                    title={s.label}
                  >
                    <span
                      className="w-6 h-6 rounded-full border border-black/15"
                      style={{ backgroundColor: s.hex }}
                    />
                    <span className="text-[10px] text-muted-foreground truncate w-full text-center">
                      {s.label.split(" ")[0]}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Tile / Pattern Scale */}
            <div>
              <p className="font-semibold text-foreground mb-2">
                Tile / Plank Size
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {TILE_SIZES.map((ts) => (
                  <button
                    key={ts.id}
                    type="button"
                    onClick={() => onChangeFinish({ tileSize: ts.id })}
                    className={`rounded-xl py-1.5 text-[11px] font-semibold border transition ${
                      finish.tileSize === ts.id
                        ? "border-accent bg-accent/15 text-foreground"
                        : "border-border/80 text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {ts.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Gloss / Reflection Slider */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-semibold text-foreground">
                  Surface Finish
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {finish.floorGloss > 0.65
                    ? "Glossy"
                    : finish.floorGloss > 0.35
                      ? "Satin"
                      : "Matte"}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={finish.floorGloss}
                onChange={(e) =>
                  onChangeFinish({ floorGloss: Number(e.target.value) })
                }
                aria-label="Floor gloss level"
                className="w-full accent-[#d97757] cursor-pointer"
              />
            </div>
          </>
        )}

        {tab === "lighting" && (
          <>
            <div>
              <p className="font-semibold text-foreground mb-2">Lighting Mood</p>
              <div className="grid grid-cols-2 gap-1.5">
                {LIGHTING_MOODS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangeFinish({ lightingMood: m.id })}
                    className={`rounded-xl px-2.5 py-2 text-[11px] font-semibold border transition ${
                      finish.lightingMood === m.id
                        ? "border-accent bg-accent text-white"
                        : "border-border/80 text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-semibold text-foreground">Brightness</span>
                <span className="text-[11px] font-mono text-muted-foreground">
                  {Math.round(finish.brightness * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={1.5}
                step={0.05}
                value={finish.brightness}
                onChange={(e) =>
                  onChangeFinish({ brightness: Number(e.target.value) })
                }
                aria-label="Lighting brightness"
                className="w-full accent-[#d97757] cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-border/70">
              <span className="font-semibold text-foreground">Ceiling Paint</span>
              <input
                type="color"
                value={finish.ceilingColor}
                onChange={(e) =>
                  onChangeFinish({ ceilingColor: e.target.value })
                }
                className="w-7 h-6 rounded-md border border-border cursor-pointer bg-transparent"
                aria-label="Ceiling paint color"
              />
            </div>

            <label className="flex items-center justify-between cursor-pointer pt-1">
              <span className="font-semibold text-foreground">
                Hidden Ceiling Cove LED
              </span>
              <input
                type="checkbox"
                checked={finish.ceilingCoveLed}
                onChange={(e) =>
                  onChangeFinish({ ceilingCoveLed: e.target.checked })
                }
                className="w-4 h-4 accent-[#d97757] rounded cursor-pointer"
              />
            </label>
          </>
        )}

        {tab === "objects" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">
                Detected in Photo ({elements.length})
              </span>
              <button
                type="button"
                onClick={() => setShowAddPicker((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-full bg-accent text-white px-2.5 py-1 text-[11px] font-semibold hover:bg-accent-hover transition"
              >
                <Plus size={12} />
                Add
              </button>
            </div>

            {showAddPicker && (
              <div className="rounded-xl border border-border bg-muted/60 p-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-2">
                  Drop extra 3D piece into room
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {ADDABLE_ITEMS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        onAddElement(t)
                        setShowAddPicker(false)
                      }}
                      className="rounded-full border border-border bg-card px-2.5 py-1 text-[10px] font-semibold text-foreground hover:border-accent hover:text-accent transition"
                    >
                      + {FURNITURE_LABELS[t]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {elements.length === 0 ? (
              <p className="text-[11px] text-muted-foreground py-4 text-center">
                No furniture detected yet. Use &ldquo;+ Add&rdquo; to place any
                3D object manually.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {elements.map((el) => (
                  <li
                    key={el.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition ${
                      selectedId === el.id
                        ? "border-accent bg-accent/10"
                        : "border-border/70 hover:bg-muted/60"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectElement(el.id)}
                      className="flex items-center gap-2 min-w-0 flex-1 text-left"
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                        style={{
                          backgroundColor: `#${el.colorHex.toString(16).padStart(6, "0")}`,
                        }}
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground truncate">
                          {el.label}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {el.source === "ai-vision"
                            ? `Detected · ${Math.round(el.confidence * 100)}%`
                            : el.source === "user-added"
                              ? "Added manually"
                              : "Matched item"}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteElement(el.id)}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-red-600 hover:bg-red-50 transition"
                      aria-label={`Remove ${el.label}`}
                      title="Remove from 3D room"
                    >
                      <Trash2 size={13} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </aside>
  )
}

interface TabBtnProps {
  active: boolean
  onClick: () => void
  icon: React.ReactNode
  label: string
}

function TabBtn({ active, onClick, icon, label }: TabBtnProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 px-1 text-[10px] font-semibold transition ${
        active
          ? "bg-card text-accent shadow-xs border border-border/80"
          : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {icon}
      <span className="truncate max-w-full">{label}</span>
    </button>
  )
}
