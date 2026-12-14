// Inspect the actual framebuffers and shader inputs. A matching menu
// value alone does not establish an equivalent rendering workload.
import assert from 'node:assert/strict';
import {
  occlusionSamples,
  shadowSize,
  volumeSamples,
  glareReduction,
  fogReduction,
  type Quality,
  preset,
} from '../client/src/quality-levels';
import { reflectionPlan, type Reflections } from '../client/src/reflections';

export interface OpticalSettings {
  taps: number[];
  rays: number[];
  shadow: number[];
  passes: Record<string, number[]>;
}
export function checkEffects(
  name: string,
  r: OpticalSettings,
  x: number,
  y: number,
  expected: Quality,
) {
  const edge = shadowSize[expected.shadows],
    ao = occlusionSamples[expected.occlusion];
  assert.deepEqual(r.shadow, [edge, edge / 2, edge / 2], name + ' shadows');
  assert.deepEqual(r.rays, [...reflectionPlan(expected.ssr)], name + ' reflections');
  assert.deepEqual(
    r.taps,
    [ao, Math.round((ao * 4) / 3), volumeSamples[expected.fog], Number(expected.bloom !== 'off')],
    name + ' lens',
  );
  const target = (on: boolean, div: number) => [
    Number(on),
    Math.floor(x / div),
    Math.floor(y / div),
  ];
  assert.deepEqual(
    r.passes.Fog,
    target(expected.fog !== 'off', fogReduction[expected.fog]),
    name + ' fog target',
  );
  const b = glareReduction[expected.bloom];
  assert.deepEqual(r.passes.Highlights, target(expected.bloom !== 'off', b), name + ' highlights');
  assert.deepEqual(r.passes.Diffusion, target(expected.bloom !== 'off', 2 * b), name + ' bloom');

  assert.deepEqual(r.passes.Indirect, target(true, 2), name + ' AO target');
  assert.equal(r.passes.Develop?.[0], 1, name + ' missing develop pass');
}

export interface Exposure extends OpticalSettings {
  world: number[];
  hands: number[];
  buffers: number[][];
}
export function checkExposure(
  name: string,
  e: Exposure,
  rays: Reflections,
  width: number,
  height: number,
  adaptive: boolean,
  hardware: boolean,
) {
  const [x, y] = e.world;
  if (!adaptive) assert.deepEqual([x, y], [width, height], name + ' native pixels');
  assert(x > 0 && y > 0 && x <= width && y <= height, name + ' invalid world size');
  assert.deepEqual(e.hands, [width, height], name + ' first person pixels');
  if (hardware)
    assert.deepEqual(
      e.buffers,
      [
        [4, 4],
        [4, 4],
      ],
      name + ' colour and depth samples',
    );
  checkEffects(name, e, x, y, { ...preset('realistic', 'high'), ssr: rays });
}
