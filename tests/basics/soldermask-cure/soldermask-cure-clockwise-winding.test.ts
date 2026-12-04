import { expect, test } from "bun:test"
import type { CircuitJson } from "circuit-json"
import { ShapeGroup, ShapePath } from "lbrnts"
import { convertCircuitJsonToLbrn } from "../../../lib"
import { LAYER_INDEXES } from "../../../lib/layer-indexes"

const getLayerShapePaths = (
  project: Awaited<ReturnType<typeof convertCircuitJsonToLbrn>>,
  cutIndex: number,
): ShapePath[] => {
  const paths: ShapePath[] = []
  for (const child of project.children) {
    if (child instanceof ShapePath && child.cutIndex === cutIndex) {
      paths.push(child)
    } else if (child instanceof ShapeGroup) {
      for (const groupChild of child.children) {
        if (
          groupChild instanceof ShapePath &&
          groupChild.cutIndex === cutIndex
        ) {
          paths.push(groupChild)
        }
      }
    }
  }
  return paths
}

test("soldermask cure handles clockwise pcb_board outline", async () => {
  const circuitJson: CircuitJson = [
    {
      type: "pcb_board",
      pcb_board_id: "board1",
      center: { x: 0, y: 0 },
      width: 20,
      height: 20,
      thickness: 1.6,
      num_layers: 2,
      material: "fr4",
      // Clockwise winding order
      outline: [
        { x: -10, y: 10 },
        { x: 10, y: 10 },
        { x: 10, y: -10 },
        { x: -10, y: -10 },
      ],
    },
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad1",
      shape: "rect",
      x: 0,
      y: 0,
      width: 4,
      height: 4,
      layer: "top",
    },
  ]

  const project = await convertCircuitJsonToLbrn(circuitJson, {
    includeSoldermask: true,
    includeSoldermaskCure: true,
    includeLayers: ["top"],
  })

  const curePaths = getLayerShapePaths(project, LAYER_INDEXES.topSoldermaskCure)
  // Expect outer board contour + inner pad opening cutout
  expect(curePaths.length).toBe(2)
})

test("soldermask cure subtracts clockwise polygon pad soldermask openings", async () => {
  const circuitJson: CircuitJson = [
    {
      type: "pcb_board",
      pcb_board_id: "board1",
      center: { x: 0, y: 0 },
      width: 20,
      height: 20,
      thickness: 1.6,
      num_layers: 2,
      material: "fr4",
    },
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad1",
      shape: "polygon",
      layer: "top",
      // Clockwise winding order
      points: [
        { x: -2, y: 2 },
        { x: 2, y: 2 },
        { x: 2, y: -2 },
        { x: -2, y: -2 },
      ],
    },
  ]

  const project = await convertCircuitJsonToLbrn(circuitJson, {
    includeSoldermask: true,
    includeSoldermaskCure: true,
    includeLayers: ["top"],
  })

  const curePaths = getLayerShapePaths(project, LAYER_INDEXES.topSoldermaskCure)
  // Expect outer board contour + inner polygon pad cutout (not just the solid board)
  expect(curePaths.length).toBe(2)
})
