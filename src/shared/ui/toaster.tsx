"use client";

import { AlertTriangle, CheckCircle2, Info, Loader2, XCircle } from "lucide-react";
import { Toaster as Sonner } from "sonner";

const iconClass = "h-5 w-5";

/**
 * Global toast outlet (sonner). Mounted once in the root layout. Unstyled on purpose: the look comes
 * from the --ep-* tokens so toasts match the flat panel language (hairline border, no gradients).
 */
export function Toaster() {
  return (
    <Sonner
      theme="light"
      position="top-center"
      visibleToasts={3}
      closeButton
      offset={16}
      mobileOffset={12}
      icons={{
        success: <CheckCircle2 aria-hidden className={`${iconClass} text-ep-success`} />,
        error: <XCircle aria-hidden className={`${iconClass} text-ep-danger`} />,
        warning: <AlertTriangle aria-hidden className={`${iconClass} text-ep-signal`} />,
        info: <Info aria-hidden className={`${iconClass} text-ep-cobalt`} />,
        loading: <Loader2 aria-hidden className={`${iconClass} animate-spin text-ep-mute`} />,
      }}
      toastOptions={{
        unstyled: true,
        duration: 4000,
        classNames: {
          toast:
            "group pointer-events-auto flex w-[calc(100vw-1.5rem)] max-w-sm items-start gap-3 rounded-lg border border-ep-line-strong border-l-4 bg-ep-pass py-3 pl-3 pr-10 font-ep text-ep-ink shadow-[0_8px_24px_-12px_rgba(21,19,30,0.35)] sm:w-96",
          icon: "mt-0.5 flex shrink-0 items-center",
          content: "flex min-w-0 flex-1 flex-col gap-0.5",
          title: "text-sm font-semibold leading-snug text-ep-ink",
          description: "text-[0.8125rem] leading-snug text-ep-body",
          closeButton:
            "absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-md border-0 bg-transparent text-ep-mute hover:text-ep-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ep-magenta",
          actionButton:
            "ml-auto rounded-md bg-ep-ink px-2.5 py-1 text-xs font-semibold text-white hover:bg-ep-ink-2",
          success: "!border-l-ep-success",
          error: "!border-l-ep-danger",
          warning: "!border-l-ep-signal",
          info: "!border-l-ep-cobalt",
        },
      }}
    />
  );
}
