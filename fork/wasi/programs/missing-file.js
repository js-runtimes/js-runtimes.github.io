import { read } from 'io';
// the program must notice it and go on
export default () => { try { read('not-there.txt'); } catch (error) { if (/no way/.test(error.message)) throw error; return true; } return false; };
