import { FACADE_RULES, surveyBuildings } from '../areas';
// These shells replace rendered facades only in the enhanced world.
// Classic keeps the original station wall and the unnumbered shuttle.
export const buildings = surveyBuildings([
  {
    ch: 'ch6b',
    re: /^CLOUD MONORAIL$/,
    rect: [-5, -3, 5, 3],
    lv: 2,
    color: 0x217575,
    plain: true,
    blank: true,
    shell: 'saloon',
    coachwork: true,
    front: '+x',
    text: 'CLOUD MONORAIL',
    route: '13',
  },
  ...FACADE_RULES.map((rule) =>
    rule.shell === 'bus'
      ? { ...rule, coachwork: true, route: rule.ch === 'ch1' ? '4' : rule.route }
      : rule,
  ),
]);
