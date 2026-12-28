import { input } from 'io';
export default () => { const bytes = input(); return bytes.length === 16 << 20 && bytes[(16 << 20) - 1] === 7; };
