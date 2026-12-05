import type { Metadata } from "next";
import { Stethoscope } from "lucide-react";
import ServiceHealthPanel from "@/components/admin/ServiceHealthPanel";
import { runServiceChecks } from "./actions";

export const metadata: Metadata = { title: "Service Health | CineHub Admin" };

export default function ServiceHealthPage() {
  return (
    <div className="container mx-auto space-y-6 px-4 py-6">
      <header className="flex items-start gap-3">
        <div className="shrink-0 rounded-xl bg-primary/10 p-3 text-primary"><Stethoscope className="size-6 sm:size-7" aria-hidden="true" /></div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Service Health</h1>
          <p className="mt-1 text-sm leading-relaxed text-slate-400">Diagnose Firebase, catalog services, email and public routes. Review the results and export a report.</p>
        </div>
      </header>
      <ServiceHealthPanel runChecks={runServiceChecks} />
    </div>
  );
}
