import { saveFile } from "@/lib/file-storage";

/**
 * Processes an uploaded file item from FormData and persists it via saveFile.
 */
export async function processUploadedFile(
  fileItem: unknown,
  storageType: "documents" | "images" = "documents"
): Promise<number | null> {
  if (
    fileItem &&
    typeof fileItem === "object" &&
    "arrayBuffer" in fileItem &&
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
      mimeType: file.type || (storageType === "images" ? "image/jpeg" : "application/pdf"),
      type: storageType,
    });
    return storedFile.id;
  }
  return null;
}

export function toIsoDate(val: unknown): string | null {
  if (!val) return null;
  if (typeof val === "string") return val.split("T")[0];
  if (val instanceof Date) return val.toISOString().split("T")[0];
  return null;
}

export function calculateDaysRemaining(expiryStr: string | null): number | null {
  if (!expiryStr) return null;
  const expiry = new Date(expiryStr);
  if (isNaN(expiry.getTime())) return null;
  const now = new Date();
  const diffTime = expiry.getTime() - now.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}
