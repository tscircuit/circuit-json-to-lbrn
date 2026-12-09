import type { PcbSmtPadCircle } from "circuit-json"
import type { ConvertContext } from "../../ConvertContext"
import { createCirclePath } from "../../helpers/circleShape"
import { addCopperGeometryToNetOrProject } from "../../helpers/addCopperGeometryToNetOrProject"
import { createLayerShapePath } from "../../helpers/createLayerShapePath"

export const addCircleSmtPad = (
  smtPad: PcbSmtPadCircle,
  ctx: ConvertContext,
): void => {
  const {
    project,
    topSoldermaskCutSetting,
    bottomSoldermaskCutSetting,
    origin,
    includeCopper,
    includeSoldermask,
    globalCopperSoldermaskMarginAdjustment,
    solderMaskMarginPercent,
    includeLayers,
  } = ctx

  // Filter by layer - only process top and bottom layers
  const padLayer = (smtPad.layer || "top") as "top" | "bottom"
  if (padLayer !== "top" && padLayer !== "bottom") {
    return // Skip inner layers
  }
  if (!includeLayers.includes(padLayer)) {
    return
  }

  const centerX = smtPad.x + origin.x
  const centerY = smtPad.y + origin.y
  const soldermaskCutSetting =
    padLayer === "top" ? topSoldermaskCutSetting : bottomSoldermaskCutSetting

  if (smtPad.radius > 0) {
    const outerRadius = smtPad.radius

    // Add to copper geometry (will be merged with traces if connected)
    if (includeCopper) {
      const path = createCirclePath({
        centerX,
        centerY,
        radius: outerRadius,
      })

      addCopperGeometryToNetOrProject({
        geometryId: smtPad.pcb_smtpad_id,
        path,
        layer: padLayer,
        ctx,
      })
    }

    // Add soldermask opening if drawing soldermask
    if (
      includeSoldermask &&
      soldermaskCutSetting &&
      !smtPad.is_covered_with_solder_mask
    ) {
      // Percent margin is additive and may be negative.
      // Absolute per-element margin and global adjustment are always applied.
      const elementWidth = 2 * outerRadius
      const elementHeight = 2 * outerRadius
      const percentMarginX = (solderMaskMarginPercent / 100) * elementWidth
      const percentMarginY = (solderMaskMarginPercent / 100) * elementHeight
      const totalMarginX = Math.max(
        globalCopperSoldermaskMarginAdjustment +
          (smtPad.soldermask_margin ?? 0) +
          percentMarginX,
        -elementWidth / 2,
      )
      const totalMarginY = Math.max(
        globalCopperSoldermaskMarginAdjustment +
          (smtPad.soldermask_margin ?? 0) +
          percentMarginY,
        -elementHeight / 2,
      )
      // Since symmetric, use totalMarginX (same as totalMarginY)
      const smRadius = outerRadius + totalMarginX
      const outer = createCirclePath({
        centerX,
        centerY,
        radius: smRadius,
      })
      project.children.push(
        createLayerShapePath({
          cutIndex: soldermaskCutSetting.index,
          pathData: outer,
          layer: padLayer,
          isClosed: true,
          ctx,
        }),
      )
    }
  }
}
