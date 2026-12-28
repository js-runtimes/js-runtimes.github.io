import { exit } from 'io';
// the code and that nothing comes after it are tested outside
export default () => { console.log('result true'); exit(1); console.log('goes on'); return false; };
