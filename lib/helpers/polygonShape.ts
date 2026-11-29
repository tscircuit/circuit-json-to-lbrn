export interface Point {
  x: number
  y: number
}

export interface Prim {
  type: number
}

export interface PolygonPath {
  verts: Point[]
  prims: Prim[]
}

export interface CreatePolygonPathFromOutlineParams {
  outline: Array<{ x?: number | null; y?: number | null }>
  offsetX: number
  offsetY: number
  rotation?: number
}

export const createPolygonPathFromOutline = ({
  outline,
  offsetX,
  offsetY,
  rotation = 0,
}: CreatePolygonPathFromOutlineParams): PolygonPath => {
  const verts: Point[] = []
  const cos = rotation ? Math.cos(rotation) : 1
  const sin = rotation ? Math.sin(rotation) : 0

  for (const point of outline) {
    const localX = point.x ?? 0
    const localY = point.y ?? 0
    const rotatedX = rotation ? localX * cos - localY * sin : localX
    const rotatedY = rotation ? localX * sin + localY * cos : localY
    verts.push({ x: rotatedX + offsetX, y: rotatedY + offsetY })
  }

  if (verts.length === 0) {
    return { verts, prims: [] }
  }

  const first = verts[0]!
  verts.push({ x: first.x, y: first.y })

  const prims: Prim[] = new Array(verts.length).fill({ type: 0 })

  return { verts, prims }
}
