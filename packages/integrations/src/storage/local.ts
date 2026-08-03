import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { getEnv } from "@muma/config";
import type { StorageProvider, StoredObject } from "./types";

const LOCAL_STORAGE_DIR = path.join(process.cwd(), "storage");

/** Dev/local storage backend: writes files to disk under ./storage and serves them via APP_URL/storage. */
export class LocalStorageProvider implements StorageProvider {
  readonly name = "local";

  async upload(key: string, data: Buffer, _contentType: string): Promise<StoredObject> {
    const filePath = path.join(LOCAL_STORAGE_DIR, key);
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, data);

    const { APP_URL } = getEnv();
    return { key, url: `${APP_URL}/storage/${key}` };
  }

  async delete(key: string): Promise<void> {
    const filePath = path.join(LOCAL_STORAGE_DIR, key);
    await rm(filePath, { force: true });
  }
}
