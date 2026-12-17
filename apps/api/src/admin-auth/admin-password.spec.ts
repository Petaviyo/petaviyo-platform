import { describe, expect, it } from 'vitest';

import {
  getAdminPasswordRequirements,
  hashAdminPassword,
  isAdminPasswordValid,
  verifyAdminPassword,
} from './admin-password.js';

describe('admin password hashing', () => {
  it('stores a one-way hash and verifies only the original password', () => {
    const password = 'correct horse battery staple';
    const storedHash = hashAdminPassword(password);

    expect(storedHash).not.toContain(password);
    expect(verifyAdminPassword(password, storedHash)).toBe(true);
    expect(verifyAdminPassword('different password', storedHash)).toBe(false);
  });

  it('requires eight characters, a number, and a special character', () => {
    expect(isAdminPasswordValid('Petaviyo1!')).toBe(true);
    expect(isAdminPasswordValid('Petaviyo1')).toBe(false);
    expect(isAdminPasswordValid('Petaviyo!!')).toBe(false);
    expect(isAdminPasswordValid('Petaviyo123')).toBe(false);
    expect(getAdminPasswordRequirements('Petaviyo1!')).toEqual({
      minLength: true,
      hasNumber: true,
      hasSpecialCharacter: true,
    });
  });
});
