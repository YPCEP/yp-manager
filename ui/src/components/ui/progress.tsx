"use client";

import * as ProgressPrimitive from "@radix-ui/react-progress";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "@/lib/utils";

const progressVariants = cva("", {
  variants: {
    completion: {
      incomplete: "bg-progress-foreground",
      incompleteDark: "bg-accent-dark",
      incompleteSecondary: "bg-progress-secondary-foreground",
      complete: "bg-progress-foreground-complete"
    },
    trackVariant: {
      none: "",
      dark: "bg-progress",
      secondary: "bg-progress-secondary",
      light: "bg-muted"
    }
  },
  defaultVariants: {
    completion: "incomplete",
    trackVariant: "dark"
  }
});

interface ProgressProps
  extends React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root>, VariantProps<typeof progressVariants> {}

const Progress = React.forwardRef<React.ElementRef<typeof ProgressPrimitive.Root>, ProgressProps>(
  ({ className, value, completion, trackVariant, ...props }, ref) => (
    <ProgressPrimitive.Root
      ref={ref}
      className={cn(progressVariants({ trackVariant }), "relative h-3 w-full overflow-hidden rounded-full", className)}
      {...props}
    >
      <ProgressPrimitive.Indicator
        className={cn(
          progressVariants({
            completion: trackVariant == "secondary" ? "incompleteSecondary" : completion, // Use secondary if secondary.
            trackVariant: "none"
          }),
          "h-full flex-1 rounded-full transition-all"
        )}
        style={{ width: `${value}%`, transitionDuration: "0.3s" }}
      />
    </ProgressPrimitive.Root>
  )
);
Progress.displayName = ProgressPrimitive.Root.displayName;

export { Progress };
