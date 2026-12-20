const STATIC_ADMIN_STORAGE_KEY = 'percasi_batam_static_admin_v1';
export const STATIC_ADMIN_TOKEN_PREFIX = 'static-local:';

export function isStaticAdminToken(token: string | null | undefined): boolean {
  return Boolean(token && token.startsWith(STATIC_ADMIN_TOKEN_PREFIX));
}

export function clearLegacyStaticAdmin(): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(STATIC_ADMIN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage removal errors
  }
}
