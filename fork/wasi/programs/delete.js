import { list, remove } from 'io';
export default () => { remove('given.txt'); return !list('.').includes('given.txt'); };
