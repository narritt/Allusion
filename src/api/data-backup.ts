/**
 * The data storage backup system and scheduler.
 */
export interface DataBackup {
  schedule(): void;
  backupToFile(path: string): Promise<void>;
  /** Backs up into the backup directory under `name`, returns the file path */
  backupBeforeReset(name: string): Promise<string>;
  restoreFromFile(path: string): Promise<void>;
  peekFile(path: string): Promise<[numTags: number, numFiles: number]>;
}
