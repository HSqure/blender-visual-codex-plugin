// Read the loaded reference geometry and the CAD renderer's high-detail buffers.
import { pathToFileURL } from "node:url";

const [corePath, target] = process.argv.slice(2);
const { NativeCore } = await import(pathToFileURL(corePath).href);

function readTriangles(id, encode) {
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
    chunks.push(encode(data));
  });
  return chunks;
}

function encode(array) {
  const bytes = new Uint8Array(
    array.buffer,
    array.byteOffset,
    array.byteLength,
  );
  const strings = [];
  for (let i = 0; i < bytes.length; i += 16384)
    strings.push(String.fromCharCode(...bytes.subarray(i, i + 16384)));
  return btoa(strings.join(""));
}

function readSurface(id, encode) {
  for (const [version, item] of this.geo.geometryModel) {
    if (this.db.lookupStableId(version) !== id) continue;
    const high = item.view.high;
    const mesh = high?.faces?.mesh;
    const g = mesh?.geometry;
    const lines = high?.edges?.positions;
    if (!g?.attributes?.normal || !g.index || !lines) return null;
    const world = mesh.matrixWorld;
    const normalMatrix = mesh.normalMatrix.clone().getNormalMatrix(world);
    const point = mesh.position.clone();
    const positions = new Float32Array(g.attributes.position.count * 3);
    const normals = new Float32Array(positions.length);
    for (let i = 0; i < positions.length / 3; i++) {
      point
        .fromBufferAttribute(g.attributes.position, i)
        .applyMatrix4(world)
        .multiplyScalar(1000)
        .toArray(positions, i * 3);
      point
        .fromBufferAttribute(g.attributes.normal, i)
        .applyNormalMatrix(normalMatrix)
        .toArray(normals, i * 3);
    }
    const edges = new Float32Array(lines.length);
    for (let i = 0; i < lines.length; i += 3)
      point
        .fromArray(lines, i)
        .applyMatrix4(high.edges.line.matrixWorld)
        .multiplyScalar(1000)
        .toArray(edges, i);
    return [positions, normals, new Uint32Array(g.index.array), edges].map(
      encode,
    );
  }
  throw Error("Body no longer exists: " + id);
}

// Only fixed read functions cross the renderer boundary. IDs travel as values.
const reader = (fn) =>
  `function(id) { return (${fn.toString()}).call(this, id, ${encode.toString()}); }`;
// Existing servers pass reference-only IDs on argv until they restart.
let ids = process.argv.slice(4).map((id) => "R" + id);
if (!ids.length) {
  const input = [];
  for await (const chunk of process.stdin) input.push(chunk);
  ids = JSON.parse(Buffer.concat(input).toString());
}
const connection = new NativeCore();
try {
  await connection.connect(target);
  for (const key of ids) {
    const ref = typeof key === "string";
    const id = ref ? Number(key.slice(1)) : key;
    const chunks = await connection.call(
      reader(ref ? readTriangles : readSurface),
      [],
      [id],
    );
    console.log(JSON.stringify(chunks));
  }
} finally {
  connection.disconnect();
}
