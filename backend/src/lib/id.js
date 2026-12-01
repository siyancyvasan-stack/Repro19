import crypto from 'node:crypto';

/**
 * Generates a unique 10-digit numeric ID string.
 * Always between 1000000000 and 9999999999 (10 digits).
 */
export function generate10DigitId() {
    return String(crypto.randomInt(1000000000, 10000000000));
}

// Alias randomUUID to generate 10-digit numeric IDs
export const randomUUID = generate10DigitId;

export default generate10DigitId;
