import { NextResponse } from "next/server";
import {
  NodeModulesError,
  deleteNodeModulesFolder,
  inspectNodeModulesFolder,
} from "@/lib/node-modules";
import type { DeleteFolderRequest } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const payload =
      (await request.json()) as Partial<DeleteFolderRequest> | null;
    const folderPath = payload?.folderPath?.trim();

    if (!folderPath) {
      throw new NodeModulesError("folderPath is required");
    }

    await deleteNodeModulesFolder(folderPath);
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

    console.error("Delete failure", error);
    return NextResponse.json(
      { message: "Failed to delete node_modules folder" },
      { status: 500 }
    );
  }
}
