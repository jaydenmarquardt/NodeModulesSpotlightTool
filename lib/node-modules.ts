import fs from "fs/promises";
import path from "path";
import { execFile } from "child_process";
import { promisify } from "util";
import {
  NodeModulesFolder,
  ScanCompletePayload,
  ScanProgressPayload,
  ScanStatusPayload,
  ScanTotals,
} from "@/lib/types";

// Marker file that keeps Spotlight from crawling a directory tree.
const SPOTLIGHT_MARKER = ".metadata_never_index";

// Throttle status updates so long scans do not overwhelm the client.
const STATUS_EMIT_INTERVAL = 25;

const execFileAsync = promisify(execFile);

// Custom error type so API callers can distinguish domain failures.
export class NodeModulesError extends Error {}

// Lightweight wrapper that surfaces only the final folder list.
export async function scanNodeModules(
  rootPath: string
): Promise<NodeModulesFolder[]> {
  const result = await scanNodeModulesWithProgress(rootPath);
  return result.folders;
}

export interface ScanHandlers {
  onFolder?: (payload: ScanProgressPayload) => Promise<void> | void;
  onStatus?: (payload: ScanStatusPayload) => Promise<void> | void;
}

// Walk the directory tree, streaming progress events as we discover node_modules folders.
export async function scanNodeModulesWithProgress(
  rootPath: string,
  handlers: ScanHandlers = {}
): Promise<ScanCompletePayload> {
  const absoluteRoot = path.resolve(rootPath);
  const stats = await safeStat(absoluteRoot);

  if (!stats || !stats.isDirectory()) {
    throw new NodeModulesError("Root path must be a directory that exists");
  }

  const folders: NodeModulesFolder[] = [];
  const totals = createEmptyTotals();
  const pending: string[] = [absoluteRoot];
  let inspectedDirectories = 0;

  const emitStatus = async (currentPath: string) => {
    if (!handlers.onStatus) {
      return;
    }

    await handlers.onStatus({
      currentPath,
      totals: snapshotTotals(totals),
    });
  };

  await emitStatus(absoluteRoot);

  while (pending.length > 0) {
    const current = pending.pop();
    if (!current) {
      break;
    }

    inspectedDirectories += 1;
    if (
      inspectedDirectories === 1 ||
      inspectedDirectories % STATUS_EMIT_INTERVAL === 0
    ) {
      await emitStatus(current);
    }

    const entries = await safeReadDir(current);
    if (!entries) {
      // Skip directories we cannot read
      continue;
    }

    for (const entry of entries) {
      if (!entry.isDirectory()) {
        continue;
      }

      const childPath = path.join(current, entry.name);

      if (entry.name === "node_modules") {
        const folder = await describeNodeModules(childPath);
        folders.push(folder);
        updateTotals(totals, folder);

        if (handlers.onFolder) {
          await handlers.onFolder({
            folder,
            totals: snapshotTotals(totals),
          });
        }

        continue;
      }

      // Skip hidden system directories to keep traversal nimble
      if (entry.name.startsWith(".")) {
        continue;
      }

      pending.push(childPath);
    }
  }

  folders.sort((a, b) => a.path.localeCompare(b.path));

  return {
    rootPath: absoluteRoot,
    folders,
    totals: snapshotTotals(totals),
  };
}

export async function disableSpotlight(folderPath: string): Promise<void> {
  const absolutePath = await assertNodeModulesFolder(folderPath);
  const markerPath = path.join(absolutePath, SPOTLIGHT_MARKER);
  await fs.writeFile(markerPath, "", "utf8");
}

export async function enableSpotlight(folderPath: string): Promise<void> {
  const absolutePath = await assertNodeModulesFolder(folderPath);
  const markerPath = path.join(absolutePath, SPOTLIGHT_MARKER);
  await fs.rm(markerPath, { force: true });
}

export async function deleteNodeModulesFolder(
  folderPath: string
): Promise<void> {
  const absolutePath = await assertNodeModulesFolder(folderPath);

  let entries;
  try {
    entries = await fs.readdir(absolutePath, { withFileTypes: true });
  } catch (error) {
    throw new NodeModulesError("Unable to read node_modules contents");
  }

  await Promise.all(
    entries
      .filter((entry) => entry.name !== SPOTLIGHT_MARKER)
      .map((entry) =>
        fs.rm(path.join(absolutePath, entry.name), {
          recursive: true,
          force: true,
        })
      )
  );
}

export async function inspectNodeModulesFolder(
  folderPath: string
): Promise<NodeModulesFolder> {
  const absolutePath = await assertNodeModulesFolder(folderPath);
  return describeNodeModules(absolutePath);
}

export async function openNodeModulesFolder(folderPath: string): Promise<void> {
  const absolutePath = await assertNodeModulesFolder(folderPath);

  if (process.platform !== "darwin") {
    throw new NodeModulesError(
      "Opening folders is currently supported on macOS only"
    );
  }

  try {
    await execFileAsync("open", [absolutePath]);
  } catch (error) {
    console.error("Open folder failure", error);
    throw new NodeModulesError("Failed to open folder in Finder");
  }
}

async function describeNodeModules(
  folderPath: string
): Promise<NodeModulesFolder> {
  // Count every file inside node_modules and identify Spotlight status.
  const { fileCount, sizeBytes } = await countFilesAndSize(folderPath);
  const markerPath = path.join(folderPath, SPOTLIGHT_MARKER);
  const markerExists = await fileExists(markerPath);
  const title = await resolveFolderTitle(folderPath);

  return {
    path: folderPath,
    title,
    fileCount,
    sizeBytes,
    isIndexed: !markerExists,
  };
}

async function assertNodeModulesFolder(folderPath: string): Promise<string> {
  const absolutePath = path.resolve(folderPath);
  if (!absolutePath.endsWith("node_modules")) {
    throw new NodeModulesError("Path must target a node_modules folder");
  }

  const stats = await safeStat(absolutePath);
  if (!stats || !stats.isDirectory()) {
    throw new NodeModulesError("node_modules folder not found");
  }

  return absolutePath;
}

async function countFilesAndSize(folderPath: string): Promise<{
  fileCount: number;
  sizeBytes: number;
}> {
  // Manual stack-based traversal avoids deep recursion in large trees.
  const stack: string[] = [folderPath];
  let fileCount = 0;
  let sizeBytes = 0;

  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) {
      break;
    }

    const dir = await safeOpenDir(current);
    if (!dir) {
      continue;
    }

    for await (const entry of dir) {
      const entryPath = path.join(current, entry.name);

      if (entry.isDirectory()) {
        stack.push(entryPath);
        continue;
      }

      if (entry.name === SPOTLIGHT_MARKER) {
        continue;
      }

      fileCount += 1;
      const stat = await safeLstat(entryPath);
      if (stat) {
        sizeBytes += stat.size;
      }
    }
  }

  return { fileCount, sizeBytes };
}

// Choose a human-readable label for the node_modules folder based on its parent package.json.
async function resolveFolderTitle(folderPath: string): Promise<string> {
  const parentDirectory = path.dirname(folderPath);
  const fallback = path.basename(parentDirectory) || path.basename(folderPath);

  const packageJsonPath = path.join(parentDirectory, "package.json");
  const packageJson = await safeReadJson<{ name?: string }>(packageJsonPath);
  const candidate = packageJson?.name?.trim();

  return candidate && candidate.length > 0 ? candidate : fallback;
}

function createEmptyTotals(): ScanTotals {
  // Keep running totals so API responses can include cumulative stats.
  return {
    totalFolders: 0,
    totalSizeBytes: 0,
    totalFileCount: 0,
    indexed: {
      count: 0,
      sizeBytes: 0,
      fileCount: 0,
    },
    hidden: {
      count: 0,
      sizeBytes: 0,
      fileCount: 0,
    },
  };
}

function updateTotals(totals: ScanTotals, folder: NodeModulesFolder) {
  // Aggregate counts and bytes for quick summary calculations.
  totals.totalFolders += 1;
  totals.totalSizeBytes += folder.sizeBytes;
  totals.totalFileCount += folder.fileCount;

  const bucket = folder.isIndexed ? totals.indexed : totals.hidden;
  bucket.count += 1;
  bucket.sizeBytes += folder.sizeBytes;
  bucket.fileCount += folder.fileCount;
}

function snapshotTotals(totals: ScanTotals): ScanTotals {
  // Clone totals so downstream consumers cannot mutate shared state.
  return {
    totalFolders: totals.totalFolders,
    totalSizeBytes: totals.totalSizeBytes,
    totalFileCount: totals.totalFileCount,
    indexed: { ...totals.indexed },
    hidden: { ...totals.hidden },
  };
}

async function fileExists(target: string): Promise<boolean> {
  try {
    await fs.access(target);
    return true;
  } catch (error) {
    return false;
  }
}

async function safeStat(target: string) {
  try {
    return await fs.stat(target);
  } catch (error) {
    return null;
  }
}

async function safeLstat(target: string) {
  try {
    return await fs.lstat(target);
  } catch (error) {
    return null;
  }
}

async function safeReadDir(target: string) {
  try {
    return await fs.readdir(target, { withFileTypes: true });
  } catch (error) {
    return null;
  }
}

async function safeOpenDir(target: string) {
  try {
    return await fs.opendir(target);
  } catch (error) {
    return null;
  }
}

// Gracefully parse JSON without surfacing filesystem or syntax failures.
async function safeReadJson<T = unknown>(target: string): Promise<T | null> {
  try {
    const raw = await fs.readFile(target, "utf8");
    return JSON.parse(raw) as T;
  } catch (error) {
    return null;
  }
}
