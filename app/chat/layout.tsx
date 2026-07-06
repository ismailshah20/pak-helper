import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PakHelper AI Chat",
  description: "Chat with PakHelper AI — your Pakistani assistant for CNIC, jobs, FBR, CV, and more.",
};

// This layout intentionally omits the global Header and Footer
// so the chat page is full-screen WhatsApp-style
export default function ChatLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
