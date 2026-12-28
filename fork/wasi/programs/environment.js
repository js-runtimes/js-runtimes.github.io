import { env } from 'io';
export default () => env('GREETING') === 'hello w\u00f6rld' && env('NOT_THERE') === undefined;
