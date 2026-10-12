"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ShieldAlert, ArrowLeft } from "lucide-react";

export function UnauthorizedView() {
  const router = useRouter();

  function handleGoBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  }

  return (
    <div className="w-full max-w-lg mx-auto space-y-6 text-center">
      {/* Provincial Seal & Header */}
      <div className="flex items-center justify-center gap-3">
        <div className="size-10 rounded-full bg-white flex items-center justify-center p-1 shadow-xs border border-border">
          <Image
            src="/logo.svg"
            alt="PGSO Provincial Seal"
            width={32}
            height={32}
            className="size-full object-contain"
          />
        </div>
        <div className="text-left">
          <p className="text-xs font-bold tracking-wider uppercase text-primary">
            Provincial Government of Camarines Norte
          </p>
          <p className="text-xs text-muted-foreground font-medium">
            Provincial General Services Office (PGSO)
          </p>
        </div>
      </div>

      <Card className="border-border bg-card shadow-sm p-6 sm:p-8">
        <CardContent className="p-0 flex flex-col items-center gap-4">
          <Badge
            variant="outline"
            className="font-mono text-xs px-3 py-1 font-bold text-destructive border-destructive/30 bg-destructive/5"
          >
            Access Restricted
          </Badge>

          <div className="size-16 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center border border-destructive/20 shadow-xs">
            <ShieldAlert className="size-8" />
          </div>

          <div className="space-y-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Unauthorized Access
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-sm mx-auto leading-relaxed">
              You do not have the required permissions to view or interact with this section of the provincial portal.
            </p>
          </div>

          <div className="flex items-center justify-center w-full pt-2">
            <Button
              onClick={handleGoBack}
              className="w-full sm:w-auto h-10 px-6 gap-2 bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs sm:text-sm shadow-sm cursor-pointer"
            >
              <ArrowLeft className="size-4" />
              <span>Go Back</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
