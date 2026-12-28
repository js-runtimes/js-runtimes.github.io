import { read } from 'io';
export default () => new TextDecoder().decode(read('given.txt')) === 'given \u00fc\n';
