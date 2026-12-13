import { jsPDF } from "jspdf";
import { getDaysInMonth } from "@/lib/time";
import { ClinicRecord, ClinicStaff, StaffPayroll } from "@/lib/types";

export interface SalarySlipParams {
  clinic: ClinicRecord;
  staff: ClinicStaff;
  monthYear: string;
  presentDays: number;
  absentDays: number;
  netPayable: number;
  payrollRecord?: StaffPayroll | null;
}

/**
 * Generates and downloads a clean Salary Slip PDF entirely in the browser.
 * Zero server/Supabase storage is ever consumed.
 */
export function downloadSalarySlipPdf(params: SalarySlipParams): void {
  const {
    clinic,
    staff,
    monthYear,
    presentDays,
    absentDays,
    netPayable,
    payrollRecord,
  } = params;

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const totalMonthDays = getDaysInMonth(monthYear);
  const deduction = Math.max(0, Math.round(staff.monthlySalary - netPayable));
  const status = payrollRecord?.paymentStatus === "paid" ? "PAID" : "PENDING";
  const paidAmount =
    payrollRecord?.paymentStatus === "paid"
      ? payrollRecord.paidAmount
      : 0;

  // Header Banner (Deep Emerald Teal)
  doc.setFillColor(15, 63, 58);
  doc.rect(0, 0, 210, 38, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(clinic.clinicName || "Clinic OS", 18, 16);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(
    `${clinic.doctorName}${clinic.doctorDegree ? ` (${clinic.doctorDegree})` : ""}`,
    18,
    24
  );
  if (clinic.clinicAddress) {
    doc.text(clinic.clinicAddress.slice(0, 75), 18, 30);
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("SALARY SLIP", 192, 18, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Month: ${monthYear}`, 192, 26, { align: "right" });

  // Staff Details Card
  doc.setTextColor(15, 23, 42);
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(16, 48, 178, 38, 3, 3, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Employee Details", 22, 57);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Name: ${staff.name}`, 22, 65);
  doc.text(
    `Role: ${staff.role === "counter" ? "Counter / Reception" : "Clinic Assistant"}`,
    22,
    72
  );
  doc.text(`Mobile: ${staff.mobileNumber}`, 22, 79);

  doc.text(`UPI ID: ${staff.upiId || "Not set"}`, 115, 65);
  doc.text(`Status: ${status}`, 115, 72);
  if (payrollRecord?.upiRef) {
    doc.text(`Ref: ${payrollRecord.upiRef}`, 115, 79);
  }

  // Earnings & Attendance Table
  let y = 98;
  doc.setFillColor(241, 245, 249);
  doc.rect(16, y, 178, 10, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("Description", 22, y + 6.5);
  doc.text("Details / Amount (INR)", 188, y + 6.5, { align: "right" });

  const rows: Array<[string, string]> = [
    ["Calendar Days in Month", `${totalMonthDays} days`],
    ["Days Present", `${presentDays} days`],
    ["Days Absent", `${absentDays} days`],
    ["Base Monthly Salary", `Rs. ${Math.round(staff.monthlySalary).toLocaleString("en-IN")}`],
    ["Absence Deduction", `- Rs. ${deduction.toLocaleString("en-IN")}`],
  ];

  doc.setFont("helvetica", "normal");
  y += 10;
  for (const [label, value] of rows) {
    doc.setDrawColor(226, 232, 240);
    doc.line(16, y + 10, 194, y + 10);
    doc.text(label, 22, y + 6.5);
    doc.text(value, 188, y + 6.5, { align: "right" });
    y += 10;
  }

  // Net Payable Highlight Row
  y += 4;
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(16, 185, 129);
  doc.roundedRect(16, y, 178, 14, 2, 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(6, 78, 59);
  doc.text("Net Payable Salary", 22, y + 9);
  doc.text(`Rs. ${Math.round(netPayable).toLocaleString("en-IN")}`, 188, y + 9, {
    align: "right",
  });

  y += 22;
  doc.setTextColor(71, 85, 105);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(
    `Paid Amount: Rs. ${Math.round(paidAmount).toLocaleString("en-IN")} | Payment Status: ${status}`,
    18,
    y
  );
  if (payrollRecord?.paidAt) {
    doc.text(
      `Settled On: ${new Date(payrollRecord.paidAt).toLocaleDateString("en-IN")}`,
      18,
      y + 6
    );
  }

  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    "Generated on-the-fly by Clinic OS (Zero-Storage Client PDF).",
    105,
    282,
    { align: "center" }
  );

  const safeSlug = staff.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  doc.save(`salary-slip-${safeSlug || "staff"}-${monthYear}.pdf`);
}
