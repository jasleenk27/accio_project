import { useEffect, useRef, useState } from "react";

type GoogleId = {
  initialize: (opts: {
    client_id: string;
    nonce: string;
    callback: (response: { credential: string }) => void;
    auto_select: boolean;
  }) => void;
  renderButton: (element: HTMLElement, options: Record<string, unknown>) => void;
};
let library: Promise<GoogleId> | undefined;
function load() {
  return (library ??= new Promise<GoogleId>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => {
      const id = (window as Window & { google?: { accounts: { id: GoogleId } } }).google?.accounts
        ?.id;
      if (id) resolve(id);
      else reject();
    };
    script.onerror = () => {
      library = undefined;
      reject();
    };
    document.head.appendChild(script);
  }));
}
export function GoogleSignIn({
  clientId,
  nonce,
  submit,
}: {
  clientId: string;
  nonce: string;
  submit: (credential: string) => void;
}) {
  const slot = useRef<HTMLDivElement>(null);
  const handler = useRef(submit);
  handler.current = submit;
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    const timeout = window.setTimeout(() => {
      if (active) {
        active = false;
        library = undefined;
        setFailed(true);
      }
    }, 12000);
    load()
      .then((id) => {
        if (!active || !slot.current) return;
        clearTimeout(timeout);
        setLoading(false);
        id.initialize({
          client_id: clientId,
          nonce,
          auto_select: false,
          callback: ({ credential }) => {
            if (active) handler.current(credential);
          },
        });
        id.renderButton(slot.current, {
          theme: "filled_black",
          type: "standard",
          shape: "pill",
          text: "continue_with",
          size: "large",
          width: Math.min(340, slot.current.clientWidth),
        });
      })
      .catch(() => {
        clearTimeout(timeout);
        if (active) {
          library = undefined;
          setFailed(true);
        }
      });
    return () => {
      clearTimeout(timeout);
      active = false;
    };
  }, [clientId, nonce, retry]);
  return failed ? (
    <div className="mk-stack">
      <small role="alert">
        Google sign-in could not load. Check your connection and try again.
      </small>
      <button
        onClick={() => {
          setFailed(false);
          setLoading(true);
          setRetry((r) => r + 1);
        }}
      >
        Retry Google sign-in
      </button>
    </div>
  ) : (
    <>
      {loading && <small role="status">Loading Google sign-in…</small>}
      <div ref={slot} className="mk-google" />
    </>
  );
}
