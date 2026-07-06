"use client";

import { useRouter } from "next/navigation";
import { Job } from "@/types";
import { MapPin, Building, DollarSign, Sparkles } from "lucide-react";

interface JobCardProps {
  job: Job;
}

export default function JobCard({ job }: JobCardProps) {
  const router = useRouter();

  const handleApply = () => {
    // Store full job data in sessionStorage so the apply page can show requirements
    if (typeof window !== "undefined") {
      sessionStorage.setItem("pakhelper_selected_job", JSON.stringify(job));
    }
    const params = new URLSearchParams({
      title: job.title,
      company: job.company,
      location: job.location || "",
      salary: job.salary || "",
      url: job.url || "",
    });
    router.push(`/jobs/apply?${params.toString()}`);
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-navy-800 bg-white dark:bg-navy/20 p-5 shadow-md hover:shadow-lg transition-all duration-300 flex flex-col justify-between h-full group hover:border-teal/50">
      <div className="space-y-3">
        <div className="flex justify-between items-start gap-2">
          <h4 className="font-bold text-base text-slate-900 dark:text-white group-hover:text-teal transition-colors">
            {job.title}
          </h4>
          {job.postedAt && (
            <span className="text-[10px] font-semibold uppercase tracking-wider bg-slate-100 dark:bg-navy/80 px-2 py-0.5 rounded text-slate-500 dark:text-slate-400 shrink-0">
              {job.postedAt}
            </span>
          )}
        </div>

        <div className="space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-1.5">
            <Building className="h-3.5 w-3.5 text-teal" />
            <span className="font-semibold text-slate-700 dark:text-slate-300">{job.company}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-slate-400" />
            <span>{job.location}</span>
          </div>
          {job.salary && (
            <div className="flex items-center gap-1.5">
              <DollarSign className="h-3.5 w-3.5 text-emerald-500" />
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{job.salary}</span>
            </div>
          )}
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
          {job.description}
        </p>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-navy-800 flex items-center justify-end">
        <button
          type="button"
          onClick={handleApply}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal hover:text-teal-300 px-4 py-2 rounded-lg bg-teal-500/10 hover:bg-teal-500/20 border border-teal-500/30 transition-all active:scale-95"
        >
          <Sparkles className="h-3 w-3" />
          <span>Apply Now</span>
        </button>
      </div>
    </div>
  );
}
