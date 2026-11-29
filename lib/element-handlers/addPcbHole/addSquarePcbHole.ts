import type { PcbHoleCircleOrSquare } from "circuit-json"
import type { ConvertContext } from "../../ConvertContext"
import { ShapePath } from "lbrnts"
import { createRoundedRectPath } from "../../helpers/roundedRectShape"

/**
 * Adds a square PCB hole (non-plated) to the project
 */
export const addSquarePcbHole = (
  hole: PcbHoleCircleOrSquare,
  ctx: ConvertContext,
): void => {
  const { project, throughBoardCutSetting, origin, includeCopper } = ctx
  const centerX = hole.x + origin.x
  const centerY = hole.y + origin.y
  const rotation =
    (((hole as { ccw_rotation?: number }).ccw_rotation ?? 0) * Math.PI) / 180

  if (hole.hole_diameter > 0 && includeCopper) {
    const squarePath = createRoundedRectPath({
      centerX,
      centerY,
      width: hole.hole_diameter,
      height: hole.hole_diameter,
      borderRadius: 0,
      rotation,
    })
    project.children.push(
      new ShapePath({
        cutIndex: throughBoardCutSetting.index,
        verts: squarePath.verts,
        prims: squarePath.prims,
        isClosed: true,
      }),
    )
  }
}
