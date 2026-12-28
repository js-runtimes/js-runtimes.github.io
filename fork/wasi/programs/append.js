import { append, write } from 'io';
export default () => { write('written.txt', new TextEncoder().encode('written ')); append('written.txt', new TextEncoder().encode('\u00fc\n')); return true; };
