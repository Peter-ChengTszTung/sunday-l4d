// A wall has a dedicated Realism colour program. Its depth prepass
// covers the same triangles. Count the opaque colour geometry once in
// both independent ray checks. Exclude panes, outlines and cutouts.
import type { Material } from 'playcanvas';

export function sightMaterials(gfx: {
  toonMat: Material;
  wallMat?: Material;
  ceilMat: Material;
  toonTexMat: Material;
}) {
  const wall = gfx.wallMat ?? gfx.toonMat;
  const opaque = new Set([wall, gfx.toonMat, gfx.ceilMat, gfx.toonTexMat]);
  return {
    wall,
    opaque,
    checkWall(triangles: number) {
      if (!Number.isInteger(triangles) || triangles <= 0)
        throw Error('No opaque wall triangles in the visibility audit');
    },
  };
}
