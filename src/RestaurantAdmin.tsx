import { useState, useEffect, useCallback } from "react";
import type { Identity } from "./Account";

type Venue = { id: string; name: string; city: string };
type Access = { owner: boolean; restaurants: Venue[] };
type Ticket = {
  id: string;
  created: number;
  items: { name: string; quantity: number; price: number }[];
  total: number;
  status: string;
  next: string | null;
};
type Queue = {
  orders: Ticket[];
  members: { id: string; label: string | null; expires: number | null }[];
};
type Invitation = { code: string; expires: number };
type Send = <T>(body: Record<string, string>) => Promise<T>;
const price = (x: number) => "₹" + x.toLocaleString("en-IN");
const actions: Record<string, string> = {
  Accepted: "Accept order",
  Preparing: "Start preparing",
  "Out for delivery": "Send for delivery",
  Delivered: "Mark delivered",
};
const when = (time: number) =>
  new Date(time).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
function QueuePanel({ send, venue, owner }: { send: Send; venue: Venue; owner: boolean }) {
  const [queue, setQueue] = useState<Queue>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [refetch, refresh] = useState(0);
  const [invite, setInvite] = useState<Invitation>();
  const [copied, copy] = useState(false);
  const [all, setAll] = useState(false);
  const restaurant = venue.id;
  useEffect(() => {
    let stopped = false,
      timer: number;
    async function load() {
      try {
        const data = await send<Queue>({ action: "queue", restaurant });
        if (!stopped) setQueue(data);
      } catch (err) {
        if (!stopped) {
          setQueue(undefined);
          setError((err as Error).message);
        }
      }
      if (!stopped) timer = window.setTimeout(() => void load(), document.hidden ? 20000 : 4000);
    }
    if (!busy) void load();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [send, restaurant, busy, refetch]);
  async function perform(input: Record<string, string>) {
    setBusy(true);
    setError("");
    try {
      const result = await send<Invitation>({ ...input, restaurant });
      if (input.action === "invite") {
        setInvite(result);
        copy(false);
      }
      if (input.action === "revoke") setInvite(undefined);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
      refresh((n) => n + 1);
    }
  }
  const active = queue?.orders.filter((o) => o.next) ?? [];
  const tickets = all ? (queue?.orders ?? []) : active;
  return (
    <>
      <div className="mk-row">
        <div>
          <small>
            {venue.city} · {venue.id}
          </small>
          <h3>{venue.name}</h3>
        </div>
        <button
          disabled={busy}
          onClick={() => {
            setError("");
            refresh((n) => n + 1);
          }}
        >
          Refresh
        </button>
      </div>
      {owner && (
        <details className="mk-guide">
          <summary>Manage restaurant admins</summary>
          <div className="mk-stack">
            <p>
              Give a manager access to {venue.name} only. Share the code privately. They can sign
              in, open Restaurant admin and enter it once within 24 hours.
            </p>
            <button disabled={busy} onClick={() => perform({ action: "invite" })}>
              Create invite code
            </button>
            {invite && (
              <div className="mk-line">
                <label>
                  One-time code
                  <input readOnly value={invite.code} onFocus={(e) => e.currentTarget.select()} />
                </label>
                <small>Expires {when(invite.expires)}. Save it before leaving this page.</small>
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(invite.code);
                      copy(true);
                    } catch {
                      setError("Select the code and copy it manually.");
                    }
                  }}
                >
                  {copied ? "Copied" : "Copy code"}
                </button>
              </div>
            )}
            {queue?.members.map((member) => (
              <div key={member.id} className="mk-row">
                <span>{member.label || "Pending · expires " + when(member.expires!)}</span>
                <button
                  disabled={busy}
                  onClick={() => {
                    if (
                      window.confirm(
                        "Revoke access to " +
                          venue.name +
                          " for " +
                          (member.label || "this invite") +
                          "?",
                      )
                    )
                      void perform({ action: "revoke", id: member.id });
                  }}
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        </details>
      )}
      {error && (
        <p className="mk-error" role="alert">
          {error}
        </p>
      )}
      <div className="mk-wrap">
        <button aria-pressed={!all} onClick={() => setAll(false)}>
          Active ({active.length})
        </button>
        <button aria-pressed={all} onClick={() => setAll(true)}>
          Recent orders
        </button>
      </div>
      {!queue && !error && <p role="status">Loading orders…</p>}
      {queue && !tickets.length && (
        <div className="mk-ticket">
          <b>{all ? "No orders yet" : "No active orders"}</b>
          <small>New orders for {venue.name} will appear here automatically.</small>
        </div>
      )}
      {tickets.map((o) => (
        <section key={o.id} className="mk-ticket" data-ticket={o.id}>
          <div className="mk-row">
            <strong>{o.status}</strong>
            <small>
              #{o.id.slice(0, 8)} · {when(o.created)}
            </small>
          </div>
          {o.items.map((item, i) => (
            <div className="mk-row" key={i}>
              <span>
                {item.quantity} × {item.name}
              </span>
              <span>{price(item.quantity * item.price)}</span>
            </div>
          ))}
          <div className="mk-row">
            <b>Kitchen subtotal</b>
            <b>{price(o.total)}</b>
          </div>
          {o.next && (
            <button
              className="mk-primary"
              disabled={busy}
              onClick={() => perform({ action: "advance", order: o.id, from: o.status })}
            >
              {actions[o.next]}
            </button>
          )}
        </section>
      ))}
      <small>
        Showing this kitchen’s items from the last 50 orders. The simulator advances unattended
        orders every nine seconds.
      </small>
    </>
  );
}

export function RestaurantAdmin({
  state,
  go,
}: {
  state: Identity & { profile: { city: string } };
  go: (page: string) => void;
}) {
  const [access, setAccess] = useState<Access>();
  const [selected, select] = useState("");
  const [city, changeCity] = useState(state.profile.city);
  const [code, enter] = useState("");
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  const send = useCallback(
    async <T,>(command: Record<string, string>): Promise<T> => {
      const res = await fetch("/api/restaurant", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Twiggy-Session": state.sessionId },
        body: JSON.stringify(command),
      });
      if (res.status === 401) location.reload();
      const result = await res.json();
      if (!res.ok) throw Error(result.error || "Unable to load restaurant tools.");
      return result;
    },
    [state.sessionId],
  );
  useEffect(() => {
    if (!state.account) return;
    let active = true;
    send<Access>({ action: "list" })
      .then((data) => {
        if (active) setAccess(data);
      })
      .catch((e) => {
        if (active) warn(e.message);
      });
    return () => {
      active = false;
    };
  }, [send, !!state.account]);
  if (!state.account)
    return (
      <section className="mk-stack mk-account-card">
        <strong>For restaurants</strong>
        <h2>Restaurant admin</h2>
        <p>
          Sign in with your own account to see incoming orders and update their status. New managers
          need a code from the site owner.
        </p>
        <button className="mk-primary" onClick={() => go("account")}>
          Sign in or sign up
        </button>
        <button onClick={() => go("dishes")}>Order food instead</button>
      </section>
    );
  const cities = [...new Set(access?.restaurants.map((r) => r.city))];
  const current = cities.includes(city) ? city : cities[0];
  const kitchens = access?.restaurants.filter((r) => r.city === current) ?? [];
  const venue = kitchens.find((r) => r.id === selected) ?? kitchens[0];
  return (
    <section className="mk-stack mk-admin">
      <div>
        <strong>{access?.owner ? "Site owner" : "For restaurants"}</strong>
        <h2>Restaurant admin</h2>
      </div>
      {error && (
        <p role="alert" className="mk-error">
          {error}
        </p>
      )}
      {!access && !error && <p role="status">Checking your access…</p>}
      {venue && (
        <div className="mk-form">
          <div className="mk-fields">
            <label>
              Restaurant city
              <select
                value={current}
                onChange={(e) => {
                  changeCity(e.target.value);
                  select("");
                }}
              >
                {cities.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Restaurant
              <select value={venue.id} onChange={(e) => select(e.target.value)}>
                {kitchens.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} · {r.id}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <QueuePanel key={venue.id} venue={venue} send={send} owner={!!access?.owner} />
        </div>
      )}
      {access && !access.owner && (
        <details open={!venue} className="mk-guide">
          <summary>Join a restaurant</summary>
          <form
            className="mk-form"
            onSubmit={async (e) => {
              e.preventDefault();
              wait(true);
              warn("");
              try {
                const next = await send<Access>({ action: "join", code: code.trim() });
                const added = next.restaurants.find(
                  (r) => !access.restaurants.some((old) => old.id === r.id),
                );
                if (added) {
                  select(added.id);
                  changeCity(added.city);
                }
                setAccess(next);
                enter("");
              } catch (err) {
                warn((err as Error).message);
              } finally {
                wait(false);
              }
            }}
          >
            <p>
              Ask the site owner for a private invite code. Joining shares your account email with
              the owner.
            </p>
            <label>
              Restaurant invite code
              <input
                required
                maxLength={36}
                minLength={36}
                value={code}
                onChange={(e) => enter(e.target.value)}
                autoComplete="off"
              />
            </label>
            <button disabled={busy} className="mk-primary">
              Join restaurant
            </button>
          </form>
        </details>
      )}
      <button onClick={() => go("dishes")}>Back to ordering</button>
    </section>
  );
}
