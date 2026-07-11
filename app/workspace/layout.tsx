import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "AI Workspace — PakHelper AI Premium",
  description: "Watch the AI browse the internet, think, reason, and complete tasks in real time.",
};

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
