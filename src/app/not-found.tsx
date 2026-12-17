import Link from "next/link";
import { AlertCircle, ArrowLeft, ShieldCheck, Stethoscope } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-8 text-center">
      <div className="glass-card-strong animate-modal-pop w-full max-w-md rounded-3xl p-6">
        <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-200">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h1 className="mt-3 text-lg font-extrabold text-slate-900">
          यह पेज उपलब्ध नहीं है
        </h1>
        <p className="mt-1 text-xs font-medium text-slate-600">
          कृपया नीचे दिए गए सही क्लिनिक पोर्टल लिंक से आगे बढ़ें:
        </p>

        <div className="mt-5 grid gap-2">
          <Link
            href="/"
            className="tactile-surface inline-flex items-center justify-center gap-2 rounded-2xl bg-teal-800 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-teal-900"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>मुख्य क्लिनिक पेज (Patient Portal)</span>
          </Link>

          <Link
            href="/admin"
            className="tactile-surface inline-flex items-center justify-center gap-2 rounded-2xl border border-teal-200 bg-teal-50/80 px-4 py-2.5 text-xs font-extrabold text-teal-900 hover:bg-teal-100"
          >
            <Stethoscope className="h-4 w-4 text-teal-700" />
            <span>डॉक्टर एडमिन (/admin)</span>
          </Link>

          <Link
            href="/super-admin"
            className="tactile-surface inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white/90 px-4 py-2.5 text-xs font-extrabold text-slate-800 hover:bg-white"
          >
            <ShieldCheck className="h-4 w-4 text-emerald-700" />
            <span>सुपर एडमिन कंट्रोल (/super-admin)</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
