import { Box, type Polygon } from "@flatten-js/core"
import type { getManifold } from "../getManifold"

type Contour = Array<[number, number]>
type ManifoldCrossSection = Awaited<
  ReturnType<typeof getManifold>
>["CrossSection"]

export const buildCrossSectionFromGeometries = ({
  geometries,
  CrossSection,
}: {
  geometries: ReadonlyArray<Polygon | Box>
  CrossSection: ManifoldCrossSection
}) => {
  let hasMultiFacePolygon = false
  const geometryContours: Contour[][] = []

  for (const geom of geometries) {
    if (geom instanceof Box) {
      geometryContours.push([
        [
          [geom.xmin, geom.ymin],
          [geom.xmax, geom.ymin],
          [geom.xmax, geom.ymax],
          [geom.xmin, geom.ymax],
        ],
      ])
      continue
    }

    const contours: Contour[] = []
    for (const face of geom.faces) {
      const contour: Contour = []
      for (const edge of face) {
        contour.push([edge.start.x, edge.start.y])
      }
      if (contour.length >= 3) {
        contours.push(contour)
      }
    }

    if (contours.length === 0) continue

    if (contours.length === 1) {
      const single = contours[0]!
      let area = 0
      for (let i = 0; i < single.length; i++) {
        const [x1, y1] = single[i]!
        const [x2, y2] = single[(i + 1) % single.length]!
        area += x1 * y2 - x2 * y1
      }
      geometryContours.push([area < 0 ? [...single].reverse() : single])
    } else {
      hasMultiFacePolygon = true
      geometryContours.push(contours)
    }
  }

  if (geometryContours.length === 0) return null

  if (!hasMultiFacePolygon) {
    return new CrossSection(geometryContours.flat(), "NonZero")
  }

  const sections = geometryContours.map(
    (contours) => new CrossSection(contours, "NonZero"),
  )
  if (sections.length === 1) {
    return sections[0]!
  }

  const unified = CrossSection.union(sections)
  for (const section of sections) {
    section.delete()
  }
  return unified
}
