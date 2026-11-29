import type { Point } from "./polygonShape"

export interface BRepVertex {
  x: number
  y: number
  bulge?: number
}

const EPS = 1e-9
const MAX_ARC_STEP_RAD = Math.PI / 16

export const tessellateBRepRing = ({
  vertices,
  offsetX,
  offsetY,
}: {
  vertices: readonly BRepVertex[]
  offsetX: number
  offsetY: number
}): Point[] => {
  const cleaned: BRepVertex[] = []
  for (const vertex of vertices) {
    if (!Number.isFinite(vertex.x) || !Number.isFinite(vertex.y)) continue
    const bulge =
      vertex.bulge !== undefined && Number.isFinite(vertex.bulge)
        ? vertex.bulge
        : 0
    const prev = cleaned[cleaned.length - 1]
    if (prev && Math.hypot(vertex.x - prev.x, vertex.y - prev.y) <= EPS) {
      continue
    }
    cleaned.push({ x: vertex.x, y: vertex.y, bulge })
  }

  if (
    cleaned.length > 1 &&
    Math.hypot(
      cleaned[0]!.x - cleaned[cleaned.length - 1]!.x,
      cleaned[0]!.y - cleaned[cleaned.length - 1]!.y,
    ) <= EPS
  ) {
    cleaned.pop()
  }

  if (cleaned.length < 2) return []

  const hasArc = cleaned.some((v) => Math.abs(v.bulge ?? 0) > EPS)
  if (cleaned.length < 3 && !hasArc) return []

  const points: Point[] = []
  for (let i = 0; i < cleaned.length; i++) {
    const a = cleaned[i]!
    const b = cleaned[(i + 1) % cleaned.length]!
    points.push({ x: a.x + offsetX, y: a.y + offsetY })

    const bulge = a.bulge ?? 0
    if (Math.abs(bulge) <= EPS) continue

    const dx = b.x - a.x
    const dy = b.y - a.y
    const chord = Math.hypot(dx, dy)
    if (chord === 0 || chord <= EPS) continue

    const includedAngle = 4 * Math.atan(bulge)
    const radius = (chord * (1 + bulge * bulge)) / (4 * Math.abs(bulge))
    const offset = (chord * (1 - bulge * bulge)) / (4 * bulge)
    const nx = -dy / (chord || 1)
    const ny = dx / (chord || 1)
    const cx = (a.x + b.x) / 2 + nx * offset
    const cy = (a.y + b.y) / 2 + ny * offset
    const startAngle = Math.atan2(a.y - cy, a.x - cx)
    const segments = Math.max(
      4,
      Math.ceil(Math.abs(includedAngle) / MAX_ARC_STEP_RAD),
    )

    for (let step = 1; step < segments; step++) {
      const angle = startAngle + (includedAngle * step) / segments
      points.push({
        x: cx + radius * Math.cos(angle) + offsetX,
        y: cy + radius * Math.sin(angle) + offsetY,
      })
    }
  }

  return points.length >= 3 ? points : []
}
