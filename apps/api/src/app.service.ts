import { Injectable } from '@nestjs/common';

// Akun admin TIDAK lagi dibuat otomatis (dulu pethub@gmail.com / pethub123).
// Buat admin pertama dengan: npm run admin:create-first
@Injectable()
export class AppService {
  getHello(): string {
    return 'Hello World!';
  }
}
