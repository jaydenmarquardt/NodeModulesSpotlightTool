"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type SVGProps,
} from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NodeModulesCard } from "@/components/node-modules/node-modules-card";
import { MetricCard } from "@/components/ui/metric-card";
import { formatBytes } from "@/lib/utils";
import type {
  NodeModulesFolder,
  ScanCompletePayload,
  ScanProgressPayload,
  ScanStatusPayload,
} from "@/lib/types";

interface ScanClientProps {
  defaultRoot: string;
}

type BusyState = {
  path: string | null;
};

type FilterOption = "all" | "indexed" | "hidden";

type IconProps = SVGProps<SVGSVGElement>;

const iconClassName = (className?: string) =>
  className && className.length > 0 ? `h-4 w-4 ${className}` : "h-4 w-4";

function RefreshIcon({ className, ...props }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={iconClassName(className)}
      {...props}
    >
      <path d="M5 4.5A4.5 4.5 0 0 1 12 7" />
      <path d="M11.5 3v3.5H8" />
      <path d="M11 11.5A4.5 4.5 0 0 1 4 9" />
      <path d="M4.5 13v-3.5H8" />
    </svg>
  );
}

function ScanIcon({ className, ...props }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={iconClassName(className)}
      {...props}
    >
      <circle cx="7" cy="7" r="4.5" />
      <path d="M10.5 10.5L13 13" />
    </svg>
  );
}

export function ScanClient({ defaultRoot }: ScanClientProps) {
  const [rootPath, setRootPath] = useState(defaultRoot);
  const [folders, setFolders] = useState<NodeModulesFolder[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [busyState, setBusyState] = useState<BusyState>({ path: null });
  const [scanStatus, setScanStatus] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<FilterOption>("all");

  const eventSourceRef = useRef<EventSource | null>(null);
  const scanIdRef = useRef(0);

  const summary = useMemo(() => {
    const totals = {
      totalFolders: folders.length,
      totalSizeBytes: 0,
      totalFileCount: 0,
      indexed: { count: 0, sizeBytes: 0, fileCount: 0 },
      hidden: { count: 0, sizeBytes: 0, fileCount: 0 },
    };

    for (const folder of folders) {
      totals.totalSizeBytes += folder.sizeBytes;
      totals.totalFileCount += folder.fileCount;
      const bucket = folder.isIndexed ? totals.indexed : totals.hidden;
      bucket.count += 1;
      bucket.sizeBytes += folder.sizeBytes;
      bucket.fileCount += folder.fileCount;
    }

    const formatCount = (value: number) => value.toLocaleString();

    return {
      totals,
      formatted: {
        totalFolders: formatCount(totals.totalFolders),
        totalSize: formatBytes(totals.totalSizeBytes),
        totalFiles: formatCount(totals.totalFileCount),
        indexedCount: formatCount(totals.indexed.count),
        indexedSize: formatBytes(totals.indexed.sizeBytes),
        indexedFiles: formatCount(totals.indexed.fileCount),
        hiddenCount: formatCount(totals.hidden.count),
        hiddenSize: formatBytes(totals.hidden.sizeBytes),
        hiddenFiles: formatCount(totals.hidden.fileCount),
      },
    };
  }, [folders]);

  const filteredFolders = useMemo(() => {
    switch (activeFilter) {
      case "indexed":
        return folders.filter((folder) => folder.isIndexed);
      case "hidden":
        return folders.filter((folder) => !folder.isIndexed);
      default:
        return folders;
    }
  }, [activeFilter, folders]);

  const scan = useCallback(
    (pathToScan: string) => {
      if (typeof window === "undefined") {
        return;
      }

      const target = pathToScan.trim() || defaultRoot;
      const nextScanId = scanIdRef.current + 1;
      scanIdRef.current = nextScanId;

      eventSourceRef.current?.close();
      eventSourceRef.current = null;

      setIsLoading(true);
      setError(null);
      setScanStatus("Preparing scan…");
      setBusyState({ path: null });
      setActiveFilter("all");
      setLastUpdated(null);
      setFolders([]);
      setRootPath(target);

      const encodedTarget = encodeURIComponent(target);
      const source = new EventSource(
        `/api/node-modules/scan/progress?root=${encodedTarget}`
      );
      eventSourceRef.current = source;

      source.addEventListener("start", (event) => {
        if (scanIdRef.current !== nextScanId) {
          return;
        }

        try {
          const payload = JSON.parse((event as MessageEvent<string>).data) as {
            rootPath: string;
          };
          setScanStatus(`Scanning ${payload.rootPath}…`);
        } catch {
          setScanStatus("Scanning…");
        }
      });

      source.addEventListener("status", (event) => {
        if (scanIdRef.current !== nextScanId) {
          return;
        }

        try {
          const payload = JSON.parse(
            (event as MessageEvent<string>).data
          ) as ScanStatusPayload;
          setScanStatus(`Scanning… ${payload.currentPath}`);
        } catch {
          // Ignore malformed updates.
        }
      });

      source.addEventListener("progress", (event) => {
        if (scanIdRef.current !== nextScanId) {
          return;
        }

        try {
          const payload = JSON.parse(
            (event as MessageEvent<string>).data
          ) as ScanProgressPayload;

          setFolders((previous) => {
            const index = previous.findIndex(
              (entry) => entry.path === payload.folder.path
            );

            if (index >= 0) {
              const next = [...previous];
              next[index] = payload.folder;
              return next;
            }

            return [...previous, payload.folder];
          });

          setScanStatus(
            `Found ${payload.totals.totalFolders.toLocaleString()} folders ` +
              `(Hidden: ${payload.totals.hidden.count.toLocaleString()}, ` +
              `Indexed: ${payload.totals.indexed.count.toLocaleString()})`
          );
        } catch {
          // Ignore malformed updates.
        }
      });

      source.addEventListener("complete", (event) => {
        if (scanIdRef.current !== nextScanId) {
          return;
        }

        try {
          const payload = JSON.parse(
            (event as MessageEvent<string>).data
          ) as ScanCompletePayload;

          setFolders(payload.folders);
          setRootPath(payload.rootPath);
          setLastUpdated(new Date());
        } catch (parseError) {
          console.error("Failed to parse scan completion payload", parseError);
          setError("Failed to read scan results");
        } finally {
          if (scanIdRef.current === nextScanId) {
            setIsLoading(false);
            setScanStatus(null);
          }
          source.close();
          if (eventSourceRef.current === source) {
            eventSourceRef.current = null;
          }
        }
      });

      source.addEventListener("error", (event) => {
        if (scanIdRef.current !== nextScanId) {
          return;
        }

        let message = "Failed to scan for node_modules";
        const data = (event as MessageEvent<string>).data;
        if (data) {
          try {
            const parsed = JSON.parse(data) as { message?: string };
            if (parsed.message) {
              message = parsed.message;
            }
          } catch {
            // Ignore malformed error payloads.
          }
        }

        setError(message);
        setIsLoading(false);
        setScanStatus(null);
        source.close();
        if (eventSourceRef.current === source) {
          eventSourceRef.current = null;
        }
      });
    },
    [defaultRoot]
  );

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const lastSavedPath = window.localStorage.getItem(
      "node-modules-index-root"
    );
    if (lastSavedPath) {
      scan(lastSavedPath);
      return;
    }

    scan(defaultRoot);
  }, [defaultRoot, scan]);

  useEffect(() => {
    return () => {
      eventSourceRef.current?.close();
      eventSourceRef.current = null;
    };
  }, []);

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (typeof window !== "undefined") {
        window.localStorage.setItem("node-modules-index-root", rootPath);
      }
      scan(rootPath);
    },
    [rootPath, scan]
  );

  const handleRefresh = useCallback(() => {
    scan(rootPath);
  }, [rootPath, scan]);

  const handleToggleIndexing = useCallback(
    async (folder: NodeModulesFolder) => {
      setBusyState({ path: folder.path });
      setError(null);
      try {
        const response = await fetch("/api/node-modules/indexing", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            folderPath: folder.path,
            action: folder.isIndexed ? "disable" : "enable",
          }),
        });

        if (!response.ok) {
          const message = await resolveErrorMessage(response);
          throw new Error(message);
        }
        const payload = (await response.json()) as {
          folder: NodeModulesFolder;
        };

        setFolders((previous: NodeModulesFolder[]) =>
          previous.map((entry: NodeModulesFolder) =>
            entry.path === folder.path ? payload.folder : entry
          )
        );
        setLastUpdated(new Date());
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setBusyState({ path: null });
      }
    },
    []
  );

  const handleDelete = useCallback(async (folder: NodeModulesFolder) => {
    setBusyState({ path: folder.path });
    setError(null);
    try {
      const response = await fetch("/api/node-modules/delete", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ folderPath: folder.path }),
      });

      if (!response.ok) {
        const message = await resolveErrorMessage(response);
        throw new Error(message);
      }

      const payload = (await response.json()) as {
        folder: NodeModulesFolder;
      };

      setFolders((previous: NodeModulesFolder[]) =>
        previous.map((entry: NodeModulesFolder) =>
          entry.path === folder.path ? payload.folder : entry
        )
      );
      setLastUpdated(new Date());
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyState({ path: null });
    }
  }, []);

  const handleOpen = useCallback(async (folder: NodeModulesFolder) => {
    setBusyState({ path: folder.path });
    setError(null);
    try {
      const response = await fetch("/api/node-modules/open", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ folderPath: folder.path }),
      });

      if (!response.ok) {
        const message = await resolveErrorMessage(response);
        throw new Error(message);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyState({ path: null });
    }
  }, []);

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-6 py-12">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/50 p-6 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-100">
              Node Modules Spotlight Index
            </h1>
            <p className="text-sm text-slate-400">
              Scan directories, see folder sizes, and keep Spotlight from
              over-indexing your workspace.
            </p>
          </div>
          <Button
            onClick={handleRefresh}
            disabled={isLoading}
            variant="secondary"
            className="gap-2"
          >
            <RefreshIcon />
            <span>Refresh</span>
          </Button>
        </div>

        <form className="flex flex-col gap-3" onSubmit={handleSubmit}>
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Root Directory
          </label>
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <Input
              value={rootPath}
              onChange={(event: ChangeEvent<HTMLInputElement>) =>
                setRootPath(event.target.value)
              }
              spellCheck={false}
              autoComplete="off"
            />
            <Button type="submit" disabled={isLoading} className="gap-2">
              <ScanIcon />
              <span>{isLoading ? "Scanning" : "Scan"}</span>
            </Button>
          </div>
        </form>

        {lastUpdated ? (
          <p className="text-xs text-slate-500">
            Last updated at {lastUpdated.toLocaleTimeString()}
          </p>
        ) : null}

        {scanStatus ? (
          <p
            className="flex items-center gap-2 text-xs text-slate-400"
            aria-live="polite"
          >
            <span className="h-2 w-2 animate-pulse rounded-full bg-sky-400" />
            {scanStatus}
          </p>
        ) : null}

        {error ? <p className="text-sm text-danger">{error}</p> : null}
      </div>

      {folders.length === 0 && !isLoading ? (
        <p className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 text-center text-sm text-slate-400">
          No node_modules folders found. Adjust the root directory and scan
          again.
        </p>
      ) : null}

      {folders.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <MetricCard
            label="Node Modules"
            value={summary.formatted.totalFolders}
            secondary={`Size: ${summary.formatted.totalSize} • Files: ${summary.formatted.totalFiles}`}
            onClick={() => setActiveFilter("all")}
            active={activeFilter === "all"}
          />
          <MetricCard
            label="Indexed"
            value={summary.formatted.indexedCount}
            secondary={`Size: ${summary.formatted.indexedSize} • Files: ${summary.formatted.indexedFiles}`}
            tone="negative"
            onClick={() => setActiveFilter("indexed")}
            active={activeFilter === "indexed"}
          />
          <MetricCard
            label="Hidden"
            value={summary.formatted.hiddenCount}
            secondary={`Size: ${summary.formatted.hiddenSize} • Files: ${summary.formatted.hiddenFiles}`}
            tone="positive"
            onClick={() => setActiveFilter("hidden")}
            active={activeFilter === "hidden"}
          />
        </div>
      ) : null}

      {folders.length > 0 && filteredFolders.length === 0 && !isLoading ? (
        <p className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 text-center text-sm text-slate-400">
          No node_modules folders match this filter.
        </p>
      ) : null}

      {isLoading && folders.length === 0 ? (
        <div className="space-y-3">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="h-16 animate-pulse rounded-lg border border-slate-800/60 bg-slate-900/40"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredFolders.map((folder: NodeModulesFolder) => (
            <NodeModulesCard
              key={folder.path}
              folder={folder}
              onToggleIndexing={handleToggleIndexing}
              onDelete={handleDelete}
              onOpen={handleOpen}
              isBusy={busyState.path === folder.path}
            />
          ))}
        </div>
      )}
    </section>
  );
}

async function resolveErrorMessage(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as { message?: string };
    return payload.message ?? response.statusText;
  } catch (error) {
    return response.statusText || "Request failed";
  }
}
