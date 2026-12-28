import { list, read, rename } from 'io';
export default () => { rename('given.txt', 'renamed.txt'); return read('renamed.txt').length === 9 && !list('.').includes('given.txt'); };
