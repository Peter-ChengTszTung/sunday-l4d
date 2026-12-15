import { formwork } from './formwork';
import * as well from './well';
import { tabs, lantern as winter, lamp as projector } from './witching';
import { playhouses, valance, hood, rim } from './proscenium';
import { access, looms } from './busbar';
import { festa } from './fete';
import { softwalls } from '../dressing/auditorium';
// The assets used in play are also the catalogue, Studio and QA inputs.
import type { SkinOverride } from '../../../shared/level';
import type { SurfaceBlueprint, Placement } from './surfaces';
import { vending, vendor } from './vending';
import { dispatch, radio } from './dispatch';
import { stores, bundles, tarpaulin } from './shelter';
import { laundry, washer, washCart, washTable, washBasket, washingLine } from './laundry';

import { desk, deskCases, office } from './office';
import { controls, controlRoom, instruments } from './panel';
import { wards, gurney, home, cot, frames, bolster } from './wards';
import { pods, capsule } from './capsule';
import { resting, sleeper } from './rest';
import { dining, smallTable, barSeat } from './canteen';
import { atCounter, counter, fronts, tasks, serve } from './counter';
import { stall } from './market';
import { shades, shade } from './awning';
import { bay, workshop, barrels, barrelsAt } from './yard';
import { loaded, consignment, freight } from './cargo';
import { discards, collected, refuse } from './waste';
import { copse, thicket, patches } from './woodland';
import { coverPlants } from './turf';
import { stones, gravel, outcrop, strata, ledge } from './geology';
import { backshore } from './backshore';
import { woodlandFloor, floorLitter } from './strand';
import { markerLight, padArt } from './landing';
import { rooftop } from './climate';
import { seafront, holiday } from './seafront';
import { cabin, stations } from './waterside';
import { camp, tarp } from './camp';
import { yardwood, logs } from './sawmill';
import { marina, rentals, boatRide } from './watercraft';
import { rows, banks, corn, cornBag } from './seating';
import { projection, proscenium } from './cinema';
import { concourse, seats, chairs } from './concourse';
import { switchers, locomotive } from './hillline';
import { carriage, panelWall } from './guardcar';
import { rails, sleepers, elbow } from './track';
import { loads, intermodal } from './shipping';
import { wagons, freightCars } from './wagons';
import { mineral, coalCars } from './anthracite';
import { prime, upset } from './recovery';
import { monument, icon, floatArt } from './festival';
import { plates, receiving } from './berths';
import { cycles } from './cycles';
import { sitework } from './roadworks';
import { shoots, vessels } from './gardens';
import { placards, wayplates, hospitalRooms } from './hangings';
import { fittings, plumbing } from './maintenance';
import { handrails, curtains, bedside, portable } from './bays';
import { care } from './rounds';
import { boards } from './pavement';
import { rack, shelve, contents } from './stacks';
import { shopping } from './shopfloor';
import { displays, windowModel, tailors } from './dummies';
import { lookingGlass, glassCase } from './silverwork';
import { support, upper, bases } from './columns';
import { clock, socle, fish, signalTower } from './landmarks';
import { dividers, precast, bundled, balusters, particular } from './barricades';
import { separation, panes } from './glazing';
import { shark, skate, school, branching, environments, outcrops } from './shoal';
import { silos, storage, diameters } from './reservoirs';
import { lines, cisterns, liquids } from './cisterns';
import { engines, roundhouse } from './colliery';
import { switches, switchPaint, interlocks } from './switchgear';
import { pipelines, counters, valves, loader } from './piping';
import { ignition, morningBell, signalBox, leverFrames, bells } from './signalbox';
import { standby, backup, powerSet, sump } from './standby';
import { airHandlers, climate } from './climate';
import { aerosol, foggers } from './aerosol';
import { fieldKitchen, smallKitchen, cookhouse } from './cookhouse';
import { roadside, wayPosts, supports, viewers } from './curb';
import { canopyParts } from './veranda';
import { girderSet, roofKit } from './girders';
import { airlift, crash } from './airlift';
import { advertising, hoardings } from './marquee';
import { shippingLane, moor } from './keels';
import { roosts } from './roost';
import { garlands } from './strings';
import { dockCranes, equipment } from './port';
import { midway, towers } from './promenade';
import { railcar, streetcar, commuter } from './transit';
import { carnival, calliope } from './gallopers';
import { placedBlueprint } from './render';
export function setPiece(p: Placement) {
  return (
    placedBlueprint(p) ||
    formwork(p) ||
    railcar(p) ||
    carnival(p) ||
    midway(p) ||
    laundry(p) ||
    dockCranes(p) ||
    moor(p) ||
    advertising(p) ||
    crash(p) ||
    roadside(p) ||
    cookhouse(p) ||
    aerosol(p) ||
    climate(p) ||
    standby(p) ||
    signalBox(p) ||
    pipelines(p) ||
    interlocks(p) ||
    roundhouse(p) ||
    liquids(p) ||
    storage(p) ||
    branching(p) ||
    separation(p) ||
    support(p) ||
    lookingGlass(p) ||
    windowModel(p) ||
    shelve(p) ||
    receiving(p) ||
    dividers(p) ||
    icon(p) ||
    mineral(p) ||
    wagons(p) ||
    intermodal(p) ||
    locomotive(p) ||
    projection(p) ||
    banks(p) ||
    marina(p) ||
    yardwood(p) ||
    camp(p) ||
    cabin(p) ||
    holiday(p) ||
    concourse(p) ||
    outcrop(p) ||
    thicket(p) ||
    refuse(p) ||
    freight(p) ||
    barrelsAt(p) ||
    serve(p) ||
    dining(p) ||
    resting(p) ||
    pods(p) ||
    wards(p) ||
    controlRoom(p) ||
    office(p) ||
    dispatch(p) ||
    vendor(p) ||
    // The level viewer can request a user-defined skin for an older kit.
    placedBlueprint(p, true)
  );
}
export interface Exhibit {
  bp: SurfaceBlueprint;
  colour: number;
  pose: { dist: number; y: number; pitch: number; yaw: number };
  skin?: SkinOverride;
}
export function view(
  bp: SurfaceBlueprint,
  colour: number,
  dist: number,
  y: number,
  yaw = 0.447,
  pitch = 0.12,
  skin?: SkinOverride,
): Exhibit {
  return { bp, colour, pose: { dist, y, yaw, pitch }, skin };
}

export const exhibit: Exhibit[] = [
  view(streetcar, 0xffffff, 20.5, 1.33, 1.03, 0.13),
  view(commuter, 0xffffff, 14.5, 1.349, 0.9, 0.113),
  view(calliope, 0xffffff, 14.51, 2.183, 0.62, 0.144),
  view(towers, 0x357366, 21, 6.13, 0.72, 0.18),
  ...equipment.map((b, i) =>
    view(
      b,
      0xd18a31,
      [14, 15, 18, 33, 41, 26, 10][i],
      [4.16, 4.16, 1, 1, 1, 5.3, 2.55][i],
      i === 5 ? -1.12 : 0.538,
      0.261,
    ),
  ),
  view(well.sill, 0xffffff, 3.521, 0.819, 0.524, 0.15),
  view(well.trucks, 0xffffff, 3.328, 0.46, 0.542, 0.273),
  view(well.lamp, 0xffffff, 0.702, 0.125, 0.387, 0.151),
  view(well.runner, 0xffffff, 4.045, 0.09, 0.27, 0.439),
  view(tabs, 0xffffff, 6.773, 0.523, 0.238, 0.061),
  view(winter, 0xffffff, 2.916, 0.681, 0.18, 0.019),
  view(projector, 0xffffff, 1.991, 0.466, 0.539, -0.149),
  view(hood, 0x774137, 8.29, 0.816, 0.44, 0.108),
  view(rim, 0x3f675f, 15.449, 1.957, 0.253, 0.063),
  ...playhouses.map((bp) => view(bp, 0x45696b, 17.7, 5, 0.253, 0.097)),
  view(valance, 0x964d34, 7.19, 1.04, 0.262, 0.192),
  view(access, 0xffffff, 2.805, 0.03, 0.447, 0.893),
  ...looms.map((b) => view(b, 0xffffff, 9, 0.03, 0.293, 1.015)),
  ...festa.map((b, i) =>
    view(
      b,
      0xffffff,
      [5.6, 3.6, 0.562][i] ?? 1.683,
      [1.85, 0.034, 0.146][i] ?? 0.511,
      0.225,
      0.078,
    ),
  ),
  ...garlands.map((b) => {
    const [distance, height] =
      b.id === 'string-post'
        ? [6, 1.99]
        : b.id === 'string-pair'
          ? [3, 0.037]
          : b.id === 'string-bracket'
            ? [1.65, 0.295]
            : b.id === 'string-tie'
              ? [1.65, 0.5]
              : [1.12, 0.295];
    return view(b, 0xffffff, distance, height, 0.074, 0.107);
  }),
  ...roosts.map((b) => view(b, 0xffffff, 1.109, 0.19, 0.822, 0.206)),
  ...shippingLane.map((b, i) =>
    view(
      b,
      [0x4a4240, 0x544039, 0x224461, 0x577c76, 0x416474, 0x933520][i],
      i < 3 ? 21 : 16,
      1.99,
      -1.982,
      0.291,
    ),
  ),
  ...hoardings.map((b, i) => view(b, 0x766958, i === 0 ? 9 : 15.2, 2.596, -2.59, 0.24)),
  view(airlift, 0xb43e28, 18.45, 6.324, 1.055, 0.073),
  ...[...girderSet, ...roofKit, ...canopyParts].map((b) =>
    view(b, 0x675951, 5.87, 0.64, 0.52, 0.43),
  ),
  view(viewers, 0x366c65, 3.731, 0.985, 2.786, 0.166),
  ...supports.map((b) => view(b, 0x4c5252, 5.531, 1.723, 0.473, 0.177)),
  ...wayPosts.map((b) => view(b, 0x426256, 5.281, 1.694, 0.383, 0.093)),
  view(smallKitchen, 0xbb732c, 3.9, 0.82, 0.51, 0.3),
  view(fieldKitchen, 0xbc7436, 6.733, 0.916, 0.535, 0.316),
  view(foggers[0], 0x78648b, 3.423, 0.702, 0.425, 0.367),
  view(foggers[1], 0x7d6f8d, 5.991, 0.739, 1.261, 0.391),
  ...airHandlers.map((b, i) =>
    view(b, 0x858984, [3.914, 6.666, 7.91, 9.16][i], 0.809, 0.514, 0.61),
  ),
  view(backup, 0x425962, 3.383, 0.511, 0.426, 0.511),
  view(powerSet.complete, 0xb78737, 3.746, 0.816, 0.571, 0.289),
  view(sump.complete, 0x346867, 3.811, 0.746, 0.592, 0.435),
  view(bells, 0x405864, 4.284, 1.076, 0.289, 0.159),
  ...leverFrames.map((b) => view(b, 0x475456, 4.53, 1.01, 0.416, 0.313)),
  view(ignition.complete, 0x426c68, 3.47, 0.967, 0.329, 0.176),
  view(morningBell.complete, 0xd4c89f, 3.627, 0.968, 0.426, 0.162),
  ...[...valves, loader, ...counters].map((m, i) =>
    view(
      m.complete,
      [0x496764, 0x6b5877, 0x9b3524, 0x9a3826, 0xac7830, 0x8c3529][i],
      3.19,
      0.865,
      0.373,
      0.297,
    ),
  ),
  ...switches.map((m, i) => view(m.complete, switchPaint[i], 3.102, 0.964, 0.371, 0.219)),
  ...engines.map((bp, i) =>
    view(bp, [0x484445, 0x452a26, 0x244d34, 0x38352e][i], 12.712, 1.952, 1.127, 0.155),
  ),
  ...cisterns.map((bp, i) =>
    view(
      bp,
      [0x81827b, 0x8e9291, 0x7e7f87, 0xcdc7d4, 0xcdc7d4, 0x9585be, 0xe6dec7][i],
      lines[i][1] * 1.076,
      1.921,
      1.167,
      0.179,
    ),
  ),
  ...silos.map((bp, i) =>
    view(
      bp,
      [0x8a8e96, 0x6c9494, 0x716843, 0xb4a6be, 0x91654b, 0xb0a8bc][i],
      diameters[i][1] ? 8.935 : diameters[i][0] * 1.46 + 3.15,
      diameters[i][1] ? 1.961 : diameters[i][0] * 0.33 + 1.946,
      0.31,
      0.19,
    ),
  ),
  ...environments.map((bp) => view(bp, 0xffffff, 11.721, 1.872, 0.163, 0.041)),
  ...outcrops.map((bp) => view(bp, 0xffffff, 4.14, 0.935, 0.516, 0.159)),
  view(shark, 0xffffff, 3.45, 0.347, 0.314, 0.156),
  view(skate, 0xffffff, 4.374, 0.211, 0.94, 0.771),
  view(school, 0xffffff, 3.1, 0.29, 0.639, 0.419),
  ...panes.map((bp, i) =>
    view(bp, 0x54686a, [3.352, 7.67, 7.93][i], [0.649, 2.05, 2.047][i], 0.351, 0.071),
  ),
  ...[...precast, ...balusters, ...particular].map((bp) =>
    view(bp, bp.id === 'edge-plant' ? 0xda9834 : 0x3c6267, 4.24, 0.511, 0.444, 0.312),
  ),
  ...bundled.map((bp) => view(bp, 0x9d896e, 3.047, 0.459, 0.43, 0.213)),
  view(socle, 0x80644c, 8.4, 2.059, 0.331, 0.174),
  view(clock, 0xa6927b, 18, 4.76, 0.341, 0.159),
  view(fish, 0x537766, 12, 3.674, 0.33, 0.072),
  view(signalTower, 0xe3ddc4, 28.71, 9.622, 0.337, 0.134),
  ...upper.map((bp, i) => view(bp, bases[i], 6.698, 2.041, 0.413, 0.127)),
  ...[0, 1, 2].map((k) => view(glassCase(k), 0x5a3432, 4.451, 1.28, 0.376, 0.107)),
  ...displays.map((bp, i) => view(bp, i ? 0x907e89 : 0x839992, 2.919, 0.975, 0.359, 0.054)),
  view(tailors, 0xae9b79, 2.116, 0.759, 0.51, 0.12),
  ...shopping.map((bp, i) =>
    view(
      bp,
      i === 1 ? 0xb7a38b : i < 6 ? 0x694431 : 0x608074,
      [2.445, 1.226, 1.072, 1.116, 3.388, 3.388, 3.03, 2.929, 3.083, 3.188][i],
      [0.724, 0.333, 0.196, 0.201, 1.118, 1.118, 0.96, 0.866, 0.942, 0.94][i],
      0.339,
      0.142,
    ),
  ),
  ...contents.flatMap((k) =>
    [0, 1, 2].map((j) =>
      view(rack(k, j), k === 'reading' ? 0x754a31 : 0x6e786d, 3.823, 1.095, 0.254, 0.13),
    ),
  ),
  ...boards.map((bp, i) => view(bp, 0x8b7748, i ? 1.216 : 0.881, i ? 0.456 : 0.307, 0.312, 0.15)),
  ...care.map((bp, i) =>
    view(
      bp,
      [0x99352b, 0x748079, 0x747572, 0x387377, 0x567d7c, 0x446960][i] ?? 0x62796c,
      1.953,
      0.721,
      0.431,
      0.175,
    ),
  ),
  view(portable, 0x719490, 2.194, 0.938, 0.292, 0.063),
  ...bedside.map((bp) => view(bp, 0x497773, 4.112, 1.186, 0.377, 0.057)),
  ...handrails.map((bp) => view(bp, 0xabba9b, 2.318, 0.124, 0.243, 0.21)),
  ...curtains.map((bp, i) => view(bp, 0x62786f, 3.95 + i * 0.575, 1.124, 0.27, 0.039)),
  ...fittings.map((bp, i) =>
    view(
      bp,
      0x7c8883,
      [2.839, 0.95, 0.588, 1.122, 0.951, 0.624, 1.441, 1.266][i],
      [1.257, 0.194, 0.198, 0.414, 0.367, 0.213, 0.564, 0.482][i],
      0.32,
      0.096,
    ),
  ),
  ...plumbing.map((bp) => view(bp, 0x8a6556, 2.102, 0.096, 0.138, 0.121)),
  ...placards.map((b, i) =>
    view(b, 0x9a785d, i < 5 ? 1.059 : 1.67, i < 5 ? 0.42 : i === 8 ? 0.22 : 0.334, 0.15, 0.043),
  ),
  ...wayplates.map((b) => view(b, 0xbb8456, 1.026, 0.18, 0.119, 0.11)),
  ...hospitalRooms.map((b) => view(b, 0x8f785e, 0.674, 0.11, 0.11, 0.06)),
  ...[...vessels, ...shoots].map((bp) => view(bp, 0xfff3dc, 1.417, 0.312, 0.51, 0.26)),
  ...sitework.map((bp) => view(bp, 0xb34834, 1.571, 0.448, 0.487, 0.284)),
  ...cycles.map((bp, i) => view(bp, [0x866345, 0xbd4638, 0x377067][i], 2.143, 0.49, 0.47, 0.212)),
  ...plates.map((bp) => view(bp, 0x837563, 7.1, 0.249, 0.811, 0.426)),
  view(floatArt, 0x957a54, 10.32, 2.1, 1.182, 0.173),
  view(monument, 0xbb7b74, 3.93, 1.75, 0.417, 0.038),
  view(prime, 0x9e3e31, 6.1, 1.294, 0.851, 0.224),
  view(upset, 0x3b6459, 7.6, 1.184, -1.13, 0.155),
  ...coalCars.map((s, i) =>
    view(s, [0x653e35, 0x4c4549, 0x3c4142][i % 3], 12, 1.131, 0.932, 0.341),
  ),
  ...freightCars.map((s, i) =>
    view(s, [0x994530, 0x34716b, 0x984434, 0x456880][i % 4], 11, 1.221, 1.037, 0.172),
  ),
  ...loads.map((b, i) =>
    view(
      b,
      [0x814030, 0x345d77, 0x607c6f, 0xb89a3b, 0x916148, 0x8f3431][i],
      10,
      1.31,
      0.876,
      0.138,
    ),
  ),
  ...[elbow(5, true), elbow(10, true), elbow(10)].map((b) =>
    view(b, 0x704b38, 13, 0.06, 1.09, 0.65),
  ),
  view(rails, 0x69513e, 3.11, 0.081, 0.58, 0.42),
  ...sleepers.map((s) => view(s, 0x624f3a, 4, 0.032, 1.13, 0.574)),
  view(carriage, 0x9b3233, 19, 1.734, -0.57, 0.13),
  view(panelWall, 0x576755, 5.4, 1.452, 0.364, 0.052),
  ...switchers.map((b, i) =>
    view(b, [0x9b3233, 0xa31123, 0xb48835, 0x586246][i], 16, 1.697, 0.98, 0.138),
  ),
  ...[...chairs, ...seats].map((b, i) =>
    view(
      b,
      [
        0x354a62, 0x906043, 0x887342, 0x986642, 0x678683, 0xcf8c48, 0xaf5548, 0x976950, 0xc78f50,
        0x896347,
      ][i],
      3.567,
      0.513,
      0.563,
      0.187,
    ),
  ),
  ...softwalls.map((b) => view(b, 0x5e3840, 4.5, 1.89, 0.251, 0.043)),
  view(proscenium, 0x8e3930, 22, 1.972, 0.171, 0.051),
  ...[...rows, corn, cornBag].map((b, i) =>
    view(
      b,
      [
        0x9a2741, 0x8c324b, 0x85313a, 0x448287, 0x5c8282, 0x809c92, 0x6c767b, 0x7f9397, 0x996549,
        0xa4895a,
      ][i],
      4.91,
      0.62,
      0.376,
      0.181,
    ),
  ),
  ...[...rentals, boatRide].map((b, i) =>
    view(b, i === 0 ? 0xad4e26 : 0x437c82, 6.72, 1.104, i === 2 ? 0.904 : 0.692, 0.246),
  ),
  ...logs.map((b, i) => view(b, 0x8b4835, 7.03, 0.993, i < 3 ? 1.046 : 0.607, 0.195)),
  ...tarp.map((b, i) =>
    view(
      b,
      [0x3b8286, 0x9b7440, 0x6c7746, 0xdad4c7, 0x776145, 0x843344, 0x669279][i],
      6.28,
      1.162,
      i >= 5 ? 0.278 : 0.681,
      0.143,
    ),
  ),
  ...stations.map((b, i) =>
    view(
      b,
      [0x618990, 0xb07260, 0x994027, 0xb08246, 0xcaaf84, 0x93968d, 0x33807b][i],
      7.64,
      1.29,
      0.512,
      0.17,
    ),
  ),
  ...seafront.map((b, i) =>
    view(
      b,
      [0xac443d, 0x4a8986, 0xc7322c, 0x5c4f75, 0x538888, 0x996834, 0x516959][i],
      2.312,
      0.34,
      0.59,
      0.23,
    ),
  ),
  ...rooftop.map((b, i) =>
    view(
      b,
      [0xaeb5b4, 0x979683, 0x8f9893, 0x767b81, 0x86422d, 0x4f645e][i],
      2.9,
      0.487,
      0.569,
      0.34,
    ),
  ),
  view(padArt(), 0xffffff, 17, 0.07, 0.18, 0.74),
  view(markerLight(false), 0xffffff, 1.32, 0.108, 0.32, 0.38),
  view(markerLight(true), 0xffffff, 1.32, 0.108, 0.32, 0.38),
  ...backshore.map((b) => view(b, 0xffffff, 2.474, 0.078, 0.413, 0.68)),
  ...[...woodlandFloor, ...floorLitter].map((b, i) =>
    view(b, 0xffffff, 1.75, i < 4 ? 0.23 : 0.06, 0.657, i < 4 ? 0.34 : 0.62),
  ),
  ...[...strata, ledge].map((b) => view(b, 0x978a74, 5.64, 1.31, 0.59, 0.128)),
  ...stones.map((b, k) =>
    view(b, [0x5f5c54, 0x827c6d, 0x796956, 0xb7a07f][k], 3.78, 0.79, 0.674, 0.17),
  ),
  view(gravel(), 0x927d67, 1.96, 0.16, 0.73, 0.39),
  ...coverPlants.map((b) => view(b, 0xf7f5e3, 2, 0.27, 0.19, 0.314)),
  ...[...copse, ...patches].map((b) => view(b, 0xffffff, 8, 2.14, 0.131, 0.064)),
  ...discards.map((k, i) =>
    view(
      collected(k),
      [0x354f4c, 0x655c46, 0x3c655c, 0x404849, 0x352822, 0x605741, 0x464644, 0x676865, 0x7a342a][
        i
      ] ?? 0x764938,
      3,
      0.611,
      0.632,
      0.28,
    ),
  ),
  ...[0, 1, 2, 3, 4, 5].map((k) =>
    view(
      consignment(k),
      [0x78523a, 0x846753, 0x566a62, 0x936046, 0x704938, 0x856844][k],
      5.214,
      1.597,
      0.479,
      0.168,
    ),
  ),
  ...[0, 1, 2, 3, 4].map((k) => view(loaded(k), 0x7d563c, 4, 0.553, 0.436, 0.342)),
  ...workshop.map((id, i) =>
    view(
      bay(id),
      [0xaa711e, 0x753927, 0x7c352d, 0x303537, 0x8a4824, 0x795645, 0x753721, 0x505c61, 0x7d503c][i],
      2,
      0.42,
      id === 'pipe' ? 0.971 : 0.56,
      0.422,
    ),
  ),
  ...[0, 1, 2, 3].map((i) =>
    view(barrels(i), [0x74432c, 0x365763, 0x787040, 0x3e5558][i], 3, 0.64, 0.653, 0.373),
  ),
  ...shades.map((k) => view(shade(k), 0x51675c, 6, 1.27, 0.473, 0.019)),
  ...[0, 1, 2, 3, 4].map((i) => view(stall(i), 0x9a7346, 2, 0.17, 0.327, 0.612)),
  ...fronts.map((k, i) =>
    view(counter(k), [0x4d7169, 0x805f44, 0x6c7874, 0x557476][i], 3, 0.56, 0.597, 0.283),
  ),
  ...tasks.map((k, i) =>
    view(atCounter(k), 0x7e4341, 2, 0.23, k === 'till' ? -0.34 : 0.577, 0.512),
  ),
  view(barSeat(), 0x8e352e, 2, 0.34),
  ...[0, 1, 2, 3, 4].map((i) =>
    view(
      smallTable(i),
      [0xb9ab86, 0x876447, 0xcdbf99, 0x947758, 0x734d35][i],
      3,
      0.537,
      1.041,
      0.453,
    ),
  ),
  ...[0, 1, 2, 3].map((i) =>
    view(
      sleeper(i),
      [0x77877e, 0x708088, 0x80624e, 0x776074][i],
      2.644,
      0.215,
      i === 1 || i === 2 ? -1.748 : 1.748,
      0.651,
    ),
  ),
  ...[true, false].flatMap((w) =>
    [true, false].map((on) =>
      view(capsule(w, on), on ? 0x778787 : 0x71627b, w ? 6.928 : 4.927, 0.762, 0.887, 0.377),
    ),
  ),
  ...[0, 1].flatMap((i) => [
    view(home(true, i), i ? 0x887861 : 0x8a655b, 5.273, 0.492, 0.501, 0.392),
    view(home(false, i), i ? 0x5e7176 : 0x8b5349, 4.369, 0.563, 0.962, 0.331),
    view(cot(i), i ? 0x6e754e : 0x475563, 4.376, 0.4, 1.021, 0.358),
  ]),
  view(frames(), 0xa18763, 3.941, 0.369, 0.693, 0.388),
  view(bolster(), 0x958d8f, 7.539, 0.431, 0.928, 0.331),

  ...[0, 1, 2].map((v, i) =>
    view(gurney(v), [0x82938f, 0x889291, 0x719696][i], 4.843, 0.877, 0.966, 0.316),
  ),
  ...instruments.map((id, i) =>
    view(
      controls(id),
      [0x6c7264, 0xa3afa7, 0x386777, 0x6b3824, 0x58646b, 0x743833, 0x397578, 0x803c37, 0x544063][i],
      4.107,
      0.964,
      0.378,
      0.14,
    ),
  ),
  view(controls('power'), 0x574444, 4.107, 0.964, 0.507, 0.104, 'reactor'),
  ...deskCases.map((id, i) =>
    view(
      desk(id),
      [0x928e79, 0x747972, 0x887463, 0x8a8981, 0x6a5241][i],
      id === 'compact' || id === 'clerk' ? 3.68 : 4.871,
      0.595,
      0.368,
      0.316,
    ),
  ),
  ...[1, 2, 3, 4].flatMap((n) =>
    [true, false].map((aid) =>
      view(tarpaulin(n, aid), 0x878579, n * 2.117 + 0.317, 0.024, 0.225, 0.712),
    ),
  ),
  ...bundles.map((id) =>
    view(
      stores(id),
      0x53554b,
      2.617,
      id === 'clinic' ? 0.512 : id === 'camp' ? 0.267 : 0.338,
      0.393,
      0.251,
    ),
  ),
  ...[undefined, 'coffee', 'snacks', 'meds'].map((skin, i) =>
    view(vending(), [0xb04437, 0x734b38, 0x426895, 0xe1d9ce][i], 4.11, 0.946, 0.354, 0.117, skin),
  ),
  view(radio(), 0x757c6c, 4.33, 1.03, 0.441, 0.147),
  ...[0, 1, 2, 3].map((i) => view(washer(i), 0xc7c9c5, 2.97, 0.55)),
  view(washCart(), 0xc3c5be, 2.08, 0.451),
  view(washBasket(), 0xc3c5be, 1.46, 0.226),
  view(washTable(false), 0xc3c5be, 2.76, 0.552, 0.56, 0.284),
  view(washTable(true), 0xc3c5be, 4.98, 0.61, 0.433, 0.297),
  ...[0, 1, 2, 3].map((i) => view(washingLine(i), 0xc7c9c5, 3.28, 0.227)),
];
