"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  Building2,
  Camera,
  Clock,
  GraduationCap,
  Image as ImageIcon,
  KeyRound,
  MapPin,
  Phone,
  RotateCcw,
  Save,
  Shield,
  Stethoscope,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  CLINIC_PHOTO_PRESET,
  compressImageFile,
  DOCTOR_PHOTO_PRESET,
  isValidPhotoInput,
} from "@/lib/image-utils";
import { formatTokenNumber } from "@/lib/time";
import { ClinicProfileInput, ClinicRecord } from "@/lib/types";

interface AdminSettingsModalProps {
  open: boolean;
  clinic: ClinicRecord;
  busy: boolean;
  onClose: () => void;
  onSaveProfile: (profile: ClinicProfileInput) => Promise<void>;
  onResetDay: () => Promise<void>;
  onSavePin: (newPin: string) => Promise<void>;
}

export function AdminSettingsModal({
  open,
  clinic,
  busy,
  onClose,
  onSaveProfile,
  onResetDay,
  onSavePin,
}: AdminSettingsModalProps) {
  const [tab, setTab] = useState<"profile" | "branding" | "security">("profile");

  const [clinicName, setClinicName] = useState(clinic.clinicName);
  const [doctorName, setDoctorName] = useState(clinic.doctorName);
  const [doctorDegree, setDoctorDegree] = useState(clinic.doctorDegree);
  const [emergencyPhone, setEmergencyPhone] = useState(clinic.emergencyPhone);
  const [clinicAddress, setClinicAddress] = useState(clinic.clinicAddress);
  const [mapsUrl, setMapsUrl] = useState(clinic.mapsUrl);
  const [clinicTimings, setClinicTimings] = useState(clinic.clinicTimings);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [doctorPhotoUrl, setDoctorPhotoUrl] = useState(clinic.doctorPhotoUrl);
  const [clinicPhotoUrl, setClinicPhotoUrl] = useState(clinic.clinicPhotoUrl);
  const [uploadingTarget, setUploadingTarget] = useState<"doctor" | "clinic" | null>(
    null
  );
  const [brandingError, setBrandingError] = useState<string | null>(null);
  const doctorFileRef = useRef<HTMLInputElement | null>(null);
  const clinicFileRef = useRef<HTMLInputElement | null>(null);

  const [confirmReset, setConfirmReset] = useState(false);
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);

  if (!open) return null;

  const buildCleanedProfile = (): ClinicProfileInput => ({
    clinicName: clinicName.trim() || clinic.clinicName,
    doctorName: doctorName.trim() || clinic.doctorName,
    doctorDegree: doctorDegree.trim(),
    emergencyPhone: emergencyPhone.trim(),
    clinicAddress: clinicAddress.trim(),
    mapsUrl: mapsUrl.trim(),
    clinicTimings: clinicTimings.trim(),
    doctorPhotoUrl: doctorPhotoUrl.trim(),
    clinicPhotoUrl: clinicPhotoUrl.trim(),
  });

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);

    if (clinicName.trim().length < 2) {
      setProfileError("कृपया क्लिनिक का नाम दर्ज करें।");
      return;
    }
    if (doctorName.trim().length < 2) {
      setProfileError("कृपया डॉक्टर का नाम दर्ज करें।");
      return;
    }
    const cleanPhone = emergencyPhone.trim();
    if (cleanPhone && cleanPhone.replace(/\D/g, "").length < 10) {
      setProfileError("कृपया कम से कम 10 अंकों का सही मोबाइल नंबर दर्ज करें।");
      return;
    }
    const cleanMaps = mapsUrl.trim();
    if (cleanMaps && !/^https?:\/\//i.test(cleanMaps)) {
      setProfileError("Google Maps लिंक https:// से शुरू होना चाहिए।");
      return;
    }

    await onSaveProfile(buildCleanedProfile());
    onClose();
  };

  const handleImageSelect = async (
    target: "doctor" | "clinic",
    file: File | undefined
  ) => {
    if (!file) return;
    setBrandingError(null);
    setUploadingTarget(target);
    try {
      const preset =
        target === "doctor" ? DOCTOR_PHOTO_PRESET : CLINIC_PHOTO_PRESET;
      const compressed = await compressImageFile(file, preset);
      if (target === "doctor") {
        setDoctorPhotoUrl(compressed);
      } else {
        setClinicPhotoUrl(compressed);
      }
    } catch (err) {
      setBrandingError(
        (err as Error).message || "फोटो प्रोसेस करने में समस्या आई।"
      );
    } finally {
      setUploadingTarget(null);
    }
  };

  const handleBrandingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBrandingError(null);

    if (!isValidPhotoInput(doctorPhotoUrl)) {
      setBrandingError("डॉक्टर की फोटो का URL https:// से शुरू होना चाहिए।");
      return;
    }
    if (!isValidPhotoInput(clinicPhotoUrl)) {
      setBrandingError("क्लिनिक की फोटो का URL https:// से शुरू होना चाहिए।");
      return;
    }

    await onSaveProfile(buildCleanedProfile());
    onClose();
  };

  const handleReset = async () => {
    await onResetDay();
    setConfirmReset(false);
    onClose();
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    if (!/^\d{4}$/.test(newPin)) {
      setPinError("नया PIN ठीक 4 अंकों का होना चाहिए।");
      return;
    }
    if (newPin !== confirmPin) {
      setPinError("दोनों PIN मेल नहीं खाते।");
      return;
    }
    await onSavePin(newPin);
    setNewPin("");
    setConfirmPin("");
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="क्लिनिक सेटिंग्स"
    >
      <div className="glass-card-strong animate-modal-pop flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl">
        <div className="flex shrink-0 items-center justify-between border-b border-teal-900/10 px-5 py-3.5">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              क्लिनिक सेटिंग्स (Settings)
            </h2>
            <p className="text-[11px] font-medium text-slate-500">
              लाइव बदलाव तुरंत मरीज़ स्क्रीन पर दिखेंगे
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

        <div className="shrink-0 border-b border-teal-900/10 bg-white/50 px-4 py-2.5">
          <div className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-900/5 p-1">
            <button
              type="button"
              onClick={() => setTab("profile")}
              className={`tactile-surface inline-flex items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-extrabold transition sm:text-xs ${
                tab === "profile"
                  ? "bg-teal-800 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              <span>विवरण</span>
            </button>

            <button
              type="button"
              onClick={() => setTab("branding")}
              className={`tactile-surface inline-flex items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-extrabold transition sm:text-xs ${
                tab === "branding"
                  ? "bg-teal-800 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
              <span>फोटो व ब्रांडिंग</span>
            </button>

            <button
              type="button"
              onClick={() => setTab("security")}
              className={`tactile-surface inline-flex items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-extrabold transition sm:text-xs ${
                tab === "security"
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Shield className="h-3.5 w-3.5" />
              <span>रीसेट व PIN</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {tab === "profile" && (
            <form onSubmit={handleProfileSubmit} className="space-y-3">
              <div>
                <label
                  htmlFor="setting-clinic-name"
                  className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-700"
                >
                  <Building2 className="h-3.5 w-3.5 text-teal-700" />
                  <span>क्लिनिक का नाम (Clinic Name)</span>
                </label>
                <input
                  id="setting-clinic-name"
                  type="text"
                  value={clinicName}
                  onChange={(e) => setClinicName(e.target.value)}
                  maxLength={80}
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white/85 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label
                    htmlFor="setting-doctor-name"
                    className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-700"
                  >
                    <Stethoscope className="h-3.5 w-3.5 text-teal-700" />
                    <span>डॉक्टर का नाम</span>
                  </label>
                  <input
                    id="setting-doctor-name"
                    type="text"
                    value={doctorName}
                    onChange={(e) => setDoctorName(e.target.value)}
                    maxLength={80}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white/85 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="setting-doctor-degree"
                    className="mb-1 flex items-center gap-1 text-xs font-bold text-slate-700"
                  >
                    <GraduationCap className="h-3.5 w-3.5 text-teal-700" />
                    <span>डिग्री</span>
                  </label>
                  <input
                    id="setting-doctor-degree"
                    type="text"
                    value={doctorDegree}
                    onChange={(e) => setDoctorDegree(e.target.value)}
                    placeholder="B.H.M.S."
                    maxLength={40}
                    className="w-full rounded-xl border border-slate-200 bg-white/85 px-2.5 py-2 text-sm font-semibold text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="setting-emergency-phone"
                  className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-700"
                >
                  <Phone className="h-3.5 w-3.5 text-teal-700" />
                  <span>इमरजेंसी / पूछताछ नंबर (Emergency Call)</span>
                </label>
                <input
                  id="setting-emergency-phone"
                  type="tel"
                  inputMode="tel"
                  value={emergencyPhone}
                  onChange={(e) =>
                    setEmergencyPhone(
                      e.target.value.replace(/[^\d+\-\s]/g, "").slice(0, 16)
                    )
                  }
                  placeholder="जैसे: 9876543210"
                  className="w-full rounded-xl border border-slate-200 bg-white/85 px-3 py-2 font-mono text-sm font-semibold text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="setting-address"
                  className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-700"
                >
                  <MapPin className="h-3.5 w-3.5 text-teal-700" />
                  <span>क्लिनिक का पता (Address)</span>
                </label>
                <input
                  id="setting-address"
                  type="text"
                  value={clinicAddress}
                  onChange={(e) => setClinicAddress(e.target.value)}
                  maxLength={140}
                  className="w-full rounded-xl border border-slate-200 bg-white/85 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="setting-maps-url"
                  className="mb-1 block text-xs font-bold text-slate-700"
                >
                  Google Maps लिंक (Optional)
                </label>
                <input
                  id="setting-maps-url"
                  type="url"
                  value={mapsUrl}
                  onChange={(e) => setMapsUrl(e.target.value)}
                  placeholder="https://maps.google.com/..."
                  className="w-full rounded-xl border border-slate-200 bg-white/85 px-3 py-2 font-mono text-xs font-semibold text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="setting-timings"
                  className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-700"
                >
                  <Clock className="h-3.5 w-3.5 text-teal-700" />
                  <span>समय / ज़रूरी सूचना (Clinic Timings / Notice)</span>
                </label>
                <textarea
                  id="setting-timings"
                  rows={2}
                  value={clinicTimings}
                  onChange={(e) => setClinicTimings(e.target.value)}
                  maxLength={180}
                  className="w-full resize-none rounded-xl border border-slate-200 bg-white/85 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none"
                />
              </div>

              {profileError && (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
                  {profileError}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="tactile-surface inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-teal-800 to-emerald-700 py-3 text-xs font-extrabold text-white shadow-md hover:from-teal-900 hover:to-emerald-800 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                <span>{busy ? "सेव हो रहा है..." : "सेटिंग्स सेव करें"}</span>
              </button>
            </form>
          )}

          {tab === "branding" && (
            <form onSubmit={handleBrandingSubmit} className="space-y-4">
              <div className="rounded-2xl border border-teal-900/15 bg-white/75 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-extrabold text-slate-900">
                      डॉक्टर की फोटो (Doctor Profile Photo)
                    </h3>
                    <p className="text-[11px] font-medium text-slate-500">
                      ऑटो-कम्प्रेस्ड (~40KB से कम)
                    </p>
                  </div>
                  {doctorPhotoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={doctorPhotoUrl}
                      alt="Doctor preview"
                      className="h-12 w-12 shrink-0 rounded-full border-2 border-white object-cover shadow-sm ring-1 ring-teal-700/25"
                    />
                  ) : (
                    <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-teal-200 bg-teal-50 text-teal-700">
                      <Stethoscope className="h-5 w-5" />
                    </span>
                  )}
                </div>

                <input
                  ref={doctorFileRef}
                  type="file"
                  accept="image/*"
                  aria-label="Upload Doctor Photo"
                  className="hidden"
                  onChange={(e) => {
                    handleImageSelect("doctor", e.target.files?.[0]);
                    e.currentTarget.value = "";
                  }}
                />

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingTarget !== null || busy}
                    onClick={() => doctorFileRef.current?.click()}
                    className="tactile-surface inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-teal-300 bg-teal-50/90 px-3 py-2 text-xs font-extrabold text-teal-900 hover:bg-teal-100 disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>
                      {uploadingTarget === "doctor" ? "कम्प्रेस..." : "फोटो अपलोड"}
                    </span>
                  </button>
                  {doctorPhotoUrl && (
                    <button
                      type="button"
                      onClick={() => setDoctorPhotoUrl("")}
                      className="tactile-surface inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-extrabold text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>हटाएं</span>
                    </button>
                  )}
                </div>

                <input
                  type="url"
                  value={doctorPhotoUrl.startsWith("data:") ? "" : doctorPhotoUrl}
                  onChange={(e) => setDoctorPhotoUrl(e.target.value)}
                  placeholder="या इमेज URL पेस्ट करें (https://...)"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-mono text-[11px] font-medium text-slate-800 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="rounded-2xl border border-teal-900/15 bg-white/75 p-3.5 space-y-2.5">
                <div>
                  <h3 className="text-xs font-extrabold text-slate-900">
                    क्लिनिक या दवाइयों की फोटो (Clinic Banner)
                  </h3>
                  <p className="text-[11px] font-medium text-slate-500">
                    ऑटो-कम्प्रेस्ड (~50KB अधिकतम)
                  </p>
                </div>

                <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  {clinicPhotoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={clinicPhotoUrl}
                      alt="Clinic showcase preview"
                      className="h-24 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-20 items-center justify-center gap-2 text-xs font-semibold text-slate-400">
                      <ImageIcon className="h-4 w-4" />
                      <span>कोई क्लिनिक फोटो सेट नहीं है</span>
                    </div>
                  )}
                </div>

                <input
                  ref={clinicFileRef}
                  type="file"
                  accept="image/*"
                  aria-label="Upload Clinic Showcase Photo"
                  className="hidden"
                  onChange={(e) => {
                    handleImageSelect("clinic", e.target.files?.[0]);
                    e.currentTarget.value = "";
                  }}
                />

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingTarget !== null || busy}
                    onClick={() => clinicFileRef.current?.click()}
                    className="tactile-surface inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-teal-300 bg-teal-50/90 px-3 py-2 text-xs font-extrabold text-teal-900 hover:bg-teal-100 disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>
                      {uploadingTarget === "clinic" ? "कम्प्रेस..." : "फोटो अपलोड"}
                    </span>
                  </button>
                  {clinicPhotoUrl && (
                    <button
                      type="button"
                      onClick={() => setClinicPhotoUrl("")}
                      className="tactile-surface inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-extrabold text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>हटाएं</span>
                    </button>
                  )}
                </div>

                <input
                  type="url"
                  value={clinicPhotoUrl.startsWith("data:") ? "" : clinicPhotoUrl}
                  onChange={(e) => setClinicPhotoUrl(e.target.value)}
                  placeholder="या इमेज URL पेस्ट करें (https://...)"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-mono text-[11px] font-medium text-slate-800 focus:border-teal-700 focus:outline-none"
                />
              </div>

              {brandingError && (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
                  {brandingError}
                </p>
              )}

              <button
                type="submit"
                disabled={busy || uploadingTarget !== null}
                className="tactile-surface inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-teal-800 to-emerald-700 py-3 text-xs font-extrabold text-white shadow-md hover:from-teal-900 hover:to-emerald-800 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                <span>{busy ? "सेव हो रहा है..." : "ब्रांडिंग फोटो सेव करें"}</span>
              </button>
            </form>
          )}

          {tab === "security" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-rose-200/80 bg-rose-50/70 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-extrabold text-rose-950">
                      Reset Day / Clear Queue
                    </h3>
                    <p className="mt-0.5 text-[11px] font-medium text-rose-800">
                      अगला टोकन: {formatTokenNumber(clinic.nextTokenNumber)} → #01
                    </p>
                  </div>
                  <RotateCcw className="h-4 w-4 shrink-0 text-rose-700" />
                </div>

                {!confirmReset ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmReset(true)}
                    className="tactile-surface mt-3 w-full rounded-xl border border-rose-300 bg-white px-3 py-2.5 text-xs font-extrabold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                  >
                    नया दिन शुरू करें (Clear Queue)
                  </button>
                ) : (
                  <div className="mt-3 space-y-2 rounded-xl border border-rose-300 bg-white p-2.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-900">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                      <span>सभी मौजूदा टोकन हट जाएंगे!</span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleReset}
                        className="tactile-surface flex-1 rounded-lg bg-rose-600 py-2 text-xs font-extrabold text-white"
                      >
                        हाँ, रीसेट करें
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmReset(false)}
                        className="tactile-surface flex-1 rounded-lg border border-slate-300 bg-white py-2 text-xs font-bold text-slate-700"
                      >
                        रद्द करें
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <form
                onSubmit={handlePinSubmit}
                className="space-y-2.5 rounded-2xl border border-slate-200 bg-white/75 p-3.5"
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                  <KeyRound className="h-3.5 w-3.5 text-teal-700" />
                  <span>Doctor Admin PIN बदलें</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={newPin}
                    onChange={(e) =>
                      setNewPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                    }
                    placeholder="नया PIN"
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm font-bold tracking-widest"
                  />
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={confirmPin}
                    onChange={(e) =>
                      setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                    }
                    placeholder="दोबारा PIN"
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm font-bold tracking-widest"
                  />
                </div>

                {pinError && (
                  <p className="text-xs font-bold text-rose-700">{pinError}</p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="tactile-surface w-full rounded-xl bg-slate-900 py-2.5 text-xs font-extrabold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  PIN सेव करें
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
