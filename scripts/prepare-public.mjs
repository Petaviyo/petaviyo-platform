// Menyiapkan folder public/ untuk Vercel: salinan utuh apps/web.
import { rm, cp } from 'node:fs/promises';
await rm('public', { recursive: true, force: true });
await cp('apps/web', 'public', { recursive: true });
