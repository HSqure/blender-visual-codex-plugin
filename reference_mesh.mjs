// PlasticityMCP lists references but export_mesh accepts only native bodies.
// Use its version-checked connection to read the loaded Three.js geometry.
import { pathToFileURL } from "node:url";

const [corePath, target, ...ids] = process.argv.slice(2);
const { NativeCore } = await import(pathToFileURL(corePath).href);

function readTriangles(id) {
  const root = this.db.lookupEmptyById(id);
  if (root?.constructor?.name !== "Empties_ObjectEmpty")
    throw Error("Reference mesh no longer exists: " + id);
  const chunks = [];
  root.traverse((node) => {
    const g = node.geometry;
    const p = g?.attributes?.position;
    if (!p) return;
    const count = g.index?.count ?? p.count;
    const data = new Float32Array(count * 3);
    const point = node.position.clone();
    for (let i = 0; i < count; i++) {
      const j = g.index ? g.index.getX(i) : i;
      point.fromBufferAttribute(p, j).applyMatrix4(node.matrixWorld);
      point.multiplyScalar(1000).toArray(data, i * 3);
    }
    const bytes = new Uint8Array(data.buffer);
    const strings = [];
    for (let i = 0; i < bytes.length; i += 16384)
      strings.push(String.fromCharCode(...bytes.subarray(i, i + 16384)));
    chunks.push(btoa(strings.join("")));
  });
  return chunks;
}

const connection = new NativeCore();
try {
  await connection.connect(target);
  for (const id of ids) {
    const chunks = await connection.call(readTriangles.toString(), [], [Number(id)]);
    console.log(JSON.stringify(chunks));
  }
} finally {
  connection.disconnect();
}
