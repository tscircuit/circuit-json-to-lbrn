export interface Point {
  x: number
  y: number
}

export interface Prim {
  type: number
}

export interface RoundedRectPath {
  verts: Point[]
  prims: Prim[]
}

export interface CreateRoundedRectPathParams {
  centerX: number
  centerY: number
  width: number
  height: number
  borderRadius?: number
  segments?: number
  rotation?: number
}

export const createRoundedRectPath = ({
  centerX,
  centerY,
  width,
  height,
  borderRadius = 0,
  segments = 4,
  rotation = 0,
}: CreateRoundedRectPathParams): RoundedRectPath => {
  const localPoints: Point[] = []
  const halfWidth = width / 2
  const halfHeight = height / 2
  const clampedRadius = Math.max(
    0,
    Math.min(borderRadius, halfWidth, halfHeight),
  )

  // Top edge
  localPoints.push({ x: -halfWidth + clampedRadius, y: -halfHeight })
  localPoints.push({ x: halfWidth - clampedRadius, y: -halfHeight })

  // Top-right corner
  if (clampedRadius > 0) {
    for (let i = 0; i <= segments; i++) {
      const angle = Math.PI * 1.5 + (i * Math.PI * 0.5) / segments
      localPoints.push({
        x: halfWidth - clampedRadius + Math.cos(angle) * clampedRadius,
        y: -halfHeight + clampedRadius + Math.sin(angle) * clampedRadius,
      })
    }
  } else {
    localPoints.push({ x: halfWidth, y: -halfHeight })
  }

  // Right edge
  localPoints.push({ x: halfWidth, y: -halfHeight + clampedRadius })
  localPoints.push({ x: halfWidth, y: halfHeight - clampedRadius })

  // Bottom-right corner
  if (clampedRadius > 0) {
    for (let i = 0; i <= segments; i++) {
      const angle = (i * Math.PI * 0.5) / segments
      localPoints.push({
        x: halfWidth - clampedRadius + Math.cos(angle) * clampedRadius,
        y: halfHeight - clampedRadius + Math.sin(angle) * clampedRadius,
      })
    }
  } else {
    localPoints.push({ x: halfWidth, y: halfHeight })
  }

  // Bottom edge
  localPoints.push({ x: halfWidth - clampedRadius, y: halfHeight })
  localPoints.push({ x: -halfWidth + clampedRadius, y: halfHeight })

  // Bottom-left corner
  if (clampedRadius > 0) {
    for (let i = 0; i <= segments; i++) {
      const angle = Math.PI * 0.5 + (i * Math.PI * 0.5) / segments
      localPoints.push({
        x: -halfWidth + clampedRadius + Math.cos(angle) * clampedRadius,
        y: halfHeight - clampedRadius + Math.sin(angle) * clampedRadius,
      })
    }
  } else {
    localPoints.push({ x: -halfWidth, y: halfHeight })
  }

  // Left edge
  localPoints.push({ x: -halfWidth, y: halfHeight - clampedRadius })
  localPoints.push({ x: -halfWidth, y: -halfHeight + clampedRadius })

  // Top-left corner
  if (clampedRadius > 0) {
    for (let i = 0; i <= segments; i++) {
      const angle = Math.PI + (i * Math.PI * 0.5) / segments
      localPoints.push({
        x: -halfWidth + clampedRadius + Math.cos(angle) * clampedRadius,
        y: -halfHeight + clampedRadius + Math.sin(angle) * clampedRadius,
      })
    }
  } else {
    localPoints.push({ x: -halfWidth, y: -halfHeight })
  }

  const verts: Point[] = []
  const prims: Prim[] = []
  const cos = Math.cos(rotation)
  const sin = Math.sin(rotation)
  for (const pt of localPoints) {
    const rotated = rotation
      ? { x: pt.x * cos - pt.y * sin, y: pt.x * sin + pt.y * cos }
      : pt
    verts.push({ x: centerX + rotated.x, y: centerY + rotated.y })
    prims.push({ type: 0 })
  }

  if (verts.length > 0) {
    const firstVert = verts[0]
    if (firstVert) {
      verts.push({ ...firstVert })
      prims.push({ type: 0 })
    }
  }

  return { verts, prims }
}
