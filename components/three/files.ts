/**
 * Browsers keep the models for a month. Raise this number whenever a file in public/models changes,
 * or returning visitors get new code with an old model.
 */
const VERSION = 5;

export const modelFile = (name: string) => `/models/${name}?v=${VERSION}`;
