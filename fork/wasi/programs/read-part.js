import { readAt } from 'io';
export default () => new TextDecoder().decode(readAt('given.txt', 2, 3)) === 'ven';
