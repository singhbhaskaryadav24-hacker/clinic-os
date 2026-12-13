"use client";

import { useEffect, useState } from "react";
import { Delete, Lock, ShieldCheck, Stethoscope } from "lucide-react";

interface PinLockScreenProps {
  title: string;
  subtitle: string;
  badgeLabel?: string;
  hintText?: string;
  photoUrl?: string;
  expectedPin: string;
  synced: boolean;
  variant?: "doctor" | "super-admin";
  onUnlock: () => void;
}

export function PinLockScreen({
  title,
  subtitle,
  badgeLabel = "4-अंकों का PIN दर्ज करें",
  hintText = "डिफ़ॉल्ट PIN: 1234",
  photoUrl = "",
  expectedPin,
  synced,
  variant = "doctor",
  onUnlock,
}: PinLockScreenProps) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);
  const [failedPhoto, setFailedPhoto] = useState("");

  const showPhoto = Boolean(photoUrl) && photoUrl !== failedPhoto;

  const attemptVerify = (candidate: string) => {
    if (candidate.length !== 4) return;
    if (candidate === expectedPin) {
      setError(false);
      onUnlock();
    } else {
      setError(true);
      window.setTimeout(() => {
        setPin("");
      }, 450);
    }
  };

  const handleDigit = (digit: string) => {
    if (!synced) return;
    setError(false);
    if (pin.length >= 4) return;
    const next = pin + digit;
    setPin(next);
    if (next.length === 4) {
      attemptVerify(next);
    }
  };

  const handleBackspace = () => {
    setError(false);
    setPin((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setError(false);
    setPin("");
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) {
        handleDigit(e.key);
      } else if (e.key === "Backspace") {
        handleBackspace();
      } else if (e.key === "Escape") {
        handleClear();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const keypadDigits = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-6">
      <div className="glass-card-strong animate-modal-pop w-full max-w-sm rounded-3xl p-6">
        <div className="flex flex-col items-center text-center">
          <div className="inline-flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-teal-800 to-emerald-700 text-emerald-100 shadow-md ring-2 ring-white">
            {showPhoto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photoUrl}
                alt={title}
                onError={() => setFailedPhoto(photoUrl)}
                className="h-full w-full object-cover"
              />
            ) : variant === "super-admin" ? (
              <ShieldCheck className="h-5 w-5" />
            ) : (
              <Stethoscope className="h-5 w-5" />
            )}
          </div>
          <h1 className="mt-3 text-lg font-extrabold text-slate-900">
            {title}
          </h1>
          <p className="text-xs font-semibold text-teal-800/80">{subtitle}</p>

          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-teal-200/80 bg-teal-50/70 px-3 py-1 text-xs font-bold text-teal-900">
            <Lock className="h-3.5 w-3.5 text-teal-700" />
            <span>{badgeLabel}</span>
          </div>
        </div>

        {/* PIN Dots */}
        <div className="mt-5 flex items-center justify-center gap-3">
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < pin.length;
            return (
              <div
                key={idx}
                className={`flex h-12 w-12 items-center justify-center rounded-2xl border-2 font-mono text-xl font-extrabold transition-all duration-150 ${
                  error
                    ? "border-rose-500 bg-rose-50 text-rose-700"
                    : filled
                      ? "border-teal-800 bg-teal-800 text-emerald-100 shadow-sm scale-105"
                      : "border-slate-200/90 bg-white/80 text-slate-400"
                }`}
              >
                {filled ? "•" : ""}
              </div>
            );
          })}
        </div>

        <p
          className={`mt-2.5 min-h-[1.25rem] text-center text-xs font-bold ${
            error ? "text-rose-600" : "text-slate-500"
          }`}
        >
          {!synced
            ? "डेटाबेस से जुड़ रहा है..."
            : error
              ? "गलत PIN! कृपया पुनः प्रयास करें।"
              : hintText}
        </p>

        {/* Numeric Keypad */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          {keypadDigits.map((d) => (
            <button
              key={d}
              type="button"
              disabled={!synced}
              onClick={() => handleDigit(d)}
              className="tactile-surface flex h-13 items-center justify-center rounded-2xl border border-white/90 bg-white/80 font-mono text-xl font-extrabold text-slate-900 shadow-xs hover:bg-emerald-50/80 disabled:opacity-50"
            >
              {d}
            </button>
          ))}

          <button
            type="button"
            disabled={!synced}
            onClick={handleClear}
            className="tactile-surface flex h-13 items-center justify-center rounded-2xl border border-white/90 bg-white/65 text-xs font-extrabold text-slate-600 hover:bg-white disabled:opacity-50"
          >
            साफ करें
          </button>

          <button
            type="button"
            disabled={!synced}
            onClick={() => handleDigit("0")}
            className="tactile-surface flex h-13 items-center justify-center rounded-2xl border border-white/90 bg-white/80 font-mono text-xl font-extrabold text-slate-900 shadow-xs hover:bg-emerald-50/80 disabled:opacity-50"
          >
            0
          </button>

          <button
            type="button"
            disabled={!synced}
            onClick={handleBackspace}
            aria-label="Backspace"
            className="tactile-surface flex h-13 items-center justify-center rounded-2xl border border-white/90 bg-white/65 text-slate-700 hover:bg-white disabled:opacity-50"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
