// Run after the headless WebGL shim. Check both PlayCanvas graphs at the
// same semantic instants, including the hidden half of the flash cycle.
import assert from 'node:assert/strict';
import type { Entity } from 'playcanvas';
import { getLevel } from '../shared/chapters';
import { PLAYER, TRAP, TRAP_ST } from '../shared/constants';
import type { TrapAudio } from '../client/src/trap-state';
import { meshContract } from './visual-contract';

export async function trapContract(maps: number[], model: (entity: Entity, name: string) => void) {
  const { alarmCar } = await import('../client/src/trapgfx');
  const { classicTraps } = await import('../client/src/classic/trapgfx');
  const { realismTraps } = await import('../client/src/realism/alarms');
  const { motor } = await import('../client/src/realism/motor');
  const checked = new Set<string>();
  const { vehiclePose, carStyle } = await import('../client/src/realism/vehicles');
  const modes = [
    {
      key: 'Classic',
      art: classicTraps,
      gfx: await import('../client/src/classic/gfx'),
      graph: await import('../client/src/classic/traps'),
    },
    {
      key: 'Realism',
      art: realismTraps,
      gfx: await import('../client/src/gfx'),
      graph: await import('../client/src/traps'),
    },
  ];
  for (const { key, art } of modes)
    for (const broken of [true, false]) {
      for (const kind of ['sheep', 'lamp'] as const)
        meshContract(art[kind](broken), key + '/' + kind + '/' + broken);
    }
  let cars = 0,
    lights = 0;
  for (const ch of maps) {
    const L = getLevel(ch);
    if (!L.def.traps.length) continue;
    const compare = modes.map(({ key, art, gfx, graph }) => {
      const sound: string[] = [];
      const audio: TrapAudio = {
        at: (y) => ({
          carAlarm: (x, z, n) => sound.push('pulse/' + [x, y, z, n]),
          nightChirp: (x, z) => sound.push('warn/' + [x, y, z]),
          nightLullaby: (x, z) => sound.push('ring/' + [x, y, z]),
          trapWindDown: (kind, x, z) => sound.push('stop/' + [kind, x, y, z]),
          trapBreak: (kind, x, z) => sound.push('break/' + [kind, x, y, z]),
        }),
      };
      const view = graph.buildTraps(L, audio);
      const root = gfx.app.root.findByName('traps') as Entity;
      assert(root);
      model(root, key + '/' + L.def.id + '/traps');
      const signals: number[][] = [];
      for (const tr of L.def.traps) {
        const label = key + '/' + L.def.id + '/' + tr.id;
        assert(tr.kind === 'car' || tr.kind === 'light', label);
        assert(!tr.skin || tr.skin === 'alarm', label);
        const group = root.findByName('trap-' + (tr.skin ?? tr.kind) + '-' + tr.id) as Entity;
        assert(group, label);
        const pos = group.getPosition();
        assert(
          Math.hypot(
            pos.x - tr.x,
            pos.z - tr.z,
            pos.y - tr.y - (tr.kind === 'car' ? 0 : TRAP.light.height),
          ) < 0.001,
          label,
        );
        const car = tr.kind === 'car';
        if (car) {
          const p = alarmCar(L, tr);
          assert.throws(() => alarmCar(L, { ...tr, y: tr.y + 991 }), /missing its car/);
          const signal = art.car(p);
          const { blink, led, flash, beams } = signal.lamps();
          meshContract(led, label + '/led');
          meshContract(flash, label + '/flash');
          assert.equal(blink.length, 2, label);
          assert.equal(beams.length, 4, label);
          if (key === 'Realism') {
            cars++;
            const style = carStyle(p);
            assert.equal(signal.key, style);
            if (!checked.has(style)) {
              checked.add(style);
              // A rectangular overlay aligned to the unrolled body can
              // float in front of the curved lens by over ten centimetres.
              const pos = motor(style, true).pos,
                rim: number[] = [];
              for (let i = 0; i < pos.length; i += 3)
                if (Math.abs(pos[i + 2]) > 1.5 && pos[i + 1] > 0.45 && pos[i + 1] < 0.85)
                  rim.push(i);
              const mounted = (offset: number) => {
                const a = flash.pos;
                for (let i = 0; i < a.length; i += 3) {
                  const z = a[i + 2] + offset * Math.sign(a[i + 2]);
                  if (
                    !rim.some(
                      (j) =>
                        (pos[j] - a[i]) ** 2 +
                          (pos[j + 1] - a[i + 1]) ** 2 +
                          (pos[j + 2] - z) ** 2 <
                        0.04 ** 2,
                    )
                  )
                    return false;
                }
                return true;
              };
              assert(mounted(0), label + ' floating alarm lamps');
              assert(!mounted(0.2), label + ' displaced lights escaped the check');
            }
            const { yaw, sx, sz } = vehiclePose(p);
            assert.deepEqual([signal.yaw, signal.sx, signal.sz], [yaw, sx, sz], label);
            assert(Math.abs(group.getLocalScale().x - sx) < 1e-5, label);
            assert(
              Math.abs(group.forward.x + Math.sin(yaw)) < 1e-5 &&
                Math.abs(group.forward.z + Math.cos(yaw)) < 1e-5,
              label,
            );
            for (const [x, y, z] of blink)
              assert(Math.abs(x) < 0.73 && y > 0.82 && y < 1.36 && Math.abs(z) < 1.84, label);
            for (const [x, y, z] of beams)
              assert(Math.abs(x) < 0.8 && y > 0.5 && y < 0.81 && Math.abs(z) < 2, label);
          }
        } else {
          if (key === 'Realism') lights++;
          assert(
            Math.abs(group.forward.x + tr.fx) < 1e-5 && Math.abs(group.forward.z + tr.fz) < 1e-5,
            label,
          );
        }
        const sample = (t: number, dt = 0) => {
          view.update(t, dt, tr.x, tr.y + PLAYER.eye, tr.z);
          assert(group.enabled, label);
          return group.children.reduce((mask, part, i) => mask + (part.enabled ? 2 ** i : 0), 0);
        };
        const t = 40 - 0.37 * tr.id + 0.053;
        const start = sound.length;
        view.rearm();
        const armed = sample(t);
        assert(armed > 0, label + ' invisible');
        view.setLive(false);
        const dark = sample(t);
        assert.notEqual(dark, armed, label);
        view.setLive(true);
        if (!car) view.set(tr.id, TRAP_ST.WARN, true);
        const warn = sample(t + 0.21);
        assert.equal(sound.length, start, label + ' noisy resync');
        view.set(tr.id, TRAP_ST.RING);
        const ring = sample(t + 0.35, 0.05);
        const second = sample(t + 0.66, 0.31);
        if (car) assert.notEqual(ring, second, label + ' missing flash');
        assert.equal(sound.length, start + 1, label + ' alarm onset');
        view.set(tr.id, TRAP_ST.SPENT);
        const spent = sample(t + 1.34);
        assert.notEqual(spent, armed, label + ' spent');
        assert.equal(sound.length, start + 2, label + ' wind-down');
        view.rearm();
        assert.equal(sample(t + 2), armed, label + ' rearm');
        signals.push([armed, dark, warn, ring, second, spent]);
      }
      view.dispose();
      assert(!gfx.app.root.findByName('traps'));
      return { sound, signals };
    });
    assert.deepEqual(compare[0], compare[1], L.def.id + ' warning cues');
  }
  assert(cars && lights);
  console.log(
    'Matched signals, sounds and anchors on',
    cars,
    'alarm cars and',
    lights,
    'wall fixtures in both renderers',
  );
}
