import * as SheetPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Bottom sheet in sand glass.
 *
 * Built on Radix Dialog directly (not `ui/sheet`) because that primitive
 * hard-codes a black overlay, and glass over black reads as dark glass.
 * The scrim here is warm and has no blur, so an open sheet costs one blur layer.
 *
 * Rule for content: text placed directly on the sheet uses `text-foreground`
 * or `text-glass-ink`. Arabic and other reading text sits on a solid `bg-card` block.
 */
const GlassSheet = SheetPrimitive.Root;

const GlassSheetContent = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Content>
>(({ className, children, ...props }, ref) => (
  <SheetPrimitive.Portal>
    <SheetPrimitive.Overlay
      className={cn(
        "fixed inset-0 z-50 glass-scrim",
        "data-[state=open]:animate-in data-[state=closed]:animate-out",
        "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
      )}
    />
    <SheetPrimitive.Content
      ref={ref}
      className={cn(
        "fixed inset-x-0 bottom-0 z-50 glass-sand-strong border-b-0 rounded-t-[24px] p-6",
        "transition ease-in-out data-[state=open]:animate-in data-[state=closed]:animate-out",
        "data-[state=closed]:duration-300 data-[state=open]:duration-500",
        "data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom",
        className
      )}
      {...props}
    >
      {/* Grab handle */}
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-glass-ink/25"
      />
      {children}
      <SheetPrimitive.Close className="absolute right-4 top-4 rounded-full p-1 text-foreground transition-colors hover:bg-glass-ink/10 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-transparent disabled:pointer-events-none">
        <X className="h-4 w-4" />
        <span className="sr-only">Close</span>
      </SheetPrimitive.Close>
    </SheetPrimitive.Content>
  </SheetPrimitive.Portal>
));
GlassSheetContent.displayName = "GlassSheetContent";

export { GlassSheet, GlassSheetContent };
