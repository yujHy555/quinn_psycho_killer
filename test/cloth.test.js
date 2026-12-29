import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Garland } from '../src/cloth.js'
test('Gusts move the free fabric while the hems and both masts stay pinned', () => {
  const a = new Vector3(-7.9, 6.9, 1),
    b = new Vector3(-1.64, 3.35, 1)
  const line = new Garland(a, b),
    tip = line.flags[2].pts.at(-1).pos,
    prev = tip.clone()
  for (let i = 0; i < 180; i++) {
    line.advance(1 / 60)
    assert.ok(line.cord[0].pos.equals(a) && line.cord.at(-1).pos.equals(b))
    for (const flag of line.flags) {
      for (const pt of flag.top) assert.ok(line.cord.includes(pt))
      for (const [v, w, length] of flag.constraints)
        assert.ok(Math.abs(v.pos.distanceTo(w.pos) - length) < 0.036)
    }
  }
  assert.ok(tip.distanceTo(prev) > 0.01)
})
