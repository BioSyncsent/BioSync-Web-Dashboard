import { isInstitutionalAttendanceDocument } from "../../utils/attendanceIsolation";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
} from "firebase/firestore";
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Fingerprint,
  GraduationCap,
  MessageSquareWarning,
  Plus,
  RefreshCw,
  ScanFace,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";

import { db } from "../../firebase/firebase";
import { useAuth } from "../../contexts/AuthContext";
import { useFirestoreSubscription } from "../../hooks/useFirestoreSubscription";
import { subscribeToDisputesManagement } from "../../services/disputeService";

import "./Dashboard.css";

const ZONE = "Asia/Kuala_Lumpur";
const EMPTY = [];

const CORRECTION_ACTIONS = [
  "teacher_attendance_corrected",
  "attendance_updated",
];

function safeDate(value) {
  if (value == null || value === "") return null;

  try {
    let date;

    if (value instanceof Date) {
      date = value;
    } else if (typeof value.toDate === "function") {
      date = value.toDate();
    } else if (typeof value === "object") {
      const seconds = value.seconds ?? value._seconds;

      if (typeof seconds !== "number") return null;

      date = new Date(
        seconds * 1000 +
          (value.nanoseconds ?? value._nanoseconds ?? 0) / 1000000
      );
    } else {
      date = new Date(value);
    }

    return date instanceof Date && Number.isFinite(date.getTime())
      ? date
      : null;
  } catch {
    return null;
  }
}

function dayKey(value) {
  const date = safeDate(value);
  if (!date) return "";

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const result = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return `${result.year}-${result.month}-${result.day}`;
}

function dateLabel(value) {
  const date = safeDate(value);

  return date
    ? date.toLocaleDateString("en-MY", {
        timeZone: ZONE,
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Date unavailable";
}

function timeLabel(value) {
  const date = safeDate(value);

  return date
    ? date.toLocaleTimeString("en-MY", {
        timeZone: ZONE,
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Time unavailable";
}

function plain(value, fallback = "") {
  return ["string", "number"].includes(typeof value)
    ? String(value)
    : fallback;
}

function readable(value) {
  return String(value || "Unknown")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function nameOf(user) {
  return (
    user?.fullName ||
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    user?.displayName ||
    user?.email ||
    "User"
  );
}

function errorMessage(error) {
  return error?.code === "permission-denied"
    ? "Access denied. Check your administrator account and permissions."
    : error?.message || "Unable to load this section.";
}

function authenticationType(record) {
  const method = String(
    record.authMethod ||
      record.authenticationMethod ||
      record.method ||
      ""
  ).toLowerCase();

  const source = String(record.source || "").toLowerCase();

  if (source === "manual" || method.includes("manual")) {
    return "manual";
  }

  if (method.includes("finger")) {
    return "fingerprint";
  }

  if (method.includes("face")) {
    return "face";
  }

  return "other";
}

function useLiveCollection(
  name,
  sortField = "",
  cap = 0,
  retry = 0
) {
  const [state, setState] = useState({
    data: EMPTY,
    loading: true,
    error: "",
    cached: false,
  });

  useEffect(() => {
    setState({
      data: EMPTY,
      loading: true,
      error: "",
      cached: false,
    });

    const constraints = [];

    if (sortField) {
      constraints.push(orderBy(sortField, "desc"));
    }

    if (cap) {
      constraints.push(limit(cap));
    }

    const source = constraints.length
      ? query(collection(db, name), ...constraints)
      : collection(db, name);

    return onSnapshot(
      source,
      { includeMetadataChanges: true },
      (snapshot) => {
        setState({
          data: snapshot.docs.map((item) => ({
            ...item.data(),
            id: item.id,
          })),
          loading: false,
          error: "",
          cached: snapshot.metadata.fromCache,
        });
      },
      (error) => {
        setState({
          data: EMPTY,
          loading: false,
          error: errorMessage(error),
          cached: false,
        });
      }
    );
  }, [name, sortField, cap, retry]);

  return state;
}

function useCidTimetable(retry) {
  const [state, setState] = useState({
    data: null,
    loading: true,
    error: "",
  });

  useEffect(() => {
    setState({
      data: null,
      loading: true,
      error: "",
    });

    return onSnapshot(
      doc(db, "timetables", "CID"),
      (snapshot) => {
        setState({
          data: snapshot.exists() ? snapshot.data() : null,
          loading: false,
          error: "",
        });
      },
      (error) => {
        setState({
          data: null,
          loading: false,
          error: errorMessage(error),
        });
      }
    );
  }, [retry]);

  return state;
}

function SectionHeading({
  label,
  title,
  icon: Icon,
  children,
}) {
  return (
    <div className="bsd-section-heading">
      <div>
        <span className="bsd-eyebrow">{label}</span>
        <h2>{title}</h2>
      </div>

      {children ||
        (Icon && (
          <span className="bsd-heading-icon">
            <Icon size={19} />
          </span>
        ))}
    </div>
  );
}

function EmptyState({
  icon: Icon = Activity,
  title,
  text,
  children,
}) {
  return (
    <div className="bsd-empty">
      <span className="bsd-empty-icon">
        <Icon size={25} />
      </span>

      <strong>{title}</strong>
      <p>{text}</p>
      {children}
    </div>
  );
}

function Metric({
  icon: Icon,
  title,
  value,
  note,
  tone = "cyan",
}) {
  return (
    <article className={`bsd-metric bsd-tone-${tone}`}>
      <span className="bsd-metric-icon">
        <Icon size={23} />
      </span>

      <div>
        <span className="bsd-metric-label">{title}</span>
        <strong>{value}</strong>
        <small>{note}</small>
      </div>
    </article>
  );
}

function sessionIsToday(session, today, weekday) {
  if (typeof session.date === "string") {
    return session.date.slice(0, 10) === today;
  }

  const value =
    session.days ??
    session.weekdays ??
    session.day ??
    session.dayOfWeek ??
    session.weekday;

  const days = Array.isArray(value) ? value : [value];

  return days.some(
    (day) =>
      typeof day === "string" &&
      day.trim().slice(0, 3).toLowerCase() === weekday
  );
}

export default function Dashboard() {
  const { user } = useAuth();

  const [retry, setRetry] = useState(0);
  const [period, setPeriod] = useState("week");
  const [now, setNow] = useState(() => new Date());
  const [online, setOnline] = useState(
    () => navigator.onLine
  );

  const usersState = useLiveCollection(
    "users",
    "",
    0,
    retry
  );

  const profilesState = useLiveCollection(
    "authProfile",
    "",
    0,
    retry
  );

  const attendanceState = useLiveCollection(
    "attendance",
    "timestamp",
    200,
    retry
  );

  // Bounded audit feed: corrections are found within these entries.
  const auditState = useLiveCollection(
    "auditLogs",
    "timestamp",
    50,
    retry
  );

  const timetableState = useCidTimetable(retry);

  const disputesState = useFirestoreSubscription(
    subscribeToDisputesManagement,
    []
  );

  useEffect(() => {
    const timer = window.setInterval(
      () => setNow(new Date()),
      60000
    );

    const updateOnline = () =>
      setOnline(navigator.onLine);

    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
    };
  }, []);

<<<<<<< HEAD
  useEffect(() => {
    setLoading(true);
    setError("");

    const attendanceQuery = query(
      collection(db, "attendance"),
      orderBy(ATTENDANCE_TIME_FIELD, "desc"),
      limit(200)
    );

    return onSnapshot(
      attendanceQuery,
      { includeMetadataChanges: true },
      (snapshot) => {
        setRecords(
          snapshot.docs.filter(isInstitutionalAttendanceDocument).map((document) => {
            const data = document.data();

            return {
              ...data,
              id: document.id,
              recordTime: toDate(data[ATTENDANCE_TIME_FIELD]),
              normalizedStatus: statusOf(data.status),
            };
          })
        );
        setFromCache(snapshot.metadata.fromCache);
        setLoading(false);
      },
      (subscriptionError) => {
        setError(subscriptionError.message || "Unable to load attendance.");
        setLoading(false);
      }
    );
  }, [retryKey]);

=======
>>>>>>> 0fa8a256fc633ce7400b9ef590526df6cbe3641b
  const today = dayKey(now);

  const students = useMemo(
    () =>
      usersState.data.filter(
        (item) => item.role === "student"
      ),
    [usersState.data]
  );

  const teachers = useMemo(
    () =>
      usersState.data.filter(
        (item) => item.role === "teacher"
      ),
    [usersState.data]
  );

  const usersMap = useMemo(
    () =>
      new Map(
        usersState.data.map((item) => [item.id, item])
      ),
    [usersState.data]
  );

  const activeStudents = useMemo(
    () =>
      students.filter(
        (item) => item.active !== false
      ),
    [students]
  );

  const pendingEnrollment = useMemo(() => {
    const profiles = new Map(
      profilesState.data.map((item) => [item.id, item])
    );

    return activeStudents.filter((student) => {
      const profile = profiles.get(student.id);

      return !["rfid", "face", "fingerprint"].every(
        (method) =>
          String(
            profile?.[method]?.status || ""
          ).toLowerCase() === "enrolled"
      );
    }).length;
  }, [activeStudents, profilesState.data]);

  const records = useMemo(
    () =>
      attendanceState.data.map((record) => ({
        ...record,
        recordDate: safeDate(record.timestamp),
        status: String(
          record.status || "unknown"
        ).toLowerCase(),
      })),
    [attendanceState.data]
  );

  const authenticationSummary = useMemo(() => {
    const result = {
      face: 0,
      fingerprint: 0,
      manual: 0,
      other: 0,
      total: records.length,
    };

    records.forEach((record) => {
      result[authenticationType(record)] += 1;
    });

    return result;
  }, [records]);

  const manualCorrections = useMemo(
    () =>
      auditState.data.filter((entry) =>
        CORRECTION_ACTIONS.includes(entry.action)
      ),
    [auditState.data]
  );

  const todayRecords = useMemo(
    () =>
      records.filter(
        (record) =>
          dayKey(record.recordDate) === today
      ),
    [records, today]
  );

  const todayAttendedStudents = useMemo(
    () =>
      new Set(
        todayRecords
          .filter(
            (record) =>
              ["present", "late"].includes(
                record.status
              ) && record.userId
          )
          .map((record) => record.userId)
      ).size,
    [todayRecords]
  );

  const week = useMemo(() => {
    const anchor = new Date(
      `${today}T12:00:00+08:00`
    );

    return Array.from(
      { length: 7 },
      (_, index) => {
        const date = new Date(anchor);

        date.setUTCDate(
          date.getUTCDate() - (6 - index)
        );

        const key = dayKey(date);

        const daily = records.filter(
          (record) =>
            dayKey(record.recordDate) === key
        );

        const count = (status) =>
          daily.filter(
            (record) => record.status === status
          ).length;

        const present = count("present");
        const late = count("late");
        const absent = count("absent");

        return {
          key,
          label: date.toLocaleDateString("en-MY", {
            timeZone: ZONE,
            weekday: "short",
          }),
          present,
          late,
          absent,
          total: present + late + absent,
        };
      }
    );
  }, [records, today]);

  const chartDays =
    period === "today" ? week.slice(-1) : week;

  const chartMax = Math.max(
    1,
    ...chartDays.map((day) => day.total)
  );

  const chartTotal = chartDays.reduce(
    (sum, day) => sum + day.total,
    0
  );

  const periodRecords =
    period === "today"
      ? todayRecords
      : records.filter((record) => {
          const key = dayKey(record.recordDate);

          return (
            key &&
            key >= week[0].key &&
            key <= today
          );
        });

  const presentCount = periodRecords.filter(
    (record) => record.status === "present"
  ).length;

  const lateCount = periodRecords.filter(
    (record) => record.status === "late"
  ).length;

  const absentCount = periodRecords.filter(
    (record) => record.status === "absent"
  ).length;

  const openDisputes = (
    disputesState.data || EMPTY
  ).filter((dispute) =>
    [
      "pending",
      "under_review",
      "awaiting_information",
    ].includes(
      String(
        dispute.status || ""
      ).toLowerCase()
    )
  );

  const sessions = Array.isArray(
    timetableState.data?.sessions
  )
    ? timetableState.data.sessions.filter(
        (session) =>
          session &&
          typeof session === "object"
      )
    : EMPTY;

  const weekday = now
    .toLocaleDateString("en-US", {
      timeZone: ZONE,
      weekday: "short",
    })
    .toLowerCase();

  const todaySessions = sessions.filter(
    (session) =>
      sessionIsToday(
        session,
        today,
        weekday
      )
  );

  const timetablePreview =
    todaySessions.length > 0
      ? todaySessions.slice(0, 2)
      : sessions.slice(0, 2);

  const enrollmentUnavailable =
    usersState.loading ||
    profilesState.loading ||
    Boolean(
      usersState.error || profilesState.error
    );

  const valueOf = (state, value) =>
    state.loading || state.error
      ? "—"
      : value;

  const displayName =
    plain(user?.firstName) ||
    (user ? nameOf(user).split(" ")[0] : "Admin");

  const errors = [
    ["Users", usersState.error],
    ["Enrollment", profilesState.error],
    ["Attendance", attendanceState.error],
    ["Corrections", auditState.error],
    ["Timetable", timetableState.error],
  ].filter(([, error]) => error);

  function refresh() {
    setRetry((value) => value + 1);
    disputesState.retry?.();
  }

  const connectionText = !online
    ? "Offline"
    : attendanceState.loading
      ? "Connecting"
      : attendanceState.error
        ? "Attendance unavailable"
        : attendanceState.cached
          ? "Cached attendance"
          : "Attendance connected";

  return (
    <div className="bsd-page">
      <header className="bsd-welcome">
        <div className="bsd-welcome-copy">
          <span className="bsd-eyebrow">
            <ShieldCheck size={14} />
            ADMINISTRATOR WORKSPACE
          </span>

          <h1>
            Welcome back, <span>{displayName}</span>
          </h1>

          <p>Your BioSync system at a glance.</p>

          <div className="bsd-welcome-meta">
            <span>
              <CalendarDays size={13} />
              {dateLabel(now)}
            </span>

            <span
              className={
                online &&
                !attendanceState.loading &&
                !attendanceState.error &&
                !attendanceState.cached
                  ? "bsd-connected"
                  : ""
              }
            >
              <i />
              {connectionText}
            </span>
          </div>
        </div>

        <div className="bsd-welcome-actions">
          <button
            type="button"
            className="bsd-refresh"
            aria-label="Refresh dashboard data"
            onClick={refresh}
          >
            <RefreshCw size={16} />
          </button>

          <Link
            className="bsd-button bsd-primary"
            to="/admin/users"
          >
            <UserPlus size={16} />
            Manage Users
          </Link>

          <Link
            className="bsd-button"
            to="/admin/timetable"
          >
            <CalendarDays size={16} />
            Manage Timetable
          </Link>
        </div>
      </header>

      {errors.length > 0 && (
        <div className="bsd-alert" role="alert">
          <div>
            <strong>
              Some dashboard information is unavailable.
            </strong>

            {errors.map(([label, error]) => (
              <p key={label}>
                {label}: {error}
              </p>
            ))}
          </div>

          <button type="button" onClick={refresh}>
            Retry <RefreshCw size={14} />
          </button>
        </div>
      )}

      <section
        className="bsd-metrics"
        aria-label="System overview"
      >
        <Metric
          icon={Users}
          title="Registered Students"
          value={valueOf(
            usersState,
            students.length
          )}
          note="All student accounts"
        />

        <Metric
          icon={GraduationCap}
          title="Teachers"
          value={valueOf(
            usersState,
            teachers.length
          )}
          note="Registered teacher accounts"
        />

        <Metric
          icon={CheckCircle2}
          title="Today's Attendance"
          value={valueOf(
            attendanceState,
            todayAttendedStudents
          )}
          note="Unique present / late students*"
          tone="green"
        />

        <Metric
          icon={Fingerprint}
          title="Pending Enrollment"
          value={
            enrollmentUnavailable
              ? "—"
              : pendingEnrollment
          }
          note="Active students · incomplete setup"
          tone="amber"
        />

        <Metric
          icon={MessageSquareWarning}
          title="Open Disputes"
          value={
            disputesState.loading ||
            disputesState.error
              ? "—"
              : openDisputes.length
          }
          note="Awaiting progress"
          tone="violet"
        />
      </section>

      <div className="bsd-main-grid">
        <section className="bsd-panel bsd-attendance-panel">
          <SectionHeading
            label="ATTENDANCE INSIGHTS"
            title="Attendance Activity"
          >
            <div
              className="bsd-tabs"
              aria-label="Chart period"
            >
              <button
                type="button"
                aria-pressed={period === "today"}
                onClick={() => setPeriod("today")}
              >
                Today
              </button>

              <button
                type="button"
                aria-pressed={period === "week"}
                onClick={() => setPeriod("week")}
              >
                7 Days
              </button>
            </div>
          </SectionHeading>

          <p className="bsd-subtitle">
            Recorded attendance · Malaysia time
          </p>

          {attendanceState.loading ? (
            <EmptyState
              icon={BarChart3}
              title="Loading attendance"
              text="Preparing your latest attendance overview."
            />
          ) : attendanceState.error ? (
            <EmptyState
              icon={BarChart3}
              title="Attendance unavailable"
              text="Use Retry above to reconnect."
            />
          ) : chartTotal === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="Ready for the next check-in"
              text="No present, late or absent records in this period. Recorded activity will appear here automatically."
            >
              <Link
                to="/admin/attendance"
                className="bsd-text-link"
              >
                Open attendance
                <ArrowUpRight size={14} />
              </Link>
            </EmptyState>
          ) : (
            <div
              className={`bsd-chart ${
                period === "today"
                  ? "bsd-chart-single"
                  : ""
              }`}
              aria-label="Recorded present, late and absent counts"
            >
              {chartDays.map((day) => (
                <div
                  className="bsd-chart-column"
                  key={day.key}
                >
                  <span className="bsd-chart-value">
                    {day.total}
                  </span>

                  <div className="bsd-chart-track">
                    <div
                      className="bsd-chart-stack"
                      style={{
                        height: `${
                          (day.total / chartMax) * 100
                        }%`,
                      }}
                      title={`${day.key}: ${day.present} present, ${day.late} late, ${day.absent} absent`}
                    >
                      <span
                        className="bsd-segment bsd-absent"
                        style={{
                          height: day.total
                            ? `${
                                (day.absent / day.total) *
                                100
                              }%`
                            : "0%",
                        }}
                      />

                      <span
                        className="bsd-segment bsd-late"
                        style={{
                          height: day.total
                            ? `${
                                (day.late / day.total) *
                                100
                              }%`
                            : "0%",
                        }}
                      />

                      <span
                        className="bsd-segment bsd-present"
                        style={{
                          height: day.total
                            ? `${
                                (day.present / day.total) *
                                100
                              }%`
                            : "0%",
                        }}
                      />
                    </div>
                  </div>

                  <span className="bsd-chart-day">
                    {day.label}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="bsd-chart-summary">
            <span>
              <i className="bsd-present" />
              Present
              <strong>
                {valueOf(
                  attendanceState,
                  presentCount
                )}
              </strong>
            </span>

            <span>
              <i className="bsd-late" />
              Late
              <strong>
                {valueOf(
                  attendanceState,
                  lateCount
                )}
              </strong>
            </span>

            <span>
              <i className="bsd-absent" />
              Absent
              <strong>
                {valueOf(
                  attendanceState,
                  absentCount
                )}
              </strong>
            </span>
          </div>

          <p className="bsd-footnote">
            * Attendance metrics use the latest 200
            timestamped records. Busy periods may be
            incomplete. Missing scans are not counted
            as absences.
          </p>
        </section>

        <section className="bsd-panel">
          <SectionHeading
            label="VERIFICATION OVERVIEW"
            title="Authentication Methods"
            icon={Fingerprint}
          />

          <p className="bsd-subtitle">
            Methods recorded in the latest 200
            attendance entries.
          </p>

          {attendanceState.loading ? (
            <EmptyState
              icon={Fingerprint}
              title="Loading authentication activity"
              text="Checking saved attendance methods."
            />
          ) : attendanceState.error ? (
            <EmptyState
              icon={Fingerprint}
              title="Authentication activity unavailable"
              text="Refresh the dashboard to try again."
            />
          ) : authenticationSummary.total === 0 ? (
            <EmptyState
              icon={Fingerprint}
              title="Ready for verification"
              text="Face, fingerprint and manual attendance activity will appear here when records are saved."
            />
          ) : (
            <>
              <div className="bsd-auth-total">
                <strong>
                  {authenticationSummary.total}
                </strong>
                <span>attendance records</span>
              </div>

              <div className="bsd-progress-list">
                {[
                  ["Face", "face", ScanFace],
                  [
                    "Fingerprint",
                    "fingerprint",
                    Fingerprint,
                  ],
                  [
                    "Manual Attendance",
                    "manual",
                    Users,
                  ],
                  [
                    "Other / Unspecified",
                    "other",
                    Activity,
                  ],
                ].map(([label, key, Icon]) => {
                  const count =
                    authenticationSummary[key];

                  const percentage = Math.round(
                    (count /
                      authenticationSummary.total) *
                      100
                  );

                  return (
                    <div
                      className={`bsd-progress-item bsd-auth-${key}`}
                      key={key}
                    >
                      <div className="bsd-progress-label">
                        <span>
                          <Icon size={16} />
                          {label}
                        </span>

                        <strong>
                          {count}
                          <small>
                            {" "}· {percentage}%
                          </small>
                        </strong>
                      </div>

                      <div
                        className="bsd-progress-track"
                        role="progressbar"
                        aria-label={label}
                        aria-valuemin={0}
                        aria-valuemax={
                          authenticationSummary.total
                        }
                        aria-valuenow={count}
                      >
                        <span
                          style={{
                            width: `${
                              (count /
                                authenticationSummary.total) *
                              100
                            }%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <p className="bsd-footnote">
                Methods reflect saved record labels.
                They do not independently confirm
                successful biometric verification.
              </p>
            </>
          )}

          <Link
            to="/admin/attendance"
            className="bsd-panel-link"
          >
            View attendance records
            <ArrowUpRight size={15} />
          </Link>
        </section>
      </div>

      <div className="bsd-bottom-grid">
        <section className="bsd-panel">
          <SectionHeading
            label="ATTENDANCE OVERSIGHT"
            title="Recent Manual Corrections"
            icon={Activity}
          />

          <p className="bsd-subtitle">
            Corrections within the latest 50 audit entries.
          </p>

          {auditState.loading ? (
            <EmptyState
              title="Loading corrections"
              text="Checking recent audit entries."
            />
          ) : auditState.error ? (
            <EmptyState
              title="Corrections unavailable"
              text="Refresh the dashboard to reload the audit trail."
            />
          ) : manualCorrections.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title="No recent corrections"
              text="No attendance corrections were found among the latest 50 audit entries."
            />
          ) : (
            <div className="bsd-timeline">
              {manualCorrections
                .slice(0, 3)
                .map((entry) => {
                  const details =
                    entry.details || {};

                  const student = usersMap.get(
                    details.userId
                  );

                  const actor = usersMap.get(
                    entry.actorId
                  );

                  const before = plain(
                    details.before?.status,
                    "Unknown"
                  );

                  const after = plain(
                    details.after?.status,
                    "Unknown"
                  );

                  return (
                    <div
                      className="bsd-timeline-item"
                      key={entry.id}
                    >
                      <span className="bsd-timeline-dot" />

                      <div>
                        <strong>
                          {student
                            ? nameOf(student)
                            : plain(
                                details.studentName,
                                "Student"
                              )}
                        </strong>

                        <p className="bsd-correction-status">
                          {readable(before)}
                          <span>→</span>
                          {readable(after)}
                        </p>

                        <p>
                          By{" "}
                          {actor
                            ? nameOf(actor)
                            : "Staff member"}
                        </p>

                        <p className="bsd-correction-reason">
                          {plain(
                            details.after?.notes,
                            "No correction reason recorded."
                          )}
                        </p>

                        <time>
                          {dateLabel(entry.timestamp)}
                          {" · "}
                          {timeLabel(entry.timestamp)}
                        </time>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}

          <Link
            to="/admin/attendance"
            className="bsd-panel-link"
          >
            Open attendance
            <ArrowUpRight size={15} />
          </Link>
        </section>

        <section className="bsd-panel">
          <SectionHeading
            label="ACADEMIC SCHEDULE"
            title="CID Timetable"
            icon={CalendarDays}
          />

          {timetableState.loading ? (
            <EmptyState
              icon={CalendarDays}
              title="Loading timetable"
              text="Checking your shared CID schedule."
            />
          ) : timetableState.error ? (
            <EmptyState
              icon={CalendarDays}
              title="Timetable unavailable"
              text="Use Retry above to reconnect."
            />
          ) : sessions.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="Plan the next class"
              text="Add sessions to your shared CID timetable."
            >
              <Link
                to="/admin/timetable"
                className="bsd-text-link"
              >
                <Plus size={14} />
                Manage timetable
              </Link>
            </EmptyState>
          ) : (
            <>
              <div className="bsd-section-caption">
                {todaySessions.length
                  ? `${todaySessions.length} session${
                      todaySessions.length === 1
                        ? ""
                        : "s"
                    } today`
                  : `${sessions.length} configured session${
                      sessions.length === 1
                        ? ""
                        : "s"
                    }`}
              </div>

              <div className="bsd-sessions">
                {timetablePreview.map(
                  (session, index) => {
                    const title =
                      plain(session.subjectName) ||
                      plain(session.courseName) ||
                      plain(session.subject) ||
                      plain(session.title) ||
                      plain(session.name) ||
                      plain(session.courseCode) ||
                      `Session ${index + 1}`;

                    const start =
                      plain(session.startTime) ||
                      plain(session.start);

                    const end =
                      plain(session.endTime) ||
                      plain(session.end);

                    const venue =
                      plain(session.room) ||
                      plain(session.venue) ||
                      plain(session.location);

                    return (
                      <Link
                        to="/admin/timetable"
                        className="bsd-session"
                        key={plain(
                          session.id,
                          String(index)
                        )}
                      >
                        <span className="bsd-session-icon">
                          <CalendarDays size={19} />
                        </span>

                        <div>
                          <strong>{title}</strong>

                          <p>
                            {start
                              ? `${start}${
                                  end
                                    ? ` – ${end}`
                                    : ""
                                } · MYT`
                              : "View schedule details"}
                          </p>

                          {venue && (
                            <small>{venue}</small>
                          )}
                        </div>

                        <ChevronRight size={15} />
                      </Link>
                    );
                  }
                )}
              </div>
            </>
          )}

          <Link
            to="/admin/timetable"
            className="bsd-panel-link"
          >
            Open full timetable
            <ArrowUpRight size={15} />
          </Link>
        </section>

        <section className="bsd-panel">
          <SectionHeading
            label="REQUIRES ATTENTION"
            title="Dispute Follow-up"
            icon={MessageSquareWarning}
          />

          {disputesState.loading ? (
            <EmptyState
              icon={MessageSquareWarning}
              title="Loading disputes"
              text="Checking for open requests."
            />
          ) : disputesState.error ? (
            <EmptyState
              icon={MessageSquareWarning}
              title="Disputes unavailable"
              text="Refresh the dashboard to try again."
            />
          ) : openDisputes.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="Nothing waiting here"
              text="There are no open dispute requests awaiting progress."
            />
          ) : (
            <>
              <div className="bsd-dispute-count">
                <strong>
                  {openDisputes.length}
                </strong>

                <span>
                  open request
                  {openDisputes.length === 1
                    ? ""
                    : "s"}
                </span>
              </div>

              <div className="bsd-disputes">
                {openDisputes
                  .slice(0, 3)
                  .map((dispute, index) => (
                    <Link
                      to="/admin/disputes"
                      className="bsd-dispute"
                      key={dispute.id || index}
                    >
                      <span className="bsd-dispute-icon">
                        <MessageSquareWarning
                          size={16}
                        />
                      </span>

                      <div>
                        <strong>
                          {dispute.studentName ||
                            nameOf(
                              usersMap.get(
                                dispute.userId
                              )
                            )}
                        </strong>

                        <p>
                          {plain(dispute.reason) ||
                            plain(
                              dispute.description
                            ) ||
                            "Attendance correction request"}
                        </p>
                      </div>

                      <ArrowUpRight size={15} />
                    </Link>
                  ))}
              </div>
            </>
          )}

          <Link
            to="/admin/disputes"
            className="bsd-button bsd-review-button"
          >
            Review Disputes
            <ArrowUpRight size={15} />
          </Link>
        </section>
      </div>

      <nav
        className="bsd-shortcuts"
        aria-label="Admin shortcuts"
      >
        {[
          [
            "/admin/attendance",
            "Attendance",
            "Review saved records",
            Activity,
          ],
          [
            "/admin/users",
            "User Management",
            "Accounts and enrollment",
            Users,
          ],
          [
            "/admin/analytics",
            "Analytics",
            "Explore attendance trends",
            BarChart3,
          ],
        ].map(([path, title, text, Icon]) => (
          <Link to={path} key={path}>
            <span className="bsd-shortcut-icon">
              <Icon size={19} />
            </span>

            <div>
              <strong>{title}</strong>
              <small>{text}</small>
            </div>

            <ArrowUpRight size={16} />
          </Link>
        ))}
      </nav>
    </div>
  );
}