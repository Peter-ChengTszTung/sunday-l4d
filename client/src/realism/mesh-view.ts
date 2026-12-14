import * as pc from 'playcanvas';

// For the presentation model cache only. Both meshes stay pinned for its
// lifetime and share one immutable vertex buffer, including on restore.
export function pinnedView(
  source: pc.Mesh,
  indices: Uint16Array<ArrayBuffer> | Uint32Array<ArrayBuffer>,
) {
  const mesh = new pc.Mesh(source.device);
  // Only the source mesh owns this vertex buffer. Detach the borrowed
  // reference before PlayCanvas frees this view's own index buffer.
  mesh.vertexBuffer = source.vertexBuffer;
  views.add(mesh);
  mesh.indexBuffer[0] = new pc.IndexBuffer(
    source.device,
    indices.BYTES_PER_ELEMENT === 2 ? pc.INDEXFORMAT_UINT16 : pc.INDEXFORMAT_UINT32,
    indices.length,
    pc.BUFFER_STATIC,
    indices.byteOffset === 0 && indices.byteLength === indices.buffer.byteLength
      ? indices.buffer
      : indices.slice().buffer,
  );
  mesh.primitive[0] = { ...source.primitive[0], base: 0, count: indices.length };
  mesh.aabb = source.aabb;
  mesh.incRefCount();
  return mesh;
}

const views = new WeakSet<pc.Mesh>();
export function releaseMesh(mesh: pc.Mesh) {
  if (views.delete(mesh)) mesh.vertexBuffer = null!;
  mesh.destroy();
}
