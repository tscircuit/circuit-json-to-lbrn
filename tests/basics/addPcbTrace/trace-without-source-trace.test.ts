import { expect, test } from "bun:test"
import type { CircuitJson } from "circuit-json"
import { ShapePath } from "lbrnts"
import { convertCircuitJsonToLbrn } from "../../../lib"
import { LAYER_INDEXES } from "../../../lib/layer-indexes"

const countShapePaths = (children: unknown[], cutIndex: number) =>
  children.filter(
    (child) => child instanceof ShapePath && child.cutIndex === cutIndex,
  ).length

// A <pcbtrace /> inside a footprint (or an antenna trace) has no
// source_trace_id and no start/end port ids, so it is not part of any net
test("pcb_trace without a source trace still produces copper", async () => {
  const circuitJson = [
    {
      type: "pcb_board",
      pcb_board_id: "board_1",
      width: 20,
      height: 20,
      center: { x: 0, y: 0 },
    },
    {
      type: "pcb_trace",
      pcb_trace_id: "pcb_trace_0",
      route: [
        { route_type: "wire", x: -5, y: 0, width: 0.5, layer: "top" },
        { route_type: "wire", x: 5, y: 0, width: 0.5, layer: "top" },
      ],
    },
  ] as CircuitJson

  const project = await convertCircuitJsonToLbrn(circuitJson, {
    includeLayers: ["top"],
    traceMargin: 0.2,
  })

  expect(countShapePaths(project.children, LAYER_INDEXES.topCopper)).toBe(1)
  expect(
    countShapePaths(project.children, LAYER_INDEXES.topTraceClearance),
  ).toBeGreaterThan(0)
})
