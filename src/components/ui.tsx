import type { ComponentProps, ReactNode } from "react";

export function Card({ className = "", ...props }: ComponentProps<"div">) {
  return <div className={`rounded-md border border-border bg-surface ${className}`} {...props} />;
}

export function Field({ label, hint, ...input }: { label: string; hint?: string } & ComponentProps<"input">) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-medium text-muted">{label}</span>
      <input
        className="rounded border border-border bg-bg px-2.5 py-1.5 text-sm outline-none focus:border-accent focus:ring-1 focus:ring-accent"
        {...input}
      />
      {hint ? <span className="text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

export function Button({
  variant = "primary",
  className = "",
  ...props
}: { variant?: "primary" | "secondary" } & ComponentProps<"button">) {
  const base = "inline-flex items-center justify-center gap-2 rounded px-3 py-1.5 text-sm font-medium disabled:opacity-60";
  const styles =
    variant === "primary"
      ? "bg-accent text-accent-contrast hover:opacity-90"
      : "border border-border bg-surface text-text hover:bg-surface-2";
  return <button className={`${base} ${styles} ${className}`} {...props} />;
}

export function Alert({ kind, children }: { kind: "error" | "info"; children: ReactNode }) {
  const styles =
    kind === "error"
      ? "border-negative/40 bg-negative/10 text-negative"
      : "border-accent/40 bg-accent/10 text-text";
  return (
    <p role={kind === "error" ? "alert" : "status"} className={`rounded border px-3 py-2 text-sm ${styles}`}>
      {children}
    </p>
  );
}
