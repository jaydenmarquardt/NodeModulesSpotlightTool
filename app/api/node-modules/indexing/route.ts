import { NextResponse } from "next/server";
import {
  NodeModulesError,
  disableSpotlight,
  enableSpotlight,
  inspectNodeModulesFolder,
} from "@/lib/node-modules";
import type { ToggleIndexingRequest } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const payload =
      (await request.json()) as Partial<ToggleIndexingRequest> | null;
    const folderPath = payload?.folderPath?.trim();
    const action = payload?.action;

    if (!folderPath || (action !== "disable" && action !== "enable")) {
      throw new NodeModulesError(
        "Provide folderPath and action (disable|enable)"
      );
    }

    if (action === "disable") {
      await disableSpotlight(folderPath);
    } else {
      await enableSpotlight(folderPath);
    }

    const folder = await inspectNodeModulesFolder(folderPath);

    return NextResponse.json({
      folder,
    });
  } catch (error: unknown) {
    if (error instanceof NodeModulesError) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { message: "Invalid request body" },
        { status: 400 }
      );
    }

    console.error("Indexing toggle failure", error);
    return NextResponse.json(
      { message: "Failed to change Spotlight indexing state" },
      { status: 500 }
    );
  }
}
