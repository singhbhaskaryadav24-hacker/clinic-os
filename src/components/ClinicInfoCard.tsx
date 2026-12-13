"use client";

import { Clock, ExternalLink, MapPin } from "lucide-react";
import { ClinicRecord } from "@/lib/types";

interface ClinicInfoCardProps {
  clinic: ClinicRecord;
}

export function ClinicInfoCard({ clinic }: ClinicInfoCardProps) {
  const { clinicAddress, mapsUrl, clinicTimings } = clinic;
  const hasAnyInfo = Boolean(clinicTimings || clinicAddress || mapsUrl);

  if (!hasAnyInfo) return null;

  return (
    <section
      aria-label="क्लिनिक जानकारी"
      className="glass-card animate-soft-enter rounded-2xl px-3.5 py-2.5 text-xs"
    >
      <div className="flex flex-col gap-1.5">
        {clinicTimings && (
          <div className="flex items-start gap-2 text-slate-700">
            <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700" />
            <p className="font-semibold leading-snug">{clinicTimings}</p>
          </div>
        )}

        {(clinicAddress || mapsUrl) && (
          <div className="flex items-center justify-between gap-2 text-slate-700">
            <div className="flex min-w-0 items-start gap-2">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700" />
              <p className="truncate font-semibold">
                {clinicAddress || "क्लिनिक लोकेशन"}
              </p>
            </div>

            {mapsUrl && (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="tactile-surface inline-flex shrink-0 items-center gap-1 rounded-full border border-teal-200 bg-teal-50/90 px-2.5 py-1 text-[11px] font-extrabold text-teal-900 hover:bg-teal-100"
              >
                <span>Map</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
