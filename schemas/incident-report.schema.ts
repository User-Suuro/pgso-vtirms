import { z } from "zod";

export const fileIncidentSchema = z.object({
  vehicleId: z
    .number({ message: "Select an insured vehicle" })
    .positive({ message: "Select an insured vehicle" }),
  incidentDate: z.string().min(1, { message: "Enter the incident date" }),
  incidentTime: z.string().optional(),
  location: z.string().min(3, { message: "Enter the exact incident location" }),
  driverNames: z.array(z.string()).min(1, { message: "Select at least one driver involved" }),
  incidentType: z.string().min(2, { message: "Select an incident type" }),
  severity: z.enum(["minor", "moderate", "severe"] as const, {
    message: "Select the incident severity level",
  }),
  description: z.string().min(10, {
    message: "Describe the incident circumstances and damage in detail (minimum 10 characters)",
  }),
  estimatedCost: z.string().optional(),
  travelOrderMode: z.enum(["with_travel_order", "no_travel_order"]),
  travelOrderNo: z.string().optional(),
  noTravelOrderReason: z.string().optional(),
});

export type FileIncidentInput = z.infer<typeof fileIncidentSchema>;

export const approveGsisFundSchema = z.object({
  incidentId: z
    .number({ message: "Incident report ID is required" })
    .positive({ message: "Incident report ID is required" }),
  gsisApprovalDate: z.string().min(1, { message: "Enter the GSIS fund release/approval date" }),
  gsisFundAmount: z.string().min(1, { message: "Enter approved repair fund amount" }),
  gsisCheckOrNo: z.string().min(1, { message: "Enter GSIS Check / Official Receipt (OR) number" }),
  gsisRemarks: z.string().optional(),
});

export type ApproveGsisFundInput = z.infer<typeof approveGsisFundSchema>;

export const completeRepairSchema = z.object({
  incidentId: z
    .number({ message: "Incident report ID is required" })
    .positive({ message: "Incident report ID is required" }),
  repairedDate: z.string().min(1, { message: "Enter the repair completion date" }),
  repairShop: z.string().min(2, { message: "Enter the repair shop or motorpool facility name" }),
  repairCost: z.string().min(1, { message: "Enter the actual shop repair cost" }),
  repairInvoiceNo: z.string().min(2, { message: "Enter the Shop Official Receipt (OR) number" }),
  resolutionRemarks: z.string().min(5, {
    message: "Enter completion remarks and roadworthiness certification",
  }),
});

export type CompleteRepairInput = z.infer<typeof completeRepairSchema>;
