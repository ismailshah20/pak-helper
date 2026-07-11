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
    <div className="rounded-xl border border-[rgba(255,255,255,0.08)] bg-card/40 backdrop-blur-xl p-5 shadow-premium hover:shadow-premium-lg transition-all duration-300 flex flex-col justify-between h-full group hover:border-primary/30 hover:-translate-y-0.5">
      <div className="space-y-3">
        <div className="flex justify-between items-start gap-2">
          <h4 className="font-bold text-base text-white group-hover:text-primary transition-colors">
            {job.title}
          </h4>
          {job.postedAt && (
            <span className="text-[10px] font-semibold uppercase tracking-wider bg-surface px-2 py-0.5 rounded text-[#94A3B8] shrink-0">
              {job.postedAt}
            </span>
          )}
        </div>

        <div className="space-y-1.5 text-xs text-[#94A3B8]">
          <div className="flex items-center gap-1.5">
            <Building className="h-3.5 w-3.5 text-primary" />
            <span className="font-semibold text-[#CBD5E1]">{job.company}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[#64748B]" />
            <span>{job.location}</span>
          </div>
          {job.salary && (
            <div className="flex items-center gap-1.5">
              <DollarSign className="h-3.5 w-3.5 text-success" />
              <span className="text-success font-semibold">{job.salary}</span>
            </div>
          )}
        </div>

        <p className="text-caption text-[#94A3B8] line-clamp-3 leading-relaxed">
          {job.description}
        </p>
      </div>

      <div className="mt-4 pt-3 border-t border-[rgba(255,255,255,0.06)] flex items-center justify-end">
        <button
          type="button"
          onClick={handleApply}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-blue-300 px-4 py-2 rounded-xl bg-primary/10 hover:bg-primary/20 border border-primary/30 transition-all active:scale-95"
        >
          <Sparkles className="h-3 w-3" />
          <span>Apply Now</span>
        </button>
      </div>
    </div>
  );
}
