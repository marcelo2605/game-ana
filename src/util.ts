export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export const rand = (min: number, max: number) => min + Math.random() * (max - min);

/** Approximately normal random number with mean 0 and standard deviation 1. */
export const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2;

export const easeOutQuad = (t: number) => 1 - (1 - t) * (1 - t);
