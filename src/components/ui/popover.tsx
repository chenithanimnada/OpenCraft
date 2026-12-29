import * as PopoverPrimitive from "@radix-ui/react-popover";
import { cn } from "@/lib/utils";
export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;
export function PopoverContent({ className, align = "end", sideOffset = 8, ...props }: React.ComponentProps<typeof PopoverPrimitive.Content>) { return <PopoverPrimitive.Portal><PopoverPrimitive.Content align={align} sideOffset={sideOffset} className={cn("z-50 w-80 rounded-2xl border border-white/70 bg-white/85 p-3 text-popover-foreground shadow-[0_16px_50px_rgba(35,32,28,.14)] backdrop-blur-2xl outline-none", className)} {...props} /></PopoverPrimitive.Portal>; }