"use client";

import { useState } from "react";

export function CopyLink({ url, shareText }: { url: string; shareText: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        className="btn-primary"
        onClick={async () => {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? "Lien copié ✓" : "Copier mon lien"}
      </button>
      <a className="btn-ghost text-center" href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${url}`)}`} target="_blank" rel="noreferrer">
        Envoyer par WhatsApp
      </a>
    </div>
  );
}
