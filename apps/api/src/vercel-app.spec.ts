import { isAcceptedProofUrl } from './vercel-app.js';

describe('isAcceptedProofUrl', () => {
  it('menerima data URL gambar JPG/PNG/WebP dan URL https', () => {
    expect(isAcceptedProofUrl('data:image/jpeg;base64,/9j/4AAQSkZJRg==')).toBe(
      true,
    );
    expect(isAcceptedProofUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
    expect(isAcceptedProofUrl('data:image/webp;base64,UklGRg==')).toBe(true);
    expect(isAcceptedProofUrl('https://example.com/bukti.jpg')).toBe(true);
  });

  it('menolak format lain, http, dan ukuran berlebih', () => {
    expect(isAcceptedProofUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBe(
      false,
    );
    expect(isAcceptedProofUrl('data:text/html;base64,PGh0bWw+')).toBe(false);
    expect(isAcceptedProofUrl('javascript:alert(1)')).toBe(false);
    expect(isAcceptedProofUrl('http://example.com/bukti.jpg')).toBe(false);
    expect(isAcceptedProofUrl(undefined)).toBe(false);
    expect(
      isAcceptedProofUrl('data:image/jpeg;base64,' + 'A'.repeat(1_600_000)),
    ).toBe(false);
  });
});
