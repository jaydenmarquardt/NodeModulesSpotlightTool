import { NextResponse } from "next/server";
import { NodeModulesError, openNodeModulesFolder } from "@/lib/node-modules";
import type { OpenFolderRequest } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as Partial<OpenFolderRequest> | null;
    const folderPath = payload?.folderPath?.trim();

    if (!folderPath) {
      throw new NodeModulesError("folderPath is required");
    }

    await openNodeModulesFolder(folderPath);

    return NextResponse.json({ folderPath });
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

    console.error("Open folder failure", error);
    return NextResponse.json(
      { message: "Failed to open folder" },
      { status: 500 }
    );
  }
}
