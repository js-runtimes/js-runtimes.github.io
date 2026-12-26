// The part of Node's url that needs no engine with a URL class.
export const fileURLToPath = url => decodeURIComponent(String(url.href ?? url).replace(/^file:\/\//, ''));
export const pathToFileURL = path => ({ href: `file://${encodeURI(path)}`, toString() { return this.href; } });
// for engines without one: the packages only ask whether a path is a URL
export const URL = globalThis.URL ?? class URL {};
export default { fileURLToPath, pathToFileURL, URL };
