import { ScanClient } from "@/components/node-modules/scan-client";

export default function HomePage() {
  const defaultRoot = process.cwd();

  return <ScanClient defaultRoot={defaultRoot} />;
}
