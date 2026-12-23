import { damascusProxy } from '@damascus/next/proxy';

// Reads DAMASCUS_SITE_KEY and DAMASCUS_URL, from .env.local in development.
export const proxy = damascusProxy();

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
