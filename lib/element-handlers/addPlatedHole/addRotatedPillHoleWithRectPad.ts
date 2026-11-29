import type { PcbHoleRotatedPillWithRectPad } from "circuit-json"
import type { ConvertContext } from "../../ConvertContext"
import { ShapePath } from "lbrnts"
import { createRoundedRectPath } from "../../helpers/roundedRectShape"
import { createPillPath } from "../../helpers/pillShape"
import { addCopperGeometryToNetOrProject } from "../../helpers/addCopperGeometryToNetOrProject"
import { createLayerShapePath } from "../../helpers/createLayerShapePath"

export const addRotatedPillHoleWithRectPad = (
  platedHole: PcbHoleRotatedPillWithRectPad,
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
    globalCopperSoldermaskMarginAdjustment,
    solderMaskMarginPercent,
    includeLayers,
  } = ctx
  const centerX = platedHole.x + origin.x
  const centerY = platedHole.y + origin.y

  const padWidth = platedHole.rect_pad_width
  const padHeight = platedHole.rect_pad_height
  const borderRadius = platedHole.rect_border_radius ?? 0
  const padRotation = (platedHole.rect_ccw_rotation ?? 0) * (Math.PI / 180)

  if (padWidth > 0 && padHeight > 0) {
    const padPath = createRoundedRectPath({
      centerX,
      centerY,
      width: padWidth,
      height: padHeight,
      borderRadius,
      segments: 4,
      rotation: padRotation,
    })

    // Add the rectangular pad if drawing copper
    // Plated holes go through all layers, so add to both top and bottom
    if (includeCopper) {
      addCopperGeometryToNetOrProject({
        geometryId: platedHole.pcb_plated_hole_id,
        path: padPath,
        layer: "top",
        ctx,
      })
      addCopperGeometryToNetOrProject({
        geometryId: platedHole.pcb_plated_hole_id,
        path: padPath,
        layer: "bottom",
        ctx,
      })
    }

    // Add soldermask opening if drawing soldermask
    if (includeSoldermask) {
      // Percent margin is additive and may be negative.
      // Absolute per-element margin and global adjustment are always applied.
      const percentMarginX = (solderMaskMarginPercent / 100) * padWidth
      const percentMarginY = (solderMaskMarginPercent / 100) * padHeight
      const totalMarginX = Math.max(
        globalCopperSoldermaskMarginAdjustment +
          (platedHole.soldermask_margin ?? 0) +
          percentMarginX,
        -padWidth / 2,
      )
      const totalMarginY = Math.max(
        globalCopperSoldermaskMarginAdjustment +
          (platedHole.soldermask_margin ?? 0) +
          percentMarginY,
        -padHeight / 2,
      )
      const smPadWidth = padWidth + 2 * totalMarginX
      const smPadHeight = padHeight + 2 * totalMarginY
      const smPadPath = createRoundedRectPath({
        centerX,
        centerY,
        width: smPadWidth,
        height: smPadHeight,
        borderRadius,
        segments: 4,
        rotation: padRotation,
      })
      if (includeLayers.includes("top") && topSoldermaskCutSetting) {
        project.children.push(
          createLayerShapePath({
            cutIndex: topSoldermaskCutSetting.index,
            pathData: smPadPath,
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
            pathData: smPadPath,
            layer: "bottom",
            isClosed: true,
            ctx,
          }),
        )
      }
    }
  }

  const holeWidth = platedHole.hole_width
  const holeHeight = platedHole.hole_height
  const holeRotation = (platedHole.hole_ccw_rotation ?? 0) * (Math.PI / 180)

  if (holeWidth > 0 && holeHeight > 0 && includeCopper) {
    const holeCenterX = centerX + (platedHole.hole_offset_x ?? 0)
    const holeCenterY = centerY + (platedHole.hole_offset_y ?? 0)
    const holePath = createPillPath({
      centerX: holeCenterX,
      centerY: holeCenterY,
      width: holeWidth,
      height: holeHeight,
      rotation: holeRotation,
    })

    project.children.push(
      new ShapePath({
        cutIndex: throughBoardCutSetting.index,
        verts: holePath.verts,
        prims: holePath.prims,
        isClosed: true,
      }),
    )
  }
}
