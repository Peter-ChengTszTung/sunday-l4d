// Controlled inspection of the live campaign view. The server is only used
// to load the real chapter and quest. Car poses and carry beats after the
// first still can then be repeated visually independent of network timing.
import type { CdpPage } from './cdp';
import { Player } from './cooperative';
import { CHAPTERS } from '../shared/chapters';
import { PSTATUS } from '../shared/constants';

export async function route(
  page: CdpPage,
  capture: (id: string, pose: unknown, page: CdpPage) => Promise<void>,
  ch: number,
) {
  const p = new Player(page, 'Scout', capture);
  await p.call(
    "document.getElementById('priv').checked=true;document.getElementById('play').click()",
  );
  await p.until(`g.state().inGame&&g.level.def.id==='${CHAPTERS[ch].id}'`, 'campaign', 35000);
  const stage = ch === 7 ? 17 : ch === 5 ? 15 : 3;
  await p.call(`g.jump(${stage});document.querySelector('input[name=gfxstats]:checked')?.click();`);
  await p.until('g.state().step===' + stage, 'quest');
  await p.call(`await frames(20);window.pair={step:engine.update.bind(engine)};engine.update=()=>{};g.net.onMessage=()=>{};
 window.compose=(code)=>{for(let i=0;i<code;i++)pair.step(1/60)};`);
  const take = async (
    name: string,
    x: number,
    y: number,
    z: number,
    ax: number,
    az: number,
    pitch = 0,
    cmd = '',
  ) => {
    const pose =
      await p.call(`const yaw=Math.atan2(${x - ax},${z - az}); Object.assign(m,{x:${x},y:${y},gy:${y},jy:0,z:${z},yaw,pitch:${pitch}});
 ${cmd}
 compose(7);await frames(5);
 const c=g.camera.getPosition();return {x:m.x,y:m.y,z:m.z,eye:[c.x,c.y,c.z],yaw,pitch:m.pitch,progress:g.ch5.carS(0),lead:g.ch5.lead(0),stage:g.state().step}`);
    await capture(name, pose, page);
  };
  const stop = `g.ch5.vehicles([32]);g.ch5.escort(0,1);compose(32);g.ch5.time=1.38;`;
  if (ch === 4) {
    await take('depart', 45, 4.2, 88, 37, 83, -0.052, 'g.ch5.vehicles([0]);');
    await take('cross', 62, 4.2, 82.6, 67.81, 89, -0.046, stop);
    await take('flank', 71, 4.2, 84.4, 68.5, 89, -0.011, stop);
    await take('cab', 75, 4.2, 85.5, 69, 89, -0.043, stop);
    await take('clock', 69, 4.2, 85.32, 69.6, 89, -0.033, stop);
    await take(
      'roll',
      61,
      4.2,
      91.8,
      65,
      89,
      -0.049,
      `g.ch5.escort(0,0);for(let i=0;i<51;i++){g.ch5.vehicles([32+i*.033]);compose(1)}`,
    );
  } else if (ch === 5) {
    await take('convoy', 56, 0, 154, 61, 137, -0.052, stop);
    await take('lorry', 55, 0, 147, 61, 139, -0.026, stop);
    await take('lead', 66, 0, 131, 61, 139, -0.05, stop);
    await take('haul', 58, 0, 155, 61, 149, -0.08, stop);
  }
  if (ch !== 5) {
    const [i, x, z] = ch === 4 ? [57, 263, 15] : [115, 617, 87];
    if (ch === 4) {
      await p.call(`g.world.setStep?.(10);`);
    }
    await take('rack', x - 0.43, 4.2, z + 2.5, x, z, -0.48);
    await take(
      'load',
      x - 0.43,
      4.2,
      z + 2.5,
      x,
      z,
      -0.093,
      `g.ch5.carry(${i},1,m.id,0,0,0);m.status|=${PSTATUS.CARRY}`,
    );
    await take('held', x - 0.43, 4.2, z + 2.5, x, z, -0.093, 'compose(36)');
    await take(
      'fallen',
      x - 0.43,
      4.2,
      z + 1.91,
      x,
      z,
      -0.645,
      `g.ch5.carry(${i},2,0,${x},${z},4.2);m.status&=~${PSTATUS.CARRY};compose(44);`,
    );
    if (ch === 4)
      await take('delivery', 247, 4.2, 86.4, 258, 83, -0.34, `g.ch5.vehicles([222.39])`);
    else await take('delivery', 548, 4.2, 123.4, 544, 118, -0.29);
  }
}
