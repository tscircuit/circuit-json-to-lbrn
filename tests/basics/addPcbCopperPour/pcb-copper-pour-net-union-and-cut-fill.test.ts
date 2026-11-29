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

test("unions same-net pcb_copper_pour with pads/traces, preserves inner holes, and generates cut fill and ablation", async () => {
  const circuitJson: CircuitJson = [
    {
      type: "pcb_board",
      pcb_board_id: "board_1",
      width: 24,
      height: 20,
      center: { x: 0, y: 0 },
      thickness: 1.6,
      num_layers: 2,
      material: "fr4",
    },
    {
      type: "source_net",
      source_net_id: "net_gnd",
      name: "GND",
      member_source_group_ids: [],
    },
    {
      type: "source_port",
      source_port_id: "sp_gnd",
      name: "pin1",
    },
    {
      type: "pcb_port",
      pcb_port_id: "pp_gnd",
      source_port_id: "sp_gnd",
      x: -7,
      y: 0,
      layers: ["top"],
    },
    {
      type: "source_trace",
      source_trace_id: "st_gnd",
      connected_source_port_ids: ["sp_gnd"],
      connected_source_net_ids: ["net_gnd"],
    },
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad_gnd",
      pcb_port_id: "pp_gnd",
      shape: "rect",
      x: -7,
      y: 0,
      width: 2,
      height: 2,
      layer: "top",
    },
    {
      type: "pcb_trace",
      pcb_trace_id: "trace_gnd",
      source_trace_id: "st_gnd",
      route: [
        { x: -7, y: 0, width: 0.8, layer: "top", route_type: "wire" },
        { x: -3, y: 0, width: 0.8, layer: "top", route_type: "wire" },
      ],
    },
    {
      type: "pcb_copper_pour",
      pcb_copper_pour_id: "pour_gnd",
      source_net_id: "net_gnd",
      layer: "top",
      shape: "brep",
      brep_shape: {
        outer_ring: {
          vertices: [
            { x: -4, y: -6 },
            { x: 8, y: -6 },
            { x: 8, y: 6 },
            { x: -4, y: 6 },
          ],
        },
        inner_rings: [
          {
            // Clearance cutout around an isolated other-net pad at (2, 0)
            vertices: [
              { x: 0, y: -2 },
              { x: 4, y: -2 },
              { x: 4, y: 2 },
              { x: 0, y: 2 },
            ],
          },
        ],
      },
      covered_with_solder_mask: true,
    },
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad_isolated_in_hole",
      shape: "rect",
      x: 2,
      y: 0,
      width: 1,
      height: 1,
      layer: "top",
    },
  ]

  const project = await convertCircuitJsonToLbrn(circuitJson, {
    includeCopperCutFill: true,
    copperCutFillMargin: 0.5,
    includeSoldermaskAblation: true,
    soldermaskAblationClearance: 0.5,
  })

  // Top copper:
  // - GND net (pad_gnd + trace_gnd + pour_gnd merged into 1 outer contour + 1 preserved inner hole contour) = 2
  // - pad_isolated_in_hole = 1
  // Total = 3 contours
  const topCopperShapes = getShapesOnLayer(
    project.children,
    LAYER_INDEXES.topCopper,
  )
  expect(topCopperShapes).toHaveLength(3)

  // Copper cut fill should be generated around the unified pour + hole
  const cutFillShapes = getShapesOnLayer(
    project.children,
    LAYER_INDEXES.topCopperCutFill,
  )
  expect(cutFillShapes.length).toBeGreaterThanOrEqual(2)

  // Soldermask ablation outline should include the outer pour perimeter and the isolated pad inside the hole
  const ablationShapes = getShapesOnLayer(
    project.children,
    LAYER_INDEXES.topSoldermaskAblation,
  )
  expect(ablationShapes).toHaveLength(2)
})

test("respects mirrorBottomLayer for bottom pcb_copper_pour", async () => {
  const circuitJson: CircuitJson = [
    {
      type: "pcb_board",
      pcb_board_id: "board_1",
      width: 20,
      height: 20,
      center: { x: 0, y: 0 },
      thickness: 1.6,
      num_layers: 2,
      material: "fr4",
    },
    {
      type: "pcb_copper_pour",
      pcb_copper_pour_id: "pour_bottom_left",
      layer: "bottom",
      shape: "rect",
      center: { x: -5, y: 0 },
      width: 4,
      height: 4,
      covered_with_solder_mask: true,
    },
  ]

  const project = await convertCircuitJsonToLbrn(circuitJson, {
    mirrorBottomLayer: true,
  })

  const bottomCopperShapes = getShapesOnLayer(
    project.children,
    LAYER_INDEXES.bottomCopper,
  )
  expect(bottomCopperShapes).toHaveLength(1)
  expect(bottomCopperShapes[0]?.xform?.[0]).toBe(-1)
})
