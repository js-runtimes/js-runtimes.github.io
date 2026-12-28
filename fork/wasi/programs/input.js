import { input } from 'io';
export default () => new TextDecoder().decode(input()) === 'line 1\nZeile \u00fc\n';
