import type { PcbCopperPour } from "circuit-json"
import { ShapeGroup } from "lbrnts"
import type { ConvertContext } from "../../ConvertContext"
import { createLayerShapePath } from "../../helpers/createLayerShapePath"
import { createPolygonWithHoles } from "../../helpers/createPolygonWithHoles"
import {
  type Point,
  createPolygonPathFromOutline,
} from "../../helpers/polygonShape"
import { tessellateBRepRing } from "../../helpers/tessellateBRepRing"

export const addPcbCopperPour = (
  pour: PcbCopperPour,
  ctx: ConvertContext,
): void => {
  const {
    project,
    connMap,
    topCutNetGeoms,
    bottomCutNetGeoms,
    topScanNetGeoms,
    bottomScanNetGeoms,
    topSoldermaskCutSetting,
    bottomSoldermaskCutSetting,
    origin,
    includeCopper,
    includeSoldermask,
    includeLayers,
  } = ctx

  const pourLayer = pour.layer
  if (pourLayer !== "top" && pourLayer !== "bottom") {
    return
  }
  if (!includeLayers.includes(pourLayer)) {
    return
  }

  let outerPoints: Point[] = []
  let holePointRings: Point[][] = []

  if (pour.shape === "rect") {
    if (pour.width <= 0 || pour.height <= 0) return
    const cx = pour.center.x + origin.x
    const cy = pour.center.y + origin.y
    const hw = pour.width / 2
    const hh = pour.height / 2
    const rad = ((pour.rotation ?? 0) * Math.PI) / 180
    const cos = Math.cos(rad)
    const sin = Math.sin(rad)
    const localCorners: Array<[number, number]> = [
      [-hw, -hh],
      [hw, -hh],
      [hw, hh],
      [-hw, hh],
    ]
    outerPoints = localCorners.map(([lx, ly]) => ({
      x: cx + lx * cos - ly * sin,
      y: cy + lx * sin + ly * cos,
    }))
  } else if (pour.shape === "polygon") {
    outerPoints = pour.points
      .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
      .map((p) => ({
        x: p.x + origin.x,
        y: p.y + origin.y,
      }))
  } else if (pour.shape === "brep") {
    outerPoints = tessellateBRepRing({
      vertices: pour.brep_shape.outer_ring.vertices,
      offsetX: origin.x,
      offsetY: origin.y,
    })
    holePointRings = (pour.brep_shape.inner_rings ?? [])
      .map((ring) =>
        tessellateBRepRing({
          vertices: ring.vertices,
          offsetX: origin.x,
          offsetY: origin.y,
        }),
      )
      .filter((ring) => ring.length >= 3)
  }

  const polygon = createPolygonWithHoles({ outerPoints, holePointRings })
  if (!polygon) return

  if (includeCopper) {
    const netId =
      connMap.getNetConnectedToId(pour.pcb_copper_pour_id) ??
      (pour.source_net_id
        ? connMap.getNetConnectedToId(pour.source_net_id)
        : undefined) ??
      `unconnected:${pour.pcb_copper_pour_id}`

    if (!topCutNetGeoms.has(netId)) topCutNetGeoms.set(netId, [])
    if (!bottomCutNetGeoms.has(netId)) bottomCutNetGeoms.set(netId, [])
    if (!topScanNetGeoms.has(netId)) topScanNetGeoms.set(netId, [])
    if (!bottomScanNetGeoms.has(netId)) bottomScanNetGeoms.set(netId, [])

    const netGeoms = pourLayer === "top" ? topCutNetGeoms : bottomCutNetGeoms
    netGeoms.get(netId)!.push(polygon)
  }

  const soldermaskCutSetting =
    pourLayer === "top" ? topSoldermaskCutSetting : bottomSoldermaskCutSetting
  if (
    includeSoldermask &&
    pour.covered_with_solder_mask === false &&
    soldermaskCutSetting
  ) {
    const facePaths = [...polygon.faces]
      .map((face) =>
        createPolygonPathFromOutline({
          outline: [...face].map((edge) => ({
            x: edge.start.x,
            y: edge.start.y,
          })),
          offsetX: 0,
          offsetY: 0,
        }),
      )
      .filter((facePath) => facePath.verts.length > 0)

    if (facePaths.length === 1) {
      project.children.push(
        createLayerShapePath({
          cutIndex: soldermaskCutSetting.index,
          pathData: facePaths[0]!,
          layer: pourLayer,
          isClosed: true,
          ctx,
        }),
      )
    } else if (facePaths.length > 1) {
      const shapeGroup = new ShapeGroup()
      for (const facePath of facePaths) {
        shapeGroup.children.push(
          createLayerShapePath({
            cutIndex: soldermaskCutSetting.index,
            pathData: facePath,
            layer: pourLayer,
            isClosed: true,
            ctx,
          }),
        )
      }
      project.children.push(shapeGroup)
    }
  }
}
