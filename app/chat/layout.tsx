import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PakHelper AI Chat — Premium AI Assistant for Pakistan",
  description:
    "Chat with PakHelper AI — your premium Pakistani AI assistant for CNIC, jobs, FBR tax, CV building, university admissions, passport applications, and more. Real-time answers with markdown, code highlighting, and voice input.",
  openGraph: {
    title: "PakHelper AI Chat — Premium AI Assistant",
    description:
      "AI-powered assistant for Pakistan. Jobs, forms, CV, admissions — all in one place.",
  },
};

export default function ChatLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
