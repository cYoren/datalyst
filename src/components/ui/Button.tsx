"use client"

import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cn } from "@/lib/utils"
import { LoaderCircle } from "lucide-react"
import { triggerSelectionHaptic } from "@/lib/haptics"
import { buttonVariants, type ButtonVariantProps } from "./button-variants"

export interface ButtonProps
    extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    ButtonVariantProps {
    asChild?: boolean
    isLoading?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
    ({ className, variant, size, asChild = false, isLoading = false, children, onClick, ...props }, ref) => {
        const Comp = asChild ? Slot : "button"
        return (
            <Comp
                className={cn(buttonVariants({ variant, size, className }))}
                ref={ref}
                disabled={isLoading || props.disabled}
                onClick={(event: React.MouseEvent<HTMLElement>) => {
                    if (!props.disabled && !isLoading) {
                        void triggerSelectionHaptic();
                    }
                    onClick?.(event as React.MouseEvent<HTMLButtonElement>);
                }}
                {...props}
            >
                {/* Don't render LoaderCircle when asChild - Slot requires exactly one child */}
                {!asChild && isLoading && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
                {children}
            </Comp>
        )
    }
)
Button.displayName = "Button"

export { Button }
export { buttonVariants } from "./button-variants"
