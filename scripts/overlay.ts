// QA only. Start a real chapter then hold simulation updates and exercise
// individual presentation states over the engine frame. These are layout
// fixtures, kept distinct from actual co-op, progression and combat tests.
import type { CdpPage } from './cdp';
import { WEAPONS, PSTATUS } from '../shared/constants';
type Capture = (key: string, pose: unknown) => Promise<void>;

export async function overlay(
  page: CdpPage,
  capture: Capture,
  next: (n: number) => Promise<unknown>,
  modes: string,
) {
  const body = (expr: string) =>
    page.eval(`(async()=>{
   const g=__game,h=g.hud, $=id=>document.getElementById(id), data=window.fixture;
   ${expr}
  })()`);
  const has = (key: string) => modes === 'all' || modes.split(',').includes(key);
  const snap = async (key: string, n = 5) => {
    await next(n);
    const box = await body(`const missing=[];
    const overlapping=[];
    const region={};
    for(const sel of ['#top','#banner','#feed','#radio','#room','#carry','#intro','#notecard','#status','#team','.pouch','#hpwrap','#ammo','#prompt','#ring','#spectate','#rooted','#pause','#end','#tstick','#tfire','#tuse','#tjump','#tthrow','#treload','#tshove','#tpause','#theal']){
      const e=document.querySelector(sel);
      if(!e||!e.getClientRects().length||getComputedStyle(e).opacity==='0'||getComputedStyle(e).visibility==='hidden')continue;
      const {x,y,width:w,height:h}=e.getBoundingClientRect();if(!w||!h)continue;
      if(x<-1||y<-1||x+w>innerWidth+1||y+h>innerHeight+1)missing.push(sel);
      for(const [id,[a,b,c,d]] of Object.entries(region)){
        const p=document.querySelector(id);
        if(e.contains(p)||p.contains(e)||e.matches('#pause,#end,#notecard')||p.matches('#pause,#end,#notecard'))continue;
        if(Math.min(x+w,a+c)-Math.max(a,x)>3&&Math.min(y+h,b+d)-Math.max(y,b)>3)overlapping.push(sel+' / '+id);
      }
      region[sel]=[x,y,w,h].map(Math.round);
    }
    const pages=h.captions?.pages;
    const visible=region['#radio'];
    let blocksAim=false;
    if(visible){
      const [x,y,w,r]=visible;
      blocksAim=x<innerWidth/2+10&&x+w>innerWidth/2-10&&y<innerHeight/2+10&&y+r>innerHeight/2-10;
    }
    for (const id of ['#status','#ammo','#room','#top']) {
      if(!region[id]) continue;
      const [x,y,w,t]=region[id];
      if(x<innerWidth/2+22 && x+w>innerWidth/2-22 && y<innerHeight/2+22 && y+t>innerHeight/2-22)
        blocksAim=true;
    }
    return {region,overlapping,missing,blocksAim,pages:visible?pages:undefined};`);
    await capture(key, box);
    return box as { overlapping: string[]; missing: string[]; blocksAim: boolean };
  };
  await body(`
    const stats=document.querySelector('[name=gfxstats]');
    if(stats?.checked)stats.click();
    $('name').value='Mara';$('priv').checked=true;
  `);
  await page.click('#play');
  await body(`for(let i=0;i<400;i++){
    if(g.state().inGame)return;
    await new Promise(r=>setTimeout(r,40));
  }throw Error('chapter not started')`);
  await next(26);
  const at = (id: string) =>
    page.eval<{ x: number; y: number }>(`(()=>{
    const e=document.querySelector(${JSON.stringify(id)});
    if(!e||!e.getClientRects().length)throw Error('Invisible '+${JSON.stringify(id)}+' '+JSON.stringify(window.inputLog));
    const b=e.getBoundingClientRect(),x=b.x+b.width*.5,y=b.y+b.height*.5;
    if(!e.contains(document.elementFromPoint(x,y)))throw Error('Obstructed '+${JSON.stringify(id)});
    return {x,y};
  })()`);
  if (has('gesture')) {
    await body(`window.inputLog=[];
      for(const name of ['pointerdown','pointerup','pointercancel','click'])document.addEventListener(name,e=>inputLog.push([name,e.target.id,e.pointerId,e.clientX,e.clientY,$('pause').hidden]),true);
      new MutationObserver(()=>inputLog.push(['pause',$('pause').hidden])).observe($('pause'),{attributes:true,attributeFilter:['hidden']});
    `);
    const fire = await at('#tfire');
    const stick = await page.eval<{ x: number; y: number }>(
      `({x:innerWidth*.24,y:innerHeight*.53})`,
    );
    const stats = () =>
      page.eval<number[]>(
        '[__game.me.x,__game.me.z,__game.me.yaw,__game.me.mag[__game.me.weapon]]',
      );
    const before = await stats();
    await page.touch('touchStart', [{ ...stick, id: 1 }]);
    await next(2);
    await page.touch('touchStart', [
      { ...stick, id: 1 },
      { ...fire, id: 2 },
    ]);
    for (let i = 1; i <= 6; i++) {
      await page.touch('touchMove', [
        { x: stick.x + 5 * i, y: stick.y - 6 * i, id: 1 },
        { x: fire.x - 6 * i, y: fire.y + 2 * i, id: 2 },
      ]);
      await next(2);
    }
    await snap('gesture', 6);
    await page.touch('touchEnd');
    await next(5);
    const after = await stats();
    if (
      before[2] === after[2] ||
      Math.hypot(before[0] - after[0], before[1] - after[1]) < 0.1 ||
      after[3] >= before[3]
    )
      throw Error('Motion/camera/held fire ' + before + ' / ' + after);
    await body(
      "if(g.mouse.left||document.querySelector('#touch .on'))throw Error('Stuck after input')",
    );
    for (const id of ['#tpause', '#resume']) {
      await page.touch('touchStart', [await at(id)]);
      await page.touch('touchEnd');
      await next(9);
    }
    await body("if(!$('pause').hidden)throw Error('Stuck in pause')");
  }
  if (has('arrival')) {
    await snap('arrival', 30);
    await body(`
      const r=$('intro').getBoundingClientRect();
      if (r.width && r.height && !$('intro').classList.contains('leaving')){
        h.waypoint(r.left+1,r.top+r.height/2,14,true);
        if(!$('waypoint').hidden) throw Error('marker spills across briefing');
        h.waypoint(innerWidth*.82,innerHeight*.54,14);
        if($('waypoint').hidden) throw Error('unobstructed marker missing');
      }
    `);
  }
  await body(`
    const {t,lang}=await import('/src/i18n.ts');
    const w=${JSON.stringify(WEAPONS.map((w) => [w.id, w.name]))};
    const names=Object.fromEntries(w.map(([id,label])=>[id,t(label)]));
    const foes=['Ren','Lee','Mei','Starling','林小華','Mochi 88888','LastResponder7'];
    const colors=['#39c5bb','#ffd43b','#ff9270','#acb7ff','#f984c1','#b3e559','#ff5e71'];
    const help=t('Reviving');
    const zh=lang==='zh-hant';
    window.fixture={
      t,zh,names,w, team:foes.map((name,i)=>({name,color:colors[i],id:i+2,st:i===3?1:i===5?2:0,hp:i===5?0:i===3?43:i===2?22:i===0?87:100,
       respawn:11,act:i===1?help:i===2?t('Reloading'):''})),
      clear:()=>{h.radio([],true);$('intro').hidden=true;h.introT=0;h.setHoldout(-1);h.quest(null);h.prompt(null);h.ring(null);h.spectate(null);
       h.help([]);h.carrying(null);h.rooted(false);h.scope(false);h.note(null);h.pause(false);h.hideEnd();$('feed').replaceChildren();$('banner').classList.remove('on');},
      mounted:(heat)=>h.setAmmo(names.minigun,121,-1,190,false,names.rifle,0,names.pistol,'',[],'minigun',heat),
      load:()=>{h.setAmmo(names.rifle,21,158,30,false,names.rifle,1,names.pistol,names.bat,[names.firebomb+' ×1',names.rattle+' ×1',names.duck+' ×1'],'rifle',-1);},
      narrate:()=>{h.radio([['Ren',zh?'我看到橋上閃著紅燈。先找地方躲一下。':'Red light on the bridge. Find some cover and give me a second.']],true);h.update(.01)},
    };
    g.give(${WEAPONS.findIndex((w) => w.id === 'rifle')});
    g.me.yaw=-1.58;g.me.pitch=-.08;
  `);
  await next(43);
  if (has('affliction')) {
    await body(`
      const b=g.bossView;
      engine.update=()=>{};
      h.radio([],true);$('intro').hidden=true;$('feed').replaceChildren();
      data.status=(override={},dt=.1,time=5.5)=>{
        b.overlay(dt,{cam:g.camera.getPosition(),me:{...g.me,kdT:0,sheetT:0,status:0,pinBy:0,...override}},time);
      };
      data.status({kdT:.55});
      h.banner(data.t('Knocked flat!'),true);
    `);
    await snap('dazed', 27);
    await body(
      "g.bossView.sizzle(g.me.id,.91);data.status({},.27);$('banner').classList.remove('on')",
    );
    await snap('scald');
    await body(
      "data.status({},1);data.status({sheetT:2},1.25);h.banner(data.t('A sheet! Get a teammate to shove it off'),true)",
    );
    await snap('covered', 34);
    await body(
      `data.status({status:${PSTATUS.SWALLOWED},pinBy:3});h.banner(data.t('SWALLOWED! Shoot your way out!'),true)`,
    );
    await snap('swallowed', 35);
    await body(
      `g.bossView.gutFlash=.83;g.bossView.gutBreak=.94;data.status({status:${PSTATUS.SWALLOWED},pinBy:3},.01,8.1)`,
    );
    await snap('escape', 8);
    await body("g.bossView.clear();$('banner').classList.remove('on')");
    await snap('clear', 24);
    await body(
      `if(Array.from(document.querySelectorAll('#bossfx div')).some(e=>getComputedStyle(e).opacity>.01&&e.getBoundingClientRect().bottom>1))throw Error('overlay not retired')`,
    );
    if (modes === 'affliction') return;
  }
  if (has('route')) {
    const trail = () =>
      body(
        `const e=engine.root.findByName('wayfinder');return e.render.meshInstances[0].instancingCount;`,
      );
    const trigger = async () => {
      if (await page.eval('document.body.classList.contains("touch")')) {
        await page.touch('touchStart', [await at('#tway')]);
        await page.touch('touchEnd');
      } else {
        await page.key('Tab', true);
        await page.key('Tab', false);
      }
    };
    if (await trail()) throw Error('Lit before input');
    await trigger();
    await snap('trail', 46);
    if (!(await trail())) throw Error('Missing route');
    await trigger();
    await body('g.me.pitch=-.365');
    await snap('steps', 37);
    await body(
      `for(let n=0;n<168&&engine.root.findByName('wayfinder').render.meshInstances[0].instancingCount;++n)await new Promise(r=>setTimeout(r,47));g.me.pitch=-.08;`,
    );
    if (await trail()) throw Error('Route did not expire');
    await snap('cooling', 5);
    await body("if(!$('wayhint').classList.contains('cool'))throw Error('Drifted cooldown')");
  }
  await body(`
   engine.update=()=>{};
   data.clear();
   h.setRoom('8RNL','Hard');h.waypoint(innerWidth*.64,innerHeight*.46,12.78,false,1);
   h.wayfinder(0);h.setTeam(data.team.slice(0,3));h.setHealth(88,0,49,75,data.names.rattle+' ×2','G');
   h.setMeds([1,2,0,0,1],1);const a=data.names;
   h.setAmmo(a.rifle,21,158,30,false,a.rifle,1,a.pistol,a.bat,['',a.rattle+' ×2'],'rifle',-1);
  `);
  if (has('kit')) await snap('carried', 32);
  if (has('speech')) {
    await body('data.narrate()');
    await snap('speech');
  }
  await body(`data.clear();data.load();
   h.setTeam(data.team);h.setMeds([1,3,2,1,1],4);
   h.setHealth(22,0,41,75,data.names.firebomb+' ×1','G · T');h.buzz(8);
  `);
  if (has('kit')) await snap('full', 33);
  if (has('gesture')) {
    for (const id of [
      '#tfire',
      '#ttorch',
      '#tway',
      '#tthrow',
      '#tjump',
      '#tshove',
      '#tuse',
      '#treload',
      '#theal',
      '#tswap',
      '#tpause',
      '#throwable',
      ...Array.from({ length: 5 }, (_, i) => '.med[data-k="' + i + '"]'),
    ]) {
      await at(id);
    }
    await body('h.canScope(true)');
    await at('#tscope');
    await body('h.canScope(false);h.carrying(data.zh?"燃料桶":"Fuel drum")');
    await at('#tdrop');
    // Pack counts arrive on every authoritative snapshot even when
    // engine.update is held. Supply the layout fixture during this one
    // synchronous selection only, then put the actual quantities back.
    await body(`h.carrying(null);
    const pick=h.onMedPick;
    h.onMedPick=k=>{
      const m=g.me,counts=m.meds,original=m.medSel;
      m.meds=[1,3,2,1,1];m.medSel=4;
      try{pick(k); data.picked=[k,m.medSel];}
      finally{m.meds=counts;m.medSel=original;h.onMedPick=pick;}
    }`);
    await page.touch('touchStart', [await at('.med[data-k="2"]')]);
    await page.touch('touchEnd');
    await next(2);
    await body('if(data.picked?.join()!=="2,2")throw Error("tap to select supplies "+data.picked)');
  }
  if (has('pause')) {
    await body("h.pause(true);$('pauseinventory').open=true;$('touch').hidden=true");
    await snap('inventory', 10);
    await body("h.pause(false);$('touch').hidden=!document.body.classList.contains('touch')");
  }
  if (has('heat')) {
    await body('data.mounted(.8)');
    await snap('heat');
  }
  if (has('scale')) {
    await body(`
     const test=(id,v)=>{const input=document.querySelectorAll('#pauseread [type=range]')[id];input.value=v;input.dispatchEvent(new Event('input'))};
     test(0,150);test(1,200);document.querySelector('#pauseread [type=checkbox]').click();
     data.narrate();
     window.undo=()=>{test(0,100);test(1,100);document.querySelector('#pauseread [type=checkbox]').click()};
    `);
    await snap('large');
    if (has('captions')) {
      await body(`data.narration=data.zh?'我看到橋上閃著紅燈。先找地方躲一下。我們約好明天在車站裏面碰頭，如果還沒收到通知，請在橋的另一邊等我。':'Red light on the bridge. Find some cover and give me a second. I was told to look for a checkpoint ahead, just past the other side of the tracks.';
       h.radio([['Ren',data.narration]],true);h.update(.01);`);
      await next(7);
      const pages = await page.eval<number>(`(()=>{
        const cap=__game.hud.captions;
        const normalize=text=>text.replace(/\\s/g,'');
        if(normalize(cap.pages.join(''))!==normalize(fixture.narration))throw Error('truncated captions '+cap.pages);
        if(cap.duration!==2.6+fixture.narration.length*.05)throw Error('changed timing');
        return cap.pages.length;
      })()`);
      for (let i = 0; i < pages; i++) {
        await body(`const c=h.captions; c.update((1-(${i}+.5)/${pages})*c.duration);
          if($('radioline').textContent!==c.pages[${i}])throw Error('skipped caption');`);
        await snap('words-' + i, 3);
      }
    }
    // Desktop accessibility matrix. Keep the full party, five treatments,
    // six belt slots, two hundred percent captions and contrast enabled
    // while resizing the actual viewport. Exercise enlarged and normal text.
    if (has('fit')) {
      const initial = await page.eval<[number, number, number]>(
        '[innerWidth,innerHeight,devicePixelRatio]',
      );
      const issues: string[] = [];
      for (const [w, h] of [
        [800, 600],
        [960, 540],
        [1024, 768],
        [1152, 648],
        [1280, 720],
        [1366, 768],
        [1440, 900],
        [1920, 1080],
        [2560, 1080],
      ]) {
        await page.device(w, h, 1);
        await body('h.waypoint(null); data.narrate()');
        for (const scale of [150, 125, 100]) {
          await body(
            `const s=document.querySelector('#pauseread [type=range]');s.value='${scale}';s.dispatchEvent(new Event('input'));`,
          );
          const name = `fit-${w}-${scale}`;
          const r = await snap(name, 10);
          const outside = (await body(`
            const cut=[];
            for (const el of document.querySelectorAll('#slots .binding, #meds .med, #throwable, #buzz,#acount')) {
              const parent=el.closest('#ammo,#status').getBoundingClientRect(), b=el.getBoundingClientRect();
              if(b.width && (b.left<parent.left-1||b.right>parent.right+1))cut.push(el.id||el.textContent);
            }
            return cut;
          `)) as string[];
          if (r.missing.length || r.overlapping.length || r.blocksAim || outside.length)
            issues.push(
              name + ' ' + JSON.stringify([r.missing, r.overlapping, r.blocksAim, outside]),
            );
        }
      }
      await page.device(...initial);
      if (issues.length) throw Error('HUD collision\n' + issues.join('\n'));
    }
    await body('undo()');
  }
  await body(`data.clear();data.load();h.buzz(0);h.setMeds([1,2,0,0,0],0);h.setTeam(data.team.slice(0,3));h.setHealth(88,0);
  const z=data.zh;
  data.label=z?'啟動兩個緊急開關，恢復地下鐵的供電':'Restore power at the two emergency switches';
  data.drum=z?'燃料桶':'Fuel drum';
  data.names2=z?['南站','北站']:['North','South'];
  `);

  if (has('jobs')) {
    await body(`h.setObjective(data.label);h.wayfinder(7);
      h.split(data.zh?'一起拉下開關':'Throw the switches together',7,{name:data.names2[0],who:'Ren',p:.65,done:false},{name:data.names2[1],who:'',p:1,done:true});
      h.feed(data.zh?'小隊已取得鑰匙':'Team picked up the key');h.feed(data.zh?'路線已更新':'Route updated');data.narrate();`);
    await snap('split');
    await body(`h.carry(data.zh?'運送燃料':'Deliver the drums',2,4,true);h.carrying(data.drum);
     h.setHoldout(89,{text:data.zh?'計時暫停':'Timer stopped',p:.42,who:'Ren'});
     h.prompt(data.zh?'<kbd>E</kbd>放下燃料桶':'<kbd>E</kbd>Drop off the fuel drum');
     h.waypoint(36,innerHeight*.38,43.3,true,-1);`);
    await snap('delivery');
    await body(`data.clear();h.escort(data.zh?'清除路障':'Make space for the truck',true,.43);h.setHoldout(39);
      h.banner(data.zh?'屍潮來襲':'Horde incoming',true);`);
    await snap('escort', 19);
    await body(`$('banner').classList.remove('on');h.setHoldout(-1);h.quiet(.78,false)`);
    await snap('quiet');
    await body('h.ride(.45,true,true)');
    await snap('ride');
    await body('h.sheep(1,17)');
    await snap('sheep');
  }
  if (has('distress')) {
    await body(`data.clear();h.setTeam(data.team.slice(1,5));h.setHealth(35,0);
      h.help([0,1,2].map(i=>({id:i+1,name:data.team[i].name,color:data.team[i].color,x:i===0?35:i===1?innerWidth-35:innerWidth*.44,y:innerHeight*(i===2?.33:.49),dist:13+i*7,edge:i!==2,vert:i-1,held:i===1,helped:!i,tip:i===1?(data.zh?'推開':'SHOVE'):''})));
      h.waypoint(innerWidth*.65,innerHeight*.31,47,false,-1);
      h.ring(.427,data.t('Reviving'));
    `);
    await snap('support', 14);
    await body(`h.help([]);h.rooted(true);h.ring(null);h.hurt(0,25,.07);h.update(.09)`);
    await snap('rooted', 12);
    await body(`h.rooted(false);h.setHealth(57,1);
      h.spectate(data.t('You are down! Wait for a teammate to help you up'));h.ring(.67,data.t('Being helped up…'));
      data.narrate();`);
    await snap('down');
  }
  if (has('note')) {
    await body(
      `data.clear();h.setHealth(87,0);h.note(data.zh?'轉交夜班':'Night shift',data.zh?'請勿打開北邊的門。有人在敲門。':'The north door stays locked. There is a knock every hour on the hour. Do not answer.');`,
    );
    await snap('read');
  }
  if (has('end')) {
    for (const won of [true, false]) {
      await body(
        `data.clear();$('touch').hidden=true;h.showEnd(${won},392,1541,[{name:'Mara',kills:194},...data.team.map((a,i)=>({name:a.name,kills:51-7*i}))],data.zh?'即將前往下一章…':'Next chapter in 8s',data.zh?'第 5 章 · 第 2 部分':'Chapter 5 · Part 2 of 2')`,
      );
      await snap(won ? 'success' : 'wiped', 25);
    }
  }
  if (has('icons')) {
    await body(`data.clear();
     const {profile}=await import('/src/realism/ui/kit.ts');
     const board=document.createElement('div');
     board.style.cssText='position:fixed;inset:0;background:#0c1012;display:grid;grid-template:repeat(5,1fr)/repeat(4,1fr);gap:2px;z-index:10';
     for(const [id,name] of data.w){
       const tile=document.createElement('div');
       tile.style.cssText='position:relative;display:grid;background:#12191c;place-items:center;color:#f6eddc';
       const pic=profile(id);
       pic.style.cssText='position:absolute;top:11%;width:76%;height:56%';
       const label=document.createElement('b');
       label.style.cssText='position:absolute;top:74%;font:600 .85em var(--number);color:#d4b57a';
       label.textContent=name;
       tile.append(pic,label);board.append(tile);
     }
     document.body.append(board);`);
    await snap('profiles');
  }
}
