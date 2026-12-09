import { TopNav } from "@/components/layout/TopNav";
import { DashboardClient } from "@/components/dashboard/DashboardClient";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col">
      <TopNav />
      <DashboardClient />
    </div>
  );
}
