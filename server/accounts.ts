import { createCipheriv, createDecipheriv, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Account, AccountListing, Role } from '../src/types';

export interface StoredAccount extends Account {
  passwordHash: string;
  encryptedPassword?: string;
}

export const publicAccount = ({ id, username, role }: StoredAccount): Account => ({ id, username, role });
export const listAccount = (account: StoredAccount): AccountListing => ({
  ...publicAccount(account), passwordAvailable: Boolean(account.encryptedPassword),
});
export const usernameKey = (username: string) => username.trim().toLowerCase();
export const validUsername = (username: string) => /^[a-z0-9._-]{3,40}$/.test(username);
export const validPassword = (password: string) => password.length >= 8 && password.length <= 128 && Boolean(password.trim());

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}

export function matchesPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(':');
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(hash, 'hex'));
}

export function passwordVault(file: string) {
  function key(create: boolean) {
    if (create && !existsSync(file)) {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, randomBytes(32), { flag: 'wx', mode: 0o600 });
    }
    return readFileSync(file);
  }

  return {
    protect(id: string, password: string) {
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', key(true), iv);
      cipher.setAAD(Buffer.from(id));
      const ciphertext = Buffer.concat([cipher.update(password, 'utf8'), cipher.final()]);
      return {
        passwordHash: hashPassword(password),
        encryptedPassword: [iv, cipher.getAuthTag(), ciphertext].map((value) => value.toString('base64url')).join('.'),
      };
    },
    reveal(id: string, encrypted: string) {
      const [iv, tag, ciphertext] = encrypted.split('.').map((part) => Buffer.from(part, 'base64url'));
      const decipher = createDecipheriv('aes-256-gcm', key(false), iv);
      decipher.setAAD(Buffer.from(id));
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    },
  };
}

export function initialAccounts(protect: ReturnType<typeof passwordVault>['protect']): StoredAccount[] {
  function initial(username: string, role: Role, password: string | undefined, fallbackHash: string): StoredAccount {
    if (password !== undefined && !validPassword(password)) throw new Error(`Contraseña inicial inválida para ${username}.`);
    const id = randomUUID();
    const secret = password === undefined ? { passwordHash: fallbackHash } : protect(id, password);
    return { id, username, role, ...secret };
  }
  return [
    initial('administrador', 'admin', process.env.MATRICULA_ADMIN_PASSWORD,
      '0b160c9a7fe59de562b86beee5645a5c:da40df629f3fd385acc128b07a9645e476e2b31b0e22c373247359e1ca42a2ec923e766cd2eeb5938333b6c85821001d38fe36f92cd4be9ef50ac4a80118f610'),
    initial('moderador', 'moderator', process.env.MATRICULA_MODERATOR_PASSWORD,
      'c4c9263559062deec81a428a17d5dec4:54de4653af5a3c592a388eed650d30eb57fe650216024a3a6feef14d92a6792d0da4355e986ad260f6726ce19b7b7a5027464c653750f96468fd5d9e3fc82f9d'),
  ];
}
