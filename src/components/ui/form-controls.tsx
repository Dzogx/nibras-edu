"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/* ---------- Label ---------- */

export function Label({
  className,
  children,
  required,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement> & { required?: boolean }) {
  return (
    <label
      className={cn("mb-1.5 block text-sm font-semibold text-ink-700", className)}
      {...props}
    >
      {children}
      {required ? <span className="ms-1 text-red-600" aria-hidden>*</span> : null}
    </label>
  );
}

/* ---------- Input ---------- */

const inputBase =
  "flex h-10 w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-sm text-ink-900 shadow-[0_1px_2px_rgb(17_24_39/0.04)] transition-colors placeholder:text-ink-500/70 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:bg-sand-100";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input ref={ref} className={cn(inputBase, className)} {...props} />
  ),
);
Input.displayName = "Input";

/* ---------- Textarea ---------- */

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, rows = 3, ...props }, ref) => (
  <textarea
    ref={ref}
    rows={rows}
    className={cn(inputBase, "min-h-[80px] py-2.5 leading-relaxed", className)}
    {...props}
  />
));
Textarea.displayName = "Textarea";

/* ---------- Select ---------- */

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <div className="relative">
    <select
      ref={ref}
      className={cn(inputBase, "appearance-none pe-9 cursor-pointer", className)}
      {...props}
    >
      {children}
    </select>
    <ChevronDown
      className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-ink-500"
      aria-hidden
    />
  </div>
));
Select.displayName = "Select";

/* ---------- Checkbox ---------- */

export const Checkbox = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    type="checkbox"
    className={cn(
      "size-4 cursor-pointer rounded border-sand-300 text-brand-700 accent-brand-700 focus:ring-2 focus:ring-brand-500/30",
      className,
    )}
    {...props}
  />
));
Checkbox.displayName = "Checkbox";

/* ---------- Switch ---------- */

export function Switch({
  checked,
  onCheckedChange,
  label,
  id,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label?: string;
  id?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      id={id}
      aria-checked={checked}
      aria-label={label}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors",
        checked ? "bg-brand-600" : "bg-sand-300",
      )}
    >
      <span
        className={cn(
          "absolute start-0.5 inline-block size-5 rounded-full bg-white shadow transition-transform",
          checked ? "transform translate-x-[-20px] rtl:translate-x-[-20px] ltr:translate-x-[20px]" : "",
        )}
      />
    </button>
  );
}

/* ---------- رسالة خطأ الحقل ---------- */

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1.5 text-xs font-medium text-red-600" role="alert">
      {message}
    </p>
  );
}
