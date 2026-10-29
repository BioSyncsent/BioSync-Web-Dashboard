
import { useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";

import {
  Activity,
  AlertCircle,
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  FileWarning,
  Fingerprint,
  Gauge,
  IdCard,
  Monitor,
  RefreshCw,
  ShieldCheck,
  UserRound,
  XCircle,
} from "lucide-react";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { useAuth } from "../../contexts/AuthContext";
import { useFirestoreSubscription } from "../../hooks/useFirestoreSubscription";

import {
  subscribeToStudentAttendance,
  subscribeToStudentDisputes,
} from "../../services/disputeService";

import "./Dashboard.css";

/* =========================================================
   HELPERS
========================================================= */

function toSafeDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value.toDate === "function") return value.toDate();

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getRecordDate(record) {
  return toSafeDate(
    record?.timestamp ?? record?.date ?? record?.createdAt
  );
}

function getLocalDateKey(value) {
  const date = toSafeDate(value);
  if (!date) return "";

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function formatDate(value) {
  const date = toSafeDate(value);

  return date
    ? date.toLocaleDateString("en-MY", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "N/A";
}

function formatLongDate(value) {
  const date = toSafeDate(value);

  return date
    ? date.toLocaleDateString("en-MY", {
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric",
      })
    : "N/A";
}

function formatTime(value) {
  const date = toSafeDate(value);

  return date
    ? date.toLocaleTimeString("en-MY", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "N/A";
}

function normalizeStatus(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

function formatLabel(value) {
  const normalized = String(value || "")
    .trim()
    .replace(/[_-]+/g, " ");

  return normalized
    ? normalized.replace(/\b\w/g, (letter) => letter.toUpperCase())
    : "N/A";
}

function getStatusClass(status) {
  const normalized = normalizeStatus(status);
  const statuses = [
    "present", "late", "absent", "excused",
    "pending", "under_review", "awaiting_information",
    "approved", "rejected", "cancelled", "closed",
  ];

  return statuses.includes(normalized)
    ? `sd-status sd-status-${normalized}`
    : "sd-status sd-status-unknown";
}

function getGreeting() {
  const hour = new Date().getHours();

  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/* =========================================================
   TERMINAL ID — SAME STYLE AS ADMIN ATTENDANCE
========================================================= */

function getTerminalId(record) {
  const value =
    record?.terminalId ||
    record?.deviceId ||
    record?.deviceName;

  return typeof value === "string" && value.trim()
    ? value.trim()
    : null;
}

function TerminalBadge({ record }) {
  const terminalId = getTerminalId(record);

  if (!terminalId) {
    return <span className="sd-terminal-unknown">—</span>;
  }

  return (
    <span className="sd-terminal-badge" title={terminalId}>
      <Monitor size={14} />
      {terminalId}
    </span>
  );
}

/* =========================================================
   ATTENDANCE INSIGHT
========================================================= */

function getAttendanceInsight(rate, summary) {
  if (summary.knownTotal === 0) {
    return {
      tone: "neutral",
      title: "No attendance history yet",
      message:
        "Your attendance performance will appear after attendance records are added.",
    };
  }

  if (rate >= 90) {
    return {
      tone: "success",
      title: "Excellent attendance",
      message:
        "Your current attendance is above 90%. Keep maintaining this consistency.",
    };
  }

  if (rate >= 80) {
    return {
      tone: "primary",
      title: "Good attendance progress",
      message:
        "You are currently meeting the recommended 80% attendance target.",
    };
  }

  return {
    tone: "danger",
    title: "Attendance requires attention",
    message:
      "Your attendance is below 80%. Review your records and submit a dispute for incorrect entries.",
  };
}

/* =========================================================
   WEEKLY CHART DATA
========================================================= */

function createWeeklyChartData(records) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const days = [];

  for (let offset = 6; offset >= 0; offset--) {
    const date = new Date(today);
    date.setDate(today.getDate() - offset);

    days.push({
      key: getLocalDateKey(date),
      day: date.toLocaleDateString("en-MY", {
        weekday: "short",
      }),
      dateLabel: date.toLocaleDateString("en-MY", {
        day: "2-digit",
        month: "short",
      }),
      present: 0,
      late: 0,
      absent: 0,
      excused: 0,
    });
  }

  const byDate = Object.fromEntries(
    days.map((day) => [day.key, day])
  );

  records.forEach((record) => {
    const key = getLocalDateKey(getRecordDate(record));
    const day = byDate[key];
    const status = normalizeStatus(record.status);

    if (
      day &&
      ["present", "late", "absent", "excused"].includes(status)
    ) {
      day[status] += 1;
    }
  });

  return days.map(({ key, ...rest }) => rest);
}

/* =========================================================
   MAIN STUDENT DASHBOARD
========================================================= */

export default function StudentDashboard() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const subscribeAttendance = useCallback(
    (onData, onError) => {
      if (!user?.uid) {
        onData([]);
        return () => {};
      }

      return subscribeToStudentAttendance(user, onData, onError);
    },
    [user]
  );

  const subscribeDisputes = useCallback(
    (onData, onError) => {
      if (!user?.uid) {
        onData([]);
        return () => {};
      }

      return subscribeToStudentDisputes(user, onData, onError);
    },
    [user]
  );

  const attendanceSubscription = useFirestoreSubscription(
    subscribeAttendance,
    [user?.uid]
  );

  const disputesSubscription = useFirestoreSubscription(
    subscribeDisputes,
    [user?.uid]
  );

  const attendanceRecords = attendanceSubscription.data ?? [];
  const disputes = disputesSubscription.data ?? [];

  const loading =
    authLoading ||
    attendanceSubscription.loading ||
    disputesSubscription.loading;

  const error =
    attendanceSubscription.error ||
    disputesSubscription.error;

  /* =========================
     SUMMARY CALCULATIONS
  ========================= */

  const summary = useMemo(() => {
    return attendanceRecords.reduce(
      (result, record) => {
        const status = normalizeStatus(record.status);
        result.total++;

        if (Object.hasOwn(result, status) && status !== "total") {
          result[status]++;
          result.knownTotal++;
        } else {
          result.unknown++;
        }

        return result;
      },
      {
        total: 0,
        knownTotal: 0,
        present: 0,
        late: 0,
        absent: 0,
        excused: 0,
        unknown: 0,
      }
    );
  }, [attendanceRecords]);

  const attendanceRate = useMemo(() => {
    if (!summary.knownTotal) return 0;

    return Math.round(
      ((summary.present + summary.late + summary.excused) /
        summary.knownTotal) *
        100
    );
  }, [summary]);

  const activeDisputes = useMemo(() => {
    const active = [
      "pending",
      "under_review",
      "awaiting_information",
    ];

    return disputes.filter((item) =>
      active.includes(normalizeStatus(item.status))
    );
  }, [disputes]);

  const sortedAttendance = useMemo(
    () =>
      [...attendanceRecords].sort(
        (a, b) =>
          (getRecordDate(b)?.getTime() || 0) -
          (getRecordDate(a)?.getTime() || 0)
      ),
    [attendanceRecords]
  );

  const todayAttendance = useMemo(() => {
    const today = getLocalDateKey(new Date());

    return (
      sortedAttendance.find(
        (record) =>
          getLocalDateKey(getRecordDate(record)) === today
      ) ?? null
    );
  }, [sortedAttendance]);

  const latestAttendance = sortedAttendance[0] ?? null;
  const latestDispute = disputes[0] ?? null;
  const recentAttendance = sortedAttendance.slice(0, 5);

  const weeklyChartData = useMemo(
    () => createWeeklyChartData(attendanceRecords),
    [attendanceRecords]
  );

  const hasWeeklyChartData = weeklyChartData.some(
    (day) =>
      day.present || day.late || day.absent || day.excused
  );

  const insight = getAttendanceInsight(attendanceRate, summary);

  const studentName =
    user?.fullName ||
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    "Student";

  const firstName =
    user?.firstName ||
    studentName.split(" ")[0] ||
    "Student";

  const statCards = [
    {
      label: "Attendance Rate",
      value: `${attendanceRate}%`,
      helper: `${summary.knownTotal} recorded day${
        summary.knownTotal === 1 ? "" : "s"
      }`,
      icon: Gauge,
      tone: "primary",
    },
    {
      label: "Present",
      value: summary.present,
      helper: "On-time attendance",
      icon: CheckCircle2,
      tone: "success",
    },
    {
      label: "Late",
      value: summary.late,
      helper: "Late check-ins",
      icon: Clock3,
      tone: "warning",
    },
    {
      label: "Absent",
      value: summary.absent,
      helper: "Missed attendance",
      icon: XCircle,
      tone: "danger",
    },
    {
      label: "Excused",
      value: summary.excused,
      helper: "Approved corrections",
      icon: ShieldCheck,
      tone: "info",
    },
    {
      label: "Active Disputes",
      value: activeDisputes.length,
      helper: "Awaiting completion",
      icon: FileWarning,
      tone: "purple",
    },
  ];

  /* =========================
     LOADING
  ========================= */

  if (loading) {
    return (
      <div className="sd-page">
        <div className="sd-loading-card">
          <span className="sd-loading-spinner" />
          <div>
            <h2>Loading your dashboard</h2>
            <p>Retrieving your attendance and dispute information.</p>
          </div>
        </div>

        <div className="sd-skeleton-grid">
          {Array.from({ length: 6 }).map((_, index) => (
            <div className="sd-skeleton-card" key={index}>
              <div className="sd-skeleton sd-skeleton-icon" />
              <div className="sd-skeleton sd-skeleton-value" />
              <div className="sd-skeleton sd-skeleton-text" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  /* =========================
     ERROR
  ========================= */

  if (error) {
    return (
      <div className="sd-page">
        <div className="sd-error-card">
          <div className="sd-error-icon">
            <AlertCircle size={28} />
          </div>

          <div className="sd-error-content">
            <h2>Unable to load your dashboard</h2>
            <p>
              {error.message ||
                "An unexpected error occurred while loading your attendance data."}
            </p>
            <button
              type="button"
              className="sd-button sd-button-primary"
              onClick={() => {
                attendanceSubscription.retry();
                disputesSubscription.retry();
              }}
            >
              <RefreshCw size={16} />
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="sd-page">

      {/* ==================================================
          WELCOME
      ================================================== */}

      <section className="sd-welcome-card">
        <div className="sd-welcome-decoration sd-welcome-decoration-one" />
        <div className="sd-welcome-decoration sd-welcome-decoration-two" />

        <div className="sd-welcome-content">
          <div className="sd-live-badge">
            <Activity size={13} />
            Live attendance data
          </div>

          <p className="sd-welcome-date">
            {formatLongDate(new Date())}
          </p>

          <h1>
            {getGreeting()}, {firstName}
          </h1>

          <p className="sd-welcome-description">
            Here is your latest attendance, authentication
            and dispute overview.
          </p>

          <div className="sd-student-meta">
            <span>
              <IdCard size={15} />
              {user?.studentId || "Student ID unavailable"}
            </span>
            <span>
              <BookOpen size={15} />
              {user?.course || "Course unavailable"}
            </span>
            <span>
              <ShieldCheck size={15} />
              {user?.active === false
                ? "Inactive account"
                : "Active student account"}
            </span>
          </div>
        </div>

        <div className="sd-welcome-score">
          <div
            className="sd-score-ring"
            style={{
              "--sd-progress": `${attendanceRate * 3.6}deg`,
            }}
          >
            <div className="sd-score-ring-inner">
              <strong>{attendanceRate}%</strong>
              <span>Attendance</span>
            </div>
          </div>
          <p>
            Based on {summary.knownTotal} valid record
            {summary.knownTotal === 1 ? "" : "s"}
          </p>
        </div>
      </section>

      {/* ==================================================
          STATISTICS
      ================================================== */}

      <section className="sd-stat-grid">
        {statCards.map(({ label, value, helper, icon: Icon, tone }) => (
          <article
            className={`sd-stat-card sd-stat-${tone}`}
            key={label}
          >
            <div className="sd-stat-top">
              <div className="sd-stat-icon">
                <Icon size={19} />
              </div>
              <span className="sd-stat-label">{label}</span>
            </div>
            <strong className="sd-stat-value">{value}</strong>
            <span className="sd-stat-helper">{helper}</span>
          </article>
        ))}
      </section>

      {/* ==================================================
          ATTENDANCE INSIGHT
      ================================================== */}

      <section className={`sd-insight-card sd-insight-${insight.tone}`}>
        <div className="sd-insight-icon">
          <BarChart3 size={22} />
        </div>
        <div>
          <strong>{insight.title}</strong>
          <p>{insight.message}</p>
        </div>
      </section>

      {/* ==================================================
          TODAY + WEEKLY ATTENDANCE
      ================================================== */}

      <section className="sd-primary-grid">

        <article className="sd-card sd-today-card">
          <div className="sd-card-header">
            <div>
              <span className="sd-section-eyebrow">
                Current status
              </span>
              <h2>Today's Attendance</h2>
            </div>

            <div className="sd-card-header-icon">
              <CalendarDays size={20} />
            </div>
          </div>

          {todayAttendance ? (
            <>
              <div className="sd-today-status-row">
                <div>
                  <span className="sd-detail-label">
                    Attendance status
                  </span>
                  <span className={getStatusClass(todayAttendance.status)}>
                    {formatLabel(todayAttendance.status)}
                  </span>
                </div>

                <div className="sd-today-time">
                  <Clock3 size={18} />
                  <div>
                    <span>Check-in time</span>
                    <strong>
                      {formatTime(getRecordDate(todayAttendance))}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="sd-detail-grid">
                <div className="sd-detail-item">
                  <Fingerprint size={17} />
                  <div>
                    <span>Authentication</span>
                    <strong>
                      {todayAttendance.authMethod || "N/A"}
                    </strong>
                  </div>
                </div>

                <div className="sd-detail-item">
                  <Monitor size={17} />
                  <div>
                    <span>Device</span>
                    <TerminalBadge record={todayAttendance} />
                  </div>
                </div>

                <div className="sd-detail-item">
                  <ShieldCheck size={17} />
                  <div>
                    <span>Verification</span>
                    <strong>
                      {formatLabel(todayAttendance.verificationResult)}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="sd-card-actions">
                <button
                  type="button"
                  className="sd-button sd-button-secondary"
                  onClick={() => navigate("/student/attendance")}
                >
                  View Details <ArrowRight size={15} />
                </button>

                {["absent", "late"].includes(
                  normalizeStatus(todayAttendance.status)
                ) && (
                  <button
                    type="button"
                    className="sd-button sd-button-primary"
                    onClick={() => navigate("/student/disputes")}
                  >
                    Submit Dispute <FileWarning size={15} />
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="sd-empty-state sd-today-empty">
              <div className="sd-empty-icon">
                <CalendarDays size={28} />
              </div>
              <h3>No attendance recorded today</h3>
              <p>Your latest check-in will appear here after it is recorded.</p>
              <button
                type="button"
                className="sd-button sd-button-secondary"
                onClick={() => navigate("/student/attendance")}
              >
                View Attendance History <ArrowRight size={15} />
              </button>
            </div>
          )}
        </article>

        <article className="sd-card sd-chart-card">
          <div className="sd-card-header">
            <div>
              <span className="sd-section-eyebrow">
                Last seven days
              </span>
              <h2>Weekly Attendance</h2>
            </div>
            <div className="sd-card-header-icon">
              <BarChart3 size={20} />
            </div>
          </div>

          {hasWeeklyChartData ? (
            <div className="sd-chart-container">
              <ResponsiveContainer width="100%" height={270}>
                <BarChart
                  data={weeklyChartData}
                  margin={{ top: 12, right: 4, left: -24, bottom: 0 }}
                >
                  <CartesianGrid stroke="#e8f1fa" vertical={false} />
                  <XAxis
                    dataKey="day"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 12, fill: "#64748b" }}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "#94a3b8" }}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(86,182,255,0.07)" }}
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid #d8e9f8",
                      boxShadow: "0 10px 28px rgba(37,99,235,0.12)",
                      fontSize: 12,
                    }}
                    labelFormatter={(label, payload) =>
                      payload?.[0]?.payload?.dateLabel || label
                    }
                    formatter={(value, name) => [
                      value,
                      formatLabel(name),
                    ]}
                  />
                  <Legend
                    iconType="circle"
                    wrapperStyle={{ fontSize: 11, paddingTop: 12 }}
                    formatter={formatLabel}
                  />
                  <Bar
                    dataKey="present"
                    stackId="attendance"
                    fill="#22c55e"
                    radius={[5, 5, 0, 0]}
                  />
                  <Bar
                    dataKey="late"
                    stackId="attendance"
                    fill="#f59e0b"
                    radius={[5, 5, 0, 0]}
                  />
                  <Bar
                    dataKey="absent"
                    stackId="attendance"
                    fill="#ef4444"
                    radius={[5, 5, 0, 0]}
                  />
                  <Bar
                    dataKey="excused"
                    stackId="attendance"
                    fill="#3b82f6"
                    radius={[5, 5, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="sd-empty-state sd-chart-empty">
              <div className="sd-empty-icon">
                <BarChart3 size={28} />
              </div>
              <h3>No chart data available</h3>
              <p>Attendance from the last seven days will appear here.</p>
            </div>
          )}
        </article>
      </section>

      {/* ==================================================
          DISPUTE + AUTHENTICATION + QUICK ACTIONS
      ================================================== */}

      <section className="sd-secondary-grid">

        <article className="sd-card sd-dispute-card">
          <div className="sd-card-header">
            <div>
              <span className="sd-section-eyebrow">
                Latest request
              </span>
              <h2>Dispute Update</h2>
            </div>
            <div className="sd-card-header-icon">
              <FileWarning size={20} />
            </div>
          </div>

          {latestDispute ? (
            <>
              <div className="sd-dispute-top">
                <div>
                  <span className="sd-detail-label">
                    Current status
                  </span>
                  <span className={getStatusClass(latestDispute.status)}>
                    {formatLabel(latestDispute.status)}
                  </span>
                </div>
                <span className="sd-dispute-date">
                  Submitted {formatDate(latestDispute.submittedAt)}
                </span>
              </div>

              <div className="sd-dispute-details">
                <div>
                  <span>Reason</span>
                  <strong>{latestDispute.reason || "N/A"}</strong>
                </div>
                <div>
                  <span>Original status</span>
                  <strong>
                    {formatLabel(latestDispute.originalStatus)}
                  </strong>
                </div>
                <div>
                  <span>Requested status</span>
                  <strong>
                    {formatLabel(latestDispute.requestedStatus)}
                  </strong>
                </div>
              </div>

              <div className="sd-admin-response">
                <ShieldCheck size={17} />
                <div>
                  <span>Administrator response</span>
                  <p>
                    {latestDispute.adminComment ||
                      "No administrator response has been provided yet."}
                  </p>
                </div>
              </div>

              <div className="sd-card-actions">
                <button
                  type="button"
                  className="sd-button sd-button-secondary"
                  onClick={() => navigate("/student/disputes")}
                >
                  View My Disputes <ArrowRight size={15} />
                </button>
                <button
                  type="button"
                  className="sd-button sd-button-primary"
                  onClick={() => navigate("/student/disputes")}
                >
                  New Dispute <FileWarning size={15} />
                </button>
              </div>
            </>
          ) : (
            <div className="sd-empty-state sd-compact-empty">
              <div className="sd-empty-icon">
                <FileWarning size={26} />
              </div>
              <h3>No disputes submitted</h3>
              <p>
                Submit a dispute when an attendance record is incorrect.
              </p>
              <button
                type="button"
                className="sd-button sd-button-primary"
                onClick={() => navigate("/student/disputes")}
              >
                Submit a Dispute <ArrowRight size={15} />
              </button>
            </div>
          )}
        </article>

        <article className="sd-card sd-auth-card">
          <div className="sd-card-header">
            <div>
              <span className="sd-section-eyebrow">
                Latest verification
              </span>
              <h2>Authentication Overview</h2>
            </div>
            <div className="sd-card-header-icon">
              <Fingerprint size={20} />
            </div>
          </div>

          {latestAttendance ? (
            <div className="sd-auth-list">
              <div className="sd-auth-row">
                <div className="sd-auth-row-icon">
                  <Fingerprint size={17} />
                </div>
                <div>
                  <span>Last method</span>
                  <strong>
                    {latestAttendance.authMethod || "N/A"}
                  </strong>
                </div>
              </div>

              <div className="sd-auth-row">
                <div className="sd-auth-row-icon">
                  <Monitor size={17} />
                </div>
                <div>
                  <span>Device</span>
                  <TerminalBadge record={latestAttendance} />
                </div>
              </div>

              <div className="sd-auth-row">
                <div className="sd-auth-row-icon">
                  <ShieldCheck size={17} />
                </div>
                <div>
                  <span>Verification</span>
                  <strong>
                    {formatLabel(latestAttendance.verificationResult)}
                  </strong>
                </div>
              </div>

              <div className="sd-auth-row">
                <div className="sd-auth-row-icon">
                  <Clock3 size={17} />
                </div>
                <div>
                  <span>Last used</span>
                  <strong>
                    {formatDate(getRecordDate(latestAttendance))} ·{" "}
                    {formatTime(getRecordDate(latestAttendance))}
                  </strong>
                </div>
              </div>
            </div>
          ) : (
            <div className="sd-empty-state sd-compact-empty">
              <div className="sd-empty-icon">
                <Fingerprint size={26} />
              </div>
              <h3>No authentication data</h3>
              <p>
                Your latest biometric check-in information will appear here.
              </p>
            </div>
          )}
        </article>

        <article className="sd-card sd-actions-card">
          <div className="sd-card-header">
            <div>
              <span className="sd-section-eyebrow">Shortcuts</span>
              <h2>Quick Actions</h2>
            </div>
          </div>

          <div className="sd-quick-actions">
            {[
              {
                label: "My Attendance",
                description: "View all records",
                path: "/student/attendance",
                icon: ClipboardList,
              },
              {
                label: "My Disputes",
                description: "Submit or review",
                path: "/student/disputes",
                icon: FileWarning,
              },
              {
                label: "Analytics",
                description: "Check performance",
                path: "/student/analytics",
                icon: BarChart3,
              },
              {
                label: "My Profile",
                description: "Account information",
                path: "/student/profile",
                icon: UserRound,
              },
            ].map(({ label, description, path, icon: Icon }) => (
              <button
                type="button"
                key={path}
                onClick={() => navigate(path)}
              >
                <span className="sd-action-icon">
                  <Icon size={18} />
                </span>
                <span>
                  <strong>{label}</strong>
                  <small>{description}</small>
                </span>
                <ArrowRight size={15} />
              </button>
            ))}
          </div>
        </article>
      </section>

      {/* ==================================================
          RECENT ATTENDANCE
      ================================================== */}

      <section className="sd-card sd-recent-card">
        <div className="sd-card-header sd-table-header">
          <div>
            <span className="sd-section-eyebrow">
              Latest records
            </span>
            <h2>Recent Attendance</h2>
          </div>

          <button
            type="button"
            className="sd-button sd-button-secondary"
            onClick={() => navigate("/student/attendance")}
          >
            View All Attendance <ArrowRight size={15} />
          </button>
        </div>

        {recentAttendance.length ? (
          <div className="sd-table-wrapper">
            <table className="sd-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Status</th>
                  <th>Authentication</th>
                  <th>Device</th>
                </tr>
              </thead>

              <tbody>
                {recentAttendance.map((record) => {
                  const date = getRecordDate(record);

                  return (
                    <tr key={record.id}>
                      <td>{formatDate(date)}</td>
                      <td>{formatTime(date)}</td>
                      <td>
                        <span className={getStatusClass(record.status)}>
                          {formatLabel(record.status)}
                        </span>
                      </td>
                      <td>
                        <span className="sd-method-cell">
                          <Fingerprint size={14} />
                          {record.authMethod || "N/A"}
                        </span>
                      </td>
                      <td>
                        <TerminalBadge record={record} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="sd-empty-state sd-table-empty">
            <div className="sd-empty-icon">
              <ClipboardList size={28} />
            </div>
            <h3>No attendance records</h3>
            <p>
              Your attendance history will appear here when
              records are created.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
