'use client'

// GlassButton — a button made of liquid glass. It swells under the pointer and grows when pressed.
// A pointer that holds it and drags away pulls it after itself, stretched like gel (`pull={false}`
// keeps it in its place).
//
//   <GlassButton icon={<ArrowRight />}>Get started</GlassButton>                     // clear glass
//   <GlassButton material="tinted" className="bg-blue-500 text-white">Save</GlassButton>
//   <GlassButton asChild><Link href="/docs">Read the docs</Link></GlassButton>       // any element
//
// Clear glass bends the page behind it. Tinted glass takes its colour from the button's
// own CSS background, so you colour it with a normal class. With `asChild` the glass goes
// on your own element (a router link, an <a>) instead of a <button>.
//
// A label or an icon that changes (Save → Saved) comes in out of a blur, letter by letter for
// plain text: that is GlassSwap of glass-layer.tsx, the same change Action Button makes.
//
// The button itself is UI SDK's: return a Promise from `onClick` and it stays pending
// (no second press, announced to screen readers) until it settles. Needs @ui-sdk/core
// and @ui-sdk/react. COPY VERBATIM. MIT.

import {
  Children,
  cloneElement,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react'

import type { GlassTempo } from './engine'
import { GlassLayer, GlassSwap, type GlassMaterial } from './glass-layer'

export type GlassButtonSize = 'sm' | 'md' | 'lg' | 'xl'

export type GlassButtonProps = {
  children?: ReactNode
  /** Glass look. Default `clear`. */
  material?: GlassMaterial
  size?: GlassButtonSize
  /** An icon element (e.g. a Hugeicons icon). */
  icon?: ReactNode
  iconPosition?: 'start' | 'end'
  /** Clear glass: how much tint covers the backdrop (0–1). */
  tint?: number
  /** Hold and drag: the button follows the pointer a little way, stretches along the pull and swings back when let go. Default `true`. */
  pull?: boolean
  /** Render the glass on the single child element (e.g. a router `<Link>`) instead of a `<button>`. */
  asChild?: boolean
  /** `quick`: a label or an icon that changes comes in over 250 ms instead of about 400 (Emil Kowalski's timings). Default: the page's tempo (`setGlassTempo`), else `default`. */
  tempo?: GlassTempo
  className?: string
} & Omit<ComponentProps<'button'>, 'children' | 'className'>

type GlassChildProps = {
  className?: string
  children?: ReactNode
  onClick?: (event: MouseEvent<HTMLElement>) => unknown
  onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void
  disabled?: boolean
  'aria-disabled'?: boolean | 'true' | 'false'
  tabIndex?: number
}

const isPromiseLike = (value: unknown): value is PromiseLike<unknown> =>
  Boolean(value) && (typeof value === 'object' || typeof value === 'function') && typeof (value as PromiseLike<unknown>).then === 'function'

const isAriaDisabled = (value: unknown): boolean => value === true || value === 'true'

const sizes: Record<GlassButtonSize, string> = {
  sm: 'h-8 gap-1.5 px-4 text-[13px] [&_svg]:size-3.5',
  md: 'h-10 gap-2 px-5 text-sm [&_svg]:size-4',
  lg: 'h-12 gap-2 px-6 text-[15px] [&_svg]:size-[18px]',
  xl: 'h-16 gap-2.5 px-8 text-lg [&_svg]:size-5',
}

// The look before the glass draws (first paint, and the permanent look without WebGL2).
const fallback: Record<GlassMaterial, string> = {
  // Text follows the glass's own tone once it draws, so it reads on any backdrop.
  clear:
    'border border-black/[0.12] bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/[0.12] dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900',
  tinted: '',
}

export function GlassButton({
  children,
  material = 'clear',
  size = 'md',
  icon,
  iconPosition = 'end',
  tint,
  pull = true,
  asChild = false,
  tempo,
  className = '',
  type = 'button',
  onClick,
  onKeyDown,
  disabled,
  ...rest
}: GlassButtonProps) {
  const [pending, setPending] = useState(false)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const child = asChild ? (Children.only(children) as ReactElement<GlassChildProps>) : null
  const childDisabled = Boolean(child && (child.props.disabled || isAriaDisabled(child.props['aria-disabled'])))
  const isDisabled = Boolean(disabled || isAriaDisabled(rest['aria-disabled']) || childDisabled || pending)

  const trackPromises = (results: unknown[]) => {
    const promises = results.filter(isPromiseLike)
    if (promises.length === 0) return
    setPending(true)
    const settle = () => {
      if (mountedRef.current) setPending(false)
    }
    // Use allSettled so rejected promises never trigger an extra UnhandledPromiseRejection.
    Promise.allSettled(promises).then(settle, settle)
  }

  const handleClick = (event: MouseEvent<HTMLElement>) => {
    if (isDisabled) {
      event.preventDefault()
      event.stopPropagation()
      return
    }
    const results: unknown[] = []
    if (onClick) {
      results.push((onClick as (ev: MouseEvent<HTMLElement>) => unknown)(event))
    }
    if (child?.props.onClick && !event.defaultPrevented) {
      results.push(child.props.onClick(event))
    }
    trackPromises(results)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (isDisabled && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault()
      event.stopPropagation()
      return
    }
    if (onKeyDown) {
      (onKeyDown as (ev: KeyboardEvent<HTMLElement>) => void)(event)
    }
    if (child?.props.onKeyDown && !event.defaultPrevented) {
      child.props.onKeyDown(event)
    }
  }

  // A pill unless you bring your own corners: any `rounded-*` class replaces `rounded-full`
  // (the stylesheet's order, not the class order, would otherwise decide which one wins).
  const own = child ? `${child.props.className ?? ''} ${className}` : className
  const corners = /(^|\s)!?rounded-/.test(own) ? '' : 'rounded-full'
  const classes = `inline-flex shrink-0 cursor-pointer touch-manipulation items-center justify-center ${corners} font-semibold whitespace-nowrap select-none outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:cursor-not-allowed aria-disabled:opacity-40 [&_svg]:shrink-0 ${sizes[size]} ${fallback[material]}`
  // The glass layer must be the host's first child.
  const content = (label: ReactNode) => (
    <>
      <GlassLayer material={material} tint={tint} pull={pull} disabled={isDisabled} />
      {/* A label or an icon that changes comes in out of a blur, as in every glass button (GlassSwap). */}
      {icon && iconPosition === 'start' && <GlassSwap>{icon}</GlassSwap>}
      <GlassSwap>{label}</GlassSwap>
      {icon && iconPosition === 'end' && <GlassSwap>{icon}</GlassSwap>}
    </>
  )
  if (child) {
    const hasClickHandler = Boolean(onClick || child.props.onClick || isDisabled)
    const hasKeyHandler = Boolean(onKeyDown || child.props.onKeyDown || isDisabled)
    const clonedProps: Record<string, unknown> = {
      ...rest,
      'data-glass-host': '',
      'data-glass-tempo': tempo,
      'aria-disabled': isDisabled ? true : undefined,
      'aria-busy': pending || undefined,
      tabIndex: isDisabled ? -1 : child.props.tabIndex ?? rest.tabIndex,
      className: `${classes} ${child.props.className ?? ''} ${className}`,
    }
    if (typeof child.type === 'string' && (child.type === 'button' || child.type === 'input')) {
      clonedProps.disabled = isDisabled
    }
    if (hasClickHandler) clonedProps.onClick = handleClick
    if (hasKeyHandler) clonedProps.onKeyDown = handleKeyDown
    return cloneElement(child, clonedProps, content(child.props.children))
  }
  return (
    <button
      data-glass-host=""
      data-glass-tempo={tempo}
      type={type}
      disabled={isDisabled}
      aria-busy={pending || undefined}
      onClick={onClick || isDisabled ? handleClick : undefined}
      onKeyDown={onKeyDown || isDisabled ? handleKeyDown : undefined}
      className={`${classes} ${className}`}
      {...rest}
    >
      {content(children)}
    </button>
  )
}

export default GlassButton
