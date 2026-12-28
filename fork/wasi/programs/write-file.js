import { write } from 'io';
// the file is compared outside
export default () => { write('written.txt', new TextEncoder().encode('an older and longer text')); write('written.txt', new TextEncoder().encode('written \u00fc\n')); return true; };
