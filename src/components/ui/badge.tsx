import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
const styles = cva("inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors", { variants: { variant: { default: "border-transparent bg-primary/10 text-primary", secondary: "border-transparent bg-secondary text-secondary-foreground", outline: "border-border text-muted-foreground", success: "border-transparent bg-emerald-500/10 text-emerald-700" } }, defaultVariants: { variant: "secondary" } });
export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof styles> {}
export function Badge({ className, variant, ...props }: BadgeProps) { return <span className={cn(styles({ variant }), className)} {...props} />; }