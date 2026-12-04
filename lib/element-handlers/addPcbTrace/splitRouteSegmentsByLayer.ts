import type { PcbTrace } from "circuit-json"

type OuterLayer = "top" | "bottom"
type Point2D = { x: number; y: number }

const isOuterLayer = (layer: unknown): layer is OuterLayer =>
  layer === "top" || layer === "bottom"

const pushPoint = (segment: Point2D[], point: Point2D) => {
  const last = segment[segment.length - 1]
  if (!last || last.x !== point.x || last.y !== point.y) {
    segment.push(point)
  }
}

const saveSegment = (
  layerSegments: Map<OuterLayer, Array<Array<Point2D>>>,
  layer: OuterLayer | null,
  segment: Array<Point2D>,
) => {
  if (!layer || segment.length < 2) return
  if (!layerSegments.has(layer)) {
    layerSegments.set(layer, [])
  }
  layerSegments.get(layer)!.push(segment)
}

/**
 * Splits route into consecutive wire segments grouped by layer.
 * Preserves via coordinates as the shared endpoint between incoming and
 * outgoing outer-layer segments so compact via routes stay connected.
 */
export const splitRouteSegmentsByLayer = (
  trace: PcbTrace,
): Map<OuterLayer, Array<Array<Point2D>>> => {
  const layerSegments = new Map<OuterLayer, Array<Array<Point2D>>>()

  if (!trace.route || trace.route.length < 2) {
    return layerSegments
  }

  let currentSegment: Array<Point2D> = []
  let currentLayer: OuterLayer | null = null
  let pendingViaPoint: Point2D | null = null

  for (const point of trace.route) {
    if ("route_type" in point && point.route_type === "via") {
      const viaPoint = { x: point.x, y: point.y }

      // Connect the incoming segment to the via center before ending it
      if (currentLayer && currentSegment.length > 0) {
        pushPoint(currentSegment, viaPoint)
        saveSegment(layerSegments, currentLayer, currentSegment)
      }

      // Reset for the next segment; seed it with the via center unless the via
      // explicitly transitions onto a skipped inner layer.
      currentSegment = []
      currentLayer = null
      const toLayer = "to_layer" in point ? point.to_layer : undefined
      pendingViaPoint =
        toLayer === undefined || isOuterLayer(toLayer) ? viaPoint : null
      continue
    }

    // Treat points without route_type as wire points (default behavior)
    const isWirePoint = !("route_type" in point) || point.route_type === "wire"
    if (isWirePoint && "layer" in point && point.layer) {
      const pointLayer = point.layer as OuterLayer | string
      if (!isOuterLayer(pointLayer)) {
        pendingViaPoint = null
        continue // Skip inner layers
      }

      // If layer changed (shouldn't happen without via, but handle it)
      if (currentLayer !== null && currentLayer !== pointLayer) {
        saveSegment(layerSegments, currentLayer, currentSegment)
        currentSegment = []
      }

      if (currentSegment.length === 0 && pendingViaPoint !== null) {
        currentSegment.push(pendingViaPoint)
        pendingViaPoint = null
      }

      currentLayer = pointLayer
      pushPoint(currentSegment, { x: point.x, y: point.y })
    }
  }

  // Save final segment
  saveSegment(layerSegments, currentLayer, currentSegment)

  return layerSegments
}
