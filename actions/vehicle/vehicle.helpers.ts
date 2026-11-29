import { saveFile } from "@/lib/file-storage";
import { getEncryptedFileUrl } from "@/lib/file-security";
import type * as schema from "@/db/schema";
import type { VehicleFormData } from "@/schemas/vehicle.schema";
import type {
  DocumentStatus,
  InsuranceStatus,
  RegistrationStatus,
  VehicleInsuranceInfo,
  VehicleRegistrationInfo,
} from "@/types/vehicle.types";

export interface CreateVehicleResult {
  success: boolean;
  error?: string;
  fieldError?: {
    field:
      | keyof VehicleFormData
      | "image"
      | "frontImage"
      | "angleImage"
      | "sideImage"
      | "rearImage";
    message: string;
  };
  vehicleId?: number;
  chassisNo?: string;
}

export function toIsoDateString(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Date) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, "0");
    const d = String(val.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const str = String(val);
  const isoMatch = str.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }
  return str;
}

export function calculateDaysRemaining(dateString: string | null): number | undefined {
  if (!dateString) return undefined;
  const expiry = new Date(dateString);
  const today = new Date();
  const diffTime = expiry.getTime() - today.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

export function formatRegistrationInfo(
  reg: typeof schema.registrations.$inferSelect | null,
  fileMap: Map<number, typeof schema.files.$inferSelect>
): VehicleRegistrationInfo | null {
  if (!reg) return null;
  const expiryStr = toIsoDateString(reg.expiryDate);
  return {
    id: reg.id,
    registrationOrNo: reg.registrationOrNo,
    crNo: reg.crNo,
    mvFileNo: reg.mvFileNo,
    emissionOrNo: reg.emissionOrNo,
    disbursementVoucherNo: reg.disbursementVoucherNo,
    obligationRequestNo: reg.obligationRequestNo,
    checkNo: reg.checkNo,
    chequeReleaseDate: toIsoDateString(reg.chequeReleaseDate),
    quotationRefNo: reg.quotationRefNo,
    quotationAmount: reg.quotationAmount,
    ltoAmount: reg.ltoAmount,
    dateRegistered: toIsoDateString(reg.dateRegistered),
    expiryDate: expiryStr,
    receiptFileId: reg.receiptFileId,
    receiptFileUrl: getEncryptedFileUrl(reg.receiptFileId),
    receiptFileName: reg.receiptFileId ? fileMap.get(reg.receiptFileId)?.originalFilename : null,
    crFileId: reg.crFileId,
    crFileUrl: getEncryptedFileUrl(reg.crFileId),
    crFileName: reg.crFileId ? fileMap.get(reg.crFileId)?.originalFilename : null,
    voucherFileId: reg.voucherFileId,
    voucherFileUrl: getEncryptedFileUrl(reg.voucherFileId),
    voucherFileName: reg.voucherFileId ? fileMap.get(reg.voucherFileId)?.originalFilename : null,
    obrFileId: reg.obrFileId,
    obrFileUrl: getEncryptedFileUrl(reg.obrFileId),
    obrFileName: reg.obrFileId ? fileMap.get(reg.obrFileId)?.originalFilename : null,
    quotationFileId: reg.quotationFileId,
    quotationFileUrl: getEncryptedFileUrl(reg.quotationFileId),
    quotationFileName: reg.quotationFileId ? fileMap.get(reg.quotationFileId)?.originalFilename : null,
    emissionFileId: reg.emissionFileId,
    emissionFileUrl: getEncryptedFileUrl(reg.emissionFileId),
    emissionFileName: reg.emissionFileId ? fileMap.get(reg.emissionFileId)?.originalFilename : null,
    mvisrNo: reg.mvisrNo,
    mvisrDateInspected: toIsoDateString(reg.mvisrDateInspected),
    mvisrFileId: reg.mvisrFileId,
    mvisrFileUrl: getEncryptedFileUrl(reg.mvisrFileId),
    mvisrFileName: reg.mvisrFileId ? fileMap.get(reg.mvisrFileId)?.originalFilename : null,
    documentStatus: (reg.documentStatus || "complete") as DocumentStatus,
    status: reg.status as RegistrationStatus,
    remarks: reg.remarks,
    daysRemaining: calculateDaysRemaining(expiryStr),
  };
}

export function formatInsuranceInfo(
  ins: typeof schema.insurances.$inferSelect | null,
  fileMap: Map<number, typeof schema.files.$inferSelect>
): VehicleInsuranceInfo | null {
  if (!ins) return null;
  const expiryStr = toIsoDateString(ins.expiryDate);
  return {
    id: ins.id,
    policyNo: ins.policyNo,
    cocNo: ins.cocNo,
    gsisOrNo: ins.gsisOrNo,
    disbursementVoucherNo: ins.disbursementVoucherNo,
    obligationRequestNo: ins.obligationRequestNo,
    transmittalMethod: ins.transmittalMethod ?? null,
    transmittalDate: toIsoDateString(ins.transmittalDate),
    quotationRefNo: ins.quotationRefNo,
    quotationAmount: ins.quotationAmount,
    checkNo: ins.checkNo,
    bankTransferRefNo: ins.bankTransferRefNo,
    bankTransferDate: toIsoDateString(ins.bankTransferDate),
    gsisAmount: ins.gsisAmount,
    dateInsured: toIsoDateString(ins.dateInsured),
    expiryDate: expiryStr,
    policyFileId: ins.policyFileId,
    policyFileUrl: getEncryptedFileUrl(ins.policyFileId),
    policyFileName: ins.policyFileId ? fileMap.get(ins.policyFileId)?.originalFilename : null,
    receiptFileId: ins.receiptFileId,
    receiptFileUrl: getEncryptedFileUrl(ins.receiptFileId),
    receiptFileName: ins.receiptFileId ? fileMap.get(ins.receiptFileId)?.originalFilename : null,
    voucherFileId: ins.voucherFileId,
    voucherFileUrl: getEncryptedFileUrl(ins.voucherFileId),
    voucherFileName: ins.voucherFileId ? fileMap.get(ins.voucherFileId)?.originalFilename : null,
    obrFileId: ins.obrFileId,
    obrFileUrl: getEncryptedFileUrl(ins.obrFileId),
    obrFileName: ins.obrFileId ? fileMap.get(ins.obrFileId)?.originalFilename : null,
    transmittalFileId: ins.transmittalFileId,
    transmittalFileUrl: getEncryptedFileUrl(ins.transmittalFileId),
    transmittalFileName: ins.transmittalFileId ? fileMap.get(ins.transmittalFileId)?.originalFilename : null,
    quotationFileId: ins.quotationFileId,
    quotationFileUrl: getEncryptedFileUrl(ins.quotationFileId),
    quotationFileName: ins.quotationFileId ? fileMap.get(ins.quotationFileId)?.originalFilename : null,
    bankTransferFileId: ins.bankTransferFileId,
    bankTransferFileUrl: getEncryptedFileUrl(ins.bankTransferFileId),
    bankTransferFileName: ins.bankTransferFileId ? fileMap.get(ins.bankTransferFileId)?.originalFilename : null,
    documentStatus: (ins.documentStatus || "complete") as DocumentStatus,
    status: ins.status as InsuranceStatus,
    remarks: ins.remarks,
    daysRemaining: calculateDaysRemaining(expiryStr),
  };
}

export async function processUploadedDocument(fileItem: unknown): Promise<number | null> {
  if (
    fileItem &&
    typeof fileItem === "object" &&
    "name" in fileItem &&
    "size" in fileItem &&
    typeof (fileItem as { size: number }).size === "number" &&
    (fileItem as { size: number }).size > 0 &&
    typeof (fileItem as { name: string }).name === "string" &&
    (fileItem as { name: string }).name.trim().length > 0
  ) {
    const file = fileItem as File;
    const buffer = Buffer.from(await file.arrayBuffer());
    const storedFile = await saveFile({
      buffer,
      originalFilename: file.name,
      mimeType: file.type || "application/pdf",
      type: "documents",
    });
    return storedFile.id;
  }
  return null;
}
