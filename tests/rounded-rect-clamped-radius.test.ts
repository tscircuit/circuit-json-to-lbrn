import { expect, test } from "bun:test"
import { createRoundedRectPath } from "../lib/helpers/roundedRectShape"

test("clamps oversized borderRadius to half of the shorter pad side", () => {
  const path = createRoundedRectPath({
    centerX: 10,
    centerY: 20,
    width: 1,
    height: 2,
    borderRadius: 0.9,
    segments: 4,
  })

  for (const vert of path.verts) {
    expect(vert.x).toBeGreaterThanOrEqual(9.5 - 1e-9)
    expect(vert.x).toBeLessThanOrEqual(10.5 + 1e-9)
    expect(vert.y).toBeGreaterThanOrEqual(19 - 1e-9)
    expect(vert.y).toBeLessThanOrEqual(21 + 1e-9)
  }
})
