/* eslint-disable @typescript-eslint/no-require-imports, no-undef */
const fs = require('fs')
const path = require('path')
const { PNG } = require('pngjs')

const SIZE = 96
const GRID = 24
const K = SIZE / GRID
const COLOR = [30, 77, 63]
const STROKE = 0.82

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const strokeA = (d, w = STROKE) => clamp((w - d) * K + 0.5)
const fillA = (signed) => clamp(signed * K + 0.5)
const segDist = (px, py, ax, ay, bx, by) => {
  const vx = bx - ax
  const vy = by - ay
  const wx = px - ax
  const wy = py - ay
  const len2 = vx * vx + vy * vy || 1
  const t = clamp((wx * vx + wy * vy) / len2)
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy))
}
const lineDist = (px, py, pts) => {
  let d = Infinity
  for (let i = 0; i < pts.length - 1; i++) {
    d = Math.min(d, segDist(px, py, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]))
  }
  return d
}
const arcPts = (cx, cy, r, degFrom, degTo, steps = 80) => {
  const pts = []
  for (let i = 0; i <= steps; i++) {
    const a = ((degFrom + ((degTo - degFrom) * i) / steps) * Math.PI) / 180
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)])
  }
  return pts
}
const rrSdf = (px, py, cx, cy, hw, hh, r) => {
  const qx = Math.abs(px - cx) - hw + r
  const qy = Math.abs(py - cy) - hh + r
  return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - r
}
const polyFill = (px, py, poly) => {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside
  }
  let d = Infinity
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    d = Math.min(d, segDist(px, py, a[0], a[1], b[0], b[1]))
  }
  return fillA(inside ? d : -d)
}
const circleStroke = (px, py, cx, cy, r, w = STROKE) =>
  strokeA(Math.abs(Math.hypot(px - cx, py - cy) - r), w)
const circleFill = (px, py, cx, cy, r) => fillA(r - Math.hypot(px - cx, py - cy))

const icons = {
  ear(px, py) {
    // 耳机：头梁 + 左右耳罩
    const band = strokeA(lineDist(px, py, arcPts(12, 13.2, 8, 180, 360)))
    const left = strokeA(Math.abs(rrSdf(px, py, 5.1, 15.4, 2.1, 3.5, 1.2)))
    const right = strokeA(Math.abs(rrSdf(px, py, 18.9, 15.4, 2.1, 3.5, 1.2)))
    const leftFill = fillA(-rrSdf(px, py, 5.1, 15.6, 1.2, 2.6, 0.9))
    const rightFill = fillA(-rrSdf(px, py, 18.9, 15.6, 1.2, 2.6, 0.9))
    return Math.max(band, left, right, leftFill, rightFill)
  },
  pencil(px, py) {
    const a = strokeA(lineDist(px, py, [[16.2, 4.2], [6.2, 14.2]]))
    const b = strokeA(lineDist(px, py, [[19.8, 7.8], [9.8, 17.8]]))
    const cap = strokeA(lineDist(px, py, [[16.2, 4.2], [19.8, 7.8]]))
    const t1 = strokeA(lineDist(px, py, [[6.2, 14.2], [4.1, 19.9]]))
    const t2 = strokeA(lineDist(px, py, [[9.8, 17.8], [4.1, 19.9]]))
    const base = strokeA(lineDist(px, py, [[12.4, 21.2], [20.6, 21.2]]), 0.66)
    return Math.max(a, b, cap, t1, t2, base)
  },
  play(px, py) {
    const ring = circleStroke(px, py, 12, 12, 8.6)
    const tri = polyFill(px, py, [[9.8, 8.3], [9.8, 15.7], [16.4, 12]])
    return Math.max(ring, tri)
  },
  review(px, py) {
    const arc = strokeA(lineDist(px, py, arcPts(12, 12, 7.2, -35, 285)))
    // 顶端箭头
    const head = strokeA(lineDist(px, py, [[14.2, 3.2], [18.4, 6.9], [13.4, 9.6]]))
    return Math.max(arc, head)
  },
  book(px, py) {
    const cover = strokeA(Math.abs(rrSdf(px, py, 12, 12, 7, 8.4, 2)))
    const spine = strokeA(lineDist(px, py, [[9, 4.2], [9, 19.8]]))
    const ribbon = polyFill(px, py, [[13.6, 3.8], [16.4, 3.8], [16.4, 9.4], [15, 8], [13.6, 9.4]])
    return Math.max(cover, spine, ribbon)
  },
  image(px, py) {
    const frame = strokeA(Math.abs(rrSdf(px, py, 12, 12, 8.4, 7, 2.2)))
    const sun = circleFill(px, py, 8.2, 9.4, 1.35)
    const mounts = strokeA(
      lineDist(px, py, [[4.6, 17.4], [9.4, 12.6], [12.4, 15.6], [15.4, 12.6], [19.4, 16.6]])
    )
    return Math.max(frame, sun, mounts)
  },
  share(px, py) {
    const c1 = circleStroke(px, py, 6, 12, 2.2)
    const c2 = circleStroke(px, py, 17.2, 6, 2.2)
    const c3 = circleStroke(px, py, 17.2, 18, 2.2)
    const l1 = strokeA(lineDist(px, py, [[7.9, 10.9], [15.3, 7.1]]))
    const l2 = strokeA(lineDist(px, py, [[7.9, 13.1], [15.3, 16.9]]))
    return Math.max(c1, c2, c3, l1, l2)
  },
  check(px, py) {
    const ring = circleStroke(px, py, 12, 12, 8.6)
    const tick = strokeA(lineDist(px, py, [[7.8, 12.4], [10.9, 15.5], [16.4, 9.2]]))
    return Math.max(ring, tick)
  }
}

const outDir = path.resolve('src/static/images/icons')
fs.mkdirSync(outDir, { recursive: true })

for (const [name, draw] of Object.entries(icons)) {
  const png = new PNG({ width: SIZE, height: SIZE })
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const px = (x + 0.5) / K
      const py = (y + 0.5) / K
      const a = Math.round(clamp(draw(px, py)) * 255)
      const i = (SIZE * y + x) << 2
      png.data[i] = COLOR[0]
      png.data[i + 1] = COLOR[1]
      png.data[i + 2] = COLOR[2]
      png.data[i + 3] = a
    }
  }
  const file = path.join(outDir, `${name}.png`)
  fs.writeFileSync(file, PNG.sync.write(png))
  console.log('wrote', file)
}

// 拼一张预览图，方便肉眼检查
const cols = 4
const rows = Math.ceil(Object.keys(icons).length / cols)
const sheet = new PNG({ width: cols * SIZE, height: rows * SIZE })
sheet.data.fill(255)
Object.keys(icons).forEach((name, idx) => {
  const img = PNG.sync.read(fs.readFileSync(path.join(outDir, `${name}.png`)))
  const ox = (idx % cols) * SIZE
  const oy = Math.floor(idx / cols) * SIZE
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const si = (SIZE * y + x) << 2
      const di = (sheet.width * (oy + y) + (ox + x)) << 2
      const a = img.data[si + 3] / 255
      for (let c = 0; c < 3; c++) {
        sheet.data[di + c] = Math.round(img.data[si + c] * a + 240 * (1 - a))
      }
      sheet.data[di + 3] = 255
    }
  }
})
fs.writeFileSync('/tmp/icon-sheet.png', PNG.sync.write(sheet))
console.log('preview /tmp/icon-sheet.png')
