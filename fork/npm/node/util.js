// Node's util: the package of that name and what it lacks of newer versions.
import util from 'util/';
export * from 'util/';
export const stripVTControlCharacters = text => text.replace(/\u001b\[[\d;]*m/g, '');
export const styleText = (_, text) => text;
export const parseEnv = () => ({});
export default Object.assign(util, { stripVTControlCharacters, styleText, parseEnv });
