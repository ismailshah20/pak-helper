import type { Metadata } from "next";
import DashboardComponent from "@/components/Dashboard";

export const metadata: Metadata = {
  title: "Dashboard — PakHelper AI",
  description: "Your personal dashboard — stats, activity, and quick actions in one place",
};

export default function DashboardPage() {
  return <DashboardComponent />;
}
