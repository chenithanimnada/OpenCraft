import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
const buttonVariants = cva("inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--oc-primary)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-65 active:scale-[.99]", {
  variants: {
    variant: {
      default: "border border-[var(--oc-primary)] bg-[var(--oc-primary)] text-[var(--oc-primary-foreground)] shadow-sm hover:bg-[var(--oc-primary-hover)] hover:border-[var(--oc-primary-hover)]",
      destructive: "border border-[#c34b55] bg-[#c34b55] text-white hover:bg-[#aa3e49]",
      outline: "border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-muted)]",
      secondary: "border border-transparent bg-[var(--accent-soft)] text-[var(--accent-strong)] hover:bg-[var(--accent-soft-hover)]",
      ghost: "border border-transparent bg-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]",
      link: "border-0 bg-transparent text-[var(--oc-primary)] underline-offset-4 hover:underline"
    },
    size: { default: "h-10 px-4", sm: "h-9 rounded-[9px] px-3 text-[13px]", lg: "h-11 rounded-[11px] px-6 text-[14px]", icon: "size-10" }
  }, defaultVariants: { variant: "default", size: "default" }
});
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> { asChild?: boolean }
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild = false, ...props }, ref) => { const Comp = asChild ? Slot : "button"; return <Comp ref={ref} className={cn(buttonVariants({ variant, size, className }))} {...props} />; });
Button.displayName = "Button";