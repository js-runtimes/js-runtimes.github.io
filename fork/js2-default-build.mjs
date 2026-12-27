// Tests are compiled with js2's option for quick builds, or a full run would take days. It leaves out some of what the
// standard asks for, such as calls in tail position that need no stack. So what fails is compiled again as js2 does it by
// default, for all tests alike.
const failed = ({ error, stdout, stderr }) => error || /error|exception|panic/i.test(stdout + stderr);
/** Both builds refuse a program that is not valid JavaScript. */
const refused = ({ stderr }) => /SyntaxError/.test(stderr);

export const orDefaultBuild = (result, again) => (failed(result) && !refused(result) ? again() : result);
