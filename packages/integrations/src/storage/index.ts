import { getEnv } from "@muma/config";
import { LocalStorageProvider } from "./local";
import { S3StorageProvider } from "./s3";
import type { StorageProvider } from "./types";

export * from "./types";
export { LocalStorageProvider } from "./local";
export { S3StorageProvider } from "./s3";

let cached: StorageProvider | undefined;

export function getStorageProvider(): StorageProvider {
  if (cached) return cached;
  const { STORAGE_DRIVER } = getEnv();
  cached = STORAGE_DRIVER === "s3" ? new S3StorageProvider() : new LocalStorageProvider();
  return cached;
}
