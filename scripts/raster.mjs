/** 等距圆柱投影下的多边形扫描线填充（支持洞与反经线平移）。 */
export function fillPolygon(pixels, width, height, rings, color) {
  const [r, g, b, a] = color;
  const projected = rings.map((ring) =>
    ring.map(([lon, lat]) => [
      ((lon + 180) / 360) * width,
      ((90 - Math.max(-89.5, Math.min(89.5, lat))) / 180) * height,
    ]),
  );

  for (const shift of [-width, 0, width]) {
    const edges = [];
    let minY = Infinity;
    let maxY = -Infinity;
    for (const ring of projected) {
      for (let i = 0; i < ring.length; i++) {
        const [x0, y0] = ring[i];
        const [x1, y1] = ring[(i + 1) % ring.length];
        if (y0 === y1) continue;
        edges.push([x0 + shift, y0, x1 + shift, y1]);
        minY = Math.min(minY, y0, y1);
        maxY = Math.max(maxY, y0, y1);
      }
    }
    if (!edges.length) continue;

    const yStart = Math.max(0, Math.floor(minY));
    const yEnd = Math.min(height - 1, Math.ceil(maxY));
    for (let y = yStart; y <= yEnd; y++) {
      const yc = y + 0.5;
      const crossings = [];
      for (const [x0, y0, x1, y1] of edges) {
        if ((y0 <= yc && yc < y1) || (y1 <= yc && yc < y0)) {
          crossings.push(x0 + ((yc - y0) * (x1 - x0)) / (y1 - y0));
        }
      }
      if (crossings.length < 2) continue;
      crossings.sort((p, q) => p - q);
      for (let i = 0; i + 1 < crossings.length; i += 2) {
        const xStart = Math.max(0, Math.ceil(crossings[i] - 0.5));
        const xEnd = Math.min(width - 1, Math.floor(crossings[i + 1] - 0.5));
        for (let x = xStart; x <= xEnd; x++) {
          const o = (y * width + x) * 4;
          pixels[o] = r;
          pixels[o + 1] = g;
          pixels[o + 2] = b;
          pixels[o + 3] = a;
        }
      }
    }
  }
}

export function ringsOfGeometry(geometry) {
  if (!geometry?.coordinates) return [];
  const polygons =
    geometry.type === 'Polygon'
      ? [geometry.coordinates]
      : geometry.type === 'MultiPolygon'
        ? geometry.coordinates
        : [];
  return polygons.flatMap((polygon) => polygon);
}
