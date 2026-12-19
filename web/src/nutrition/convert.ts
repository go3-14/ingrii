import { SALT_PER_SODIUM } from './limits';

/** UK and EU labels print salt in g. Indian labels print sodium in mg. Salt is sodium x 2.5. */
export const sodiumFromSalt = (saltGrams: number): number => (saltGrams * 1000) / SALT_PER_SODIUM;

/** The reverse: sodium in mg to salt in g. */
export const saltFromSodium = (sodiumMg: number): number => (sodiumMg * SALT_PER_SODIUM) / 1000;
