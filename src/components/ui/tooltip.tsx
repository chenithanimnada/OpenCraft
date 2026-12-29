import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { cn } from "@/lib/utils";
export const TooltipProvider = TooltipPrimitive.Provider;
export function Tooltip({ children }: { children: React.ReactNode }) { return <TooltipPrimitive.Root><TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger></TooltipPrimitive.Root>; }
export function TooltipContent({ className, ...props }: React.ComponentProps<typeof TooltipPrimitive.Content>) { return <TooltipPrimitive.Portal><TooltipPrimitive.Content sideOffset={6} className={cn("z-50 rounded-lg bg-foreground px-3 py-1.5 text-xs text-background shadow-md", className)} {...props} /></TooltipPrimitive.Portal>; }