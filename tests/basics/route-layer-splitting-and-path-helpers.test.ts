import { expect, test } from "bun:test"
import type { PcbTrace } from "circuit-json"
import { splitRouteSegmentsByLayer } from "lib/element-handlers/addPcbTrace/splitRouteSegmentsByLayer"
import { createStrokedSegmentPath } from "lib/helpers/create-stroked-segment-path"
import { createPointAdder } from "lib/helpers/pathPointUtils"

test("splitRouteSegmentsByLayer splits outer-layer segments separated by an inner layer", () => {
  const trace = {
    type: "pcb_trace",
    pcb_trace_id: "trace_1",
    route: [
      { route_type: "wire", x: 0, y: 0, width: 0.2, layer: "top" },
      { route_type: "wire", x: 5, y: 0, width: 0.2, layer: "top" },
      { route_type: "wire", x: 5, y: 0, width: 0.2, layer: "inner1" },
      { route_type: "wire", x: 10, y: 0, width: 0.2, layer: "inner1" },
      { route_type: "wire", x: 10, y: 0, width: 0.2, layer: "top" },
      { route_type: "wire", x: 15, y: 0, width: 0.2, layer: "top" },
    ],
  } as unknown as PcbTrace

  const segments = splitRouteSegmentsByLayer(trace)
  expect(segments.get("top")).toEqual([
    [
      { x: 0, y: 0 },
      { x: 5, y: 0 },
    ],
    [
      { x: 10, y: 0 },
      { x: 15, y: 0 },
    ],
  ])
})

test("createPointAdder rotates around origin before applying translation when rotationCenter is omitted", () => {
  const verts: Array<{ x: number; y: number }> = []
  const prims: Array<{ type: number }> = []
  const addPoint = createPointAdder({
    verts,
    prims,
    options: {
      rotation: Math.PI / 2,
      translation: { x: 10, y: 0 },
    },
  })

  addPoint(1, 0)

  expect(verts).toHaveLength(1)
  expect(verts[0]!.x).toBeCloseTo(10, 6)
  expect(verts[0]!.y).toBeCloseTo(1, 6)
})

test("createStrokedSegmentPath returns null for non-positive or non-finite strokeWidth", () => {
  expect(
    createStrokedSegmentPath({
      start: { x: 0, y: 0 },
      end: { x: 10, y: 0 },
      strokeWidth: 0,
      origin: { x: 0, y: 0 },
    }),
  ).toBeNull()

  expect(
    createStrokedSegmentPath({
      start: { x: 0, y: 0 },
      end: { x: 10, y: 0 },
      strokeWidth: -0.5,
      origin: { x: 0, y: 0 },
    }),
  ).toBeNull()

  expect(
    createStrokedSegmentPath({
      start: { x: 0, y: 0 },
      end: { x: 10, y: 0 },
      strokeWidth: Number.NaN,
      origin: { x: 0, y: 0 },
    }),
  ).toBeNull()
})
