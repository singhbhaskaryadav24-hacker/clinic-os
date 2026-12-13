"use client";

import { useState } from "react";
import { Clock, PhoneCall, Stethoscope } from "lucide-react";
import { ClinicRecord } from "@/lib/types";

interface ClinicHeaderProps {
  clinic: ClinicRecord;
  synced: boolean;
}

export function ClinicHeader({ clinic, synced }: ClinicHeaderProps) {
  const {
    isOpenStatus,
    statusNote,
    clinicName,
    doctorName,
    doctorDegree,
    emergencyPhone,
    doctorPhotoUrl,
    clinicPhotoUrl,
  } = clinic;

  const [failedDoctorUrl, setFailedDoctorUrl] = useState<string>("");
  const [failedClinicUrl, setFailedClinicUrl] = useState<string>("");

  const cleanTel = emergencyPhone.replace(/[^\d+]/g, "");
  const showDoctorPhoto =
    Boolean(doctorPhotoUrl) && doctorPhotoUrl !== failedDoctorUrl;
  const showClinicPhoto =
    Boolean(clinicPhotoUrl) && clinicPhotoUrl !== failedClinicUrl;

  return (
    <header className="glass-header sticky top-0 z-30 overflow-hidden">
      {/* Softly Blended Clinic / Medicine Banner Backdrop */}
      {showClinicPhoto && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={clinicPhotoUrl}
            alt=""
            onError={() => setFailedClinicUrl(clinicPhotoUrl)}
            className="h-full w-full scale-105 object-cover opacity-35 saturate-110"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#F7F5EE]/92 via-white/86 to-emerald-50/88 backdrop-blur-[2px]" />
        </div>
      )}

      <div className="relative mx-auto flex max-w-xl flex-col gap-2 px-4 py-3">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-3">
            {/* Circular Glass-Bordered Doctor Avatar */}
            <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full border-2 border-white/95 bg-gradient-to-br from-teal-800 to-emerald-700 shadow-md ring-2 ring-teal-700/20">
              {showDoctorPhoto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={doctorPhotoUrl}
                  alt={doctorName}
                  onError={() => setFailedDoctorUrl(doctorPhotoUrl)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-emerald-100">
                  <Stethoscope className="h-5 w-5" />
                </div>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex items-baseline gap-1.5">
                <h1 className="truncate text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
                  {doctorName}
                </h1>
                {doctorDegree && (
                  <span className="hidden shrink-0 text-[11px] font-bold text-teal-800 sm:inline">
                    ({doctorDegree})
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <p className="truncate text-[11px] font-bold text-teal-900/85">
                  {clinicName}
                </p>
                <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-bold text-slate-500">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      synced ? "bg-emerald-500" : "bg-amber-400 animate-pulse"
                    }`}
                  />
                  {synced ? "Live" : "Sync"}
                </span>
              </div>
            </div>
          </div>

          {cleanTel && (
            <a
              href={`tel:${cleanTel}`}
              title={`Emergency Call: ${emergencyPhone}`}
              className="tactile-surface inline-flex shrink-0 items-center gap-1.5 rounded-full border border-rose-300/80 bg-gradient-to-r from-rose-600 to-rose-700 px-3 py-1.5 text-xs font-extrabold text-white shadow-sm hover:from-rose-700 hover:to-rose-800"
            >
              <PhoneCall className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Emergency Call</span>
              <span className="sm:hidden">Call</span>
            </a>
          )}
        </div>

        {/* 3-State Live Status Badge */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {isOpenStatus === "open" ? (
            <span className="animate-open-glow inline-flex items-center gap-1.5 rounded-full border border-emerald-300/90 bg-emerald-50/95 px-3 py-1 text-xs font-extrabold text-emerald-900 shadow-2xs">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-600" />
              क्लिनिक खुला है (Open)
            </span>
          ) : isOpenStatus === "delayed" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/90 bg-amber-50/95 px-3 py-1 text-xs font-extrabold text-amber-900 shadow-2xs">
              <Clock className="h-3.5 w-3.5 text-amber-700" />
              देरी से खुलेगा (Delayed)
            </span>
          ) : (
            <span className="animate-closed-glow inline-flex items-center gap-1.5 rounded-full border border-rose-300/90 bg-rose-50/95 px-3 py-1 text-xs font-extrabold text-rose-900 shadow-2xs">
              <span className="h-2 w-2 rounded-full bg-rose-600" />
              क्लिनिक बंद है (Closed)
            </span>
          )}

          {cleanTel && (
            <span className="rounded-full bg-white/75 px-2 py-0.5 font-mono text-[11px] font-bold text-teal-950 backdrop-blur-xs">
              {emergencyPhone}
            </span>
          )}
        </div>

        {/* Delayed / Custom Doctor Notice */}
        {isOpenStatus === "delayed" && statusNote && (
          <div className="animate-soft-enter rounded-xl border border-amber-300/90 bg-amber-50/90 px-3 py-1.5 text-xs font-extrabold text-amber-950">
            {statusNote}
          </div>
        )}
      </div>
    </header>
  );
}
