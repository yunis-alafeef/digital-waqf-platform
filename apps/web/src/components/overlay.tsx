"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Icon, type IconName } from "./icons";
import { Alert, Button, TextArea } from "./ui";

/* ---------- Modal & Drawer ---------- */
type ModalProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  icon?: IconName;
  danger?: boolean;
  size?: "sm" | "md" | "lg";
  drawer?: boolean;
  children: ReactNode;
  footer?: ReactNode;
  onSubmit?: (e: FormEvent) => void;
  error?: string | null;
  busy?: boolean;
};

/** نافذة منبثقة بحركة دخول/خروج، تحبس التركيز، تغلق بـ Esc، وتتحول لورقة سفلية على الجوال. */
export function Modal({ open, onClose, title, description, icon, danger, size = "md", drawer, children, footer, onSubmit, error, busy }: ModalProps) {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) { lastFocus.current = document.activeElement as HTMLElement; setMounted(true); setClosing(false); }
    else if (mounted) { setClosing(true); const t = setTimeout(() => { setMounted(false); setClosing(false); lastFocus.current?.focus?.(); }, 200); return () => clearTimeout(t); }
  }, [open, mounted]);

  useEffect(() => {
    if (!mounted || closing) return;
    const panel = panelRef.current;
    const first = panel?.querySelector<HTMLElement>("input:not([type=hidden]):not([disabled]), select, textarea, button[data-autofocus]");
    setTimeout(() => (first ?? panel)?.focus(), 60);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
      if (e.key === "Tab" && panel) {
        const items = [...panel.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex='-1'])")];
        if (!items.length) return;
        const [a, b] = [items[0], items[items.length - 1]];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); b.focus(); }
        else if (!e.shiftKey && document.activeElement === b) { e.preventDefault(); a.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [mounted, closing, onClose, busy]);

  if (!mounted || typeof document === "undefined") return null;

  const Body = onSubmit ? "form" : "div";
  const content = (
    <div className={`overlay ${drawer ? "drawer-overlay" : ""} ${closing ? "closing" : ""}`} onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div ref={panelRef} className={drawer ? "drawer" : `modal ${size !== "md" ? size : ""}`} role="dialog" aria-modal="true" aria-labelledby="modal-title" tabIndex={-1}>
        <Body className="contents" style={{ display: "contents" }} onSubmit={onSubmit ? (e: FormEvent) => { e.preventDefault(); onSubmit(e); } : undefined} noValidate>
          <div className="modal-head">
            {icon && <div className={`modal-icon ${danger ? "danger" : ""}`}><Icon name={icon} size={20} /></div>}
            <div><h2 id="modal-title">{title}</h2>{description && <p>{description}</p>}</div>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="إغلاق" disabled={busy}><Icon name="close" /></button>
          </div>
          <div className="modal-body">
            {error && <div className="mb-4"><Alert tone="danger">{error}</Alert></div>}
            {children}
          </div>
          {footer && <div className="modal-foot">{footer}</div>}
        </Body>
      </div>
    </div>
  );
  return createPortal(content, document.body);
}

/** تذييل قياسي للنماذج: إلغاء + حفظ. */
export function FormFooter({ onCancel, submitting, submitLabel = "حفظ", hint, icon = "check", variant = "primary" }: { onCancel: () => void; submitting?: boolean; submitLabel?: string; hint?: string; icon?: IconName; variant?: "primary" | "gold" | "danger" }) {
  return (
    <>
      {hint && <span className="hint">{hint}</span>}
      <Button onClick={onCancel} disabled={submitting} variant="ghost">إلغاء</Button>
      <Button type="submit" variant={variant} icon={icon} loading={submitting}>{submitLabel}</Button>
    </>
  );
}

/* ---------- Confirm ---------- */
type ConfirmOptions = { title: string; description?: ReactNode; confirmLabel?: string; danger?: boolean; icon?: IconName; reason?: { label: string; required?: boolean; placeholder?: string } };
type ConfirmFn = (options: ConfirmOptions) => Promise<{ confirmed: boolean; reason?: string }>;

/* ---------- Toast ---------- */
type Toast = { id: number; tone: "success" | "error" | "info"; title: string; description?: string; reference?: string; leaving?: boolean };
type ToastFn = (t: Omit<Toast, "id">) => void;

const Ctx = createContext<{ toast: ToastFn; confirm: ConfirmFn } | null>(null);

export function OverlayProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [confirmState, setConfirmState] = useState<(ConfirmOptions & { resolve: (r: { confirmed: boolean; reason?: string }) => void }) | null>(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string>();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const toast = useCallback<ToastFn>((t) => {
    const id = Date.now() + Math.random();
    setToasts((list) => [...list.slice(-3), { ...t, id }]);
    setTimeout(() => setToasts((list) => list.map((x) => (x.id === id ? { ...x, leaving: true } : x))), t.reference ? 6500 : 4200);
    setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), (t.reference ? 6500 : 4200) + 240);
  }, []);

  const confirm = useCallback<ConfirmFn>((options) => new Promise((resolve) => { setReason(""); setReasonError(undefined); setConfirmState({ ...options, resolve }); }), []);
  const closeConfirm = (confirmed: boolean) => {
    if (confirmed && confirmState?.reason?.required && reason.trim().length < 3) { setReasonError("يرجى كتابة السبب (3 أحرف على الأقل)"); return; }
    confirmState?.resolve({ confirmed, reason: reason.trim() || undefined });
    setConfirmState(null);
  };

  const icons = { success: "checkCircle", error: "alert", info: "info" } as const;
  return (
    <Ctx.Provider value={{ toast, confirm }}>
      {children}
      <Modal open={Boolean(confirmState)} onClose={() => closeConfirm(false)} title={confirmState?.title ?? ""} description={confirmState?.description} icon={confirmState?.icon ?? (confirmState?.danger ? "alert" : "info")} danger={confirmState?.danger} size="sm"
        onSubmit={() => closeConfirm(true)}
        footer={<><Button variant="ghost" onClick={() => closeConfirm(false)}>تراجع</Button><Button type="submit" data-autofocus variant={confirmState?.danger ? "danger" : "primary"}>{confirmState?.confirmLabel ?? "تأكيد"}</Button></>}>
        {confirmState?.reason ? <TextArea label={confirmState.reason.label} required={confirmState.reason.required} placeholder={confirmState.reason.placeholder} value={reason} onChange={(e) => { setReason(e.target.value); setReasonError(undefined); }} error={reasonError} rows={3} /> : <p className="muted">هل تريد المتابعة؟ سيتم تسجيل هذه العملية في سجل التدقيق.</p>}
      </Modal>
      {mounted && createPortal(
        <div className="toasts" aria-live="polite" aria-atomic="false">
          {toasts.map((t) => (
            <div key={t.id} className={`toast ${t.tone} ${t.leaving ? "leaving" : ""}`} role="status">
              <span className="toast-icon"><Icon name={icons[t.tone]} size={16} /></span>
              <div className="grow"><strong>{t.title}</strong>{t.description && <p>{t.description}</p>}{t.reference && <span className="ref">{t.reference}</span>}</div>
              <button className="icon-btn" style={{ width: 26, height: 26, color: "#8ea0b8" }} onClick={() => setToasts((l) => l.filter((x) => x.id !== t.id))} aria-label="إغلاق"><Icon name="close" size={14} /></button>
            </div>
          ))}
        </div>, document.body)}
    </Ctx.Provider>
  );
}

export function useOverlay() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useOverlay must be inside OverlayProvider");
  return ctx;
}
