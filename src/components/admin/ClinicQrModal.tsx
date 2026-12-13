"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Check, Copy, Download, Printer, X } from "lucide-react";
import QRCode from "qrcode";
import { QR_SCAN_HEADING_TEXT } from "@/lib/constants";

interface ClinicQrModalProps {
  open: boolean;
  slug: string;
  clinicName: string;
  doctorName: string;
  onClose: () => void;
}

const FALLBACK_URL = "https://clinic-os.app";

function subscribeNoop() {
  return () => {};
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function ClinicQrModal({
  open,
  slug,
  clinicName,
  doctorName,
  onClose,
}: ClinicQrModalProps) {
  const targetPath = slug === "dr-kanaujia" ? "/" : `/${slug}`;
  const publicUrl = useSyncExternalStore(
    subscribeNoop,
    () => `${window.location.origin}${targetPath}`,
    () => `${FALLBACK_URL}${targetPath}`
  );

  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    QRCode.toDataURL(publicUrl, {
      width: 960,
      margin: 2,
      errorCorrectionLevel: "H",
      color: {
        dark: "#0F3D38",
        light: "#FFFFFF",
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [open, publicUrl]);

  if (!open) return null;

  const handleDownloadPoster = async () => {
    if (!qrDataUrl || downloading) return;
    setDownloading(true);
    try {
      if (typeof document !== "undefined" && "fonts" in document) {
        await document.fonts.ready;
      }

      const canvas = document.createElement("canvas");
      const width = 1200;
      const height = 1520;
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.fillStyle = "#F6F3EB";
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = "#FFFFFF";
      drawRoundedRect(ctx, 56, 56, width - 112, height - 112, 44);
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = "#115E59";
      ctx.stroke();

      ctx.fillStyle = "#0F3D38";
      drawRoundedRect(ctx, 96, 96, width - 192, 210, 28);
      ctx.fill();

      ctx.fillStyle = "#6EE7B7";
      ctx.font =
        '800 58px "Plus Jakarta Sans", "Noto Sans Devanagari", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(doctorName, width / 2, 188);

      ctx.fillStyle = "#E2E8F0";
      ctx.font =
        '700 32px "Plus Jakarta Sans", "Noto Sans Devanagari", system-ui, sans-serif';
      ctx.fillText(clinicName, width / 2, 255);

      ctx.fillStyle = "#0F172A";
      ctx.font =
        '800 38px "Noto Sans Devanagari", "Plus Jakarta Sans", system-ui, sans-serif';
      const lines = wrapCanvasText(ctx, QR_SCAN_HEADING_TEXT, width - 220);
      let lineY = 390;
      for (const line of lines) {
        ctx.fillText(line, width / 2, lineY);
        lineY += 54;
      }

      const qrBoxSize = 700;
      const qrBoxX = (width - qrBoxSize) / 2;
      const qrBoxY = 530;
      ctx.fillStyle = "#FFFFFF";
      drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 32);
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#CBD5E1";
      ctx.stroke();

      const qrImg = new Image();
      qrImg.src = qrDataUrl;
      await new Promise<void>((resolve, reject) => {
        qrImg.onload = () => resolve();
        qrImg.onerror = () => reject(new Error("QR image load failed"));
      });
      const pad = 40;
      ctx.drawImage(
        qrImg,
        qrBoxX + pad,
        qrBoxY + pad,
        qrBoxSize - pad * 2,
        qrBoxSize - pad * 2
      );

      ctx.fillStyle = "#475569";
      ctx.font = '600 26px "JetBrains Mono", monospace';
      ctx.fillText(publicUrl.replace(/\/$/, ""), width / 2, 1345);

      const pngUrl = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = pngUrl;
      link.download = `${slug}-token-qr.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="क्लिनिक QR कोड"
    >
      <div className="glass-card-strong animate-modal-pop w-full max-w-md rounded-3xl p-5">
        <div className="no-print flex items-center justify-between border-b border-teal-900/10 pb-3">
          <div className="min-w-0">
            <h2 className="truncate text-base font-extrabold text-slate-900">
              {doctorName} — QR कोड
            </h2>
            <p className="truncate text-xs font-medium text-teal-800">
              {clinicName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="बंद करें"
            className="tactile-surface rounded-xl p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex flex-col items-center rounded-2xl border-2 border-teal-900/20 bg-white/85 p-5 text-center shadow-inner">
          <p className="text-sm font-extrabold leading-relaxed text-slate-900 sm:text-base">
            {QR_SCAN_HEADING_TEXT}
          </p>

          <div className="mt-4 rounded-2xl border border-teal-100 bg-white p-3 shadow-sm">
            {qrDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrDataUrl}
                alt={`${doctorName} Clinic QR Code`}
                className="h-52 w-52 sm:h-56 sm:w-56"
              />
            ) : (
              <div className="flex h-52 w-52 items-center justify-center text-xs font-bold text-slate-400">
                QR तैयार हो रहा है...
              </div>
            )}
          </div>

          <p className="mt-3 break-all font-mono text-[11px] font-semibold text-slate-500">
            {publicUrl.replace(/\/$/, "")}
          </p>
        </div>

        <div className="no-print mt-4 grid grid-cols-3 gap-2">
          <button
            type="button"
            disabled={!qrDataUrl || downloading}
            onClick={handleDownloadPoster}
            className="tactile-surface inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-800 to-emerald-700 px-3 py-2.5 text-xs font-extrabold text-white shadow-sm hover:from-teal-900 hover:to-emerald-800 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{downloading ? "सेव..." : "डाउनलोड"}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="tactile-surface inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3 py-2.5 text-xs font-extrabold text-slate-800 hover:bg-white"
          >
            <Printer className="h-3.5 w-3.5 text-teal-700" />
            <span>प्रिंट करें</span>
          </button>

          <button
            type="button"
            onClick={handleCopyUrl}
            className="tactile-surface inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3 py-2.5 text-xs font-extrabold text-slate-800 hover:bg-white"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-700" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-teal-700" />
            )}
            <span>{copied ? "कॉपी हुआ" : "लिंक कॉपी"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
