import { NextRequest, NextResponse } from "next/server";
import {
  NodeModulesError,
  scanNodeModulesWithProgress,
} from "@/lib/node-modules";
import type { ScanProgressPayload, ScanStatusPayload } from "@/lib/types";

const encoder = new TextEncoder();

function writeEvent(event: string, data: unknown): Uint8Array {
  return encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export async function GET(request: NextRequest) {
  const rootParam = request.nextUrl.searchParams.get("root");
  const rootPath = rootParam?.trim();

  const stream = new ReadableStream({
    async start(controller) {
      if (!rootPath) {
        controller.enqueue(
          writeEvent("error", { message: "root query parameter is required" })
        );
        controller.close();
        return;
      }

      controller.enqueue(writeEvent("start", { rootPath }));

      try {
        const result = await scanNodeModulesWithProgress(rootPath, {
          onStatus: async (payload: ScanStatusPayload) => {
            controller.enqueue(writeEvent("status", payload));
          },
          onFolder: async (payload: ScanProgressPayload) => {
            controller.enqueue(writeEvent("progress", payload));
          },
        });

        controller.enqueue(writeEvent("complete", result));
        controller.close();
      } catch (caught) {
        const isNodeModulesError = caught instanceof NodeModulesError;
        if (!isNodeModulesError) {
          console.error("Scan stream failure", caught);
        }

        controller.enqueue(
          writeEvent("error", {
            message: isNodeModulesError
              ? (caught as NodeModulesError).message
              : "Failed to scan for node_modules",
          })
        );
        controller.close();
      }
    },
  });

  return new NextResponse(stream, {
    headers: {
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "Content-Type": "text/event-stream",
      "Transfer-Encoding": "chunked",
    },
  });
}
