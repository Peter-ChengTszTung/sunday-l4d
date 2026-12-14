// Physical substrate for each authored prop. Palettes, attachments, dimensions
// and lettering still come from the common blueprint and its chosen skin.
import type { EvalPart } from './index';
import { M, mixPaint } from '../realism/forge';

export const substrates: Readonly<Record<string, number>> = {
  bench_kit: M.steel,
  market_stall_kit: M.sawn,
  lantern_post_kit: M.oxide,
  lantern_arch_kit: M.hardwood,
  guard_post_kit: M.siding,
  field_cot_kit: M.canvas,
  floodlight_tower_kit: M.enamel,
  tram_shelter_kit: M.enamel,
  catenary_pole_kit: M.steel,
  signal_gantry_kit: M.steel,
  neon_marquee_kit: M.enamel,
  rooftop_billboard_kit: M.siding,
  rooftop_skyline_kit: M.oxide,
  waterfront_kit: M.marine,
  ticket_booth_kit: M.enamel,
  rubble_slab_kit: M.stone,
  harbor_rail_kit: M.marine,
  diner_accent_kit: M.enamel,
  pizza_oven_kit: M.ceramic,
  delivery_scooter_kit: M.enamel,
  laundry_machine_kit: M.enamel,
  street_furniture_kit: M.enamel,
  pigeon_loft_kit: M.sawn,
  ferry_vessel_kit: M.marine,
  transit_vehicle_kit: M.coach,
  dead_shuttle: M.shuttle,
  depot_gantry_kit: M.oxide,
  snoozle_display_kit: M.enamel,
  festival_stage_kit: M.hardwood,
  pantry_rack_kit: M.enamel,
  garage_collapse_kit: M.stone,
  raided_fridge_kit: M.enamel,
  pizzeria_dining_kit: M.hardwood,
  convenience_mart_kit: M.enamel,
  clothesline_kit: M.linen,
  scenic_overlook_kit: M.enamel,
  garage_shoring_kit: M.oxide,
  noodle_bar_kit: M.hardwood,
  festival_stage_full_kit: M.hardwood,
  library_furniture_kit: M.hardwood,
  safehouse_refuge_kit: M.sawn,
  harbor_gazebo_kit: M.hardwood,
  taffy_arcade_kit: M.plastic,
  sleep_showroom_kit: M.hardwood,
  diner_booth_kit: M.enamel,
  snacker_raid_kit: M.enamel,
  rail_rolling_stock_kit: M.rail,
  signal_interlocking_kit: M.enamel,
  depot_workshop_kit: M.enamel,
};

const coatings = new Map<string, number>();
function finish(material: number, keys: string) {
  for (const key of keys.split(' ')) coatings.set(key, material);
}
finish(M.wood, 'slat crate crateA crateB desk wood timber deck');
finish(M.hardwood, 'cedar darkWood');
finish(M.ceramic, 'tile marble insulator');
finish(M.stone, 'plinth stone curb concrete brick slab');
finish(M.rock, 'dust asphalt');
finish(M.oxide, 'rebar jack iron');
finish(M.steel, 'steel metal rail foot frame chain wire pole plate');
finish(M.machined, 'rim drum');
finish(M.alloy, 'chrome brass bronze gold');
finish(M.rubber, 'tire bumper');
finish(M.trim, 'trim housing');
finish(M.canvas, 'awningA awningB banner canvas flag flag2 sack rope');
finish(M.weave, 'blanket carpet velvet fabric rug');
finish(M.linen, 'clothA clothB sheet pillow');
finish(M.coverlet, 'duvet');
finish(M.sleepwear, 'pajamaA pajamaB');
finish(M.hide, 'seat vinyl leather');
finish(M.glass, 'glass window');
finish(M.opal, 'shade lantern lantern2');
finish(M.marine, 'buoy hull cabin');
finish(M.coke, 'coal');
finish(M.feather, 'bird wing');
finish(M.plastic, 'bottleA bottleB bottleC cone coneBand');
finish(M.paper, 'snack bagA bagB');
finish(M.lit, 'neon neon2 neonA neonB ember flame glow cabinGlow lamp mapGlow');
finish(M.lamp, 'headlight');
finish(M.brake, 'tail taillight');

export function surfacePaint(id: string, pt: EvalPart): readonly [number, number] {
  const substrate = substrates[id] ?? M.enamel;
  const finish = coatings.get(pt.slot ?? '') ?? substrate;
  return finishPaint(pt.color, pt.kind === 'glow', finish, substrate);
}

export function finishPaint(
  color: number,
  glow: boolean,
  finish: number,
  substrate = finish,
): readonly [number, number] {
  if (glow) return [color, finish === M.brake || finish === M.lamp ? finish : M.lit];
  if (finish === M.lit || finish === M.opal || finish === M.lamp || finish === M.brake)
    return [color, finish];
  const weather = substrate === M.marine || substrate === M.rail || substrate === M.oxide;
  const base = mixPaint(color, weather ? 0x514f46 : 0x584f46, weather ? 0.22 : 0.13);
  return [base, finish];
}
