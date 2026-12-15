import { cva, type VariantProps } from "class-variance-authority"

/**
 * Button class map, kept out of `Button.tsx` on purpose.
 *
 * `Button.tsx` is a client component, so anything it exports becomes a client
 * reference. Server components (the 404 page, the conditions index) need the
 * class string itself to style a `<Link>`, and calling a client reference from
 * the server throws during prerender. This module has no directive, so both
 * sides can import it.
 */
export const buttonVariants = cva(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-button)] text-sm font-semibold pressable focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg-app)] disabled:pointer-events-none disabled:opacity-50",
    {
        variants: {
            variant: {
                // Solid light primary, as on the landing page.
                default: "bg-[var(--color-text-primary)] text-[var(--color-on-accent)] hover:bg-[var(--color-primary-button-hover)]",
                destructive:
                    "bg-[var(--color-error)] text-[var(--color-on-accent)] hover:brightness-110",
                outline:
                    "bg-[var(--color-bg-subtle)] text-[var(--color-text-primary)] hover:bg-[var(--color-control-bg-hover)]",
                secondary:
                    "bg-[var(--color-accent-light)] text-[var(--color-accent)] hover:bg-[var(--color-accent)] hover:text-[var(--color-on-accent)]",
                ghost: "text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-subtle)] hover:text-[var(--color-text-primary)]",
                link: "text-[var(--color-accent)] underline-offset-4 hover:underline",
                data: "bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-accent)]",
            },
            size: {
                default: "h-11 px-5",
                sm: "h-11 px-4",
                lg: "h-13 px-8",
                icon: "h-11 w-11",
            },
        },
        defaultVariants: {
            variant: "default",
            size: "default",
        },
    }
)

export type ButtonVariantProps = VariantProps<typeof buttonVariants>
