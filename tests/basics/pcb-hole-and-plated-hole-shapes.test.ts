import { expect, test } from "bun:test"
import { CutSetting, ShapePath } from "lbrnts"
import { convertCircuitJsonToLbrn } from "../../lib"

function getShapeBounds(verts: Array<{ x: number; y: number }>) {
  const xs = verts.map((v) => v.x)
  const ys = verts.map((v) => v.y)
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  }
}

test("cuts square and rotated non-plated PCB holes instead of circles", async () => {
  const project = await convertCircuitJsonToLbrn([
    {
      type: "pcb_board",
      pcb_board_id: "board_square_holes",
      width: 20,
      height: 20,
      center: { x: 0, y: 0 },
      thickness: 1.6,
      num_layers: 2,
      material: "fr4",
    },
    {
      type: "pcb_hole",
      pcb_hole_id: "hole_square",
      hole_shape: "square",
      hole_diameter: 2,
      x: -4,
      y: 0,
    },
    {
      type: "pcb_hole",
      pcb_hole_id: "hole_rect_rot90",
      hole_shape: "rect",
      hole_width: 4,
      hole_height: 1,
      ccw_rotation: 90,
      x: 4,
      y: 0,
    } as any,
  ])

  const throughBoardSetting = project.children.find(
    (child): child is CutSetting =>
      child instanceof CutSetting && child.name === "Cut Through Board",
  )
  expect(throughBoardSetting).toBeDefined()

  const throughCuts = project.children.filter(
    (child): child is ShapePath =>
      child instanceof ShapePath &&
      child.cutIndex === throughBoardSetting!.index,
  )
  // Board outline + 2 hole cuts
  expect(throughCuts).toHaveLength(3)

  const squareHole = throughCuts[1]!
  // A square path has 13 straight vertices (not a 33-vertex circle) and reaches its corners (±1, ±1)
  expect(squareHole.verts.length).toBeLessThan(20)
  const squareBounds = getShapeBounds(squareHole.verts)
  expect(squareBounds.maxX - squareBounds.minX).toBeCloseTo(2, 5)
  expect(squareBounds.maxY - squareBounds.minY).toBeCloseTo(2, 5)
  const hasSquareCorner = squareHole.verts.some(
    (v) =>
      Math.abs(v.x - squareBounds.maxX) < 1e-6 &&
      Math.abs(v.y - squareBounds.maxY) < 1e-6,
  )
  expect(hasSquareCorner).toBe(true)

  const rotatedRectHole = throughCuts[2]!
  const rectBounds = getShapeBounds(rotatedRectHole.verts)
  // 4x1 rotated by 90 deg becomes 1 wide x 4 tall
  expect(rectBounds.maxX - rectBounds.minX).toBeCloseTo(1, 5)
  expect(rectBounds.maxY - rectBounds.minY).toBeCloseTo(4, 5)
})

test("supports pill/oval drills, rotated pad_outline, rotated rect pads, and omitted drill offsets on plated holes", async () => {
  const project = await convertCircuitJsonToLbrn(
    [
      {
        type: "pcb_board",
        pcb_board_id: "board_plated_holes",
        width: 30,
        height: 20,
        center: { x: 0, y: 0 },
        thickness: 1.6,
        num_layers: 2,
        material: "fr4",
      },
      {
        type: "pcb_plated_hole",
        pcb_plated_hole_id: "ph_poly_pill",
        shape: "hole_with_polygon_pad",
        hole_shape: "pill",
        x: -8,
        y: 0,
        hole_width: 3,
        hole_height: 1,
        hole_offset_x: 1,
        hole_offset_y: 0,
        ccw_rotation: 90,
        pad_outline: [
          { x: -2, y: -1 },
          { x: 2, y: -1 },
          { x: 2, y: 1 },
          { x: -2, y: 1 },
        ],
        layers: ["top", "bottom"],
      } as any,
      {
        type: "pcb_plated_hole",
        pcb_plated_hole_id: "ph_poly_oval_no_offset",
        shape: "hole_with_polygon_pad",
        hole_shape: "oval",
        x: 0,
        y: 0,
        hole_width: 2.4,
        hole_height: 1,
        ccw_rotation: 90,
        pad_outline: [
          { x: -1.5, y: -1.5 },
          { x: 1.5, y: -1.5 },
          { x: 1.5, y: 1.5 },
          { x: -1.5, y: 1.5 },
        ],
        layers: ["top", "bottom"],
      } as any,
      {
        type: "pcb_plated_hole",
        pcb_plated_hole_id: "ph_circ_rect_rot",
        shape: "circular_hole_with_rect_pad",
        x: 8,
        y: 0,
        hole_diameter: 1,
        rect_pad_width: 4,
        rect_pad_height: 1.5,
        rect_ccw_rotation: 90,
        layers: ["top", "bottom"],
      } as any,
      {
        type: "pcb_plated_hole",
        pcb_plated_hole_id: "ph_rot_pill_no_offset",
        shape: "rotated_pill_hole_with_rect_pad",
        x: 8,
        y: 5,
        hole_width: 2,
        hole_height: 0.8,
        hole_ccw_rotation: 45,
        rect_pad_width: 3,
        rect_pad_height: 1.6,
        rect_ccw_rotation: 45,
        layers: ["top", "bottom"],
      } as any,
    ],
    { includeSoldermask: true },
  )

  const shapePaths = project.children.filter(
    (child): child is ShapePath => child instanceof ShapePath,
  )

  // Verify zero NaN coordinates across all generated paths (including hole punch marks)
  for (const sp of shapePaths) {
    for (const v of sp.verts) {
      expect(Number.isFinite(v.x)).toBe(true)
      expect(Number.isFinite(v.y)).toBe(true)
    }
  }

  const throughBoardSetting = project.children.find(
    (child): child is CutSetting =>
      child instanceof CutSetting && child.name === "Cut Through Board",
  )
  expect(throughBoardSetting).toBeDefined()
  const throughCuts = shapePaths.filter(
    (sp) => sp.cutIndex === throughBoardSetting!.index,
  )
  // 4 plated-hole drills + 1 board outline (added after plated holes)
  expect(throughCuts).toHaveLength(5)

  // First plated hole pill drill: 3x1 pill rotated 90 deg at offset (1,0)->(0,1), so width=1, height=3
  const polyPillDrillBounds = getShapeBounds(throughCuts[0]!.verts)
  expect(polyPillDrillBounds.maxX - polyPillDrillBounds.minX).toBeCloseTo(1, 3)
  expect(polyPillDrillBounds.maxY - polyPillDrillBounds.minY).toBeCloseTo(3, 3)

  // Second plated hole oval drill: 2.4x1 oval rotated 90 deg -> width=1, height=2.4
  const polyOvalDrillBounds = getShapeBounds(throughCuts[1]!.verts)
  expect(polyOvalDrillBounds.maxX - polyOvalDrillBounds.minX).toBeCloseTo(1, 2)
  expect(polyOvalDrillBounds.maxY - polyOvalDrillBounds.minY).toBeCloseTo(
    2.4,
    2,
  )
})
