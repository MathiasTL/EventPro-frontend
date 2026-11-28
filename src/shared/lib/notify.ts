import { toast } from "sonner";

type NotifyOptions = { description?: string; duration?: number; id?: string | number };

const ERROR_DURATION = 6000;

/** Thin wrapper over sonner so feature code never imports the toast library directly. */
export const notify = {
  success: (title: string, options?: NotifyOptions) => toast.success(title, options),
  error: (title: string, options?: NotifyOptions) => toast.error(title, { duration: ERROR_DURATION, ...options }),
  warning: (title: string, options?: NotifyOptions) => toast.warning(title, { duration: ERROR_DURATION, ...options }),
  info: (title: string, options?: NotifyOptions) => toast.info(title, options),
  promise: toast.promise,
  dismiss: toast.dismiss,
};
