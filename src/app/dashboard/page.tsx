import AppSidebar from "@/components/app-sidebar";
import DashboardOverview from "./dashboard-overview";

export const metadata = { title: "Tableau de bord" };

export default function Dashboard() {
  return (
    <div className="relative left-1/2 w-screen -translate-x-1/2 bg-[#f5f7fb] text-[#202c43]">
      <div className="flex min-h-screen">
        <AppSidebar />
        <DashboardOverview />
      </div>
    </div>
  );
}
