export interface NodeModulesFolder {
  path: string;
  title: string;
  fileCount: number;
  sizeBytes: number;
  isIndexed: boolean;
}

export interface ScanTotalsBucket {
  count: number;
  sizeBytes: number;
  fileCount: number;
}

export interface ScanTotals {
  totalFolders: number;
  totalSizeBytes: number;
  totalFileCount: number;
  indexed: ScanTotalsBucket;
  hidden: ScanTotalsBucket;
}

export interface ScanRequest {
  rootPath: string;
}

export interface ToggleIndexingRequest {
  folderPath: string;
  action: "disable" | "enable";
}

export interface DeleteFolderRequest {
  folderPath: string;
}

export interface OpenFolderRequest {
  folderPath: string;
}

export interface ScanProgressPayload {
  folder: NodeModulesFolder;
  totals: ScanTotals;
}

export interface ScanStatusPayload {
  currentPath: string;
  totals: ScanTotals;
}

export interface ScanCompletePayload {
  rootPath: string;
  folders: NodeModulesFolder[];
  totals: ScanTotals;
}

export type ScanStreamEvent =
  | { type: "status"; payload: ScanStatusPayload }
  | { type: "progress"; payload: ScanProgressPayload }
  | { type: "complete"; payload: ScanCompletePayload };
