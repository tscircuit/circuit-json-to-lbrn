import type { PcbHoleWithPolygonPad } from "circuit-json"
import type { ConvertContext } from "../../ConvertContext"
import { ShapePath } from "lbrnts"
import { createPolygonPathFromOutline } from "../../helpers/polygonShape"
import { createCirclePath } from "../../helpers/circleShape"
import { createOvalPath } from "../../helpers/ovalShape"
import { createPillPath } from "../../helpers/pillShape"
import { addCopperGeometryToNetOrProject } from "../../helpers/addCopperGeometryToNetOrProject"
import { createLayerShapePath } from "../../helpers/createLayerShapePath"

export const addHoleWithPolygonPad = (
  platedHole: PcbHoleWithPolygonPad,
  ctx: ConvertContext,
): void => {
  const {
    project,
    topSoldermaskCutSetting,
    bottomSoldermaskCutSetting,
    throughBoardCutSetting,
    origin,
    includeCopper,
    includeSoldermask,
    includeLayers,
  } = ctx

  const rotation =
    (((platedHole as { ccw_rotation?: number }).ccw_rotation ?? 0) * Math.PI) /
    180

  // Create the polygon pad
  if (
    platedHole.pad_outline.length >= 3 &&
    (includeCopper || includeSoldermask)
  ) {
    const pad = createPolygonPathFromOutline({
      outline: platedHole.pad_outline,
      offsetX: platedHole.x + origin.x,
      offsetY: platedHole.y + origin.y,
      rotation,
    })

    // Add the polygon pad if drawing copper
    // Plated holes go through all layers, so add to both top and bottom
    if (includeCopper) {
      addCopperGeometryToNetOrProject({
        geometryId: platedHole.pcb_plated_hole_id,
        path: pad,
        layer: "top",
        ctx,
      })
      addCopperGeometryToNetOrProject({
        geometryId: platedHole.pcb_plated_hole_id,
        path: pad,
        layer: "bottom",
        ctx,
      })
    }

    // Add soldermask opening if drawing soldermask
    if (includeSoldermask) {
      if (includeLayers.includes("top") && topSoldermaskCutSetting) {
        project.children.push(
          createLayerShapePath({
            cutIndex: topSoldermaskCutSetting.index,
            pathData: pad,
            layer: "top",
            isClosed: true,
            ctx,
          }),
        )
      }
      if (includeLayers.includes("bottom") && bottomSoldermaskCutSetting) {
        project.children.push(
          createLayerShapePath({
            cutIndex: bottomSoldermaskCutSetting.index,
            pathData: pad,
            layer: "bottom",
            isClosed: true,
            ctx,
          }),
        )
      }
    }
  }

  if (!includeCopper) return

  const rawOffsetX = platedHole.hole_offset_x ?? 0
  const rawOffsetY = platedHole.hole_offset_y ?? 0
  const cos = rotation ? Math.cos(rotation) : 1
  const sin = rotation ? Math.sin(rotation) : 0
  const rotatedOffsetX = rotation
    ? rawOffsetX * cos - rawOffsetY * sin
    : rawOffsetX
  const rotatedOffsetY = rotation
    ? rawOffsetX * sin + rawOffsetY * cos
    : rawOffsetY
  const centerX = platedHole.x + rotatedOffsetX + origin.x
  const centerY = platedHole.y + rotatedOffsetY + origin.y

  if (
    platedHole.hole_shape === "circle" &&
    platedHole.hole_diameter &&
    platedHole.hole_diameter > 0
  ) {
    const hole = createCirclePath({
      centerX,
      centerY,
      radius: platedHole.hole_diameter / 2,
      segments: 64,
    })

    project.children.push(
      new ShapePath({
        cutIndex: throughBoardCutSetting.index,
        verts: hole.verts,
        prims: hole.prims,
        isClosed: true,
      }),
    )
    return
  }

  if (
    platedHole.hole_shape === "oval" &&
    platedHole.hole_width &&
    platedHole.hole_width > 0 &&
    platedHole.hole_height &&
    platedHole.hole_height > 0
  ) {
    const hole = createOvalPath({
      centerX,
      centerY,
      width: platedHole.hole_width,
      height: platedHole.hole_height,
      rotation,
      segments: 64,
    })

    project.children.push(
      new ShapePath({
        cutIndex: throughBoardCutSetting.index,
        verts: hole.verts,
        prims: hole.prims,
        isClosed: true,
      }),
    )
    return
  }

  if (
    (platedHole.hole_shape === "pill" ||
      platedHole.hole_shape === "rotated_pill") &&
    platedHole.hole_width &&
    platedHole.hole_width > 0 &&
    platedHole.hole_height &&
    platedHole.hole_height > 0
  ) {
    const hole = createPillPath({
      centerX,
      centerY,
      width: platedHole.hole_width,
      height: platedHole.hole_height,
      rotation,
    })

    project.children.push(
      new ShapePath({
        cutIndex: throughBoardCutSetting.index,
        verts: hole.verts,
        prims: hole.prims,
        isClosed: true,
      }),
    )
  }
}
