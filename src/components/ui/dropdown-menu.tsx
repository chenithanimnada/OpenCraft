import * as React from "react";
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import {Check} from "lucide-react";
import {cn} from "@/lib/utils";

export const DropdownMenu = DropdownMenuPrimitive.Root;
export const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger;
export const DropdownMenuGroup = DropdownMenuPrimitive.Group;
export const DropdownMenuRadioGroup = DropdownMenuPrimitive.RadioGroup;

export function DropdownMenuContent({className, sideOffset = 6, align = "end", ...props}: React.ComponentProps<typeof DropdownMenuPrimitive.Content>) {
  return <DropdownMenuPrimitive.Portal>
    <DropdownMenuPrimitive.Content
      sideOffset={sideOffset}
      align={align}
      className={cn("z-50 min-w-[210px] overflow-hidden rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] p-1 text-[13px] text-[var(--text)] shadow-[0_8px_28px_rgba(0,0,0,.12)] outline-none", className)}
      {...props}
    />
  </DropdownMenuPrimitive.Portal>;
}

export function DropdownMenuItem({className, ...props}: React.ComponentProps<typeof DropdownMenuPrimitive.Item>) {
  return <DropdownMenuPrimitive.Item
    className={cn("relative flex cursor-default select-none items-center gap-2 rounded-md px-2 py-1.5 text-[13px] outline-none transition-colors focus:bg-[var(--surface-muted)] data-[disabled]:pointer-events-none data-[disabled]:opacity-45", className)}
    {...props}
  />;
}

export function DropdownMenuCheckboxItem({className, children, ...props}: React.ComponentProps<typeof DropdownMenuPrimitive.CheckboxItem>) {
  return <DropdownMenuPrimitive.CheckboxItem
    className={cn("relative flex cursor-default select-none items-center gap-2 rounded-md py-1.5 pl-8 pr-2 text-[13px] outline-none transition-colors focus:bg-[var(--surface-muted)] data-[disabled]:pointer-events-none data-[disabled]:opacity-45", className)}
    {...props}
  >
    <span className="absolute left-2 flex size-4 items-center justify-center">
      <DropdownMenuPrimitive.ItemIndicator><Check className="size-3.5"/></DropdownMenuPrimitive.ItemIndicator>
    </span>
    {children}
  </DropdownMenuPrimitive.CheckboxItem>;
}

export function DropdownMenuLabel({className, ...props}: React.ComponentProps<typeof DropdownMenuPrimitive.Label>) {
  return <DropdownMenuPrimitive.Label
    className={cn("px-2 py-1.5 text-[11px] font-medium text-[var(--text-tertiary)]", className)}
    {...props}
  />;
}

export function DropdownMenuSeparator({className, ...props}: React.ComponentProps<typeof DropdownMenuPrimitive.Separator>) {
  return <DropdownMenuPrimitive.Separator
    className={cn("-mx-1 my-1 h-px bg-[var(--line)]", className)}
    {...props}
  />;
}
