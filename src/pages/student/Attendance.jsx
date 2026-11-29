<<<<<<< HEAD
import { isInstitutionalAttendanceDocument } from "../../utils/attendanceIsolation";
import {
  useEffect,
  useMemo,
  useState,
} from "react";

=======
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
>>>>>>> 0fa8a256fc633ce7400b9ef590526df6cbe3641b
import {
  collection,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import {
  BarChart3,
  CalendarDays,
  CheckCircle,
  Clock,
  Eye,
  Fingerprint,
  Search,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";

import { db } from "../../firebase/firebase";
import { useAuth } from "../../contexts/AuthContext";

import SummaryCard from "../../components/SummaryCard";
import StatusBadge from "../../components/StatusBadge";

import "./Attendance.css";

/* Accept Firebase timestamps, serialized timestamps, dates and strings. */
function toSafeDate(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  try {
    let date;

    if (value instanceof Date) {
      date = value;
    } else if (typeof value.toDate === "function") {
      date = value.toDate();
    } else if (typeof value === "object") {
      const seconds = value.seconds ?? value._seconds;
      const nanoseconds =
        value.nanoseconds ?? value._nanoseconds ?? 0;

      if (typeof seconds !== "number") return null;

      date = new Date(seconds * 1000 + nanoseconds / 1000000);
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

function formatDate(value) {
  const date = toSafeDate(value);

  return date
    ? date.toLocaleDateString("en-MY", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "Unavailable";
}

function formatTime(value) {
  const date = toSafeDate(value);

  return date
    ? date.toLocaleTimeString("en-MY", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Unavailable";
}

/* Match the date filter to the same local date displayed in the table. */
function localDateKey(value) {
  const date = toSafeDate(value);
  if (!date) return "";

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function textValue(value, fallback = "—") {
  if (value === null || value === undefined || value === "") {
    return fallback;
  }

  return ["string", "number", "boolean"].includes(typeof value)
    ? String(value)
    : fallback;
}

function titleCase(value) {
  return textValue(value, "Unknown")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function PersonalAttendanceDetails({ record, user, onClose }) {
  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const previouslyFocused = document.activeElement;

    if (!dialog.open) {
      dialog.showModal();
    }

    closeButtonRef.current?.focus();

    return () => {
      if (dialog.open) dialog.close();

      if (previouslyFocused instanceof HTMLElement) {
        previouslyFocused.focus();
      }
    };
  }, []);

  const studentName =
    record.studentName ||
    user?.fullName ||
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    user?.displayName ||
    "Student";

  const status = String(record.status || "unknown").toLowerCase();

  const statusClass = ["present", "late", "absent", "excused"].includes(
    status
  )
    ? status
    : "unknown";

  const fields = [
    ["Student ID", record.studentId || user?.studentId],
    ["Department", record.department || user?.department],
    ["Course", record.course || user?.course],
    ["Date", formatDate(record.timestamp)],
    ["Time", formatTime(record.timestamp)],
    ["Authentication", record.authMethod],
    ["Verification", titleCase(record.verificationResult)],
    ["Device", record.terminalId || record.deviceId],
  ];

  return createPortal(
    <dialog
      ref={dialogRef}
      className="sa-detail-dialog"
      aria-labelledby="sa-detail-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;

        const bounds = event.currentTarget.getBoundingClientRect();

        if (
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom
        ) {
          onClose();
        }
      }}
    >
      <header className="sa-detail-header">
        <div>
          <span className="sa-detail-eyebrow">
            BIOSYNC SENTINEL
          </span>
          <h2 id="sa-detail-title">Attendance Details</h2>
          <p>Your personal attendance record</p>
        </div>

        <button
          ref={closeButtonRef}
          type="button"
          className="sa-detail-dismiss"
          aria-label="Close attendance details"
          onClick={onClose}
        >
          <X size={19} />
        </button>
      </header>

      <div className="sa-detail-body">
        <div className="sa-detail-student">
          <span className="sa-detail-avatar" aria-hidden="true">
            {textValue(studentName, "S").slice(0, 1).toUpperCase()}
          </span>

          <div className="sa-detail-student-copy">
            <small>Student</small>
            <strong>{textValue(studentName)}</strong>
          </div>

          <span
            className={`sa-detail-status sa-detail-status-${statusClass}`}
          >
            {titleCase(status)}
          </span>
        </div>

        <dl className="sa-detail-grid">
          {fields.map(([label, value]) => (
            <div key={label} className="sa-detail-field">
              <dt>{label}</dt>
              <dd>{textValue(value)}</dd>
            </div>
          ))}

          <div className="sa-detail-field sa-detail-notes">
            <dt>Notes</dt>
            <dd>{textValue(record.notes, "No additional notes.")}</dd>
          </div>
        </dl>
      </div>

      <footer className="sa-detail-footer">
        <span>
          <ShieldCheck size={14} />
          Personal attendance record
        </span>

        <button
          type="button"
          className="sa-detail-close"
          onClick={onClose}
        >
          Close
        </button>
      </footer>
    </dialog>,
    document.body
  );
}

function StudentAttendance() {
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [attendanceData, setAttendanceData] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedModal, setSelectedModal] = useState(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [selectedAuthMethod, setSelectedAuthMethod] = useState("all");

  useEffect(() => {
    let cancelled = false;

    setSelectedModal(null);
    setAttendanceData([]);
    setLoadError("");

    if (!user?.uid) {
      setLoading(false);
      return;
    }

    async function fetchData() {
      setLoading(true);

      try {
<<<<<<< HEAD
        setLoading(true);

        const attendanceQuery =
          query(
            collection(
              db,
              "attendance"
            ),
            where(
              "userId",
              "==",
              user.uid
            )
          );

        const snapshot =
          await getDocs(
            attendanceQuery
          );

        const records =
          snapshot.docs.filter(isInstitutionalAttendanceDocument).map(
            (document) => ({
              id:
                document.id,
              ...document.data(),
            })
          );

        records.sort(
          (
            first,
            second
          ) => {
            const firstDate =
              toSafeDate(
                first.timestamp
              )?.getTime() ||
              0;

            const secondDate =
              toSafeDate(
                second.timestamp
              )?.getTime() ||
              0;

            return (
              secondDate -
              firstDate
            );
          }
=======
        const attendanceQuery = query(
          collection(db, "attendance"),
          where("userId", "==", user.uid)
>>>>>>> 0fa8a256fc633ce7400b9ef590526df6cbe3641b
        );

        const snapshot = await getDocs(attendanceQuery);

        const records = snapshot.docs
          .map((document) => ({
            ...document.data(),
            id: document.id,
          }))
          .filter((record) => record.userId === user.uid);

        records.sort((first, second) => {
          const firstTime =
            toSafeDate(first.timestamp)?.getTime() ?? 0;
          const secondTime =
            toSafeDate(second.timestamp)?.getTime() ?? 0;

          return secondTime - firstTime;
        });

        if (!cancelled) {
          setAttendanceData(records);
        }
      } catch (error) {
        console.error("Error fetching attendance:", error);

        if (!cancelled) {
          setLoadError(
            "Unable to load your attendance. Please try again."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchData();

    return () => {
      cancelled = true;
    };
  }, [user?.uid, reloadKey]);

  const authMethods = useMemo(
    () =>
      Array.from(
        new Set(
          attendanceData
            .map((record) => record.authMethod)
            .filter((method) => typeof method === "string" && method)
        )
      ).sort(),
    [attendanceData]
  );

  const filteredRecords = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    return attendanceData.filter((record) => {
      const searchText = [
        record.status,
        record.authMethod,
      ]
        .map((value) => textValue(value, ""))
        .join(" ")
        .toLowerCase();

      return (
        record.userId === user?.uid &&
        (!search || searchText.includes(search)) &&
        (!selectedDate ||
          localDateKey(record.timestamp) === selectedDate) &&
        (selectedStatus === "all" ||
          record.status === selectedStatus) &&
        (selectedAuthMethod === "all" ||
          record.authMethod === selectedAuthMethod)
      );
    });
  }, [
    attendanceData,
    user?.uid,
    searchTerm,
    selectedDate,
    selectedStatus,
    selectedAuthMethod,
  ]);

  const summary = useMemo(() => {
    const total = filteredRecords.length;

    const present = filteredRecords.filter(
      (record) => record.status === "present"
    ).length;

    const late = filteredRecords.filter(
      (record) => record.status === "late"
    ).length;

    const absent = filteredRecords.filter(
      (record) => record.status === "absent"
    ).length;

    return {
      total,
      present,
      late,
      absent,
      percentage:
        total > 0
          ? (((present + late) / total) * 100).toFixed(1)
          : "0.0",
    };
  }, [filteredRecords]);

  function clearFilters() {
    setSearchTerm("");
    setSelectedDate("");
    setSelectedStatus("all");
    setSelectedAuthMethod("all");
  }

  if (loading) {
    return (
      <div className="student-attendance-page sa-loading">
        <div className="sa-spinner" />
        <p>Loading your attendance...</p>
      </div>
    );
  }

  if (!user?.uid) {
    return (
      <div className="student-attendance-page">
        <section className="sa-filter-card">
          <h2>Please sign in</h2>
          <p>Sign in to view your personal attendance records.</p>
        </section>
      </div>
    );
  }

  return (
    <div className="student-attendance-page">
      <section className="sa-hero">
        <div className="sa-hero-decoration" />

        <div>
          <span className="sa-eyebrow">
            <CalendarDays size={14} />
            Personal Attendance
          </span>

          <h1>My Attendance</h1>

          <p>
            Review your BioSync attendance history and authentication
            method used for each recorded session.
          </p>

          <div className="sa-meta">
            <span>
              <ShieldCheck size={14} />
              Secure personal records
            </span>

            <span>
              <Fingerprint size={14} />
              Biometric verified
            </span>
          </div>
        </div>

        <div className="sa-rate-card">
          <strong>{summary.percentage}%</strong>
          <span>Attendance</span>
          <small>
            {summary.total} valid record
            {summary.total === 1 ? "" : "s"}
          </small>
        </div>
      </section>

      {loadError && (
        <section className="sa-filter-card" role="alert">
          <div className="sa-filter-heading">
            <div>
              <h2>Unable to load attendance</h2>
              <p>{loadError}</p>
            </div>

            <button
              type="button"
              onClick={() => setReloadKey((value) => value + 1)}
            >
              Retry
            </button>
          </div>
        </section>
      )}

      <section className="sa-summary-grid">
        <SummaryCard
          icon={BarChart3}
          label="Total Records"
          value={summary.total}
          tone="primary"
        />

        <SummaryCard
          icon={CheckCircle}
          label="Present"
          value={summary.present}
          tone="success"
        />

        <SummaryCard
          icon={Clock}
          label="Late"
          value={summary.late}
          tone="warning"
        />

        <SummaryCard
          icon={XCircle}
          label="Absent"
          value={summary.absent}
          tone="danger"
        />
      </section>

      <section className="sa-filter-card">
        <div className="sa-filter-heading">
          <div>
            <span>Attendance History</span>
            <h2>Find a Record</h2>
          </div>

          <button type="button" onClick={clearFilters}>
            <X size={14} />
            Clear
          </button>
        </div>

        <div className="sa-filter-grid">
          <div className="sa-search">
            <Search size={16} />

            <input
              type="search"
              aria-label="Search your attendance"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search status or authentication method..."
            />
          </div>

          <input
            type="date"
            aria-label="Filter by date"
            value={selectedDate}
            onChange={(event) => setSelectedDate(event.target.value)}
          />

          <select
            aria-label="Filter by status"
            value={selectedStatus}
            onChange={(event) => setSelectedStatus(event.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="present">Present</option>
            <option value="late">Late</option>
            <option value="absent">Absent</option>
            <option value="excused">Excused</option>
          </select>

          <select
            aria-label="Filter by authentication method"
            value={selectedAuthMethod}
            onChange={(event) =>
              setSelectedAuthMethod(event.target.value)
            }
          >
            <option value="all">All Methods</option>

            {authMethods.map((method) => (
              <option key={method} value={method}>
                {method}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section className="sa-table-card">
        <div className="sa-table-heading">
          <div>
            <span>Personal History</span>
            <h2>Attendance Records</h2>
          </div>

          <small>
            {filteredRecords.length} result
            {filteredRecords.length === 1 ? "" : "s"}
          </small>
        </div>

        <div className="sa-table-scroll">
          <table className="sa-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Time</th>
                <th>Status</th>
                <th>Authentication</th>
                <th>Details</th>
              </tr>
            </thead>

            <tbody>
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={5} className="sa-empty">
                    <CalendarDays size={28} />
                    <strong>No attendance records found</strong>
                    <span>
                      Your attendance records will appear here when
                      recorded.
                    </span>
                  </td>
                </tr>
              ) : (
                filteredRecords.map((record) => (
                  <tr key={record.id}>
                    <td>
                      <strong>{formatDate(record.timestamp)}</strong>
                    </td>

                    <td>{formatTime(record.timestamp)}</td>

                    <td>
                      <StatusBadge status={record.status} />
                    </td>

                    <td>
                      <span className="sa-method">
                        <Fingerprint size={13} />
                        {textValue(record.authMethod, "N/A")}
                      </span>
                    </td>

                    <td>
                      <button
                        type="button"
                        className="sa-view-button"
                        onClick={() => setSelectedModal(record)}
                      >
                        <Eye size={14} />
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedModal?.userId === user.uid && (
        <PersonalAttendanceDetails
          key={selectedModal.id}
          record={selectedModal}
          user={user}
          onClose={() => setSelectedModal(null)}
        />
      )}
    </div>
  );
}

export default StudentAttendance;