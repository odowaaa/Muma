export interface StoredObject {
  key: string;
  url: string;
}

export interface StorageProvider {
  readonly name: string;
  upload(key: string, data: Buffer, contentType: string): Promise<StoredObject>;
  delete(key: string): Promise<void>;
}
