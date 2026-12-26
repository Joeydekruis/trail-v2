import { createContext, use, type ReactNode } from "react";

const TrailIdeChatColumnContext = createContext(false);

export function TrailIdeChatColumnProvider({ children }: { readonly children: ReactNode }) {
  return <TrailIdeChatColumnContext value={true}>{children}</TrailIdeChatColumnContext>;
}

export function useTrailIdeChatColumn(): boolean {
  return use(TrailIdeChatColumnContext);
}
