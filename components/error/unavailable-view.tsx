"use client";

import { useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowsClockwise, CircleNotch, Warning } from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
import { checkDbHealthAction } from "@/actions/health.actions";

export function UnavailableView() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleCheckAvailability() {
    startTransition(async () => {
      const result = await checkDbHealthAction();

      if (result.isConnected) {
        toast.success("Service Restored", {
          description: "System services are online. Redirecting...",
        });
        router.push("/");
        router.refresh();
      } else {
        toast.warning("Service Still Unavailable", {
          description: "The system is still offline. Please check back shortly.",
        });
      }
    });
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
            className="font-mono text-xs px-3 py-1 font-bold text-warning border-warning/30 bg-warning/5"
          >
            System Status: Offline
          </Badge>

          <div className="size-16 rounded-2xl bg-warning/10 text-warning flex items-center justify-center border border-warning/20">
            <Warning className="size-8" />
          </div>

          <div className="space-y-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Service Temporarily Unavailable
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-sm mx-auto leading-relaxed">
              The provincial portal is currently undergoing maintenance or experiencing a temporary service interruption. Please try again in a few moments.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full pt-2">
            <Button
              onClick={handleCheckAvailability}
              disabled={isPending}
              className="w-full sm:w-auto h-10 px-6 gap-2 bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs sm:text-sm shadow-sm cursor-pointer"
            >
              {isPending ? (
                <CircleNotch className="size-4 animate-spin" />
              ) : (
                <ArrowsClockwise className="size-4" />
              )}
              <span>{isPending ? "Checking Status..." : "Check Again"}</span>
            </Button>


          </div>
        </CardContent>
      </Card>
    </div>
  );
}
