import { paintDoors } from './side-role';

export const STYLES = paintDoors({
  // Last Stop. Faded green paint on dark steel.
  street: {
    frame: 0x353c3c,
    leaf: 0x496b63,
    trim: 0x65817a,
    plate: 0x888b85,
    pane: 0x1a292c,
    cream: 0xcfc2ac,
    accent: 0xbda469,
  },
  // Visiting Hours, in the corridors: scrub green with a red crash rail.
  ward: {
    frame: 0x474f4c,
    leaf: 0x8ba89b,
    trim: 0xadc1ac,
    plate: 0xb4bab5,
    pane: 0x293e41,
    cream: 0xddd7c7,
    accent: 0x974437,
  },
  // Visiting Hours, on bare concrete (plant rooms, the ambulance bay, the roof): a denim service door.
  plant: {
    frame: 0x393d40,
    leaf: 0x495e6a,
    trim: 0x657982,
    plate: 0x969b9f,
    pane: 0x171f25,
    cream: 0xc8b78f,
    accent: 0xc8b78f,
  },
  // Night Freight. Cold steel blue against brick and rust, with a hazard strip.
  freight: {
    frame: 0x342f2d,
    leaf: 0x43545e,
    trim: 0x65787c,
    plate: 0x949590,
    pane: 0x202627,
    cream: 0xd0cfc4,
    accent: 0xd19b3e,
  },
  // Morning Bell, outdoors: red oak with a cream trim.
  yard: {
    frame: 0x42362f,
    leaf: 0x7d4430,
    trim: 0xbfad8e,
    plate: 0xa17339,
    pane: 0x2e3a3f,
    cream: 0xbfac90,
    accent: 0xc29658,
  },
  // Morning Bell, indoors: the same door in classroom green.
  hall: {
    frame: 0x46433c,
    leaf: 0x526964,
    trim: 0xb6b8a3,
    plate: 0x9a743d,
    pane: 0x27363d,
    cream: 0xd5cbb4,
    accent: 0xc4944b,
  },
});
