import { describe, expect, test } from "bun:test"
import type { CircuitJson, PcbTrace } from "circuit-json"
import { ShapePath } from "lbrnts"
import { convertCircuitJsonToLbrn } from "../../lib"
import { splitRouteSegmentsByLayer } from "../../lib/element-handlers/addPcbTrace/splitRouteSegmentsByLayer"
import { LAYER_INDEXES } from "../../lib/layer-indexes"

describe("splitRouteSegmentsByLayer via transitions", () => {
  test("preserves via endpoints for compact single-wire-point legs across a via", () => {
    const trace: PcbTrace = {
      type: "pcb_trace",
      pcb_trace_id: "trace_compact_via",
      route: [
        { route_type: "wire", x: 0, y: 0, width: 0.25, layer: "top" },
        {
          route_type: "via",
          x: 5,
          y: 0,
          from_layer: "top",
          to_layer: "bottom",
        },
        { route_type: "wire", x: 10, y: 0, width: 0.25, layer: "bottom" },
      ],
    }

    const segments = splitRouteSegmentsByLayer(trace)

    expect(segments.get("top")).toEqual([
      [
        { x: 0, y: 0 },
        { x: 5, y: 0 },
      ],
    ])
    expect(segments.get("bottom")).toEqual([
      [
        { x: 5, y: 0 },
        { x: 10, y: 0 },
      ],
    ])
  })

  test("connects multi-point legs to the via center without duplicating existing via endpoints", () => {
    const traceWithoutDuplicates: PcbTrace = {
      type: "pcb_trace",
      pcb_trace_id: "trace_multi_no_dup",
      route: [
        { route_type: "wire", x: 0, y: 0, width: 0.25, layer: "top" },
        { route_type: "wire", x: 2, y: 0, width: 0.25, layer: "top" },
        {
          route_type: "via",
          x: 5,
          y: 0,
          from_layer: "top",
          to_layer: "bottom",
        },
        { route_type: "wire", x: 8, y: 0, width: 0.25, layer: "bottom" },
        { route_type: "wire", x: 10, y: 0, width: 0.25, layer: "bottom" },
      ],
    }

    const noDupSegments = splitRouteSegmentsByLayer(traceWithoutDuplicates)
    expect(noDupSegments.get("top")).toEqual([
      [
        { x: 0, y: 0 },
        { x: 2, y: 0 },
        { x: 5, y: 0 },
      ],
    ])
    expect(noDupSegments.get("bottom")).toEqual([
      [
        { x: 5, y: 0 },
        { x: 8, y: 0 },
        { x: 10, y: 0 },
      ],
    ])

    const traceWithDuplicates: PcbTrace = {
      type: "pcb_trace",
      pcb_trace_id: "trace_multi_with_dup",
      route: [
        { route_type: "wire", x: 0, y: 0, width: 0.25, layer: "top" },
        { route_type: "wire", x: 5, y: 0, width: 0.25, layer: "top" },
        {
          route_type: "via",
          x: 5,
          y: 0,
          from_layer: "top",
          to_layer: "bottom",
        },
        { route_type: "wire", x: 5, y: 0, width: 0.25, layer: "bottom" },
        { route_type: "wire", x: 10, y: 0, width: 0.25, layer: "bottom" },
      ],
    }

    const dupSegments = splitRouteSegmentsByLayer(traceWithDuplicates)
    expect(dupSegments.get("top")).toEqual([
      [
        { x: 0, y: 0 },
        { x: 5, y: 0 },
      ],
    ])
    expect(dupSegments.get("bottom")).toEqual([
      [
        { x: 5, y: 0 },
        { x: 10, y: 0 },
      ],
    ])
  })

  test("does not bridge across skipped inner-layer segments and omits single-point trailing via legs", () => {
    const traceThroughInner: PcbTrace = {
      type: "pcb_trace",
      pcb_trace_id: "trace_inner",
      route: [
        { route_type: "wire", x: 0, y: 0, width: 0.25, layer: "top" },
        {
          route_type: "via",
          x: 3,
          y: 0,
          from_layer: "top",
          to_layer: "inner1",
        },
        { route_type: "wire", x: 3, y: 0, width: 0.25, layer: "inner1" },
        { route_type: "wire", x: 7, y: 0, width: 0.25, layer: "inner1" },
        {
          route_type: "via",
          x: 7,
          y: 0,
          from_layer: "inner1",
          to_layer: "bottom",
        },
        { route_type: "wire", x: 10, y: 0, width: 0.25, layer: "bottom" },
      ],
    }

    const innerSegments = splitRouteSegmentsByLayer(traceThroughInner)
    expect(innerSegments.get("top")).toEqual([
      [
        { x: 0, y: 0 },
        { x: 3, y: 0 },
      ],
    ])
    expect(innerSegments.get("bottom")).toEqual([
      [
        { x: 7, y: 0 },
        { x: 10, y: 0 },
      ],
    ])

    const trailingViaTrace: PcbTrace = {
      type: "pcb_trace",
      pcb_trace_id: "trace_trailing_via",
      route: [
        { route_type: "wire", x: 0, y: 0, width: 0.25, layer: "top" },
        {
          route_type: "via",
          x: 5,
          y: 0,
          from_layer: "top",
          to_layer: "bottom",
        },
      ],
    }

    const trailingSegments = splitRouteSegmentsByLayer(trailingViaTrace)
    expect(trailingSegments.get("top")).toEqual([
      [
        { x: 0, y: 0 },
        { x: 5, y: 0 },
      ],
    ])
    expect(trailingSegments.has("bottom")).toBe(false)
  })

  test("convertCircuitJsonToLbrn emits top and bottom copper shapes for a compact via trace", async () => {
    const circuitJson = [
      {
        type: "pcb_board",
        pcb_board_id: "board_1",
        width: 20,
        height: 10,
        center: { x: 0, y: 0 },
      },
      {
        type: "pcb_trace",
        pcb_trace_id: "trace_1",
        source_trace_id: "source_trace_1",
        route: [
          { route_type: "wire", x: -5, y: 0, width: 0.4, layer: "top" },
          {
            route_type: "via",
            x: 0,
            y: 0,
            from_layer: "top",
            to_layer: "bottom",
          },
          { route_type: "wire", x: 5, y: 0, width: 0.4, layer: "bottom" },
        ],
      },
      {
        type: "source_trace",
        source_trace_id: "source_trace_1",
        connected_source_port_ids: [],
        connected_source_net_ids: [],
      },
    ] as CircuitJson

    const project = await convertCircuitJsonToLbrn(circuitJson, {
      includeLayers: ["top", "bottom"],
    })

    const topShapes = project.children.filter(
      (child): child is ShapePath =>
        child instanceof ShapePath &&
        child.cutIndex === LAYER_INDEXES.topCopper,
    )
    const bottomShapes = project.children.filter(
      (child): child is ShapePath =>
        child instanceof ShapePath &&
        child.cutIndex === LAYER_INDEXES.bottomCopper,
    )

    expect(topShapes.length).toBeGreaterThan(0)
    expect(bottomShapes.length).toBeGreaterThan(0)
  })
})
