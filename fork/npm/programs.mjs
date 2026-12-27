import { describe, takesTypeScript } from '../../site/js/engines.js';

/** Whether an engine gets a program: those of typescript.mjs only the ones that say they take TypeScript or a part of it. */
export const runsProgram = (engine, name) => !name.startsWith('typescript-') || takesTypeScript(describe(engine));
