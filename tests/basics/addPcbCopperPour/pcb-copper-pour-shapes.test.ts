import { expect, test } from "bun:test"
import type { CircuitJson } from "circuit-json"
import { ShapeGroup, ShapePath } from "lbrnts"
import { convertCircuitJsonToLbrn } from "../../../lib"
import { LAYER_INDEXES } from "../../../lib/layer-indexes"

const getShapesOnLayer = (
  children: Array<unknown>,
  cutIndex: number,
): ShapePath[] => {
  const result: ShapePath[] = []
  for (const child of children) {
    if (child instanceof ShapePath && child.cutIndex === cutIndex) {
      result.push(child)
    } else if (child instanceof ShapeGroup) {
      result.push(...getShapesOnLayer(child.children, cutIndex))
    }
  }
  return result
}

test("exports rect, polygon, and brep pcb_copper_pour shapes with bulge arcs and holes", async () => {
  const circuitJson: CircuitJson = [
    {
      type: "pcb_board",
      pcb_board_id: "board_1",
      width: 30,
      height: 20,
      center: { x: 0, y: 0 },
      thickness: 1.6,
      num_layers: 4,
      material: "fr4",
    },
    {
      type: "pcb_copper_pour",
      pcb_copper_pour_id: "pour_rect",
      layer: "top",
      shape: "rect",
      center: { x: -10, y: 4 },
      width: 6,
      height: 4,
      rotation: 30,
      covered_with_solder_mask: true,
    },
    {
      type: "pcb_copper_pour",
      pcb_copper_pour_id: "pour_polygon",
      layer: "top",
      shape: "polygon",
      points: [
        { x: -3, y: 2 },
        { x: 2, y: 2 },
        { x: 3, y: 6 },
        { x: -1, y: 7 },
      ],
      covered_with_solder_mask: true,
    },
    {
      type: "pcb_copper_pour",
      pcb_copper_pour_id: "pour_brep_with_circular_hole",
      layer: "top",
      shape: "brep",
      brep_shape: {
        outer_ring: {
          vertices: [
            { x: 5, y: -6 },
            { x: 13, y: -6 },
            { x: 13, y: 2 },
            { x: 5, y: 2 },
          ],
        },
        inner_rings: [
          {
            // 2-vertex circular hole using bulge = 1 semicircles
            vertices: [
              { x: 8, y: -2, bulge: 1 },
              { x: 10, y: -2, bulge: 1 },
            ],
          },
        ],
      },
      covered_with_solder_mask: false,
    },
    {
      type: "pcb_copper_pour",
      pcb_copper_pour_id: "pour_bottom_rect",
      layer: "bottom",
      shape: "rect",
      center: { x: -8, y: -5 },
      width: 5,
      height: 3,
      covered_with_solder_mask: false,
    },
    {
      type: "pcb_copper_pour",
      pcb_copper_pour_id: "pour_inner_ignored",
      layer: "inner1",
      shape: "rect",
      center: { x: 0, y: 0 },
      width: 4,
      height: 4,
      covered_with_solder_mask: false,
    },
    {
      type: "pcb_copper_pour",
      pcb_copper_pour_id: "pour_degenerate_ignored",
      layer: "top",
      shape: "rect",
      center: { x: 0, y: 0 },
      width: 0,
      height: 4,
      covered_with_solder_mask: true,
    },
  ]

  const project = await convertCircuitJsonToLbrn(circuitJson, {
    includeSoldermask: true,
  })

  // Top copper: 1 rect + 1 polygon + 2 contours for brep (outer + circular hole) = 4
  const topCopperShapes = getShapesOnLayer(
    project.children,
    LAYER_INDEXES.topCopper,
  )
  expect(topCopperShapes).toHaveLength(4)

  // The circular inner hole tessellates into > 8 vertices
  const circularHoleShape = topCopperShapes.find(
    (shape) => (shape.verts?.length ?? 0) > 8,
  )
  expect(circularHoleShape).toBeDefined()

  // Bottom copper: 1 rect
  const bottomCopperShapes = getShapesOnLayer(
    project.children,
    LAYER_INDEXES.bottomCopper,
  )
  expect(bottomCopperShapes).toHaveLength(1)

  // Top soldermask: only pour_brep_with_circular_hole has covered_with_solder_mask: false
  // It has 2 contours (outer + hole) wrapped in a ShapeGroup
  const topSoldermaskGroups = project.children.filter(
    (child) => child instanceof ShapeGroup,
  )
  expect(topSoldermaskGroups).toHaveLength(1)
  const topSoldermaskShapes = getShapesOnLayer(
    project.children,
    LAYER_INDEXES.topSoldermask,
  )
  expect(topSoldermaskShapes).toHaveLength(2)

  // Bottom soldermask: pour_bottom_rect has covered_with_solder_mask: false
  const bottomSoldermaskShapes = getShapesOnLayer(
    project.children,
    LAYER_INDEXES.bottomSoldermask,
  )
  expect(bottomSoldermaskShapes).toHaveLength(1)
})
