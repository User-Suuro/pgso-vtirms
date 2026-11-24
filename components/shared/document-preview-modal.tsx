"use client";

import { useEffect, useState } from "react";
import {
  ArrowSquareOut,
  DownloadSimple,
  FilePdf,
  FileText,
  Image as ImageIcon,
  SpinnerGap,
} from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface DocumentPreviewItem {
  key: string;
  label: string;
  refNo?: string | null;
  fileName?: string | null;
  url?: string | null;
}

interface DocumentPreviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  url?: string | null;
  fileName?: string | null;
  documents?: DocumentPreviewItem[];
  activeKey?: string;
  onSelectKey?: (key: string) => void;
}

function guessKindFromName(fileName?: string | null): "image" | "pdf" | null {
  if (!fileName) return null;
  const lower = fileName.toLowerCase().trim();
  if (/\.(png|jpe?g|webp|gif|bmp|svg)$/.test(lower)) return "image";
  if (lower.endsWith(".pdf")) return "pdf";
  return null;
}

export function DocumentPreviewModal({
  open,
  onOpenChange,
  title,
  subtitle,
  url,
  fileName,
  documents,
  activeKey,
  onSelectKey,
}: DocumentPreviewModalProps) {
  const [detectedByUrl, setDetectedByUrl] = useState<
    Record<string, "image" | "pdf">
  >({});

  const activeDoc =
    documents && documents.length > 0
      ? documents.find((d) => d.key === activeKey) ||
        documents.find((d) => Boolean(d.url)) ||
        documents[0]
      : null;

  const currentUrl = activeDoc ? activeDoc.url : url || null;
  const currentFileName = activeDoc ? activeDoc.fileName : fileName || null;
  const currentTitle = activeDoc ? activeDoc.label : title;
  const currentRef = activeDoc?.refNo || null;

  const guessedKind = guessKindFromName(currentFileName);
  const resolvedKind =
    guessedKind || (currentUrl ? detectedByUrl[currentUrl] : null);
  const isProbing = Boolean(open && currentUrl && !resolvedKind);

  useEffect(() => {
    if (!open || !currentUrl || guessedKind || detectedByUrl[currentUrl]) {
      return;
    }

    let cancelled = false;
    fetch(currentUrl, { method: "HEAD", credentials: "same-origin" })
      .then((res) => {
        if (cancelled) return;
        const ct = (res.headers.get("content-type") || "").toLowerCase();
        const nextKind: "image" | "pdf" = ct.startsWith("image/")
          ? "image"
          : "pdf";
        setDetectedByUrl((prev) => ({ ...prev, [currentUrl]: nextKind }));
      })
      .catch(() => {
        if (cancelled) return;
        setDetectedByUrl((prev) => ({ ...prev, [currentUrl]: "pdf" }));
      });

    return () => {
      cancelled = true;
    };
  }, [open, currentUrl, guessedKind, detectedByUrl]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl max-h-[90vh] flex flex-col gap-4">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            {resolvedKind === "image" ? (
              <ImageIcon className="size-5 text-primary shrink-0" />
            ) : (
              <FilePdf className="size-5 text-primary shrink-0" />
            )}
            <span>{currentTitle}</span>
          </DialogTitle>
          <DialogDescription className="text-xs font-mono truncate">
            {[subtitle, currentRef, currentFileName].filter(Boolean).join(" • ") ||
              "Official Supporting Document Preview"}
          </DialogDescription>
        </DialogHeader>

        {documents && documents.length > 1 && (
          <div className="flex flex-wrap gap-2 pb-2 border-b border-border">
            {documents.map((doc) => {
              const isSelected = activeDoc?.key === doc.key;
              return (
                <button
                  key={doc.key}
                  type="button"
                  onClick={() => onSelectKey?.(doc.key)}
                  className={`h-8 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-primary text-primary-foreground border-primary"
                      : doc.url
                        ? "bg-card text-foreground border-border hover:bg-muted"
                        : "bg-muted/40 text-muted-foreground border-border"
                  }`}
                >
                  <FileText className="size-4 shrink-0" />
                  <span>{doc.label}</span>
                  {!doc.url && (
                    <span className="text-[10px] opacity-75">(None)</span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex-1 min-h-[360px] rounded-xl border border-border bg-muted/20 overflow-hidden flex items-center justify-center">
          {!currentUrl ? (
            <div className="p-8 text-center space-y-2">
              <FileText className="size-10 text-muted-foreground mx-auto" />
              <p className="text-sm font-bold text-foreground">
                No Scan Uploaded Yet
              </p>
              <p className="text-xs text-muted-foreground max-w-sm">
                No supporting file has been attached for {currentTitle}.
              </p>
            </div>
          ) : isProbing ? (
            <div className="p-8 flex items-center gap-2 text-xs text-muted-foreground">
              <SpinnerGap className="size-4 animate-spin text-primary" />
              <span>Loading document preview...</span>
            </div>
          ) : resolvedKind === "image" ? (
            <div className="w-full max-h-[65vh] overflow-auto p-4 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={currentUrl}
                alt={currentTitle}
                className="max-h-[60vh] w-auto object-contain rounded-lg shadow-xs"
              />
            </div>
          ) : (
            <iframe
              src={currentUrl}
              title={currentTitle}
              className="w-full h-[65vh] border-0 bg-white"
            />
          )}
        </div>

        <DialogFooter className="flex flex-row items-center justify-between sm:justify-between gap-2">
          <div className="flex items-center gap-2">
            {currentUrl && (
              <>
                <a
                  href={currentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-3 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold text-foreground inline-flex items-center gap-2 transition-colors"
                >
                  <ArrowSquareOut className="size-4 text-primary" />
                  <span>Open in New Tab</span>
                </a>
                <a
                  href={currentUrl}
                  download={currentFileName || true}
                  className="h-9 px-3 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold text-foreground inline-flex items-center gap-2 transition-colors"
                >
                  <DownloadSimple className="size-4 text-primary" />
                  <span>Download</span>
                </a>
              </>
            )}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-9 px-4 text-xs font-semibold cursor-pointer"
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
