"use client";

import { useFormStatus } from "react-dom";
import LoadingSpinner from "@/components/LoadingSpinner";

export default function SubmitButton({
  children,
  pendingText,
  disabled = false,
  className = "",
  spinnerSize = "sm",
  icon = null,
  type = "submit",
  ...props
}) {
  const { pending } = useFormStatus();

  const isDisabled = disabled || pending;

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={pending}
      className={`inline-flex items-center justify-center gap-2 transition ${
        pending ? "cursor-not-allowed opacity-75" : ""
      } ${className}`}
      {...props}
    >
      {pending ? (
        <>
          <LoadingSpinner size={spinnerSize} />
          <span>{pendingText || children || "Please wait…"}</span>
        </>
      ) : (
        <>
          {icon}
          {children}
        </>
      )}
    </button>
  );
}
