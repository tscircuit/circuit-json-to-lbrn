import { test, expect } from "bun:test"
import { convertCircuitJsonToPcbSvg } from "circuit-to-svg"
import { generateLightBurnSvg } from "lbrnts"
import { convertCircuitJsonToLbrn } from "../../../lib"
import { stackSvgsVertically } from "stack-svgs"
import type { CircuitJson } from "circuit-json"

// One exposed rect pad, plus one pad of every shape with
// is_covered_with_solder_mask: true. Only the exposed pad should get a
// soldermask opening.
const circuitJson: CircuitJson = [
  {
    type: "pcb_board",
    pcb_board_id: "board",
    width: 16,
    height: 8,
    center: { x: 0, y: 0 },
    thickness: 1.6,
    num_layers: 2,
    material: "fr4",
  },
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "exposed_rect",
    shape: "rect",
    layer: "top",
    x: -6,
    y: 0,
    width: 1,
    height: 1,
  },
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "covered_rect",
    shape: "rect",
    layer: "top",
    x: -4,
    y: 0,
    width: 1,
    height: 1,
    is_covered_with_solder_mask: true,
  },
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "covered_circle",
    shape: "circle",
    layer: "top",
    x: -2,
    y: 0,
    radius: 0.5,
    is_covered_with_solder_mask: true,
  },
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "covered_pill",
    shape: "pill",
    layer: "top",
    x: 0,
    y: 0,
    width: 1,
    height: 2,
    radius: 0.5,
    is_covered_with_solder_mask: true,
  },
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "covered_rotated_pill",
    shape: "rotated_pill",
    layer: "top",
    x: 2,
    y: 0,
    width: 1,
    height: 2,
    radius: 0.5,
    ccw_rotation: 45,
    is_covered_with_solder_mask: true,
  },
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "covered_rotated_rect",
    shape: "rotated_rect",
    layer: "top",
    x: 4,
    y: 0,
    width: 1,
    height: 1,
    ccw_rotation: 45,
    is_covered_with_solder_mask: true,
  },
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "covered_polygon",
    shape: "polygon",
    layer: "top",
    points: [
      { x: 5.5, y: -0.5 },
      { x: 6.5, y: -0.5 },
      { x: 6.5, y: 0.5 },
      { x: 5.5, y: 0.5 },
    ],
    is_covered_with_solder_mask: true,
  },
] as CircuitJson

test("smt pads covered with solder mask get no soldermask opening", async () => {
  const pcbSvg = await convertCircuitJsonToPcbSvg(circuitJson)

  const project = await convertCircuitJsonToLbrn(circuitJson, {
    includeCopper: true,
    includeSoldermask: true,
  })

  const topSoldermaskCutSetting = project.children.find(
    (child: any) => child.name === "Top Soldermask",
  ) as any
  expect(topSoldermaskCutSetting).toBeDefined()

  const topSoldermaskShapes = project.children.filter(
    (child: any) =>
      child.isClosed !== undefined &&
      child.cutIndex === topSoldermaskCutSetting.index,
  ) as any[]

  // Only the exposed rect pad gets an opening; the six covered pads get none
  expect(topSoldermaskShapes).toHaveLength(1)

  const lbrnSvg = await generateLightBurnSvg(project)

  expect(stackSvgsVertically([pcbSvg, lbrnSvg])).toMatchSvgSnapshot(
    import.meta.filename,
  )
})
