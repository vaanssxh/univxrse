import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Hero } from "@/components/home/Hero";
import { DashboardPreview } from "@/components/home/DashboardPreview";
import { ModuleCards } from "@/components/home/ModuleCards";
import { Contributions } from "@/components/home/Contributions";

export default function Home() {
  return (
    <div className="flex flex-col flex-1 min-h-screen bg-[--color-background]">
      <Header />
      <main className="flex-1">
        <Hero />
        <DashboardPreview />
        <ModuleCards />
        <Contributions />
      </main>
      <Footer />
    </div>
  );
}