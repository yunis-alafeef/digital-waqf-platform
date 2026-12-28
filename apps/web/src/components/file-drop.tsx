"use client";

import { useRef, useState } from "react";
import { bytes } from "@/lib/format";
import { Icon } from "./icons";

const ACCEPT = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/tiff"];
export const MAX_BYTES = 15 * 1024 * 1024;

/** منطقة سحب وإفلات للملفات مع التحقق من النوع والحجم في المتصفح قبل الرفع. */
export function FileDrop({ file, onFile, error }: { file: File | null; onFile: (f: File | null, problem?: string) => void; error?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const accept = (f?: File) => {
    if (!f) return;
    if (!ACCEPT.includes(f.type)) return onFile(null, "نوع الملف غير مسموح — PDF أو صورة (JPG/PNG/WEBP/TIFF)");
    if (f.size > MAX_BYTES) return onFile(null, "حجم الملف يتجاوز 15 ميجابايت");
    onFile(f);
  };
  if (file) return (
    <div className="file-pill">
      <span className="icon-tile gold"><Icon name={file.type === "application/pdf" ? "document" : "eye"} size={18} /></span>
      <div className="meta"><strong>{file.name}</strong><span>{bytes(file.size)} · {file.type === "application/pdf" ? "PDF" : "صورة"}</span></div>
      <button type="button" className="icon-btn" onClick={() => onFile(null)} aria-label="إزالة الملف"><Icon name="close" size={16} /></button>
    </div>
  );
  return (
    <div>
      <div role="button" tabIndex={0} className={`dropzone ${drag ? "drag" : ""}`} data-invalid={error ? true : undefined}
        onClick={() => input.current?.click()} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); accept(e.dataTransfer.files[0]); }}>
        <span className="dropzone-icon"><Icon name="upload" size={22} /></span>
        <strong>اسحب الملف هنا أو انقر للاختيار</strong>
        <span className="xs">PDF أو صورة ممسوحة — حتى 15 ميجابايت</span>
        <input ref={input} type="file" hidden accept={ACCEPT.join(",")} onChange={(e) => { accept(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
      {error && <span className="field-error mt-2"><Icon name="alert" size={13} />{error}</span>}
    </div>
  );
}
