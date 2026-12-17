import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

import { AdminAuthService } from '../src/admin-auth/admin-auth.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

function askHidden(label: string) {
  if (!stdin.isTTY) {
    throw new Error(
      'Buat akun Admin pertama harus dijalankan dari terminal interaktif.',
    );
  }

  return new Promise<string>((resolve, reject) => {
    let value = '';
    const onData = (chunk: Buffer) => {
      for (const character of chunk.toString()) {
        if (character === '\u0003') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener('data', onData);
          reject(new Error('Pembuatan akun dibatalkan.'));
          return;
        }
        if (character === '\r' || character === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener('data', onData);
          stdout.write('\n');
          resolve(value);
          return;
        }
        if (character === '\u007f' || character === '\b') {
          value = value.slice(0, -1);
        } else {
          value += character;
        }
      }
    };

    stdout.write(label);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on('data', onData);
  });
}

async function main() {
  const prompt = createInterface({ input: stdin, output: stdout });
  const name = (await prompt.question('Nama Admin: ')).trim();
  const email = (await prompt.question('Email Admin: ')).trim();
  prompt.close();

  const password = await askHidden(
    'Password (min. 8 karakter, 1 angka, 1 simbol): ',
  );
  const passwordConfirmation = await askHidden('Ulangi password: ');
  if (password !== passwordConfirmation) {
    throw new Error('Konfirmasi password tidak cocok.');
  }

  const prisma = new PrismaService();
  try {
    await prisma.onModuleInit();
    const existingAdmins = await prisma.client.orm.public.AdminUser.where({
      role: 'ADMIN',
    }).all();
    if (existingAdmins.length > 0) {
      throw new Error(
        'Akun Admin sudah tersedia. Tambahkan akun berikutnya melalui halaman Admin.',
      );
    }

    const authService = new AdminAuthService(prisma);
    const admin = await authService.createUser({
      name,
      email,
      password,
      role: 'ADMIN',
    });
    stdout.write(`Akun Admin ${admin.email} berhasil dibuat.\n`);
  } finally {
    await prisma.onModuleDestroy();
  }
}

void main().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.message : 'Pembuatan akun gagal.';
  console.error(message);
  process.exitCode = 1;
});
