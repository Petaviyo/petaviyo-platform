import {
  getPasswordRequirements,
  hashPassword,
  isPasswordValid,
  verifyPassword,
} from '../common/auth/password.js';

export const ADMIN_PASSWORD_MIN_LENGTH = 8;

export function getAdminPasswordRequirements(password: string) {
  return getPasswordRequirements(password);
}

export function isAdminPasswordValid(password: string) {
  return isPasswordValid(password);
}

export function hashAdminPassword(password: string) {
  return hashPassword(password);
}

export function verifyAdminPassword(password: string, storedHash: string) {
  return verifyPassword(password, storedHash);
}
