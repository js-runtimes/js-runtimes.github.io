import { args } from 'io';
export default () => args().join('|') === 'one|two words|drei \u00fc';
