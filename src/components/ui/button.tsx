import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-semibold whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:bg-[#d7e6f2] disabled:text-[#334452] disabled:border-[#b3cfe3] disabled:opacity-100 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        // 30% Primary (#517891) with #FFFFFF text (WCAG AA)
        default:
          "bg-[var(--brand-primary)] text-white hover:bg-[var(--brand-primary-hover)]",
        // Hero primary button on #517891 surface: white with #111111 text (WCAG AA)
        hero:
          "bg-white text-[#111111] hover:bg-[var(--brand-surface)] focus-visible:ring-white/70 shadow-xs",
        // Coral (#FF6F59) with #111111 text (WCAG AA) — ONLY for upgrade CTAs
        coral:
          "bg-[var(--brand-coral)] text-[#111111] hover:bg-[var(--brand-coral-hover)] shadow-xs",
        // 10% Secondary (#77B1D4) with #111111 text (WCAG AA)
        secondary:
          "bg-[var(--brand-secondary)] text-[#111111] hover:bg-[var(--brand-secondary-hover)] aria-expanded:bg-[var(--brand-secondary)] aria-expanded:text-[#111111]",
        // Highlight (#57B9FF) with #111111 text (WCAG AA)
        highlight:
          "bg-[var(--brand-highlight)] text-[#111111] hover:bg-[var(--brand-highlight-hover)]",
        // Compatibility alias mapped to primary (#517891) with #FFFFFF text (WCAG AA)
        earth:
          "bg-[var(--brand-primary)] text-white hover:bg-[var(--brand-primary-hover)]",
        // Compatibility alias mapped to secondary light (#90D5FF) with #111111 text (WCAG AA)
        slate:
          "bg-[var(--brand-secondary-light)] text-[#111111] hover:bg-[var(--brand-secondary-light-hover)]",
        outline:
          "border-[var(--brand-secondary)] bg-card text-[#111111] hover:bg-[var(--brand-surface)] hover:text-[#111111] aria-expanded:bg-[var(--brand-surface)] aria-expanded:text-[#111111]",
        ghost:
          "text-[#111111] hover:bg-[var(--accent)] hover:text-[#111111] aria-expanded:bg-[var(--accent)] aria-expanded:text-[#111111]",
        destructive:
          "border border-[#c0392b]/30 bg-[#fdecea] text-[#8f1d14] hover:bg-[#f9d6d2] focus-visible:border-destructive/40 focus-visible:ring-destructive/20",
        link: "text-[var(--brand-link)] underline-offset-4 hover:underline",
      },
      size: {
        default:
          "h-9 gap-1.5 px-3.5 has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5",
        xs: "h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 rounded-[min(var(--radius-md),12px)] px-3 text-[0.82rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-10 gap-2 px-4 text-sm has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        icon: "size-8",
        "icon-xs":
          "size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3",
        "icon-sm":
          "size-7 rounded-[min(var(--radius-md),12px)] in-data-[slot=button-group]:rounded-lg",
        "icon-lg": "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
