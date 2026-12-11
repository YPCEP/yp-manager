import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "button max-w-full cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow hover:bg-primary/90",
        success: "bg-green-600 text-primary-foreground shadow-sm hover:bg-green-600/90",
        destructive: "bg-destructive text-primary-foreground shadow-sm hover:bg-destructive/90",
        warning: "bg-warning text-primary-foreground shadow-sm hover:bg-warning/90",
        outline: "border bg-card hover:bg-black/60 hover:text-accent-foreground",
        outlineTransparent: "border hover:bg-black/20 hover:text-accent-foreground",
        secondary: "bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80",
        ghost: "hover:bg-white/20 hover:text-accent-foreground",
        ghostDark: "hover:bg-black/50 hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        invisible: "hover:bg-gray-400/40",
        inline: "bg-transparent text-inherit p-0 shadow-none border-none hover:opacity-80"
      },
      size: {
        default: "h-12 px-4 py-2 text-md",
        sm: "h-10 rounded-md px-3 text-xs",
        lg: "h-12 rounded-md px-6 text-md",
        icon: "h-9 w-9",
        iconRound: "h-fit w-fit inline-flex items-center justify-center rounded-full p-0 leading-none cursor-pointer",
        fit: "w-fit min-h-fit h-14 px-4 py-2",
        fill: "w-full h-full px-4 py-2",
        compact: "w-fit h-fit",
        block: "w-full h-fit px-4 py-2"
      },
      animation: {
        default: "",
        blink: "animate-pulse"
      }
    },
    defaultVariants: {
      variant: "default",
      size: "default",
      animation: "default"
    }
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
