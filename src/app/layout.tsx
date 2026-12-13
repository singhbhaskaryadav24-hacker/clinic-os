import type { Metadata, Viewport } from "next";
import { TactileRippleProvider } from "@/components/TactileRippleProvider";
import { CLINIC_CONFIG } from "@/lib/constants";
import "./globals.css";

export const metadata: Metadata = {
  title: `${CLINIC_CONFIG.doctorName} | ${CLINIC_CONFIG.clinicName} — Clinic OS`,
  description: `${CLINIC_CONFIG.doctorName} (${CLINIC_CONFIG.clinicName}) — घर बैठे क्लिनिक की लाइव स्थिति देखें और अपना टोकन बुक करें।`,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#F6F3EB",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="hi" className="h-full antialiased">
      <body className="wellness-mesh-bg min-h-full text-[#0F172A] flex flex-col selection:bg-emerald-200 selection:text-slate-900">
        {/* Ambient Organic Mesh Orbs (non-interactive) */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
        >
          <div className="mesh-orb-teal absolute -top-28 -left-24 h-80 w-80 rounded-full bg-teal-600/12 blur-3xl" />
          <div className="mesh-orb-sage absolute top-1/3 -right-28 h-96 w-96 rounded-full bg-emerald-400/14 blur-3xl" />
          <div className="mesh-orb-teal absolute -bottom-28 left-1/4 h-80 w-80 rounded-full bg-amber-200/20 blur-3xl" />
        </div>

        <TactileRippleProvider />
        {children}
      </body>
    </html>
  );
}
