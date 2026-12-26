import { GoogleSignIn } from "./GoogleSignIn";
import { useState, type FormEvent } from "react";

export type Identity = {
  sessionId: string;
  authProvider: "firebase" | "local" | "site";
  googleClientId?: string;
  account: {
    provider: "google" | "firebase" | "local";
    email: string;
    expires?: number;
  } | null;
};
type Grant = { token: string; expires: number };
type Mode = "login" | "signup" | "reset";

function reloadAccount(hash: string) {
  if ("BroadcastChannel" in window) {
    const channel = new BroadcastChannel("twiggy:account");
    channel.postMessage("refresh");
    channel.close();
  }
  history.replaceState(null, "", location.pathname + hash);
  location.reload();
}

export function Account({ state, go }: { state: Identity; go: (route: string) => void }) {
  const { account, authProvider, sessionId } = state;
  const [mode, change] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, repeat] = useState("");
  const [visible, reveal] = useState(false);
  const [error, warn] = useState("");
  const [notice, inform] = useState("");
  const [busy, wait] = useState(false);
  const [grant, setGrant] = useState<Grant>();
  const signup = mode === "signup",
    reset = mode === "reset";
  const label = signup ? "Create account" : reset ? "Send reset link" : "Sign in";
  function switchTo(value: Mode) {
    change(value);
    warn("");
    inform("");
    setPassword("");
    repeat("");
    reveal(false);
  }
  async function run(
    action: Mode | "logout" | "mcp-token" | "revoke" | "google",
    credential?: string,
  ) {
    if (busy) return;
    wait(true);
    warn("");
    inform("");
    try {
      const path = action === "revoke" ? "mcp-token" : action;
      const result = await fetch("/api/auth/" + path, {
        method: action === "revoke" ? "DELETE" : "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Twiggy-Session": sessionId,
          "X-Twiggy-Browser": "1",
        },
        body: JSON.stringify(
          action === "google"
            ? { credential }
            : account
              ? {}
              : reset
                ? { email }
                : { email, password },
        ),
      });
      const data = await result.json();
      if (!result.ok) {
        if (
          result.status === 401 &&
          ((action !== "login" && action !== "google") || data.error?.startsWith("Session changed"))
        ) {
          location.reload();
          return;
        }
        warn(data.error || "Please try again.");
        return;
      }
      if (action === "reset") {
        switchTo("login");
        inform("If this email is registered, check your inbox for a reset link.");
        return;
      }
      if (action === "mcp-token") {
        setGrant(data);
        return;
      }
      if (action === "revoke") {
        setGrant(undefined);
        inform("MCP access revoked.");
        return;
      }
      reloadAccount(action === "logout" ? "#account" : "#order");
    } catch {
      warn("Could not reach Twiggy. Check your connection and try again.");
    } finally {
      wait(false);
    }
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    if (signup && password.trim().length < 12) {
      warn("Use at least 12 characters in your password.");
      return;
    }
    if (signup && confirm !== password) {
      warn("The passwords do not match.");
      return;
    }
    void run(mode);
  }
  const messages = (
    <>
      {error && (
        <p className="mk-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="mk-notice" role="status">
          {notice}
        </p>
      )}
    </>
  );
  const managed = authProvider === "site";
  const endpoint = location.origin + (managed ? "/api/mcp" : "/mcp");
  const provider =
    account?.provider === "google"
      ? "Google account"
      : managed
        ? "Guest session"
        : authProvider === "firebase"
          ? "Firebase Authentication"
          : "Twiggy account";
  const google =
    !account && state.googleClientId && !reset ? (
      <>
        <GoogleSignIn
          clientId={state.googleClientId}
          nonce={sessionId}
          submit={(credential) => void run("google", credential)}
        />
        <small>
          First time here? Google sign-in creates your account and keeps this guest cart. Returning
          customers open their saved cart.
        </small>
      </>
    ) : null;
  return account || managed ? (
    <section className="mk-stack mk-account">
      <div className="mk-account-card mk-stack">
        <strong>{provider}</strong>
        <h2>{account ? "Your account" : "Sign in or sign up"}</h2>
        {!account &&
          (google || (
            <p role="status">Google sign-in isn't set up yet. You can still order as a guest.</p>
          ))}
        {busy && !account && <p role="status">Signing in…</p>}
        <p data-account-email>{account?.email || "This cart is saved in your guest workspace."}</p>
        <small>
          {account
            ? "Your profile, cart and orders are saved." +
              (account.expires
                ? " Signed in until " + new Date(account.expires).toLocaleString("en-IN") + "."
                : "")
            : "Guest access lasts up to 30 days on this device."}
        </small>
        <div className="mk-wrap">
          <button className="mk-primary" onClick={() => go("profile")}>
            Delivery & diet
          </button>
          <button onClick={() => go("history")}>View orders</button>
          {account ? (
            <button disabled={busy} onClick={() => run("logout")}>
              Sign out
            </button>
          ) : (
            <button onClick={() => go("dishes")}>Order as guest</button>
          )}
        </div>
      </div>
      <button className="mk-browse" onClick={() => go("restaurant")}>
        Restaurant admin <span>→</span>
      </button>
      {messages}
      <details className="mk-account-card">
        <summary>Connect an MCP assistant</summary>
        <div className="mk-stack">
          {managed && (
            <small>Connect an MCP client using the HTTP endpoint below and a bearer token.</small>
          )}
          <p>
            Use Streamable HTTP at <code>{endpoint}</code>. Only share a token with an assistant you
            trust. It can read your delivery details and manage simulated orders.
          </p>
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(endpoint);
                inform("MCP endpoint copied.");
              } catch {
                warn("Select the endpoint and copy it manually.");
              }
            }}
          >
            Copy endpoint
          </button>
          <small>
            Use the Authorization header with Bearer followed by a space and your token. Tokens
            expire in one hour. A new token replaces the previous one. Revoke access when you
            finish.
          </small>
          {grant && (
            <>
              <label>
                Bearer token
                <input
                  aria-label="Bearer token"
                  readOnly
                  value={grant.token}
                  onFocus={(e) => e.target.select()}
                />
              </label>
              <small>
                Expires {new Date(grant.expires).toLocaleTimeString()}. This token is shown once.
              </small>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(grant.token);
                    inform("Token copied.");
                  } catch {
                    warn("Select and copy the token manually.");
                  }
                }}
              >
                Copy token
              </button>
            </>
          )}
          <div className="mk-wrap">
            <button disabled={busy} onClick={() => run("mcp-token")}>
              {grant ? "Replace token" : "Create token"}
            </button>
            <button disabled={busy} onClick={() => run("revoke")}>
              Revoke token
            </button>
          </div>
        </div>
      </details>
    </section>
  ) : (
    <section className="mk-account mk-account-card mk-stack">
      <strong>{provider}</strong>
      <h2>{signup ? "Create your account" : reset ? "Reset your password" : "Welcome back"}</h2>
      <p>
        {signup
          ? "Keep this guest cart, orders and preferences in your new account."
          : reset
            ? "Enter the email you used to sign up."
            : "Sign in to restore your saved cart and orders. Your current guest cart will be replaced."}
      </p>
      {google}
      <form className="mk-form" onSubmit={submit}>
        <label>
          Email address
          <input
            required
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </label>
        {!reset && (
          <>
            <label>
              Password
              <input
                required
                name="password"
                type={visible ? "text" : "password"}
                autoComplete={signup ? "new-password" : "current-password"}
                minLength={signup ? 12 : 1}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            {signup && (
              <>
                <small>Use at least 12 characters. A long, unique passphrase works well.</small>
                <label>
                  Confirm password
                  <input
                    required
                    name="confirm"
                    type={visible ? "text" : "password"}
                    autoComplete="new-password"
                    maxLength={128}
                    value={confirm}
                    onChange={(e) => repeat(e.target.value)}
                  />
                </label>
              </>
            )}
            <div className="mk-row">
              <label className="mk-reveal">
                <input
                  type="checkbox"
                  checked={visible}
                  onChange={(e) => reveal(e.target.checked)}
                />{" "}
                Show password
              </label>
              {!signup && authProvider === "firebase" && (
                <button
                  type="button"
                  className="mk-link"
                  disabled={busy}
                  onClick={() => switchTo("reset")}
                >
                  Forgot password?
                </button>
              )}
            </div>
          </>
        )}
        {messages}
        <button className="mk-primary" type="submit" disabled={busy}>
          {busy ? "Please wait…" : label}
        </button>
      </form>
      <div className="mk-row">
        <button
          className="mk-link"
          disabled={busy}
          onClick={() => switchTo(signup || reset ? "login" : "signup")}
        >
          {signup || reset ? "Back to sign in" : "Sign up"}
        </button>
        <button className="mk-link" disabled={busy} onClick={() => go("order")}>
          Continue as guest →
        </button>
      </div>
      <button className="mk-browse" onClick={() => go("restaurant")}>
        Restaurant admin <span>→</span>
      </button>
    </section>
  );
}
