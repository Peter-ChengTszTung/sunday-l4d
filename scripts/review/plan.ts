import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './files';
import { SURVIVORS, WEAPONS, ZTYPES } from '../../shared/constants';
import { subjects, takes, races, cityViews } from './catalogue';

export const modes = [
  'check',
  'visibility',
  'maps',
  'cast',
  'interface',
  'films',
  'masters',
  'performance',
  'team',
  'passage',
  'compatibility',
  'settings',
  'platforms',
  'graphics',
];

export function commands(task: string, only: string[] = []) {
  const tasks = new Map<string, string[]>();
  function add(id: string, script: string, ...args: string[]) {
    if (tasks.has(id)) throw Error('Duplicate case ' + id);
    tasks.set(id, [script, ...args]);
  }
  function page(id: string, ...args: string[]) {
    add(id, 'review:realism', id, ...args);
  }
  const fit = '--hud=arrival,scale,fit';
  const hud = '--hud=kit,pause,arrival,speech,route,scale,captions,jobs,distress,note,end,icons';
  const zh = '--query=lang=zh-hant';
  switch (task) {
    case 'check': {
      const p = JSON.parse(readFileSync('package.json', 'utf8'));
      const tests = Object.keys(p.scripts).filter(
        (k) =>
          k.startsWith('check:') && !['check:graphics', 'check:gallery', 'check:cull'].includes(k),
      );
      for (const script of ['typecheck', 'test', 'test:scenarios', ...tests, 'format:check'])
        add(script.replace(':', '-'), script);
      add('classic-sight', 'check:sight', '--classic');
      break;
    }
    case 'visibility':
      add('classic', 'check:cull', '--classic');
      add('realistic', 'check:cull');
      break;
    case 'maps': {
      add('levels', 'review:levels');
      if (only.includes('before') || !existsSync(join(root, 'before/shots.json')))
        page('before', '--reference', '--geometry-control', '--repeat');
      page('classic-final', '--classic', '--compare=before', '--repeat');
      page('realistic-final', '--compare=before', '--repeat');
      add('compare', 'review:compare');
      const artwork = ['--reference', '--geometry-control', '--supplies-control', '--repeat'];
      page('supplies-reference', ...artwork);
      add(
        'supplies-compare',
        'review:compare',
        'supplies-reference',
        'classic-final',
        'realistic-final',
        '--supplies-control',
      );
      page('paint-reference', ...artwork, '--paint-clock');
      page('paint-sharp', '--classic', '--geometry-control', '--repeat', '--paint-clock');
      add(
        'paint-compare',
        'review:compare',
        'paint-reference',
        'paint-sharp',
        'realistic-final',
        '--paint-clock',
      );
      const city = [
        '--views=' + cityViews.map(([key, , ...pose]) => [key, ...pose].join(',')).join('+'),
        '--width=1920',
        '--dpr=1',
        '--repeat',
        '--query=cull=live',
      ];
      for (const kind of ['classic', 'realism']) {
        const flags = kind === 'classic' ? ['--classic'] : [];
        page('city-old-' + kind, ...city, ...flags, '--civic-control');
        page('city-' + kind, ...city, ...flags);
      }
      add('city-compare', 'review:compare', 'city-old-classic', 'city-classic', '--same');
      const native = [
        '--native-campaign',
        '--width=1920',
        '--dpr=1',
        '--repeat',
        '--query=cull=live&ssr=off',
      ];
      page('native-reference', ...native, '--surface-control');
      page('native-final', ...native, '--compare=native-reference');
      page(
        'native-classic',
        '--classic',
        '--width=1920',
        '--dpr=1',
        '--repeat',
        '--query=cull=live',
        '--compare=native-reference',
      );
      add('native-compare', 'review:compare', 'native-reference', 'native-final', 'native-classic');
      break;
    }
    case 'cast': {
      add('gallery', 'check:gallery', 'gallery-final');
      const party = '--studio=' + SURVIVORS.map((_, i) => 'squad-' + i).join(',');
      const common = ['--day=0', '--repeat'];
      page('survivors', party, '--width=900', '--height=1080', ...common);
      page(
        'portraits',
        party,
        '--yaw=0.11',
        '--width=1440',
        '--y=1.308',
        '--z=.085',
        '--fov=31',
        '--dist=.843',
        '--pitch=.024',
        ...common,
      );
      page(
        'walkers',
        '--studio=walker-0,walker-1,walker-2,walker-3,walker-4,walker-5',
        '--width=900',
        '--height=1080',
        ...common,
      );
      page(
        'studio-cast',
        '--studio=' + ZTYPES.map((_, i) => (i ? 'infected-' + i : 'walker-0')).join(','),
        '--width=1080',
        '--height=1080',
        ...common,
      );
      page(
        'studio-kit',
        '--studio=' + WEAPONS.map((w) => 'kit-' + w.id).join(','),
        '--width=1440',
        ...common,
      );
      page(
        'hands',
        '--studio=' + WEAPONS.map((w) => 'fp-' + w.id).join(','),
        '--width=1440',
        ...common,
      );
      page(
        'samples',
        '--studio=' + Object.values(subjects).flat().join(','),
        '--width=1280',
        ...common,
      );
      break;
    }
    case 'interface':
      for (const lang of [false, true]) {
        const suffix = lang ? '-zh' : '',
          extra = lang ? [zh] : [];
        page('perimeter' + suffix, '--front=panels', '--width=1440', ...extra);
        page('dispatch' + suffix, hud, '--width=1440', ...extra);
        page('reader' + suffix, fit, '--width=1280', ...extra);
      }
      break;
    case 'films':
      for (const t of takes) {
        const flags =
          t.stage === 'fuel'
            ? ['--party=record-fuel', '--dpr=1']
            : ['--pair', '--mixed', '--stage=record-' + t.stage, t.reverse ? zh : '--classic'];
        page(t.key, '--release', '--width=1280', ...flags);
      }
      add('decode', 'review:media');
      add('reel', 'review:reel');
      break;
    case 'performance':
      for (const [key, width, options] of races)
        page(
          key,
          '--bench=5',
          '--release',
          '--width=' + width,
          '--memory',
          ...options.split(' ').filter(Boolean),
        );
      break;
    case 'compatibility':
      page(
        'previous',
        '--release',
        '--pair',
        '--checkpoint',
        '--mixed',
        '--classic',
        '--width=1152',
      );
      break;
    case 'masters':
      page('sound-original', '--sound=reference', '--classic', '--release', '--width=944');
      for (const reel of ['reference', 'calls', 'foley', 'fields', 'score', 'ears', 'radio'])
        page('sound-' + reel, '--sound=' + reel, '--release', '--width=944');
      break;
    case 'passage':
      page(
        'last-stop',
        '--release',
        '--pair',
        '--mixed',
        '--classic',
        '--stage=passage',
        '--width=1152',
      );
      break;
    case 'team':
      page('convoy', '--party=convoy', '--release', '--width=1008', '--dpr=1');
      page('yard', '--party=yard', '--release', '--width=1008', '--dpr=1');
      page('ride', '--party=ride', '--release', '--width=1088', '--dpr=1');
      page('freight', '--party=freight', '--release', '--width=1088', '--dpr=1');
      page('rescue', '--party=casualty', '--release', '--width=944');
      page('wipe', '--party=checkpoint', '--release', '--width=944');
      page('capacity', '--party=capacity', '--release', '--width=896');
      page('squad-check', '--party=all', '--release', '--width=1024');
      page('squad-enemies-qa', '--party=enemies', '--release', '--width=944', '--dpr=1');
      for (const mode of ['classic', 'realism'])
        page('squad-' + mode, '--party=all', '--lineup=' + mode, '--release', '--width=1024');
      page('cover', '--pair', '--stage=cover', '--release', '--width=1136');
      page(
        'overlap',
        '--pair',
        '--mixed',
        '--classic',
        '--stage=overlap',
        '--release',
        '--width=1136',
      );
      page('stacked', '--party=labels', '--release', '--width=944');
      page('traverse', '--pair', '--mixed', '--classic', '--traverse', '--release', '--width=1120');
      for (const ch of [0, 4])
        page(
          ch ? 'sunrise' : 'nightfall',
          '--party=campaign',
          '--release',
          '--chapter=' + ch,
          '--legs=4',
          '--width=944',
          '--dpr=1',
        );
      page('wheel-final', '--pair', '--mixed', '--stage=ride', '--release', '--width=1152');
      page(
        'carousel-final',
        '--pair',
        '--mixed',
        '--classic',
        '--stage=carousel',
        '--release',
        '--width=1152',
      );
      for (const flags of [[], ['--classic']])
        page(
          flags.length ? 'cycle-c' : 'cycle-r',
          '--pair',
          '--mixed',
          '--turnover=5',
          '--release',
          '--width=1056',
          ...flags,
        );
      break;
    case 'settings':
      for (const mode of ['classic', 'realism']) {
        page(
          'roundtrip-' + mode,
          '--switches=6',
          '--release',
          '--width=1280',
          ...(mode === 'classic' ? ['--classic'] : ['--chapter=1']),
        );
      }
      for (const stage of [
        'battle',
        'hazards',
        'checkpoint',
        'chapter',
        'rescue',
        'freight',
        'convoy',
      ]) {
        page(
          'switch-' + stage,
          '--party=switch-' + stage,
          '--release',
          '--width=1024',
          '--dpr=1',
          ...(stage === 'chapter' ? ['--chapter=1'] : []),
        );
      }
      page('floor-apron', '--ground-view', '--release', '--width=1920', '--height=1080', '--dpr=1');
      page(
        'wet-interior',
        '--bench=3',
        '--explore',
        '--hold=indoor',
        '--release',
        '--width=1920',
        '--height=1080',
        '--dpr=1',
        '--memory',
        '--query=ssr=high',
        '--pair-cost=ssrOff,ssrLow,ssrMedium,ssrHigh,ssrUltra,ssrCustom,ssrOriginal',
      );
      for (const lang of ['en', 'zh-hant']) {
        for (const mode of ['classic', 'realism'])
          page(
            'quality-' + mode + '-' + lang,
            '--live-quality',
            '--release',
            '--width=1920',
            '--height=1080',
            '--dpr=1',
            '--lang=' + lang,
            ...(mode === 'classic' ? ['--classic'] : []),
          );
        page(
          'rays-' + lang,
          '--reflections',
          '--release',
          '--width=1920',
          '--height=1080',
          '--dpr=1',
          '--lang=' + lang,
        );
      }
      for (const lang of ['en', 'zh-hant'])
        for (const mode of ['classic', 'realism'])
          page(
            'status-' + mode + '-' + lang,
            '--status',
            '--lang=' + lang,
            '--release',
            '--width=1440',
            '--height=810',
            '--dpr=1',
            ...(mode === 'classic' ? ['--classic'] : []),
          );
      for (const mode of ['classic', 'realism'])
        page(
          'viewport-' + mode,
          '--viewport',
          '--release',
          '--width=1440',
          '--height=810',
          '--dpr=1',
          ...(mode === 'classic' ? ['--classic'] : []),
        );
      // Production hides the Testing Room in ordinary lobbies. Exercise
      // its explicit debug entry here and normal pointer lock in dev below.
      for (const mode of ['classic', 'realism'])
        page(
          'console-' + mode,
          '--front=console',
          ...(mode === 'classic' ? ['--classic'] : []),
          '--release',
          '--query=debug',
          '--width=1280',
        );
      page('coast-real', '--revisit=5', '--release', '--width=1280');
      page('coast-whole', '--revisit=5', '--release', '--width=1280', '--query=walkerShader=all');
      page('coast-sharp', '--revisit=5', '--release', '--width=1280', '--classic');
      page('aftermath', '--encounter=aftermath', '--release', '--width=1152');
      page('clear-ammo', '--encounter=focus', '--release', '--width=1152');
      page('clear-ammo-c', '--encounter=focus', '--release', '--classic', '--width=1152');
      for (const [name, ...args] of [
        ['choose'],
        ['choose-zh', '--lang=zh-hant'],
        ['denied', '--storage=blocked'],
        ['quota-zh', '--lang=zh-hant', '--storage=full'],
      ])
        page(name, '--quality', '--release', ...args);
      for (const [name, ...args] of [
        ['context-real'],
        ['context-classic', '--classic'],
        ['context-blocked', '--blocked'],
      ])
        page(name, '--restore=0', '--release', ...args);
      break;
    case 'platforms':
      for (const id of ['firefox', 'webkit']) add(id, 'review:browser', id, id + '-final');
      break;
    case 'graphics': {
      page('console-locked-classic', '--front=console', '--classic', '--width=1280');
      page('console-locked-realism', '--front=console', '--width=1280');
      const baseline = existsSync('docs/reviews/graphics/realism-start/results.json')
        ? ['--compare=realism-start']
        : [];
      add('sharp', 'check:graphics', 'sharp-final', ...baseline, '--game-only');
      add('realistic', 'check:graphics', 'realism-final', ...baseline, '--realistic');
      break;
    }
  }
  return tasks;
}
export function invocation([script, ...args]: string[]) {
  return ['run', script, ...(args.length ? ['--', ...args] : [])];
}
