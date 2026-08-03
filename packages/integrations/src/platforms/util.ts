export function requireCredential(credentials: Record<string, string>, key: string, platform: string): string {
  const value = credentials[key];
  if (!value) {
    throw new Error(`Missing required ${platform} credential: ${key}`);
  }
  return value;
}
