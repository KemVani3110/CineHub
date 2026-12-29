"use client"

import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast"
import { useToast } from "@/components/ui/use-toast"
import type { CSSProperties } from "react"
import styles from "./toaster.module.css"

export function Toaster() {
  const { toasts } = useToast()

  return (
    <ToastProvider>
      {toasts.map(function ({ id, title, description, action, stack, ...props }, index) {
        const depth = toasts.slice(0, index).filter((toast) => toast.open).length
        // Kobra's pile spacing and scale, applied to the existing Radix toast.
        const stackStyle = stack ? {
          ...props.style,
          "--toast-peek": `${depth * 10}px`,
          "--toast-scale": 1 - depth * 0.03,
          zIndex: toasts.length - index,
        } as CSSProperties : props.style
        return (
          <Toast key={id} {...props} style={stackStyle} data-watchlist-behind={stack && depth > 0 ? "" : undefined}>
            <div className="grid gap-1">
              {title && <ToastTitle>{title}</ToastTitle>}
              {description && (
                <ToastDescription>{description}</ToastDescription>
              )}
            </div>
            {action}
            <ToastClose />
          </Toast>
        )
      })}
      <ToastViewport className={styles.viewport} />
    </ToastProvider>
  )
}
