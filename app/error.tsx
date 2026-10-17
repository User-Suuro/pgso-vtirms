"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Warning, ArrowsClockwise, House } from "@phosphor-icons/react/dist/ssr";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Application runtime error:", error);
  }, [error]);

  return (
    <main className="min-h-screen bg-background flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8">
      <Card className="border-border bg-card shadow-sm p-6 sm:p-8 max-w-md w-full text-center">
        <CardContent className="p-0 flex flex-col items-center gap-4">
          <div className="size-16 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center border border-destructive/20">
            <Warning className="size-8" />
          </div>

          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Something went wrong
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-sm mx-auto leading-relaxed">
              An unexpected error occurred while processing this provincial portal view.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full pt-2">
            <Button
              onClick={() => reset()}
              className="w-full sm:w-auto h-10 px-6 gap-2 bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs sm:text-sm shadow-sm cursor-pointer"
            >
              <ArrowsClockwise className="size-4" />
              <span>Try Again</span>
            </Button>
            <Link
              href="/"
              className={buttonVariants({
                variant: "outline",
                className: "w-full sm:w-auto h-10 px-4 gap-2 border-input bg-card text-foreground hover:bg-muted font-semibold text-xs sm:text-sm shadow-2xs",
              })}
            >
              <House className="size-4" />
              <span>Return to Home</span>
            </Link>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
