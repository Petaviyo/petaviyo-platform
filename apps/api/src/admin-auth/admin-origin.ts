const LOCAL_WEB_ORIGINS = ['http://localhost:3000', 'http://localhost:3001'];

export function allowedAdminOrigins() {
  return [
    ...new Set([
      ...LOCAL_WEB_ORIGINS,
      ...(process.env.WEB_ORIGIN ? [process.env.WEB_ORIGIN] : []),
      'https://pethub-vercel-ready.vercel.app',
      ...(process.env.VERCEL_URL ? ['https://' + process.env.VERCEL_URL] : []),
      'http://localhost:8768',
    ]),
  ];
}

export function isAllowedAdminOrigin(origin?: string) {
  if (!origin) return false;

  try {
    const parsedOrigin = new URL(origin).origin;
    return parsedOrigin === origin && allowedAdminOrigins().includes(origin);
  } catch {
    return false;
  }
}
