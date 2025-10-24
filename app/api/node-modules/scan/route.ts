import { NextResponse } from "next/server";
import { NodeModulesError, scanNodeModules } from "@/lib/node-modules";
import type { ScanRequest } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as Partial<ScanRequest> | null;
    const rootPath = payload?.rootPath
      ? payload.rootPath.trim()
      : process.cwd();

    if (!rootPath) {
      throw new NodeModulesError("Root path is required");
    }

    const folders = await scanNodeModules(rootPath);

    return NextResponse.json({
      rootPath,
      folders,
    });
  } catch (error) {
    if (error instanceof NodeModulesError) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { message: "Invalid request body" },
        { status: 400 }
      );
    }

    console.error("Scan failure", error);
    return NextResponse.json(
      { message: "Failed to scan for node_modules" },
      { status: 500 }
    );
  }
}
