import type { ReactNode } from "react";

/** The pages render their own route-aware left navigation; avoid a second global header. */
export default function SiteShell({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
