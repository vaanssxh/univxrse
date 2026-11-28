import { Hero } from "@/components/home/Hero";
import { DashboardPreview } from "@/components/home/DashboardPreview";
import { ModuleCards } from "@/components/home/ModuleCards";
import { Contributions } from "@/components/home/Contributions";

export default function Home() {
  return (
    <main className="flex-1">
      <Hero />
      <DashboardPreview />
      <ModuleCards />
      <Contributions />
    </main>
  );
}