import { Point as FlattenPoint, Polygon } from "@flatten-js/core"
import type { Point } from "./polygonShape"

const AREA_EPS = 1e-9

export const createPolygonWithHoles = ({
  outerPoints,
  holePointRings = [],
}: {
  outerPoints: readonly Point[]
  holePointRings?: ReadonlyArray<readonly Point[]>
}): Polygon | null => {
  if (outerPoints.length < 3) return null

  let outerArea = 0
  for (let i = 0; i < outerPoints.length; i++) {
    const a = outerPoints[i]!
    const b = outerPoints[(i + 1) % outerPoints.length]!
    outerArea += a.x * b.y - b.x * a.y
  }
  if (Math.abs(outerArea) <= AREA_EPS) return null

  const normalizedOuter =
    outerArea < 0 ? [...outerPoints].reverse() : [...outerPoints]

  const polygon = new Polygon()
  polygon.addFace(normalizedOuter.map((p) => new FlattenPoint(p.x, p.y)))

  for (const holeRing of holePointRings) {
    if (holeRing.length < 3) continue
    let holeArea = 0
    for (let i = 0; i < holeRing.length; i++) {
      const a = holeRing[i]!
      const b = holeRing[(i + 1) % holeRing.length]!
      holeArea += a.x * b.y - b.x * a.y
    }
    if (Math.abs(holeArea) <= AREA_EPS) continue

    const normalizedHole =
      holeArea > 0 ? [...holeRing].reverse() : [...holeRing]
    polygon.addFace(normalizedHole.map((p) => new FlattenPoint(p.x, p.y)))
  }

  return polygon.faces.size > 0 ? polygon : null
}
