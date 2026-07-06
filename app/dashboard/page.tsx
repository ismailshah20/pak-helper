import type { Metadata } from "next";
import Dashboard from "@/components/Dashboard";

export const metadata: Metadata = {
  title: "Dashboard — PakHelper AI",
  description: "Apna personal dashboard — stats, activity, aur quick actions ek jagah",
};

export default function DashboardPage() {
  return <Dashboard />;
}
