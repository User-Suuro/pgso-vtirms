"use client";

import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { House, Users, SealQuestion } from "@phosphor-icons/react/dist/ssr";
import { cn } from "cn";

export function NotFoundView() {
  return (
    <div className="w-full max-w-lg mx-auto space-y-6 text-center">
      {/* Provincial Seal & Title */}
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
            className="font-mono text-xs px-3 py-1 font-bold text-muted-foreground border-border"
          >
            HTTP 404 — Resource Not Found
          </Badge>

          <div className="size-16 rounded-2xl bg-muted/60 text-muted-foreground flex items-center justify-center border border-border">
            <SealQuestion className="size-8" />
          </div>

          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Page Not Found
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-sm mx-auto leading-relaxed">
              The provincial dispatch view, route, or resource you are attempting to access does not exist or has been relocated.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 w-full pt-2">
            <Link
              href="/dashboard"
              className={cn(
                buttonVariants({ variant: "default", size: "default" }),
                "w-full sm:w-auto h-10 px-5 gap-2 bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs sm:text-sm shadow-sm cursor-pointer"
              )}
            >
              <House className="size-4" />
              <span>Return to Dashboard</span>
            </Link>

            <Link
              href="/users"
              className={cn(
                buttonVariants({ variant: "outline", size: "default" }),
                "w-full sm:w-auto h-10 px-5 gap-2 font-semibold text-xs sm:text-sm border-border cursor-pointer"
              )}
            >
              <Users className="size-4" />
              <span>Personnel Directory</span>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
