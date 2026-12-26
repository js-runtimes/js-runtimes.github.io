import { promises } from './fs.js';

export const { stat, lstat, access, readFile, readdir, realpath, readlink } = promises;
export const { constants } = { constants: { X_OK: 1, F_OK: 0 } };
export default promises;
