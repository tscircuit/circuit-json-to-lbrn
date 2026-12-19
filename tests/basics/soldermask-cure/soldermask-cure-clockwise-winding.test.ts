import { expect, test } from "bun:test"
import type { CircuitJson } from "circuit-json"
import { ShapeGroup, ShapePath } from "lbrnts"
import { convertCircuitJsonToLbrn } from "../../../lib"
import { LAYER_INDEXES } from "../../../lib/layer-indexes"

const getCureShapePaths = (
  project: Awaited<ReturnType<typeof convertCircuitJsonToLbrn>>,
) => {
  const paths: ShapePath[] = []
  for (const child of project.children) {
    if (
      child instanceof ShapePath &&
      child.cutIndex === LAYER_INDEXES.topSoldermaskCure
    ) {
      paths.push(child)
    } else if (child instanceof ShapeGroup) {
      for (const groupChild of child.children) {
        if (
          groupChild instanceof ShapePath &&
          groupChild.cutIndex === LAYER_INDEXES.topSoldermaskCure
        ) {
          paths.push(groupChild)
        }
      }
    }
  }
  return paths
}

test("soldermask cure layer handles clockwise board outline and clockwise polygon pad openings", async () => {
  const circuitJson: CircuitJson = [
    {
      type: "pcb_board",
      pcb_board_id: "board_cw",
      center: { x: 0, y: 0 },
      width: 20,
      height: 12,
      thickness: 1.6,
      num_layers: 2,
      material: "fr4",
      // Explicitly clockwise board outline
      outline: [
        { x: -10, y: -6 },
        { x: -10, y: 6 },
        { x: 10, y: 6 },
        { x: 10, y: -6 },
      ],
    },
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad_rect",
      shape: "rect",
      x: -4,
      y: 0,
      width: 2,
      height: 2,
      layer: "top",
    },
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad_cw_polygon",
      shape: "polygon",
      layer: "top",
      // Explicitly clockwise polygon pad
      points: [
        { x: 2, y: -1 },
        { x: 2, y: 1 },
        { x: 6, y: 1 },
        { x: 6, y: -1 },
      ],
    },
  ]

  const project = await convertCircuitJsonToLbrn(circuitJson, {
    includeCopper: true,
    includeSoldermask: true,
    includeSoldermaskCure: true,
  })

  const curePaths = getCureShapePaths(project)
  // Expect 1 outer board contour + 2 subtracted pad hole contours = 3 contours
  expect(curePaths).toHaveLength(3)

  // Verify the clockwise polygon pad opening at x in [2, 6], y in [-1, 1] was actually subtracted
  const hasPolygonPadHole = curePaths.some((path) => {
    const xs = (path.verts ?? []).map((v) => v.x)
    const ys = (path.verts ?? []).map((v) => v.y)
    const width = Math.max(...xs) - Math.min(...xs)
    const height = Math.max(...ys) - Math.min(...ys)
    return Math.abs(width - 4) < 0.1 && Math.abs(height - 2) < 0.1
  })
  expect(hasPolygonPadHole).toBe(true)
})

test("soldermask cure layer subtracts clockwise polygon pad opening on CCW board outline", async () => {
  const circuitJson: CircuitJson = [
    {
      type: "pcb_board",
      pcb_board_id: "board_ccw",
      center: { x: 0, y: 0 },
      width: 20,
      height: 12,
      thickness: 1.6,
      num_layers: 2,
      material: "fr4",
    },
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad_cw_polygon",
      shape: "polygon",
      layer: "top",
      // Explicitly clockwise polygon pad
      points: [
        { x: -2, y: -1.5 },
        { x: -2, y: 1.5 },
        { x: 2, y: 1.5 },
        { x: 2, y: -1.5 },
      ],
    },
  ]

  const project = await convertCircuitJsonToLbrn(circuitJson, {
    includeCopper: true,
    includeSoldermask: true,
    includeSoldermaskCure: true,
  })

  const curePaths = getCureShapePaths(project)
  // Expect 1 outer board contour + 1 subtracted CW polygon pad hole contour = 2 contours
  expect(curePaths).toHaveLength(2)
})
