import * as React from "react";

import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "input flex h-12 w-full rounded-md border bg-background-solid px-3 py-1 text-base shadow-sm transition-colors file:border-0 file:bg-accent file:px-2 file:py-1 file:rounded-4xl file:text-sm file:font-medium file:text-white file:hover:bg-accent/90 placeholder:text-gray focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
