import { useEffect, useMemo, useRef, useState } from "react";

type TaskKind = "necessity" | "activity";
type Strictness = "chill" | "normal" | "lockdown";

type ShameEntry = {
  id: string;
  taskId: string;
  title: string;
  kind: TaskKind;
  strictness?: Strictness;
  overdueAt: number;
  date: string;
};

const SHAME_LOG_KEY = "lockin-shame-log";

function loadShameLog(): ShameEntry[] {
  try {
    const raw = localStorage.getItem(SHAME_LOG_KEY);
    return raw ? (JSON.parse(raw) as ShameEntry[]) : [];
  } catch {
    return [];
  }
}

function saveShameLog(log: ShameEntry[]) {
  localStorage.setItem(SHAME_LOG_KEY, JSON.stringify(log));
}

function formatProcrastination(ms: number) {
  if (ms <= 0) return "0s";
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function activityOverdueSince(task: { end: string }) {
  if (!task.end) return null;
  const [h, m] = task.end.split(":").map(Number);
  const target = new Date();
  target.setHours(h, m, 0, 0);
  return target.getTime();
}

type NecessityTask = {
  id: string;
  kind: "necessity";
  title: string;
  durationMin: number;
  startedAt: number | null;
  done: boolean;
};

type ActivityTask = {
  id: string;
  kind: "activity";
  title: string;
  start: string;
  end: string;
  strictness: Strictness;
  done: boolean;
};

type Task = NecessityTask | ActivityTask;

const ESCAPE_PHRASE = "temporarydiscomfortcreatespermanentprogress";
const todayKey = new Date().toISOString().slice(0, 10);

function makeId() {
  return crypto.randomUUID();
}

function nowTime() {
  return new Date().toTimeString().slice(0, 5);
}

function isPast(time: string) {
  if (!time) return false;

  const now = new Date();
  const [h, m] = time.split(":").map(Number);
  const target = new Date();

  target.setHours(h, m, 0, 0);

  return now.getTime() > target.getTime();
}

function formatToday() {
  return new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function minutesUntil(time: string) {
  if (!time) return 0;
  const now = new Date();
  const [h, m] = time.split(":").map(Number);
  const target = new Date();
  target.setHours(h, m, 0, 0);
  return Math.round((target.getTime() - now.getTime()) / 60000);
}

function formatRemaining(mins: number) {
  if (mins <= 0) return "overdue";
  if (mins < 60) return `${mins}m left`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h left` : `${h}h ${m}m left`;
}

function necessityRemaining(task: NecessityTask) {
  if (!task.startedAt) return task.durationMin * 60;
  const elapsed = Math.floor((Date.now() - task.startedAt) / 1000);
  return task.durationMin * 60 - elapsed;
}

function formatTimer(seconds: number) {
  if (seconds <= 0) return "00:00";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function isNecessityOverdue(task: NecessityTask) {
  if (task.done || !task.startedAt) return false;
  return necessityRemaining(task) <= 0;
}

function isActivityOverdue(task: ActivityTask) {
  return !task.done && isPast(task.end);
}

function migrateIncompleteTasks(): Task[] {
  const carried: Task[] = [];
  const keysToProcess: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith("lockin-")) continue;
    if (key === `lockin-${todayKey}`) continue;
    if (key === SHAME_LOG_KEY) continue;
    const datePart = key.slice("lockin-".length);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) continue;
    if (datePart >= todayKey) continue;
    keysToProcess.push(key);
  }
  for (const key of keysToProcess) {
    try {
      const tasks = JSON.parse(localStorage.getItem(key) ?? "[]") as Task[];
      const done: Task[] = [];
      for (const t of tasks) {
        if (t.done) {
          done.push(t);
          continue;
        }
        if (t.kind === "necessity") {
          carried.push({ ...t, id: makeId(), startedAt: null });
        } else {
          carried.push({ ...t, id: makeId() });
        }
      }
      if (done.length === 0) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(done));
    } catch {
      // ignore corrupt key
    }
  }
  return carried;
}

export default function App() {
  const [tasks, setTasks] = useState<Task[]>(() => {
    const saved = localStorage.getItem(`lockin-${todayKey}`);
    const existing: Task[] = saved ? JSON.parse(saved) : [];
    const carried = migrateIncompleteTasks();
    return carried.length > 0 ? [...existing, ...carried] : existing;
  });

  const [kind, setKind] = useState<TaskKind>("necessity");
  const [title, setTitle] = useState("");
  const [start, setStart] = useState(nowTime());
  const [end, setEnd] = useState("");
  const [duration, setDuration] = useState(15);
  const [strictness, setStrictness] = useState<Strictness>("normal");
  const [focusTaskId, setFocusTaskId] = useState<string | null>(null);
  const [alarmOn, setAlarmOn] = useState(false);
  const [unlockText, setUnlockText] = useState("");
  const [tabBlurs, setTabBlurs] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [, setNow] = useState(() => new Date());
  const [shameLog, setShameLog] = useState<ShameEntry[]>(() => loadShameLog());
  const [showShame, setShowShame] = useState(false);
  const loggedKeysRef = useRef<Set<string>>(
    new Set(loadShameLog().map((e) => `${e.date}-${e.taskId}`))
  );
  const dismissedRef = useRef<Set<string>>(new Set());

  const focusTask = useMemo(
    () => tasks.find((task) => task.id === focusTaskId) ?? null,
    [tasks, focusTaskId]
  );

  const overdueTasks = useMemo(
    () =>
      tasks.filter((task) =>
        task.kind === "necessity"
          ? isNecessityOverdue(task)
          : isActivityOverdue(task)
      ),
    [tasks]
  );

  const completedCount = tasks.filter((t) => t.done).length;
  const progress =
    tasks.length === 0 ? 0 : Math.round((completedCount / tasks.length) * 100);

  useEffect(() => {
    localStorage.setItem(`lockin-${todayKey}`, JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    saveShameLog(shameLog);
  }, [shameLog]);

  useEffect(() => {
    const count = overdueTasks.length;
    document.title =
      count > 0 ? `(${count}) you're slacking — LockIn` : "LockIn";
    return () => {
      document.title = "LockIn";
    };
  }, [overdueTasks.length]);

  useEffect(() => {
    if (overdueTasks.length === 0) return;

    const newEntries: ShameEntry[] = [];

    for (const task of overdueTasks) {
      const key = `${todayKey}-${task.id}`;
      if (loggedKeysRef.current.has(key)) continue;

      const overdueAt =
        task.kind === "necessity"
          ? (task.startedAt ?? Date.now()) + task.durationMin * 60_000
          : activityOverdueSince(task) ?? Date.now();

      loggedKeysRef.current.add(key);
      newEntries.push({
        id: makeId(),
        taskId: task.id,
        title: task.title,
        kind: task.kind,
        strictness: task.kind === "activity" ? task.strictness : undefined,
        overdueAt,
        date: todayKey,
      });
    }

    if (newEntries.length > 0) {
      setShameLog((prev) => [...newEntries, ...prev]);
    }
  }, [overdueTasks]);

  useEffect(() => {
    if (overdueTasks.length === 0 || focusTaskId) return;

    const trigger = overdueTasks.find(
      (t) => !dismissedRef.current.has(t.id)
    );
    if (!trigger) return;

    if (trigger.kind === "activity" && trigger.strictness === "chill") return;

    setFocusTaskId(trigger.id);
    setAlarmOn(true);
  }, [overdueTasks, focusTaskId]);

  useEffect(() => {
    if (!focusTaskId) {
      setTabBlurs(0);
      return;
    }
    const onVis = () => {
      if (document.hidden) setTabBlurs((n) => n + 1);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [focusTaskId]);

  useEffect(() => {
    if (!alarmOn) return;

    const audio = new Audio(
      "https://actions.google.com/sounds/v1/alarms/beep_short.ogg"
    );

    audio.loop = true;
    audio.volume = 0.3;
    audio.play().catch(() => {});

    return () => {
      audio.pause();
    };
  }, [alarmOn]);

  function submitTask() {
    if (!title.trim()) return;

    if (kind === "necessity") {
      if (duration <= 0) return;
      if (editingId) {
        setTasks((prev) =>
          prev.map((t) =>
            t.id === editingId && t.kind === "necessity"
              ? { ...t, title: title.trim(), durationMin: duration }
              : t
          )
        );
      } else {
        setTasks((prev) => [
          ...prev,
          {
            id: makeId(),
            kind: "necessity",
            title: title.trim(),
            durationMin: duration,
            startedAt: null,
            done: false,
          },
        ]);
      }
    } else {
      if (!end) return;
      if (editingId) {
        setTasks((prev) =>
          prev.map((t) =>
            t.id === editingId && t.kind === "activity"
              ? { ...t, title: title.trim(), start, end, strictness }
              : t
          )
        );
      } else {
        setTasks((prev) => [
          ...prev,
          {
            id: makeId(),
            kind: "activity",
            title: title.trim(),
            start,
            end,
            strictness,
            done: false,
          },
        ]);
      }
    }

    if (editingId) dismissedRef.current.delete(editingId);
    cancelEdit();
  }

  function cancelEdit() {
    setEditingId(null);
    setTitle("");
    setStart(nowTime());
    setEnd("");
    setDuration(15);
  }

  function startEdit(task: Task) {
    setEditingId(task.id);
    setKind(task.kind);
    setTitle(task.title);
    if (task.kind === "necessity") {
      setDuration(task.durationMin);
    } else {
      setStart(task.start);
      setEnd(task.end);
      setStrictness(task.strictness);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function startNecessityTimer(id: string) {
    setTasks((prev) =>
      prev.map((task) =>
        task.id === id && task.kind === "necessity" && !task.startedAt
          ? { ...task, startedAt: Date.now() }
          : task
      )
    );
  }

  function toggleDone(id: string) {
    setTasks((prev) =>
      prev.map((task) =>
        task.id === id ? { ...task, done: !task.done } : task
      )
    );

    if (id === focusTaskId) {
      setAlarmOn(false);
      setFocusTaskId(null);
      setUnlockText("");
    }
  }

  function deleteTask(id: string) {
    setTasks((prev) => prev.filter((task) => task.id !== id));

    if (id === focusTaskId) {
      setAlarmOn(false);
      setFocusTaskId(null);
    }
  }

  function startFocus(id: string) {
    dismissedRef.current.delete(id);
    setFocusTaskId(id);
    setAlarmOn(false);
    setUnlockText("");
  }

  function forceAlarm(id: string) {
    dismissedRef.current.delete(id);
    setFocusTaskId(id);
    setAlarmOn(true);
    setUnlockText("");
  }

  function unlock() {
    if (focusTask?.kind === "activity" && focusTask.strictness === "lockdown") {
      if (unlockText !== ESCAPE_PHRASE) return;
    }

    if (focusTaskId) dismissedRef.current.add(focusTaskId);

    if (focusTask && tabBlurs > 0) {
      const snitch: ShameEntry = {
        id: makeId(),
        taskId: focusTask.id,
        title: `${focusTask.title} — Alt-Tabbed ${tabBlurs}×`,
        kind: focusTask.kind,
        strictness:
          focusTask.kind === "activity" ? focusTask.strictness : undefined,
        overdueAt: Date.now(),
        date: todayKey,
      };
      setShameLog((prev) => [snitch, ...prev]);
    }

    setAlarmOn(false);
    setFocusTaskId(null);
    setUnlockText("");
  }

  const lockdownEscape =
    focusTask?.kind === "activity" && focusTask.strictness === "lockdown";

  const sortedTasks = [...tasks].sort((a, b) => {
    const aKey = a.kind === "necessity" ? "00:00" : a.end;
    const bKey = b.kind === "necessity" ? "00:00" : b.end;
    return aKey.localeCompare(bKey);
  });

  return (
    <main className="relative min-h-screen overflow-hidden bg-zinc-950 text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(244,63,94,0.12),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(99,102,241,0.10),transparent_50%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />

      <div className="relative mx-auto max-w-5xl px-6 py-10">
        <header className="mb-10 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.4em] text-zinc-500">
              <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-red-500 shadow-[0_0_12px_rgba(239,68,68,0.8)]" />
              LockIn · {formatToday()}
            </div>
            <h1 className="bg-gradient-to-br from-white via-zinc-100 to-zinc-500 bg-clip-text text-5xl font-black leading-[1.05] tracking-tight text-transparent sm:text-6xl">
              Your schedule does
              <br />
              not negotiate.
            </h1>
            <p className="max-w-md text-zinc-400">
              Make tasks. Miss them and LockIn starts yelling.
            </p>
          </div>

          <div className="flex w-full max-w-xs flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 backdrop-blur sm:w-auto">
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-400">Today's progress</span>
              <span className="font-mono font-bold text-white">
                {completedCount}/{tasks.length}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600 transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-500">{progress}% done</span>
              {overdueTasks.length > 0 ? (
                <span className="font-bold text-red-400">
                  {overdueTasks.length} overdue
                </span>
              ) : (
                <span className="text-emerald-400">on track</span>
              )}
            </div>
            <button
              onClick={() => setShowShame(true)}
              className="mt-1 flex items-center justify-between rounded-lg border border-red-500/30 bg-red-950/20 px-3 py-1.5 text-xs text-red-300 transition hover:border-red-400/60 hover:bg-red-950/40"
            >
              <span className="font-bold uppercase tracking-widest">
                Shame Log
              </span>
              <span className="font-mono">{shameLog.length}</span>
            </button>
          </div>
        </header>

        <section className="mb-8 rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 shadow-2xl backdrop-blur-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold">
              {editingId ? "Edit Task" : "Add Task"}
            </h2>
            <span className="text-xs uppercase tracking-widest text-zinc-500">
              {nowTime()}
            </span>
          </div>

          <div className="mb-4 inline-flex rounded-xl border border-zinc-700 bg-zinc-950/80 p-1">
            <button
              onClick={() => !editingId && setKind("necessity")}
              disabled={!!editingId}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${
                kind === "necessity"
                  ? "bg-white text-black"
                  : "text-zinc-400 hover:text-white"
              } ${editingId ? "cursor-not-allowed opacity-60" : ""}`}
            >
              Necessity
            </button>
            <button
              onClick={() => !editingId && setKind("activity")}
              disabled={!!editingId}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${
                kind === "activity"
                  ? "bg-white text-black"
                  : "text-zinc-400 hover:text-white"
              } ${editingId ? "cursor-not-allowed opacity-60" : ""}`}
            >
              Activity
            </button>
          </div>

          {kind === "necessity" ? (
            <div className="grid gap-3 md:grid-cols-[1fr_140px_auto]">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submitTask()}
                placeholder="Eat lunch / Shower"
                className="rounded-xl border border-zinc-700 bg-zinc-950/80 px-4 py-3 outline-none transition focus:border-white focus:ring-2 focus:ring-white/10"
              />

              <div className="relative">
                <label className="pointer-events-none absolute -top-2 left-3 bg-zinc-900 px-1.5 text-[10px] uppercase tracking-widest text-zinc-500">
                  Minutes
                </label>
                <input
                  type="number"
                  min={1}
                  max={240}
                  value={duration}
                  onChange={(e) =>
                    setDuration(Math.max(1, Number(e.target.value) || 1))
                  }
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950/80 px-4 py-3 outline-none transition focus:border-white focus:ring-2 focus:ring-white/10"
                />
              </div>

              <div className="flex gap-2">
                <button
                  onClick={submitTask}
                  disabled={!title.trim() || duration <= 0}
                  className="flex-1 rounded-xl bg-white px-6 py-3 font-bold text-black transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-500"
                >
                  {editingId ? "Save" : "Add"}
                </button>
                {editingId && (
                  <button
                    onClick={cancelEdit}
                    className="rounded-xl border border-zinc-700 px-4 py-3 text-sm text-zinc-400 transition hover:border-zinc-500 hover:text-zinc-200"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-[1fr_120px_120px_160px_auto]">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submitTask()}
                placeholder="Grind league"
                className="rounded-xl border border-zinc-700 bg-zinc-950/80 px-4 py-3 outline-none transition focus:border-white focus:ring-2 focus:ring-white/10"
              />

              <div className="relative">
                <label className="pointer-events-none absolute -top-2 left-3 bg-zinc-900 px-1.5 text-[10px] uppercase tracking-widest text-zinc-500">
                  Start
                </label>
                <input
                  type="time"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950/80 px-4 py-3 outline-none transition focus:border-white focus:ring-2 focus:ring-white/10"
                />
              </div>

              <div className="relative">
                <label className="pointer-events-none absolute -top-2 left-3 bg-zinc-900 px-1.5 text-[10px] uppercase tracking-widest text-zinc-500">
                  End
                </label>
                <input
                  type="time"
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950/80 px-4 py-3 outline-none transition focus:border-white focus:ring-2 focus:ring-white/10"
                />
              </div>

              <div className="relative">
                <label className="pointer-events-none absolute -top-2 left-3 bg-zinc-900 px-1.5 text-[10px] uppercase tracking-widest text-zinc-500">
                  Strictness
                </label>
                <select
                  value={strictness}
                  onChange={(e) => setStrictness(e.target.value as Strictness)}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950/80 px-4 py-3 outline-none transition focus:border-white focus:ring-2 focus:ring-white/10"
                >
                  <option value="chill">Chill</option>
                  <option value="normal">Normal</option>
                  <option value="lockdown">Lockdown</option>
                </select>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={submitTask}
                  disabled={!title.trim() || !end}
                  className="flex-1 rounded-xl bg-white px-6 py-3 font-bold text-black transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-500"
                >
                  {editingId ? "Save" : "Add"}
                </button>
                {editingId && (
                  <button
                    onClick={cancelEdit}
                    className="rounded-xl border border-zinc-700 px-4 py-3 text-sm text-zinc-400 transition hover:border-zinc-500 hover:text-zinc-200"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        <section className="grid gap-3">
          {tasks.length === 0 && (
            <div className="rounded-3xl border border-dashed border-zinc-800 bg-zinc-900/30 p-12 text-center">
              <p className="text-2xl font-bold text-zinc-300">
                Nothing scheduled.
              </p>
              <p className="mt-2 text-zinc-500">
                Add a task above and stop doomscrolling.
              </p>
            </div>
          )}

          {sortedTasks.map((task) => {
            if (task.kind === "necessity") {
              const remaining = necessityRemaining(task);
              const overdue = isNecessityOverdue(task);
              const running = task.startedAt !== null && !task.done && !overdue;

              return (
                <div
                  key={task.id}
                  className={`group relative overflow-hidden rounded-2xl border p-5 transition ${
                    overdue
                      ? "border-red-500/60 bg-red-950/30 shadow-[0_0_30px_-10px_rgba(239,68,68,0.5)]"
                      : task.done
                      ? "border-emerald-700/40 bg-emerald-950/15"
                      : running
                      ? "border-sky-500/40 bg-sky-950/10"
                      : "border-zinc-800 bg-zinc-900/50 hover:border-zinc-700 hover:bg-zinc-900/70"
                  }`}
                >
                  <div
                    className={`absolute inset-y-0 left-0 w-1 ${
                      overdue
                        ? "bg-red-500"
                        : task.done
                        ? "bg-emerald-500"
                        : running
                        ? "bg-sky-500"
                        : "bg-zinc-700"
                    }`}
                  />

                  <div className="flex flex-col gap-4 pl-3 md:flex-row md:items-center md:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => toggleDone(task.id)}
                          aria-label={task.done ? "Mark not done" : "Mark done"}
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition ${
                            task.done
                              ? "border-emerald-500 bg-emerald-500 text-black"
                              : "border-zinc-600 hover:border-white"
                          }`}
                        >
                          {task.done && (
                            <svg
                              viewBox="0 0 20 20"
                              fill="currentColor"
                              className="h-4 w-4"
                            >
                              <path
                                fillRule="evenodd"
                                d="M16.7 5.3a1 1 0 0 1 0 1.4l-7.5 7.5a1 1 0 0 1-1.4 0l-3.5-3.5a1 1 0 1 1 1.4-1.4l2.8 2.8 6.8-6.8a1 1 0 0 1 1.4 0Z"
                                clipRule="evenodd"
                              />
                            </svg>
                          )}
                        </button>
                        <h3
                          className={`truncate text-lg font-bold ${
                            task.done ? "text-zinc-500 line-through" : ""
                          }`}
                        >
                          {task.title}
                        </h3>
                        <span className="rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-sky-300">
                          Necessity
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-2 pl-9 text-sm">
                        <span className="rounded-md bg-zinc-800/80 px-2 py-0.5 font-mono text-zinc-300">
                          {task.durationMin}m timer
                        </span>
                        {!task.done && (
                          <span
                            className={`rounded-md px-2 py-0.5 font-mono font-medium ${
                              overdue
                                ? "bg-red-500/20 text-red-300"
                                : running
                                ? "bg-sky-500/20 text-sky-300"
                                : "bg-zinc-800/60 text-zinc-400"
                            }`}
                          >
                            {overdue
                              ? "overdue"
                              : running
                              ? formatTimer(remaining)
                              : "not started"}
                          </span>
                        )}
                        {overdue && !task.done && task.startedAt && (
                          <span className="rounded-md bg-red-500/30 px-2 py-0.5 font-mono text-xs font-bold uppercase tracking-wider text-red-200">
                            avoiding for{" "}
                            {formatProcrastination(
                              Date.now() -
                                (task.startedAt + task.durationMin * 60_000)
                            )}
                          </span>
                        )}
                        {task.done && (
                          <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 font-medium text-emerald-300">
                            done
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pl-9 md:pl-0">
                      {!task.done && !task.startedAt && (
                        <button
                          onClick={() => startNecessityTimer(task.id)}
                          className="rounded-lg border border-sky-500/50 bg-sky-950/30 px-3 py-1.5 text-sm text-sky-200 transition hover:border-sky-400 hover:bg-sky-950/60"
                        >
                          Start Timer
                        </button>
                      )}

                      <button
                        onClick={() => startFocus(task.id)}
                        className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm transition hover:border-white hover:bg-zinc-800"
                      >
                        Focus
                      </button>

                      <button
                        onClick={() => startEdit(task)}
                        className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-300 transition hover:border-white hover:bg-zinc-800"
                      >
                        Edit
                      </button>

                      <button
                        onClick={() => deleteTask(task.id)}
                        className="rounded-lg border border-zinc-800 px-3 py-1.5 text-sm text-zinc-500 transition hover:border-zinc-600 hover:text-zinc-300"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              );
            }

            const overdue = isActivityOverdue(task);
            const mins = minutesUntil(task.end);
            const dueSoon = !task.done && !overdue && mins <= 30;
            const strictBadge = {
              chill: "border-zinc-600/40 bg-zinc-700/20 text-zinc-300",
              normal: "border-amber-500/40 bg-amber-500/15 text-amber-300",
              lockdown: "border-red-500/50 bg-red-500/15 text-red-300",
            }[task.strictness];

            return (
              <div
                key={task.id}
                className={`group relative overflow-hidden rounded-2xl border p-5 transition ${
                  overdue
                    ? "border-red-500/60 bg-red-950/30 shadow-[0_0_30px_-10px_rgba(239,68,68,0.5)]"
                    : task.done
                    ? "border-emerald-700/40 bg-emerald-950/15"
                    : dueSoon
                    ? "border-amber-500/40 bg-amber-950/10"
                    : "border-zinc-800 bg-zinc-900/50 hover:border-zinc-700 hover:bg-zinc-900/70"
                }`}
              >
                <div
                  className={`absolute inset-y-0 left-0 w-1 ${
                    overdue
                      ? "bg-red-500"
                      : task.done
                      ? "bg-emerald-500"
                      : dueSoon
                      ? "bg-amber-500"
                      : "bg-zinc-700"
                  }`}
                />

                <div className="flex flex-col gap-4 pl-3 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => toggleDone(task.id)}
                        aria-label={task.done ? "Mark not done" : "Mark done"}
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition ${
                          task.done
                            ? "border-emerald-500 bg-emerald-500 text-black"
                            : "border-zinc-600 hover:border-white"
                        }`}
                      >
                        {task.done && (
                          <svg
                            viewBox="0 0 20 20"
                            fill="currentColor"
                            className="h-4 w-4"
                          >
                            <path
                              fillRule="evenodd"
                              d="M16.7 5.3a1 1 0 0 1 0 1.4l-7.5 7.5a1 1 0 0 1-1.4 0l-3.5-3.5a1 1 0 1 1 1.4-1.4l2.8 2.8 6.8-6.8a1 1 0 0 1 1.4 0Z"
                              clipRule="evenodd"
                            />
                          </svg>
                        )}
                      </button>
                      <h3
                        className={`truncate text-lg font-bold ${
                          task.done ? "text-zinc-500 line-through" : ""
                        }`}
                      >
                        {task.title}
                      </h3>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest ${strictBadge}`}
                      >
                        {task.strictness}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-2 pl-9 text-sm">
                      <span className="rounded-md bg-zinc-800/80 px-2 py-0.5 font-mono text-zinc-300">
                        {task.start} → {task.end}
                      </span>
                      {!task.done && (
                        <span
                          className={`rounded-md px-2 py-0.5 font-medium ${
                            overdue
                              ? "bg-red-500/20 text-red-300"
                              : dueSoon
                              ? "bg-amber-500/20 text-amber-300"
                              : "bg-zinc-800/60 text-zinc-400"
                          }`}
                        >
                          {formatRemaining(mins)}
                        </span>
                      )}
                      {overdue &&
                        !task.done &&
                        (() => {
                          const since = activityOverdueSince(task);
                          if (!since) return null;
                          return (
                            <span className="rounded-md bg-red-500/30 px-2 py-0.5 font-mono text-xs font-bold uppercase tracking-wider text-red-200">
                              avoiding for {formatProcrastination(Date.now() - since)}
                            </span>
                          );
                        })()}
                      {task.done && (
                        <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 font-medium text-emerald-300">
                          done
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pl-9 md:pl-0">
                    <button
                      onClick={() => startFocus(task.id)}
                      className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm transition hover:border-white hover:bg-zinc-800"
                    >
                      Focus
                    </button>

                    <button
                      onClick={() => forceAlarm(task.id)}
                      className="rounded-lg border border-red-500/50 bg-red-950/30 px-3 py-1.5 text-sm text-red-300 transition hover:border-red-400 hover:bg-red-950/60"
                    >
                      Annoy Me
                    </button>

                    <button
                      onClick={() => startEdit(task)}
                      className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-300 transition hover:border-white hover:bg-zinc-800"
                    >
                      Edit
                    </button>

                    <button
                      onClick={() => deleteTask(task.id)}
                      className="rounded-lg border border-zinc-800 px-3 py-1.5 text-sm text-zinc-500 transition hover:border-zinc-600 hover:text-zinc-300"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </section>

        <footer className="mt-12 text-center text-xs text-zinc-600">
          Locked in since {todayKey}. Saved locally. Just close the tab if you
          want to lose.
        </footer>
      </div>

      {focusTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 px-6 backdrop-blur-md">
          <div
            className={`w-full max-w-xl overflow-hidden rounded-3xl border bg-zinc-950 shadow-2xl ${
              alarmOn
                ? "border-red-500/60 shadow-[0_0_60px_-10px_rgba(239,68,68,0.6)]"
                : "border-zinc-800"
            }`}
          >
            {alarmOn && (
              <div className="h-1 w-full animate-pulse bg-gradient-to-r from-red-500 via-red-400 to-red-500" />
            )}

            <div className="p-8 text-center">
              <p
                className={`mb-3 text-xs font-bold uppercase tracking-[0.4em] ${
                  alarmOn ? "text-red-400" : "text-zinc-500"
                }`}
              >
                {alarmOn ? "● Alarm Active" : "Focus Mode"}
              </p>

              <h2
                className={`text-4xl font-black leading-tight sm:text-5xl ${
                  alarmOn ? "text-red-100" : "text-white"
                }`}
              >
                {alarmOn ? "BRO LOCK IN." : "Focus."}
              </h2>

              <p className="mt-5 text-xl text-zinc-200">{focusTask.title}</p>

              <p className="mt-1 font-mono text-sm text-zinc-500">
                {focusTask.kind === "necessity"
                  ? `${focusTask.durationMin}m timer`
                  : `${focusTask.start} → ${focusTask.end}`}
              </p>

              {alarmOn && (
                <p className="mt-6 rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-sm font-bold text-red-300">
                  Alarm is on because you procrastinated.
                </p>
              )}

              {tabBlurs > 0 && (
                <p className="mt-3 rounded-xl border border-amber-500/40 bg-amber-950/30 p-2 text-xs font-bold uppercase tracking-widest text-amber-300">
                  Caught Alt-Tabbing {tabBlurs}×
                </p>
              )}

              <div className="mt-8 grid gap-3">
                {!lockdownEscape && (
                  <button
                    onClick={() => toggleDone(focusTask.id)}
                    className="rounded-xl bg-white px-5 py-3 font-bold text-black transition hover:bg-zinc-200"
                  >
                    I finished it
                  </button>
                )}

                {lockdownEscape && (
                  <input
                    value={unlockText}
                    onChange={(e) => setUnlockText(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && unlock()}
                    placeholder={`Type "${ESCAPE_PHRASE}" to escape`}
                    className="rounded-xl border border-zinc-800 bg-black px-4 py-3 text-center font-mono text-xs outline-none transition focus:border-white"
                  />
                )}

                <button
                  onClick={unlock}
                  disabled={lockdownEscape && unlockText !== ESCAPE_PHRASE}
                  className="rounded-xl border border-zinc-800 px-5 py-3 text-zinc-400 transition hover:border-zinc-600 hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Escape
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showShame && (
        <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-black/90 px-6 py-12 backdrop-blur-md">
          <div className="w-full max-w-2xl rounded-3xl border border-red-500/40 bg-zinc-950 shadow-[0_0_60px_-10px_rgba(239,68,68,0.5)]">
            <div className="flex items-center justify-between border-b border-zinc-800 p-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.4em] text-red-400">
                  ● Permanent Record
                </p>
                <h2 className="mt-1 text-3xl font-black text-white">
                  Shame Log
                </h2>
                <p className="mt-1 text-sm text-zinc-500">
                  {shameLog.length} miss
                  {shameLog.length === 1 ? "" : "es"}. This list never clears.
                </p>
              </div>
              <button
                onClick={() => setShowShame(false)}
                className="rounded-lg border border-zinc-800 px-3 py-1.5 text-sm text-zinc-400 transition hover:border-zinc-600 hover:text-white"
              >
                Close
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-6">
              {shameLog.length === 0 ? (
                <p className="py-12 text-center text-zinc-500">
                  Nothing yet. Keep procrastinating and this fills up.
                </p>
              ) : (
                <ul className="grid gap-2">
                  {shameLog.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-red-900/40 bg-red-950/15 px-4 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold text-zinc-100">
                          {entry.title}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-500">
                          {entry.date} · missed at{" "}
                          {new Date(entry.overdueAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest ${
                          entry.kind === "necessity"
                            ? "border-sky-500/30 bg-sky-500/10 text-sky-300"
                            : entry.strictness === "lockdown"
                            ? "border-red-500/50 bg-red-500/15 text-red-300"
                            : entry.strictness === "chill"
                            ? "border-zinc-600/40 bg-zinc-700/20 text-zinc-300"
                            : "border-amber-500/40 bg-amber-500/15 text-amber-300"
                        }`}
                      >
                        {entry.kind === "necessity"
                          ? "necessity"
                          : entry.strictness}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}