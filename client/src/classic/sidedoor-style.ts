import { paintDoors } from '../side-role';

export const STYLES = paintDoors({
  // Last Stop. Mint-teal paint on indigo steel: lighter than every facade of the street, never brown.
  street: {
    frame: 0x332d5c,
    leaf: 0x3aa79c,
    trim: 0x57bfb0,
    plate: 0xb7b2d8,
    pane: 0x1d1a3d,
    cream: 0xf2e2c4,
    accent: 0xf2e2c4,
  },
  // Visiting Hours, in the corridors: scrub teal against the mint and blush walls, with a pink crash rail.
  ward: {
    frame: 0x2b5560,
    leaf: 0x3fa3a8,
    trim: 0x62bcbd,
    plate: 0xdde6ea,
    pane: 0x1c2f45,
    cream: 0xfaf2e0,
    accent: 0xffa9c8,
  },
  // Visiting Hours, on bare concrete (plant rooms, the ambulance bay, the roof): a denim service door.
  plant: {
    frame: 0x25304e,
    leaf: 0x4a6fa8,
    trim: 0x6587bd,
    plate: 0xd3dbe6,
    pane: 0x161d38,
    cream: 0xeedfa6,
    accent: 0xeedfa6,
  },
  // Night Freight. Cold steel blue against brick and rust, with a hazard strip.
  freight: {
    frame: 0x2c2838,
    leaf: 0x5f7fb0,
    trim: 0x8ea6c6,
    plate: 0xc8cede,
    pane: 0x14121e,
    cream: 0xc8cede,
    accent: 0xf2c14e,
  },
  // Morning Bell, outdoors: schoolhouse coral with cream panels, darker than the pastel houses around it.
  yard: {
    frame: 0x5b4f7a,
    leaf: 0xd9675a,
    trim: 0xf6ead6,
    plate: 0xf2cf6b,
    pane: 0x39487c,
    cream: 0xf6ead6,
    accent: 0xf2cf6b,
  },
  // Morning Bell, indoors: the same door in classroom cornflower.
  hall: {
    frame: 0x5b4f7a,
    leaf: 0x5f82cf,
    trim: 0xf6ead6,
    plate: 0xf2cf6b,
    pane: 0x39487c,
    cream: 0xf6ead6,
    accent: 0xf2cf6b,
  },
});
