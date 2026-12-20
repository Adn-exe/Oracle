import { Podium, FormatFields } from "./Podium";
import {
  initialResults,
  normalizeResults,
  placeLabel,
  ranks,
} from "../podium.mjs";
import React, { useState as state, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import { DateTime as DT } from "luxon";
import {
  LayoutDashboard,
  CalendarDays,
  CalendarPlus,
  Clock3,
  History,
  Settings2,
  Settings,
  Search,
  Bell,
  Plus,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ArrowUpRight,
  ArrowRight,
  Menu,
  X,
  Radio,
  Users,
  CheckCircle2,
  CalendarCheck,
  CalendarClock,
  Megaphone,
  Timer,
  Activity,
  Pencil,
  Send,
  Eye,
  Save,
  Trophy,
  LogOut,
  Check,
  Upload,
  SlidersHorizontal,
  Triangle,
  CalendarRange,
  ClipboardList,
  ExternalLink,
  Hash,
  AlarmClock,
  PanelLeft,
  ArrowLeft,
  Bot,
  Calendar,
  Trash2,
} from "lucide-react";
import {
  status,
  fields,
  medals,
  zone,
  categories,
  states,
  defaults,
  labels,
  packet,
  updateDetails,
  validOverviewUrl,
  channelNames,
  time,
  plan,
} from "../common.mjs";
import { DiscordCard } from "./DiscordCard";
import "./style.css";
const nav = [
  "Overview",
  "Events",
  "Create Event",
  "Scheduled Notifications",
  "Announcement History",
  "Discord Configuration",
  "Settings",
  "Recent Activity",
  "Search",
  "Event Details",
  "Edit Event",
  "Publish Results",
];
const icons = [
  LayoutDashboard,
  CalendarDays,
  CalendarPlus,
  Clock3,
  History,
  Discord,
  Settings,
];
function Discord() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor">
      <path
        d="M20 5q-2-1-5-1l-.5 1.3a14 14 0 0 0-5 0L9 4Q6 4 4 5 0 11 1 18q2 2 6 2.5L8 19l-2-1 1-.7q5 2.2 10 0l1 .7-2 1 1 1.5q4-.5 6-2.5 1-7-3-13M8.5 15a2 2.4 0 1 1 0-4.8 2 2.4 0 1 1 0 4.8m7 0a2 2.4 0 1 1 0-4.8 2 2.4 0 1 1 0 4.8"
        fillRule="evenodd"
      />
    </svg>
  );
}
const dt = (n, fmt = "MMM d, yyyy", z = zone) =>
  DT.fromMillis(n).setZone(z).toFormat(fmt);
const relative = (n) => DT.fromMillis(n).toRelative();
const blank = () => ({
  category: "Workshop",
  zone,
  registration: "Not Required",
  reminders: { ...defaults },
});
async function api(url, body?) {
  const r = await fetch(
    "/api/" + url,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  const out = await r.json();
  if (!r.ok) throw Error(out.error);
  return out;
}
function Badge({ s }) {
  return (
    <span
      className={
        "badge " +
        ({
          "Registration Open": "green",
          "Registration Closed": "orange",
          Ongoing: "green",
          Scheduled: "blue",
          Sent: "green",
          Failed: "red",
          Cancelled: "red",
        }[s] || "gray")
      }
    >
      <i />
      {s}
    </span>
  );
}
type DropdownOption = {
  value: string;
  label: string;
  hint?: string;
  disabled?: boolean;
};
function HoverDropdown({
  value,
  options,
  onChange,
  placeholder = "Select…",
  className = "",
}: {
  value: string;
  options: DropdownOption[];
  onChange: (val: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = state(false);
  const [term, setTerm] = state("");
  const wrapRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<any>(null);
  const selected = options.find((o) => o.value === value);
  const searchable = options.length > 12;
  const visible =
    searchable && term.trim()
      ? options.filter((o) =>
          o.label.toLowerCase().includes(term.trim().toLowerCase()),
        )
      : options;

  const cancelClose = () => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };
  const show = () => {
    cancelClose();
    setOpen(true);
  };
  const scheduleClose = () => {
    cancelClose();
    closeTimer.current = setTimeout(() => {
      setOpen(false);
      setTerm("");
    }, 140);
  };

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        setTerm("");
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setTerm("");
      }
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => () => cancelClose(), []);

  return (
    <div
      ref={wrapRef}
      className={"dd " + (open ? "open " : "") + className}
      onMouseEnter={show}
      onMouseLeave={scheduleClose}
    >
      <button
        type="button"
        className="ddTrigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          cancelClose();
          setOpen((v) => !v);
        }}
      >
        <span
          className={selected && selected.value !== "" ? "" : "ddPlaceholder"}
        >
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown className="ddChevron" />
      </button>
      <div className="ddMenu" role="listbox">
        {searchable && (
          <div className="ddSearchWrap">
            <Search />
            <input
              type="text"
              className="ddSearch"
              placeholder="Filter options…"
              value={term}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => setTerm(e.target.value)}
            />
          </div>
        )}
        <div className="ddList">
          {visible.length ? (
            visible.map((o) => {
              const active = o.value === value;
              return (
                <button
                  type="button"
                  key={o.value + "::" + o.label}
                  role="option"
                  aria-selected={active}
                  disabled={o.disabled}
                  className={"ddItem" + (active ? " active" : "")}
                  onClick={() => {
                    if (o.disabled) return;
                    onChange(o.value);
                    setOpen(false);
                    setTerm("");
                  }}
                >
                  <span className="ddItemText">
                    <span>{o.label}</span>
                    {o.hint && <small>{o.hint}</small>}
                  </span>
                  {active && <Check className="ddCheck" />}
                </button>
              );
            })
          ) : (
            <div className="ddEmpty">No matches</div>
          )}
        </div>
      </div>
    </div>
  );
}
function CalendarPicker({
  value,
  onChange,
  includeTime = false,
  placeholder,
  className = "",
}: {
  value: string;
  onChange: (val: string) => void;
  includeTime?: boolean;
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = state(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const parsed = value ? DT.fromISO(value) : null;
  const valid = parsed && parsed.isValid ? parsed : null;
  const [view, setView] = state(() => (valid || DT.now()).startOf("month"));

  useEffect(() => {
    if (open && valid) setView(valid.startOf("month"));
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node))
        setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const startOffset = view.weekday % 7;
  const gridStart = view.minus({ days: startOffset });
  const days = Array.from({ length: 42 }, (_, i) =>
    gridStart.plus({ days: i }),
  );
  const today = DT.now().startOf("day");

  const emit = (d: DT) => {
    onChange(
      includeTime ? d.toFormat("yyyy-MM-dd'T'HH:mm") : d.toFormat("yyyy-MM-dd"),
    );
  };
  const pickDay = (d: DT) => {
    const base =
      valid || DT.now().set({ hour: 12, minute: 0, second: 0, millisecond: 0 });
    const next = d.set({
      hour: base.hour,
      minute: base.minute,
      second: 0,
      millisecond: 0,
    });
    emit(next);
    if (!includeTime) setOpen(false);
  };
  const hour24 = valid ? valid.hour : 12;
  const minute = valid ? valid.minute : 0;
  const isPM = hour24 >= 12;
  const hour12 = hour24 % 12 || 12;
  const setTime = (h24: number, m: number) => {
    const base = valid || DT.now();
    emit(
      base.set({
        hour: Math.max(0, Math.min(23, h24)),
        minute: Math.max(0, Math.min(59, m)),
        second: 0,
        millisecond: 0,
      }),
    );
  };

  return (
    <div ref={wrapRef} className={"cal " + (open ? "open " : "") + className}>
      <button
        type="button"
        className="calTrigger"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {includeTime ? (
          <CalendarClock className="calIcon" />
        ) : (
          <Calendar className="calIcon" />
        )}
        <span className={valid ? "calVal" : "calPlaceholder"}>
          {valid
            ? valid.toFormat(
                includeTime ? "MMM d, yyyy · h:mm a" : "MMM d, yyyy",
              )
            : placeholder ||
              (includeTime ? "Choose date & time" : "Filter by date")}
        </span>
        {valid && (
          <span
            role="button"
            tabIndex={0}
            aria-label="Clear date"
            className="calClear"
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.stopPropagation();
                e.preventDefault();
                onChange("");
              }
            }}
          >
            <X />
          </span>
        )}
      </button>
      {open && (
        <div className="calPop" role="dialog" aria-label="Calendar picker">
          <div className="calHead">
            <button
              type="button"
              className="calNav"
              aria-label="Previous month"
              onClick={() => setView(view.minus({ months: 1 }))}
            >
              <ChevronLeft />
            </button>
            <strong>{view.toFormat("MMMM yyyy")}</strong>
            <button
              type="button"
              className="calNav"
              aria-label="Next month"
              onClick={() => setView(view.plus({ months: 1 }))}
            >
              <ChevronRight />
            </button>
          </div>
          <div className="calWeek">
            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>
          <div className="calGrid">
            {days.map((d) => {
              const outside = d.month !== view.month;
              const isToday = d.hasSame(today, "day");
              const isSelected = !!valid && d.hasSame(valid, "day");
              return (
                <button
                  type="button"
                  key={d.toISODate()}
                  className={
                    "calDay" +
                    (outside ? " out" : "") +
                    (isToday ? " today" : "") +
                    (isSelected ? " selected" : "")
                  }
                  onClick={() => pickDay(d)}
                >
                  {d.day}
                </button>
              );
            })}
          </div>
          {includeTime && (
            <div className="calTime">
              <div className="calTimeRow">
                <Clock3 className="calTimeIcon" />
                <div className="calTimeInputs">
                  <input
                    type="number"
                    min={1}
                    max={12}
                    aria-label="Hour"
                    value={String(hour12).padStart(2, "0")}
                    onChange={(e) => {
                      const h = Math.max(
                        1,
                        Math.min(12, +e.target.value || 12),
                      );
                      setTime((h % 12) + (isPM ? 12 : 0), minute);
                    }}
                  />
                  <span>:</span>
                  <input
                    type="number"
                    min={0}
                    max={59}
                    aria-label="Minute"
                    value={String(minute).padStart(2, "0")}
                    onChange={(e) => {
                      const m = Math.max(0, Math.min(59, +e.target.value || 0));
                      setTime(hour24, m);
                    }}
                  />
                </div>
                <div className="calAmPm">
                  <button
                    type="button"
                    className={!isPM ? "active" : ""}
                    onClick={() => setTime(hour12 % 12, minute)}
                  >
                    AM
                  </button>
                  <button
                    type="button"
                    className={isPM ? "active" : ""}
                    onClick={() => setTime((hour12 % 12) + 12, minute)}
                  >
                    PM
                  </button>
                </div>
              </div>
              <div className="calPresets">
                {[
                  ["9 AM", 9],
                  ["12 PM", 12],
                  ["6 PM", 18],
                  ["8 PM", 20],
                ].map(([label, h]: any) => (
                  <button
                    type="button"
                    key={label}
                    className={hour24 === h && minute === 0 ? "active" : ""}
                    onClick={() => setTime(h, 0)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="calFoot">
            <button
              type="button"
              className="calGhost"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
            >
              Clear
            </button>
            <button
              type="button"
              className="calToday"
              onClick={() => {
                setView(today.startOf("month"));
                pickDay(today);
              }}
            >
              Today
            </button>
            {includeTime && (
              <button
                type="button"
                className="calDone"
                onClick={() => setOpen(false)}
              >
                Done
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
function BulletListEditor({
  label,
  value,
  onChange,
  addLabel,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  addLabel: string;
  placeholder: string;
}) {
  const parse = (raw: string) => {
    const lines = String(raw || "")
      .split("\n")
      .map((l) => l.replace(/^\s*(?:[•\-*]|\d+[.)])\s+/, "").trim())
      .filter(Boolean);
    return lines.length >= 3
      ? lines
      : [...lines, ...Array(3 - lines.length).fill("")];
  };
  const [rows, setRows] = state<string[]>(() => parse(value));
  const lastEmitted = useRef(value);

  useEffect(() => {
    if (value !== lastEmitted.current) {
      lastEmitted.current = value;
      setRows(parse(value));
    }
  }, [value]);

  const emit = (next: string[]) => {
    setRows(next);
    const serialized = next
      .map((r) => r.trim())
      .filter(Boolean)
      .map((r) => "• " + r)
      .join("\n");
    lastEmitted.current = serialized;
    onChange(serialized);
  };

  return (
    <div className="fieldWrap full pointsField">
      <span className="fieldLabel">{label}</span>
      <div className="pointsList">
        {rows.map((row, idx) => (
          <div className="pointRow" key={idx}>
            <span className="pointNum" aria-hidden="true">
              {idx + 1}
            </span>
            <input
              type="text"
              value={row}
              placeholder={`${placeholder} ${idx + 1}`}
              onChange={(e) => {
                const next = [...rows];
                next[idx] = e.target.value;
                emit(next);
              }}
            />
            {rows.length > 1 && (
              <button
                type="button"
                className="pointRemove"
                aria-label={`Remove point ${idx + 1}`}
                onClick={() => emit(rows.filter((_, i) => i !== idx))}
              >
                <X />
              </button>
            )}
          </div>
        ))}
      </div>
      <div className="pointsAddWrap">
        <button
          type="button"
          className="outline pointsAdd"
          onClick={() => setRows((old) => [...old, ""])}
        >
          <Plus />
          {addLabel}
        </button>
      </div>
    </div>
  );
}
function App() {
  const [db, set] = state<any>(),
    [page, P] = state(0),
    [id, I] = state(""),
    [mobile, M] = state(false),
    [compact, C] = state(false),
    [query, Q] = state(""),
    [filter, F] = state<any>({}),
    [modal, B] = state(""),
    [msg, T] = state(""),
    [error, E] = state(""),
    [edit, A] = state<any>(blank),
    [extra, R] = state<any>({}),
    [when, W] = state(""),
    [busy, L] = state(false),
    [target, choose] = state<any>(null),
    [reminderTarget, chooseReminders] = state<any>(null),
    [selectedJob, pickJob] = state<any>(null),
    [config, H] = state<any>({}),
    [snapshot, V] = state<any>({});
  async function refresh() {
    const d = await api("data");
    set(d);
    return d;
  }
  function go(n, id = "") {
    choose(null);
    chooseReminders(null);
    pickJob(null);
    P(n);
    M(false);
    I(id);
    B("");
    Q("");
    F({});
    E("");
    R(n === 11 ? initialResults(db.events.find((e) => e.id === id)) : {});
    W("");
    window.scrollTo(0, 0);
    if (n === 2) A(blank());
    if (n === 10) A(db.events.find((e) => e.id === id));
    if (n === 5) H(db.channels);
  }
  useEffect(() => {
    const fetchData = () => refresh().catch(() => E("Could not reach Oracle."));
    fetchData();
    const interval = setInterval(fetchData, 6000);
    const key = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        B("search");
        Q("");
      }
      if (e.key === "Escape") {
        B("");
        M(false);
        E("");
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      clearInterval(interval);
      window.removeEventListener("keydown", key);
    };
  }, []);
  useEffect(() => {
    if (msg) {
      const t = setTimeout(() => T(""), 3600);
      return () => clearTimeout(t);
    }
  }, [msg]);
  async function act(action, job?) {
    if (busy) return;
    L(true);
    E("");
    try {
      const date = when
        ? DT.fromISO(when, { zone: edit.zone }).toMillis()
        : null;
      if (modal === "schedule" && !date)
        throw Error("Choose a publication time.");
      const res = await api("change", {
        action,
        id,
        version: page === 10 ? edit.version : current?.version,
        event: edit,
        config,
        destination: target?.key,
        channelId: target?.id,
        reminderChannel: reminderTarget?.key,
        reminderId: reminderTarget?.id,
        when: modal === "schedule" ? date : null,
        extra,
        job,
      });
      const fresh = await refresh();
      if (job) {
        B("");
        choose(null);
        pickJob(null);
      }
      if (action === "delete") {
        set(fresh);
        go(1);
      } else if (res.id) {
        set(fresh);
        go(9, res.id);
      }
      T(
        action === "delete"
          ? res.discord?.failed
            ? `Event deleted (${res.discord.deleted} Discord message${res.discord.deleted === 1 ? "" : "s"} removed, ${res.discord.failed} failed)`
            : res.discord?.deleted
              ? `Event deleted (${res.discord.deleted} Discord message${res.discord.deleted === 1 ? "" : "s"} removed)`
              : "Event deleted"
          : action === "retry"
            ? "Retry queued"
            : action === "channels"
              ? "Configuration saved"
              : action === "unschedule"
                ? "Publication cancelled"
                : action === "save"
                  ? "Event saved"
                  : modal === "schedule"
                    ? "Publication scheduled"
                    : db.demo
                      ? "Queued for simulation"
                      : "Queued for Discord",
      );
    } catch (err) {
      E(err.message);
    } finally {
      L(false);
    }
  }
  const toast = (error || msg) && (
    <button
      className={"toast " + (error ? "bad" : "")}
      onClick={() => {
        E("");
        T("");
      }}
    >
      {error || msg}
      <X />
    </button>
  );
  if (!db) return <center>Loading Oracle…{toast}</center>;
  if (!db.user)
    return (
      <form
        className="login panel"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api(
              "login",
              Object.fromEntries(new FormData(e.currentTarget)),
            );
            await refresh();
            go(0);
          } catch (e) {
            E(e.message);
          }
        }}
      >
        <img src="/oracle-logo.png" width="54" />
        <h1>Sign in to Oracle</h1>
        <input name="name" placeholder="Username" required />
        <input
          name="password"
          placeholder="Password"
          type="password"
          required
        />
        <button className="primary">Sign in</button>
        {toast}
      </form>
    );
  const { user, events, jobs, logs, demo } = db,
    admin = user.role === "admin",
    current = events.find((e) => e.id === id),
    find = (k) => events.find((e) => e.id === k) || {};
  const sorted = [...events].sort(
    (a, b) => time(a, "start") - time(b, "start"),
  );
  const upcoming = sorted.filter((e) =>
    ["Registration Open", "Registration Closed", "Scheduled"].includes(
      status(e),
    ),
  );
  const pending = jobs.filter((j) =>
    ["Scheduled", "Sending"].includes(j.state),
  );
  const history = jobs
    .filter((j) => !pending.includes(j) && j.state !== "Cancelled")
    .reverse();
  const sampleHistory = history.filter((j) => JSON.parse(j.extra).sample);
  const search = events.filter((e) =>
    (e.title + " " + e.category).toLowerCase().includes(query.toLowerCase()),
  );
  const failed = jobs.filter((j) => j.state === "Failed").length;
  const total = events.reduce((n, e) => n + Number(e.participants || 0), 0);
  const create = admin && (
    <button className="primary" onClick={() => go(2)}>
      <Plus />
      Create Event
    </button>
  );
  const view = (n) => (
    <button
      className="text"
      onClick={() => {
        go(n);
        if (n === 1) F({ group: 2 });
      }}
    >
      View all <ArrowRight />
    </button>
  );
  function eventRows(list) {
    return list.length ? (
      <div className="rows">
        {list.map((e) => (
          <button className="event row" key={e.id} onClick={() => go(9, e.id)}>
            <img
              src={
                e.banner ||
                "/art" + (categories.indexOf(e.category) % 5) + ".svg"
              }
            />
            <span className="grow">
              <strong>{e.title}</strong>
              <small>{e.category}</small>
            </span>
            <span className="date">
              {e.start
                ? dt(time(e, "start"), "MMM d, yyyy", e.zone)
                : "No date"}
              <small>
                {e.start && dt(time(e, "start"), "h:mm a", e.zone)}{" "}
                {e.start && (e.zone === zone ? "IST" : e.zone)}
              </small>
            </span>
            <span className="status">
              <Badge s={status(e)} />
            </span>
            <ChevronRight className="arrow" />
          </button>
        ))}
      </div>
    ) : (
      <p className="empty">No events found</p>
    );
  }
  function destinationName(j) {
    const key =
      JSON.parse(j.extra).destination ||
      (j.channel &&
        Object.keys(db.channels).find((k) => db.channels[k] === j.channel));
    return key
      ? "#" + key
      : j.channel
        ? "Channel " + j.channel
        : j.sent
          ? "Simulated"
          : "No channel selected";
  }
  function picker(reminder = false) {
    const value = reminder ? reminderTarget : target;
    const change = reminder ? chooseReminders : choose;
    return (
      <div className="destination">
        <span className="fieldLabel">
          {reminder ? "Automatic reminders" : "Post to Discord channel"}
        </span>
        <HoverDropdown
          value={value?.key || ""}
          placeholder={
            reminder
              ? update
                ? "Keep current destinations"
                : "Same as announcement"
              : "Choose a channel"
          }
          onChange={(key) => change(key ? { key, id: db.channels[key] } : null)}
          options={[
            {
              value: "",
              label: reminder
                ? update
                  ? "Keep current destinations"
                  : "Same as announcement"
                : "Choose a channel",
            },
            ...Object.entries(channelNames).map(([k, name]) => ({
              value: k,
              label: name as string,
              hint: !demo && !db.channels[k] ? "Not configured" : undefined,
              disabled: !demo && !db.channels[k],
            })),
          ]}
        />
        {value && value.id !== db.channels[value.key] && (
          <small>Channel ID changed. Select the destination again.</small>
        )}
        {!demo && !Object.values(db.channels).some(Boolean) && (
          <small>Enter channel IDs in Discord Configuration first.</small>
        )}
      </div>
    );
  }
  function notifications(list, mini = false) {
    return list.length ? (
      list.map((j) => {
        const sample = JSON.parse(j.extra).sample;
        const e = sample ? { title: sample.title } : find(j.event),
          Icon =
            {
              finish: CalendarCheck,
              publish: Megaphone,
              update: Pencil,
              closure: Clock3,
              results: Trophy,
              deadline: Bell,
              day: CalendarClock,
              hour: Timer,
            }[j.kind] || Radio;
        return (
          <div key={j.id} className="job row">
            <button
              className="grow jobButton"
              onClick={() => {
                if (sample) {
                  pickJob(j);
                  B("jobPreview");
                } else go(9, j.event);
              }}
            >
              <span
                className={
                  "tile " +
                  (j.kind === "deadline"
                    ? "amber"
                    : ["day", "hour"].includes(j.kind)
                      ? "sky"
                      : j.kind === "closure"
                        ? "coral"
                        : "violet")
                }
              >
                <Icon />
              </span>
              <span className="grow">
                <strong>
                  {sample ? "Sample · " : ""}
                  {labels[j.kind]}
                </strong>
                <small>{e.title}</small>
                {!mini && (
                  <small>
                    {destinationName(j)} {j.message && " • ID " + j.message}{" "}
                    {j.attempts ? " • Attempts " + j.attempts : ""} {j.error}
                  </small>
                )}
              </span>
              <span className="jobdate">
                {dt(j.sent || j.at, mini ? "MMM d" : "MMM d, yyyy")}
                <small>{dt(j.sent || j.at, "h:mm a")}</small>
              </span>
            </button>
            {!mini && (
              <>
                <Badge s={j.state} />
                {(sample || ["Scheduled", "Failed"].includes(j.state)) && (
                  <button
                    className="outline"
                    aria-label={"Preview " + labels[j.kind] + " for " + e.title}
                    title="Preview message"
                    onClick={() => {
                      pickJob(j);
                      B("jobPreview");
                    }}
                  >
                    <Eye />
                  </button>
                )}
                {!sample &&
                  admin &&
                  (j.state === "Failed" ||
                    (j.state === "Scheduled" && j.at > Date.now())) && (
                    <button
                      className="outline"
                      onClick={() => {
                        choose(null);
                        pickJob(j);
                        B("channel");
                      }}
                    >
                      {j.state === "Failed" ? "Retry" : "Change channel"}
                    </button>
                  )}
              </>
            )}
          </div>
        );
      })
    ) : (
      <p className="empty">No notifications</p>
    );
  }
  function activity(list) {
    return list.length ? (
      list.map((l) => (
        <button
          key={l.id}
          className="row log"
          disabled={!l.event}
          onClick={async () => {
            const value = await api("revision/" + l.id);
            if (value) {
              V(value);
              B("revision");
            } else go(9, l.event);
          }}
        >
          <span
            className={"tile " + (l.actor === "Oracle" ? "amber" : "green")}
          >
            {l.actor === "Oracle" ? <Bot /> : <CheckCircle2 />}
          </span>
          <span className="grow">
            <strong>{l.action}</strong>
            <small>{l.actor}</small>
          </span>
          <small>{relative(l.at)}</small>
        </button>
      ))
    ) : (
      <p className="empty">No activity yet</p>
    );
  }
  function panel(title, content, link = -1, cls = "") {
    return (
      <section className={"panel " + cls}>
        <header>
          <h2>{title}</h2>
          {link >= 0 && view(link)}
        </header>
        {content}
      </section>
    );
  }
  function stats() {
    const metrics = [
      ["Total Events", events.length, CalendarDays, "#edc47e", (e) => 1],
      [
        "Ongoing",
        events.filter((e) => status(e) === "Ongoing").length,
        Radio,
        "#65d6a2",
        (e) => (status(e) === "Ongoing" ? 1 : 0),
      ],
      [
        "Upcoming",
        upcoming.length,
        CalendarClock,
        "#8aaefe",
        (e) => (upcoming.includes(e) ? 1 : 0),
      ],
      [
        "Participants",
        total.toLocaleString("en-US"),
        Users,
        "#b898f6",
        (e) => +e.participants || 0,
      ],
    ];
    return (
      <div className="stats">
        {metrics.map(([name, count, Icon, color, measure]: any, i) => {
          const series = Array.from({ length: 16 }, (_, k) =>
            events
              .filter((e) => e.created <= Date.now() - (15 - k) * 86400000)
              .reduce((n, e) => n + measure(e), 0),
          );
          const points = series
            .map(
              (v, k) => k * 6 + "," + (32 - (27 * v) / Math.max(...series, 1)),
            )
            .join(" ");
          return (
            <button
              key={name}
              className="metric panel"
              style={{ "--color": color } as any}
              onClick={() => {
                go(1);
                F({ group: i });
              }}
            >
              <span>
                <Icon />
                {name}
              </span>
              <b>{count}</b>
              <svg className="spark" viewBox="0 0 90 38">
                <title>
                  Current {name.toLowerCase()} by creation date over 16 days
                </title>
                <defs>
                  <linearGradient id={"g" + i} x2="0" y2="1">
                    <stop stopColor={color} stopOpacity=".23" />
                    <stop offset="1" stopColor={color} stopOpacity="0" />
                  </linearGradient>
                </defs>
                <polygon
                  points={"0,38 " + points + " 90,38"}
                  fill={"url(#g" + i + ")"}
                />
                <polyline
                  points={points}
                  fill="none"
                  stroke={color}
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          );
        })}
      </div>
    );
  }
  function overview() {
    const next = pending.slice(0, 4);
    return (
      <>
        {stats()}
        <div className="columns">
          <div className="stack">
            {panel(
              "Upcoming Events",
              <>
                {eventRows(upcoming.slice(0, 4))}
                <div className="totals">
                  {["Completed", "Cancelled", "Draft"].map((s) => (
                    <button
                      key={s}
                      onClick={() => {
                        go(1);
                        F({ status: s });
                      }}
                    >
                      {s} <b>{events.filter((e) => status(e) === s).length}</b>
                    </button>
                  ))}
                </div>
              </>,
              1,
              "upcoming",
            )}
            {panel("Recent Activity", activity(logs.slice(0, 4)), 7)}
          </div>
          <div className="stack">
            <button className="bot panel" onClick={() => go(5)}>
              <div>
                <span className="botTitle">
                  Oracle <span>BOT</span>
                </span>
                <span className="botStatus">
                  <i />
                  {demo
                    ? "Demo mode"
                    : db.configured
                      ? "Token configured"
                      : "Setup required"}
                </span>
                <small>
                  {demo ? "Simulated delivery" : "Discord automation"}
                </small>
              </div>
              <img src="/oracle-logo.png" />
              <ArrowUpRight />
            </button>
            {panel(
              "Scheduled Notifications",
              notifications(next, true),
              3,
              "mini",
            )}
            {panel(
              "Announcements",
              notifications(
                history
                  .filter((j) => j.kind === "publish" && j.sent)
                  .slice(0, 3),
                true,
              ),
              4,
              "mini",
            )}
          </div>
        </div>
      </>
    );
  }
  function eventList() {
    const options = (key, title, values) => (
      <HoverDropdown
        className="filterDD"
        value={filter[key] || ""}
        placeholder={title}
        onChange={(val) => F({ ...filter, group: 0, [key]: val })}
        options={[
          { value: "", label: title },
          ...values.map((v) => ({ value: v, label: v })),
        ]}
      />
    );
    const list = search.filter(
      (e) =>
        (!filter.status || filter.status === status(e)) &&
        (!filter.category || filter.category === e.category) &&
        (!filter.day || e.start.startsWith(filter.day)) &&
        (!filter.group ||
          [
            events,
            events.filter((e) => status(e) === "Ongoing"),
            upcoming,
            events.filter((e) => +e.participants),
          ][filter.group].includes(e)),
    );
    return (
      <>
        <div className="filters">
          <input
            placeholder="Search events"
            value={query}
            onChange={(e) => Q(e.target.value)}
          />
          {options("status", "All statuses", states)}
          {options("category", "All categories", categories)}
          <CalendarPicker
            className="filterCal"
            value={filter.day || ""}
            placeholder="Filter by date"
            onChange={(val) => F({ ...filter, day: val })}
          />
          <button
            onClick={() => {
              F({});
              Q("");
            }}
          >
            Reset
          </button>
        </div>
        {panel(
          [
            "All Events",
            "Ongoing Events",
            "Upcoming Events",
            "Events with participants",
          ][filter.group || 0] +
            " (" +
            list.length +
            ")",
          eventRows(list),
        )}
      </>
    );
  }
  function info(e) {
    return (
      <div className="info">
        {e.banner && <img className="banner" src={e.banner} />}{" "}
        {Object.entries({ ...fields, ...medals }).map(([k, n]) =>
          (e[k] || e.results?.[k]) && k !== "banner" ? (
            <div key={k}>
              <small>{n}</small>
              {k === "places" ? (
                placeLabel(e[k] || e.results[k])
              ) : k === "overviewUrl" && validOverviewUrl(e[k]) ? (
                <a
                  className="text"
                  href={e[k]}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open Full Overview <ExternalLink />
                </a>
              ) : (
                String(e[k] || e.results[k])
              )}
            </div>
          ) : null,
        )}
        {e.results?.members &&
          ranks.map(({ key, label }) =>
            e.results.members[key]?.length ? (
              <div key={key}>
                <small>{label} · Discord members</small>
                {e.results.members[key].map((m) => "@" + m.name).join(", ")}
              </div>
            ) : null,
          )}
        {e.results?.photo && <img className="banner" src={e.results.photo} />}
      </div>
    );
  }
  function details() {
    const e = current;
    return (
      <>
        <div className="actions">
          <Badge s={status(e)} />
          {e.publication && (
            <span>
              Publication scheduled for {dt(e.publication, "MMM d, h:mm a")} IST
            </span>
          )}
          {admin && (
            <>
              {e.publication && (
                <button className="outline" onClick={() => act("unschedule")}>
                  Cancel scheduled publication
                </button>
              )}
              {e.published && !e.results && status(e) !== "Cancelled" && (
                <button className="outline" onClick={() => go(11, id)}>
                  <Trophy />
                  Publish Results
                </button>
              )}
              <button className="primary" onClick={() => go(10, id)}>
                <Pencil />
                {e.published ? "Edit Event" : "Edit & Publish"}
              </button>
              <button className="outline danger" onClick={() => B("delete")}>
                <Trash2 />
                Delete
              </button>
            </>
          )}
        </div>
        <div className="stack">
          {panel("Event Information", info(e))}
          {panel(
            "Scheduled Notifications",
            notifications(pending.filter((j) => j.event === id)),
          )}
          {panel(
            "Publication History",
            notifications(history.filter((j) => j.event === id)),
          )}
          {panel(
            "Activity & Revisions",
            activity(logs.filter((l) => l.event === id)),
          )}
        </div>
      </>
    );
  }
  const result = page === 11,
    writing = result ? extra : edit,
    update = !result && edit.published,
    kind = result ? "results" : update ? "update" : "publish";
  function input(k, choices = null, type = "text") {
    const v = writing[k] ?? "",
      change = (value) => (result ? R : A)({ ...writing, [k]: value });
    const useWrap = !!choices || type === "datetime-local";
    const Wrapper: any = useWrap ? "div" : "label";
    return (
      <Wrapper
        className={
          (useWrap ? "fieldWrap " : "") +
          (type === "area" || k === "form" || k === "overviewUrl" ? "full" : "")
        }
        key={k}
      >
        {useWrap ? (
          <span className="fieldLabel">{fields[k] || medals[k] || k}</span>
        ) : (
          fields[k] || medals[k] || k
        )}
        {k === "links" && (
          <small>
            Enter one web address per line for resource buttons. Other text
            appears in the announcement.
          </small>
        )}
        {k === "overviewUrl" && (
          <small>
            Optional. Set the PDF's Google Drive access to Anyone with the link
            (Viewer), then paste its sharing link.
          </small>
        )}
        {k === "open" && (
          <small>
            Choose when registration begins, or leave empty to open upon
            publication.
          </small>
        )}
        {choices ? (
          <HoverDropdown
            value={v}
            placeholder={k === "mode" ? "Choose Online or Offline" : undefined}
            onChange={(val) => change(val)}
            options={choices.map((x) => ({
              value: x,
              label: x || "Automatic",
            }))}
          />
        ) : type === "datetime-local" ? (
          <CalendarPicker
            value={v}
            includeTime
            placeholder={k === "open" ? "Choose registration start" : undefined}
            onChange={(val) => change(val)}
          />
        ) : type === "area" ? (
          <textarea
            value={v}
            onChange={(e) => change(e.target.value)}
            rows={3}
          />
        ) : (
          <input
            type={type}
            min={type === "number" ? 0 : undefined}
            placeholder={
              k === "form"
                ? "https://forms.gle/…"
                : k === "overviewUrl"
                  ? "https://drive.google.com/file/d/…/view"
                  : k === "limit"
                    ? "Optional · no limit"
                    : ""
            }
            value={v}
            onChange={(e) => change(e.target.value)}
          />
        )}
      </Wrapper>
    );
  }
  function upload(k) {
    return (
      <div className="full">
        {writing[k] && <img className="banner" src={writing[k]} />}
        <label className="upload">
          <Upload />
          {result ? "Upload result photo" : "Upload banner"} · PNG, JPG or WebP
          up to 6 MB
          <input
            hidden
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const f = e.target.files[0];
              if (!f) return;
              if (f.size > 6000000) return E("Choose an image under 6 MB.");
              const reader = new FileReader();
              reader.onload = () =>
                (result ? R : A)((old) => ({ ...old, [k]: reader.result }));
              reader.readAsDataURL(f);
            }}
          />
        </label>
        {writing[k] && (
          <button onClick={() => (result ? R : A)({ ...writing, [k]: "" })}>
            Remove image
          </button>
        )}
      </div>
    );
  }
  function editor() {
    const block = (name, ...children) =>
      panel(name, <div className="form">{children}</div>);
    const date = (k) => input(k, null, "datetime-local");
    return (
      <div className="stack editor">
        {result ? (
          block(
            current.title,
            <Podium value={extra} onChange={R} search={api} demo={demo} />,
            ...["teams", "mentions", "final"].map((k) =>
              input(k, null, k === "final" ? "area" : "text"),
            ),
            upload("photo"),
          )
        ) : (
          <>
            {block(
              "Basic Information",
              input("title"),
              input("category", categories),
              input("mode", ["Online", "Offline"]),
              !edit.results && <FormatFields value={edit} onChange={A} />,
              input("summary", null, "area"),
              update &&
                !edit.results &&
                input("override", ["", ...states.slice(1)]),
              upload("banner"),
            )}
            {block(
              "Schedule",
              date("start"),
              date("end"),
              input(
                "zone",
                Array.from(
                  new Set([zone, "UTC", ...Intl.supportedValuesOf("timeZone")]),
                ),
              ),
            )}
            {block(
              "Registration",
              input("registration", ["Not Required", "Open", "Closed"]),
              input("limit", null, "number"),
              date("open"),
              date("close"),
              input("form", null, "url"),
              <BulletListEditor
                key="instructions"
                label={fields.instructions}
                value={writing.instructions || ""}
                onChange={(val) =>
                  (result ? R : A)({ ...writing, instructions: val })
                }
                addLabel="Add instruction"
                placeholder="Instruction"
              />,
            )}
            {block(
              "Additional Information",
              input("overviewUrl", null, "url"),
              ...["prizes", "eligibility", "rules", "organizer", "links"].map(
                (k) =>
                  k === "rules" ? (
                    <BulletListEditor
                      key="rules"
                      label={fields.rules}
                      value={writing.rules || ""}
                      onChange={(val) =>
                        (result ? R : A)({ ...writing, rules: val })
                      }
                      addLabel="Add rule"
                      placeholder="Rule"
                    />
                  ) : (
                    input(k, null, "area")
                  ),
              ),
            )}
            {panel(
              "Automatic Reminders",
              <div className="reminders">
                {update && picker(true)}
                {update && (
                  <small>
                    Select a channel here to move all upcoming reminders for
                    this event.
                  </small>
                )}
                <p className="remindersLead">
                  Publishing sends the main announcement immediately. Toggle
                  which follow-up notices Oracle queues and set advance timing
                  in minutes.
                </p>
                {[
                  {
                    title: "Registration Notices",
                    hint: "Requires registration dates",
                    items: [
                      {
                        key: "opening",
                        title: labels.opening,
                        desc: "Notify members when sign-ups go live",
                      },
                      {
                        key: "deadline",
                        title: labels.deadline,
                        desc: "Send a heads-up before sign-ups close",
                        suffix: "before close",
                      },
                      {
                        key: "closure",
                        title: labels.closure,
                        desc: "Confirm once registration has ended",
                      },
                    ],
                  },
                  {
                    title: "Event Schedule",
                    hint: "Relative to event start & end",
                    items: [
                      {
                        key: "day",
                        title: "First event reminder",
                        desc: "Advance notice before the event begins",
                        suffix: "before start",
                      },
                      {
                        key: "hour",
                        title: "Final event reminder",
                        desc: "Last call shortly before kickoff",
                        suffix: "before start",
                      },
                      {
                        key: "begin",
                        title: labels.begin,
                        desc: "Announce when the event goes live",
                      },
                      {
                        key: "finish",
                        title: labels.finish,
                        desc: "Post a wrap-up notice when it ends",
                      },
                    ],
                  },
                ].map((group) => (
                  <div className="reminderGroup" key={group.title}>
                    <div className="reminderGroupHead">
                      <h3>{group.title}</h3>
                      <span>{group.hint}</span>
                    </div>
                    <div className="reminderList">
                      {group.items.map(({ key: k, title, desc, suffix }) => {
                        const n = defaults[k],
                          m = edit.reminders[k],
                          on = m !== null,
                          change = (v) =>
                            A({
                              ...edit,
                              reminders: { ...edit.reminders, [k]: v },
                            });
                        const mins = Number(m) || 0,
                          d = Math.floor(mins / 1440),
                          h = Math.floor((mins % 1440) / 60),
                          r = mins % 60,
                          friendly =
                            mins >= 60
                              ? [d && `${d}d`, h && `${h}h`, r && `${r}m`]
                                  .filter(Boolean)
                                  .join(" ")
                              : "";
                        return (
                          <div
                            className={"reminder" + (on ? " active" : "")}
                            key={k}
                          >
                            <label className="reminderToggle">
                              <input
                                type="checkbox"
                                checked={on}
                                onChange={(e) =>
                                  change(e.target.checked ? n : null)
                                }
                              />
                              <span
                                className="switchTrack"
                                aria-hidden="true"
                              />
                              <span className="reminderText">
                                <strong>{title}</strong>
                                <small>{desc}</small>
                              </span>
                            </label>
                            {n > 0 && (
                              <div className="reminderTiming">
                                {on ? (
                                  <>
                                    {friendly && (
                                      <span className="reminderPill">
                                        {friendly}
                                      </span>
                                    )}
                                    <div className="reminderInputWrap">
                                      <input
                                        type="number"
                                        min="1"
                                        value={m}
                                        aria-label={`${title} minutes ${suffix}`}
                                        onChange={(e) =>
                                          change(Math.max(1, +e.target.value))
                                        }
                                      />
                                      <span className="unit">min</span>
                                    </div>
                                    <span className="reminderSuffix">
                                      {suffix}
                                    </span>
                                  </>
                                ) : (
                                  <span className="reminderOff">Off</span>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>,
            )}
          </>
        )}
        <div className="actions sticky">
          {!result && (
            <button
              className="outline"
              onClick={() => (update ? B("preview") : act("save"))}
            >
              <Save />
              {update || edit.publication ? "Save Changes" : "Save as Draft"}
            </button>
          )}
          <button
            className="primary"
            onClick={() => {
              if (result) {
                try {
                  normalizeResults(current, extra);
                } catch (err) {
                  E(err.message);
                  return;
                }
              }
              E("");
              B("preview");
            }}
          >
            <Eye />
            Preview {result ? "Results" : update ? "Update" : "Announcement"}
          </button>
        </div>
      </div>
    );
  }
  function jobCard(j) {
    const sample = JSON.parse(j.extra).sample;
    if (sample)
      return sample.card ? (
        <DiscordCard message={sample.card} at={j.sent || j.at} />
      ) : (
        <p className="empty">
          The original Discord message is unavailable. Its delivery receipt has
          been retained.
        </p>
      );
    const at = Math.max(Date.now(), j.at);
    return (
      <DiscordCard
        message={packet(
          find(j.event),
          j.kind,
          JSON.parse(j.extra),
          at,
          db.guildIcon,
        )}
        at={at}
      />
    );
  }
  function preview() {
    const e = result
      ? current
      : {
          ...edit,
          registration:
            edit.override === "Registration Closed"
              ? "Closed"
              : edit.override === "Registration Open"
                ? "Open"
                : edit.registration,
        };
    const details = update ? updateDetails(current, e, extra.note) : extra;
    const keys = details.keys || [];
    const at =
      modal === "schedule" && when
        ? DT.fromISO(when, { zone: e.zone }).toMillis()
        : Date.now();
    const p = packet(e, kind, details, at, db.guildIcon);
    return (
      <>
        <h2>
          {update
            ? "Announce changes in Discord?"
            : result
              ? "Preview Results"
              : "Preview Announcement"}
        </h2>
        {picker()}
        {kind === "publish" && picker(true)}
        {update && (
          <label>
            Update message{" "}
            {keys.length ? "(optional)" : "• Required to announce minor edits"}
            <textarea
              value={extra.note || ""}
              onChange={(e) => R({ note: e.target.value })}
            />
          </label>
        )}
        {result && p.users.length > 0 && (
          <p>
            {demo ? "Simulated mentions" : "Discord mentions"} ·{" "}
            {p.users.length} selected{" "}
            {p.users.length === 1 ? "member" : "members"}
          </p>
        )}
        <DiscordCard message={p} at={at} />
        <p>
          {demo
            ? "Demo mode • No message will be sent to Discord."
            : "Discord displays timestamps in each member’s local time."}
        </p>
        {modal === "schedule" && (
          <div className="fieldWrap">
            <span className="fieldLabel">Publication time ({e.zone})</span>
            <CalendarPicker
              value={when}
              includeTime
              placeholder="Choose publication date & time"
              onChange={(val) => W(val)}
            />
          </div>
        )}
        <div className="actions">
          {update && (
            <button className="outline" onClick={() => act("save")}>
              Save without announcement
            </button>
          )}
          {!result && modal !== "schedule" && (
            <button className="outline" onClick={() => B("schedule")}>
              Schedule Publication
            </button>
          )}
          <button
            className="primary"
            disabled={
              busy ||
              !target ||
              (!!update && !keys.length && !extra.note?.trim())
            }
            onClick={() => act(kind)}
          >
            <Send />
            {modal === "schedule" ? "Confirm schedule" : "Publish Now"}
          </button>
        </div>
      </>
    );
  }
  function settings() {
    return page === 5
      ? panel(
          "Discord Channels",
          <div className="padded stack">
            <p>
              {demo
                ? "Oracle is in demo mode. Channel IDs are saved locally and deliveries are simulated."
                : db.configured
                  ? "Oracle uses the server bot token."
                  : "Set DISCORD_BOT_TOKEN on the server."}{" "}
              Choose a destination in the preview before posting. Saved changes
              apply to new selections. Scheduled posts keep their chosen
              channel.
            </p>
            {Object.keys(db.channels).map((k) => (
              <label key={k}>
                {channelNames[k]}
                <input
                  disabled={!admin}
                  placeholder="Discord channel ID"
                  value={config[k] || ""}
                  inputMode="numeric"
                  onChange={(e) => H({ ...config, [k]: e.target.value.trim() })}
                />
              </label>
            ))}
            {admin && (
              <button className="primary" onClick={() => act("channels")}>
                Save Configuration
              </button>
            )}
          </div>,
        )
      : panel(
          "Workspace Settings",
          <div className="padded stack">
            <strong>Ascend Society</strong>
            <p>
              {user.name} · {user.role} · {demo ? "Local demo" : "Live mode"}
            </p>
            <p>
              Default time zone · Asia/Kolkata (IST)
              <br />
              Event time zones can be changed in the editor.
            </p>
            <button className="outline" onClick={() => go(5)}>
              Discord Configuration
              <ChevronRight />
            </button>
            {!demo && (
              <button
                className="outline"
                onClick={async () => {
                  await api("logout", {});
                  refresh();
                }}
              >
                <LogOut />
                Sign out
              </button>
            )}
          </div>,
        );
  }
  const link = (n) => {
    const Icon = icons[n];
    return (
      <button
        key={n}
        className={page === n || (n === 1 && page >= 9) ? "selected" : ""}
        onClick={() => go(n)}
      >
        <Icon />
        {nav[n]}
      </button>
    );
  };
  return (
    <div
      className={
        "shell " + (mobile ? "open " : "") + (compact ? "compact" : "")
      }
    >
      {mobile && <div className="scrim" onClick={() => M(false)} />}
      <aside>
        <button className="brand" onClick={() => go(0)}>
          <img src="/oracle-logo.png" />
          Oracle
        </button>
        <button className="workspace" onClick={() => go(6)}>
          <span className="ascend">
            <Triangle />
          </span>
          Ascend Society
          <ChevronDown />
        </button>
        <nav>
          <small>Workspace</small>
          {link(0)}
          {link(1)}
          {admin && link(2)}
          <small>Automation</small>
          {link(3)}
          {link(4)}
          <small>System</small>
          {link(5)}
          {link(6)}
        </nav>
        <button className="profile" onClick={() => go(6)}>
          <span className="avatar">
            {user.name
              .split(" ")
              .map((w) => w[0])
              .join("")
              .slice(0, 2)}
          </span>
          <span className="grow">
            <strong>{user.name}</strong>
            <small>{admin ? "Administrator" : "Viewer"}</small>
          </span>
          <Settings />
        </button>
      </aside>
      <main>
        <div className="top">
          <button
            aria-label="Toggle sidebar"
            onClick={() => (innerWidth <= 980 ? M(true) : C(!compact))}
          >
            <PanelLeft />
          </button>
          <button className="mobilebrand" onClick={() => go(0)}>
            <img src="/oracle-logo.png" width="28" />
            Oracle
          </button>
          <span className="crumb">
            Workspace <ChevronRight />
          </span>
          {nav[page]}
          <div className="grow" />
          <button
            className="search"
            onClick={() => {
              B("search");
              Q("");
            }}
          >
            <Search />
            <span>Search events...</span>
            <kbd>⌘ K</kbd>
          </button>
          <button
            className="bell"
            aria-label="Notifications"
            onClick={() => B("alerts")}
          >
            <Bell />
            {(pending.length > 0 || failed > 0) && <i />}
          </button>
        </div>
        <div className="content">
          {page >= 9 && (
            <button
              className="back"
              onClick={() => (page === 9 ? go(1) : go(9, id))}
            >
              <ArrowLeft />
              Back
            </button>
          )}
          <div className="heading">
            <div>
              <h1>{page === 9 ? current?.title : nav[page]}</h1>
              {page === 0 && <p>Here’s what’s happening at Ascend Society.</p>}
            </div>
            {page <= 1 && (
              <div className="actions">
                {page === 0 && (
                  <span className="today">
                    <Calendar />
                    {dt(Date.now(), "EEE, MMM d, yyyy")}
                  </span>
                )}
                {create}
              </div>
            )}
          </div>
          {page === 0 ? (
            overview()
          ) : page === 1 ? (
            eventList()
          ) : [2, 10, 11].includes(page) ? (
            editor()
          ) : page === 9 ? (
            details()
          ) : page === 7 ? (
            panel("All Activity", activity(logs))
          ) : page === 3 || page === 4 ? (
            page === 3 ? (
              panel("Upcoming deliveries · IST", notifications(pending))
            ) : (
              <div className="stack">
                {panel(
                  "Delivery log · IST",
                  notifications(
                    history.filter((j) => !JSON.parse(j.extra).sample),
                  ),
                )}
                {panel(
                  "Sample messages · #test (" + sampleHistory.length + ")",
                  notifications(sampleHistory),
                )}
              </div>
            )
          ) : (
            settings()
          )}
        </div>
      </main>
      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) B("");
          }}
        >
          <div className="dialog panel" role="dialog">
            <button
              className="close"
              aria-label="Close dialog"
              onClick={() => {
                B("");
                E("");
              }}
            >
              <X />
            </button>
            {modal === "jobPreview" ? (
              <>
                <h2>
                  {JSON.parse(selectedJob.extra).sample ? "Sample · " : ""}
                  {labels[selectedJob.kind]}
                </h2>
                <p>
                  {destinationName(selectedJob)} ·{" "}
                  {dt(selectedJob.at, "MMM d, h:mm a")} IST
                </p>
                {jobCard(selectedJob)}
                {JSON.parse(selectedJob.extra).sample?.url && (
                  <a
                    className="outline sampleLink"
                    href={JSON.parse(selectedJob.extra).sample.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ExternalLink /> Open Discord message
                  </a>
                )}
                <p>
                  Countdowns reflect the planned send time. Discord displays
                  dates in each member’s time zone.
                </p>
              </>
            ) : modal === "channel" ? (
              <>
                <h2>
                  {labels[selectedJob.kind]} · {find(selectedJob.event).title}
                </h2>
                <p>{destinationName(selectedJob)}</p>
                {picker()}
                {jobCard(selectedJob)}
                {selectedJob.state === "Failed" && (
                  <p>Check Discord for a previous delivery before retrying.</p>
                )}
                <button
                  className="primary"
                  disabled={!target || busy}
                  onClick={() =>
                    act(
                      selectedJob.state === "Failed" ? "retry" : "redirect",
                      selectedJob.id,
                    )
                  }
                >
                  {selectedJob.state === "Failed"
                    ? "Retry now"
                    : "Save channel"}
                </button>
              </>
            ) : modal === "search" ? (
              <>
                <h2>Search Events</h2>
                <input
                  autoFocus
                  placeholder="Search by title or category"
                  value={query}
                  onChange={(e) => Q(e.target.value)}
                />
                {eventRows(search)}
              </>
            ) : modal === "alerts" ? (
              <>
                <h2>Notifications</h2>
                {failed > 0 && (
                  <button onClick={() => go(4)}>
                    {failed} failed deliveries · Review
                  </button>
                )}
                {notifications(pending.slice(0, 5), true)}
                {view(3)}
              </>
            ) : modal === "revision" ? (
              <>
                <h2>Saved Revision</h2>
                {info(snapshot)}
                <button className="outline" onClick={() => go(9, snapshot.id)}>
                  View current event
                </button>
              </>
            ) : modal === "delete" ? (
              <>
                <h2>Delete Event?</h2>
                <p>
                  This will permanently remove <strong>{current?.title}</strong>
                  , its scheduled notifications, and its posted messages in
                  Discord.
                </p>
                <div className="actions">
                  <button className="outline" onClick={() => B("")}>
                    Cancel
                  </button>
                  <button
                    className="dangerBtn"
                    disabled={busy}
                    onClick={() => act("delete")}
                  >
                    <Trash2 />
                    Delete Event
                  </button>
                </div>
              </>
            ) : (
              preview()
            )}
          </div>
        </div>
      )}
      {toast}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
