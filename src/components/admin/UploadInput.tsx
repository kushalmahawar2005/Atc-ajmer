"use client";

import { useRef, useState } from "react";

/**
 * A URL field with an upload button next to it. Uploading stores the file in
 * the database (POST /admin/upload) and fills in its /media/<id> URL, so
 * admins never need server access to change a banner or add a PDF.
 */
export default function UploadInput({
  id,
  name,
  kind,
  defaultValue,
  placeholder,
  required,
}: {
  id: string;
  name: string;
  kind: "image" | "file";
  defaultValue?: string;
  placeholder?: string;
  required?: boolean;
}) {
  const [value, setValue] = useState(defaultValue ?? "");
  const [status, setStatus] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function upload(file: File) {
    setStatus("Uploading…");
    const body = new FormData();
    body.append("file", file);
    try {
      const response = await fetch("/admin/upload", { method: "POST", body });
      const result = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !result.url) throw new Error(result.error ?? "Upload failed");
      setValue(result.url);
      setStatus("Uploaded ✓");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Upload failed");
    }
  }

  return (
    <div>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <input
          id={id}
          name={name}
          type="text"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={placeholder}
          required={required}
          style={{ flex: 1 }}
        />
        <button
          type="button"
          className="adm-btn adm-btn-ghost adm-btn-sm"
          onClick={() => fileRef.current?.click()}
        >
          <i className="fas fa-upload" aria-hidden="true" /> Upload
        </button>
        <input
          ref={fileRef}
          type="file"
          hidden
          accept={kind === "image" ? "image/png,image/jpeg,image/webp,image/gif,image/avif" : "application/pdf"}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void upload(file);
            event.target.value = "";
          }}
        />
      </div>
      {status && <div className="adm-muted" style={{ marginTop: 6, fontSize: 12 }}>{status}</div>}
      {kind === "image" && value && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={value}
          alt=""
          style={{ marginTop: 8, maxWidth: 260, maxHeight: 120, borderRadius: 6, objectFit: "contain", background: "#f3f4f6" }}
        />
      )}
    </div>
  );
}
