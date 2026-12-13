import { FOOTER_DISCLAIMER_TEXT } from "@/lib/constants";

export function ClinicFooter() {
  return (
    <footer className="border-t border-teal-900/10 bg-white/65 px-4 py-2.5 text-center backdrop-blur-md">
      <p className="mx-auto max-w-xl text-xs font-bold leading-relaxed text-amber-900">
        {FOOTER_DISCLAIMER_TEXT}
      </p>
    </footer>
  );
}
