"use client";

import { useMemo } from "react";
import type { SVGProps } from "react";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/ui/status-pill";
import { formatBytes } from "@/lib/utils";
import type { NodeModulesFolder } from "@/lib/types";

type NodeModulesCardProps = {
  folder: NodeModulesFolder;
  onToggleIndexing: (folder: NodeModulesFolder) => void;
  onDelete: (folder: NodeModulesFolder) => void;
  onOpen: (folder: NodeModulesFolder) => void;
  isBusy?: boolean;
};

type IconProps = SVGProps<SVGSVGElement>;

const getIconClass = (className?: string) =>
  className && className.length > 0 ? `h-4 w-4 ${className}` : "h-4 w-4";

function IndexIcon({ className, ...props }: IconProps) {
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
      className={getIconClass(className)}
      {...props}
    >
      <circle cx="8" cy="8" r="5.25" />
      <path d="M8 5.25v5.5" />
      <path d="M5.25 8h5.5" />
    </svg>
  );
}

function DeindexIcon({ className, ...props }: IconProps) {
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
      className={getIconClass(className)}
      {...props}
    >
      <circle cx="8" cy="8" r="5.25" />
      <path d="M4.75 11.25l6.5-6.5" />
    </svg>
  );
}

export function EmptyIcon({ className, ...props }: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={["inline-block h-4 w-4 align-middle", className]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {/* lid */}
      <path d="M3.5 5.5h9" />
      {/* handle */}
      <path d="M6.5 4h3" />
      {/* body */}
      <path d="M6 5.5v7a1.5 1.5 0 0 0 1.5 1.5h1A1.5 1.5 0 0 0 10 12.5v-7" />
      {/* inner slats */}
      <path d="M6.5 8.5v5" />
      <path d="M9.5 8.5v5" />
    </svg>
  );
}

function OpenIcon({ className, ...props }: IconProps) {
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
      className={getIconClass(className)}
      {...props}
    >
      <path d="M5.5 10.5l5-5" />
      <path d="M6.5 4.5h5v5" />
    </svg>
  );
}

export function NodeModulesCard({
  folder,
  onToggleIndexing,
  onDelete,
  onOpen,
  isBusy = false,
}: NodeModulesCardProps) {
  const toggleLabel = folder.isIndexed ? "Disallow" : "Index";

  const statusTone = folder.isIndexed ? "negative" : "positive";
  const statusLabel = folder.isIndexed ? "Indexed" : "Index disallowed";

  const fileLabel = useMemo(() => {
    const formatter = Intl.NumberFormat();
    return formatter.format(folder.fileCount);
  }, [folder.fileCount]);

  const sizeLabel = useMemo(
    () => formatBytes(folder.sizeBytes),
    [folder.sizeBytes]
  );

  return (
    <article className="rounded-lg border border-slate-800/60 bg-slate-900/40 p-3 shadow-sm group">
      <div className="flex flex-row justify-between gap-3">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h2
              className="truncate text-sm font-semibold text-slate-100"
              title={folder.title}
            >
              {folder.title}
            </h2>
            <p
              className="truncate text-[11px] text-slate-500"
              title={folder.path}
            >
              {folder.path}
            </p>
            <p className="text-xs text-slate-400">
              {fileLabel} files • {sizeLabel}
            </p>
          </div>
        </header>

        <footer className="flex flex-col items-end justify-center gap-2">
          <StatusPill label={statusLabel} tone={statusTone} />
          <div className="flex gap-2 items-center opacity-0 group-hover:opacity-100 transition-opacity">
            <Button
              onClick={() => onOpen(folder)}
              disabled={isBusy}
              variant="ghost"
              className="gap-2 px-3 py-1.5 text-xs sm:text-sm"
              title="Open the node modules folder in Finder"
            >
              <OpenIcon />
              <span>Open</span>
            </Button>
            <Button
              onClick={() => onToggleIndexing(folder)}
              disabled={isBusy}
              variant={folder.isIndexed ? "secondary" : "primary"}
              className="gap-2 px-3 py-1.5 text-xs sm:text-sm"
            >
              {folder.isIndexed ? <DeindexIcon /> : <IndexIcon />}
              <span>{toggleLabel}</span>
            </Button>
            <Button
              onClick={() => onDelete(folder)}
              disabled={isBusy}
              variant="danger"
              className="gap-2 px-3 py-1.5 text-xs sm:text-sm"
              title="Empty the contents of the node modules folder"
            >
              <EmptyIcon />
              <span>Empty</span>
            </Button>
          </div>
          {isBusy ? (
            <span className="text-xs text-slate-500" aria-live="polite">
              Working...
            </span>
          ) : null}
        </footer>
      </div>
    </article>
  );
}
