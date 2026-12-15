// Traditional Chinese (zh-Hant), keyed by English source text. See client/src/i18n.ts.
import realism from './realism';
import ui from './ui';
import shared from './shared';
import ch1 from './ch1';
import ch2 from './ch2';
import ch3 from './ch3';
import ch4 from './ch4';
import ch5a from './ch5a';
import ch5b from './ch5b';
import ch6a from './ch6a';
import ch6b from './ch6b';
import tools from './tools';
import testroom from './testroom';

const dict: Record<string, string> = {
  ...realism,
  ...tools,
  ...testroom,
  ...shared,
  ...ch1,
  ...ch2,
  ...ch3,
  ...ch4,
  ...ch5a,
  ...ch5b,
  ...ch6a,
  ...ch6b,
  ...ui,
};
export default dict;
