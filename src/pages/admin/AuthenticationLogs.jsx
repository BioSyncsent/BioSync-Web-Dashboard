
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eye,
  Fingerprint,
  Monitor,
  Radio,
  RefreshCw,
  Search,
  ShieldCheck,
  ShieldX,
  X,
} from "lucide-react";

import {
  Bytes,
  collection,
  doc,
  getDocFromServer,
  limit,
  onSnapshot,
  query,
} from "firebase/firestore";

import { db } from "../../firebase/firebase";
import { useAuth } from "../../contexts/AuthContext";

import "./AuthenticationLogs.css";

const PAGE_SIZE = 12;
const MAX_LOGS = 500;
const MAX_EVIDENCE_BYTES = 100_000;

function dateValue(value) {
  if (!value) return null;

  const date =
    typeof value.toDate === "function"
      ? value.toDate()
      : value instanceof Date
        ? value
        : new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(value) {
  const date = dateValue(value);

  if (!date) return "Unavailable";

  return date.toLocaleDateString("en-MY", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatTime(value) {
  const date = dateValue(value);

  if (!date) return "—";

  return date.toLocaleTimeString("en-MY", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function dateKey(value) {
  const date = dateValue(value);
  if (!date) return "";

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function displayValue(value) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  if (Array.isArray(value)) {
    return value.length ? value.join(", ") : "—";
  }

  if (typeof value === "object") {
    return JSON.stringify(value);
  }

  return String(value);
}

function readable(value) {
  return displayValue(value).replace(/_/g, " ");
}

function getOutcome(log) {
  const finalOutcome = String(log.finalOutcome || "")
    .trim()
    .toUpperCase();

  const eventType = String(log.eventType || "")
    .trim()
    .toUpperCase();

  if (
    ["SUCCESS", "SUCCESSFUL", "APPROVED", "GRANTED", "PASS"].includes(
      finalOutcome
    ) ||
    eventType === "AUTHENTICATION_SUCCESS" ||
    eventType === "AUTHENTICATION_GRANTED"
  ) {
    return "success";
  }

  if (
    ["DENIED", "FAILED", "FAIL", "REJECTED"].includes(finalOutcome) ||
    eventType === "AUTHENTICATION_DENIED" ||
    eventType === "AUTHENTICATION_FAILED"
  ) {
    return "denied";
  }

  return "unknown";
}

function getTerminal(log) {
  return log.terminalId || log.deviceId || log.deviceName || null;
}

function Status({ value, kind = "normal" }) {
  const text = String(value || "").toUpperCase();

  let tone = "neutral";

  if (
    ["PASS", "MATCH", "MATCHED", "SUCCESS", "VERIFIED"].includes(text)
  ) {
    tone = "success";
  } else if (
    ["FAIL", "FAILED", "DENIED", "ERROR", "NO_FACE_DETECTED",
      "NO_MATCH", "MISMATCH"].includes(text) ||
    text.startsWith("FP_ERROR")
  ) {
    tone = "danger";
  } else if (
    ["PENDING", "SKIPPED", "NOT_ATTEMPTED"].includes(text)
  ) {
    tone = "warning";
  }

  if (kind === "outcome") {
    tone = value === "success"
      ? "success"
      : value === "denied"
        ? "danger"
        : "neutral";
  }

  return (
    <span className={`bal-status bal-status-${tone}`}>
      {kind === "outcome"
        ? value === "success"
          ? "Successful"
          : value === "denied"
            ? "Denied"
            : "Unknown"
        : readable(value)}
    </span>
  );
}

function Detail({ label, value }) {
  return (
    <div className="bal-detail">
      <dt>{label}</dt>
      <dd>{displayValue(value)}</dd>
    </div>
  );
}

function EvidenceImage({ evidenceId }) {
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let imageUrl;

    getDocFromServer(doc(db, "authenticationEvidence", evidenceId))
      .then((snapshot) => {
        if (!active) return;
        if (!snapshot.exists()) {
          setError("This evidence image is no longer available.");
          return;
        }

        const { jpegBytes, capturedAt, attemptId } = snapshot.data();
        if (!(jpegBytes instanceof Bytes) || (attemptId != null && attemptId !== evidenceId)) {
          setError("This evidence image could not be displayed.");
          return;
        }

        const jpeg = jpegBytes.toUint8Array();
        if (jpeg.length < 3 || jpeg.length > MAX_EVIDENCE_BYTES ||
            jpeg[0] !== 0xff || jpeg[1] !== 0xd8 || jpeg[2] !== 0xff) {
          setError("This evidence image could not be displayed.");
          return;
        }

        imageUrl = URL.createObjectURL(new Blob([jpeg], { type: "image/jpeg" }));
        setPreview({ url: imageUrl, capturedAt });
      })
      .catch((err) => {
        if (!active) return;
        setError(err.code === "permission-denied"
          ? "You do not have permission to view this evidence."
          : "Unable to load evidence. Close it and try again.");
      });

    return () => {
      active = false;
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [evidenceId]);

  if (error || !preview) {
    return <p className="bal-muted" role="status">{error || "Loading evidence…"}</p>;
  }

  return (
    <figure className="bal-evidence-image">
      <img src={preview.url} alt="Webcam image captured during the selected authentication attempt" />
      <figcaption>
        {dateValue(preview.capturedAt) && (
          <span>{formatDate(preview.capturedAt)} · {formatTime(preview.capturedAt)}</span>
        )}
        <a className="bal-reset" href={preview.url} target="_blank" rel="noopener noreferrer">
          Open image in new tab
        </a>
      </figcaption>
    </figure>
  );
}

function LogEvidence({ evidenceId }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <section className="bal-evidence" aria-label="Webcam evidence">
      <button
        type="button"
        className="bal-reset"
        aria-expanded={expanded}
        onClick={() => setExpanded((value) => !value)}
      >
        <Eye size={15} />
        {expanded ? "Close evidence" : "View evidence"}
      </button>
      {expanded && <EvidenceImage evidenceId={evidenceId} />}
    </section>
  );
}

export default function AuthenticationLogs() {
  const { user } = useAuth();

  const canView =
    user?.role === "admin" && user?.active !== false;

  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [outcome, setOutcome] = useState("all");
  const [terminal, setTerminal] = useState("all");
  const [selectedDate, setSelectedDate] = useState("");
  const [page, setPage] = useState(1);
  const [selectedLogId, setSelectedLogId] = useState(null);
  const selectedLog = logs.find((log) => log.id === selectedLogId);

  useEffect(() => {
    if (!canView) {
      setLoading(false);
      setLogs([]);
      return;
    }

    setLoading(true);
    setError("");

    // Bounded prototype feed to avoid unlimited Firestore reads.
    // Sorting is performed client-side to avoid requiring an index.
    const logsQuery = query(
      collection(db, "authenticationLogs"),
      limit(MAX_LOGS)
    );

    return onSnapshot(
      logsQuery,
      (snapshot) => {
        const items = snapshot.docs.map((doc) => ({
          ...doc.data(),
          id: doc.id,
        }));

        items.sort((a, b) => {
          const first = dateValue(a.timestamp)?.getTime() || 0;
          const second = dateValue(b.timestamp)?.getTime() || 0;
          return second - first;
        });

        setLogs(items);
        setError("");
        setLoading(false);
      },
      (err) => {
        console.error("[AUTH LOGS] Firestore:", err);
        setError(
          err.message || "Unable to load authentication logs."
        );
        setLoading(false);
      }
    );
  }, [canView]);

  const terminalOptions = useMemo(
    () =>
      [...new Set(logs.map(getTerminal).filter(Boolean))].sort(),
    [logs]
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();

    return logs.filter((log) => {
      const result = getOutcome(log);
      const device = getTerminal(log);

      const text = [
        log.studentId,
        log.userId,
        log.authMethod,
        log.eventType,
        log.finalOutcome,
        log.faceStatus,
        log.fingerprintStatus,
        log.fingerprintResult,
        log.rfidStatus,
        log.errorType,
        device,
        ...(Array.isArray(log.failureReasons)
          ? log.failureReasons
          : []),
      ]
        .filter((value) => value != null)
        .join(" ")
        .toLowerCase();

      return (
        (!term || text.includes(term)) &&
        (outcome === "all" || result === outcome) &&
        (terminal === "all" || device === terminal) &&
        (!selectedDate || dateKey(log.timestamp) === selectedDate)
      );
    });
  }, [logs, search, outcome, terminal, selectedDate]);

  const summary = useMemo(
    () => ({
      total: filtered.length,
      success: filtered.filter(
        (item) => getOutcome(item) === "success"
      ).length,
      denied: filtered.filter(
        (item) => getOutcome(item) === "denied"
      ).length,
      unknown: filtered.filter(
        (item) => getOutcome(item) === "unknown"
      ).length,
    }),
    [filtered]
  );

  useEffect(() => {
    setPage(1);
  }, [search, outcome, terminal, selectedDate]);

  const pages = Math.max(
    1,
    Math.ceil(filtered.length / PAGE_SIZE)
  );

  const currentPage = Math.min(page, pages);

  const visible = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  if (!canView) {
    return (
      <div className="bal-page">
        <div className="bal-panel bal-message">
          <ShieldX size={30} />
          <h2>Administrator access required</h2>
          <p>Authentication logs are restricted to administrators.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bal-page">
      <header className="bal-hero">
        <div>
          <span className="bal-eyebrow">
            <ShieldCheck size={14} />
            ADMINISTRATOR WORKSPACE
          </span>
          <h1>Authentication <span>Logs</span></h1>
          <p>
            Review RFID and biometric authentication attempts,
            verification outcomes, failures and terminal activity.
          </p>
        </div>
        <div className="bal-hero-icon">
          <ShieldCheck size={36} />
        </div>
      </header>

      {error && (
        <section className="bal-panel bal-error">
          <AlertTriangle size={20} />
          <span>{error}</span>
        </section>
      )}

      <section className="bal-summary">
        {[
          {
            label: "Total Attempts",
            value: summary.total,
            icon: Activity,
            tone: "cyan",
          },
          {
            label: "Successful",
            value: summary.success,
            icon: CheckCircle2,
            tone: "green",
          },
          {
            label: "Denied",
            value: summary.denied,
            icon: ShieldX,
            tone: "red",
          },
          {
            label: "Unclassified",
            value: summary.unknown,
            icon: AlertTriangle,
            tone: "amber",
          },
        ].map(({ label, value, icon: Icon, tone }) => (
          <article
            key={label}
            className={`bal-stat bal-stat-${tone}`}
          >
            <div className="bal-stat-icon">
              <Icon size={20} />
            </div>
            <div>
              <small>{label}</small>
              <strong>{loading ? "—" : value}</strong>
              <span>Current filtered records</span>
            </div>
          </article>
        ))}
      </section>

      <section className="bal-panel">
        <div className="bal-panel-heading">
          <div>
            <span className="bal-eyebrow">AUDIT TRAIL</span>
            <h2>Authentication History</h2>
            <p>Search and filter recorded verification attempts.</p>
          </div>
          <button
            type="button"
            className="bal-reset"
            onClick={() => {
              setSearch("");
              setOutcome("all");
              setTerminal("all");
              setSelectedDate("");
            }}
          >
            <RefreshCw size={15} />
            Reset Filters
          </button>
        </div>

        <div className="bal-filters">
          <label className="bal-search">
            <Search size={17} />
            <input
              type="search"
              placeholder="Search student ID, event, reason, terminal..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>

          <select
            aria-label="Filter by outcome"
            value={outcome}
            onChange={(e) => setOutcome(e.target.value)}
          >
            <option value="all">All Outcomes</option>
            <option value="success">Successful</option>
            <option value="denied">Denied</option>
            <option value="unknown">Unclassified</option>
          </select>

          <select
            aria-label="Filter by terminal"
            value={terminal}
            onChange={(e) => setTerminal(e.target.value)}
          >
            <option value="all">All Terminals</option>
            {terminalOptions.map((id) => (
              <option value={id} key={id}>{id}</option>
            ))}
          </select>

          <input
            aria-label="Filter by date"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
        </div>

        <div className="bal-table-wrap">
          <table className="bal-table">
            <thead>
              <tr>
                <th>Date & Time</th>
                <th>Student ID</th>
                <th>Authentication</th>
                <th>Result</th>
                <th>RFID</th>
                <th>Face</th>
                <th>Fingerprint</th>
                <th>Terminal</th>
                <th>Details</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="bal-empty">
                    Loading authentication logs...
                  </td>
                </tr>
              ) : visible.length === 0 ? (
                <tr>
                  <td colSpan={9} className="bal-empty">
                    No matching authentication logs found.
                  </td>
                </tr>
              ) : visible.map((log) => (
                <tr key={log.id}>
                  <td>
                    <strong>{formatDate(log.timestamp)}</strong>
                    <small>{formatTime(log.timestamp)}</small>
                  </td>
                  <td>
                    <strong>{log.studentId || "—"}</strong>
                  </td>
                  <td className="bal-method">
                    {displayValue(log.authMethod)}
                  </td>
                  <td>
                    <Status
                      value={getOutcome(log)}
                      kind="outcome"
                    />
                  </td>
                  <td>
                    <Status value={log.rfidStatus} />
                  </td>
                  <td>
                    <Status value={log.faceStatus} />
                  </td>
                  <td>
                    <Status value={log.fingerprintStatus} />
                  </td>
                  <td>
                    {getTerminal(log) ? (
                      <span className="bal-terminal">
                        <Monitor size={13} />
                        {getTerminal(log)}
                      </span>
                    ) : "—"}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="bal-view"
                      aria-label={`View log ${log.id}`}
                      onClick={() => setSelectedLogId(log.id)}
                    >
                      <Eye size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bal-pagination">
          <span>
            {filtered.length
              ? `${(currentPage - 1) * PAGE_SIZE + 1}–${Math.min(
                  currentPage * PAGE_SIZE,
                  filtered.length
                )} of ${filtered.length}`
              : "0 results"}
          </span>

          <div>
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((value) => value - 1)}
            >
              <ChevronLeft size={17} />
            </button>

            <span>{currentPage} / {pages}</span>

            <button
              type="button"
              disabled={currentPage >= pages}
              onClick={() => setPage((value) => value + 1)}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>

        <p className="bal-note">
          Showing up to {MAX_LOGS} Firestore log documents.
          Live updates apply to this bounded set; a server-side
          paginated query is recommended for larger deployments.
        </p>
      </section>

      {selectedLog && (
        <div
          className="bal-modal-backdrop"
          onClick={() => setSelectedLogId(null)}
        >
          <section
            className="bal-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Authentication log details"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bal-modal-header">
              <div>
                <span className="bal-eyebrow">
                  AUTHENTICATION EVIDENCE
                </span>
                <h2>Verification Details</h2>
                <p>Read-only authentication attempt record</p>
              </div>

              <button
                className="bal-view"
                type="button"
                aria-label="Close details"
                onClick={() => setSelectedLogId(null)}
              >
                <X size={20} />
              </button>
            </div>

            <div className="bal-modal-body">
              <div className="bal-outcome-row">
                <Status
                  value={getOutcome(selectedLog)}
                  kind="outcome"
                />
                <span>
                  {formatDate(selectedLog.timestamp)}
                  {" · "}
                  {formatTime(selectedLog.timestamp)}
                </span>
              </div>

              <h3><Radio size={16} /> Attempt Information</h3>
              <dl className="bal-detail-grid">
                <Detail label="Student ID" value={selectedLog.studentId} />
                <Detail label="Terminal ID" value={getTerminal(selectedLog)} />
                <Detail label="Attempt ID" value={selectedLog.attemptId || selectedLog.id} />
                <Detail label="Event Type" value={selectedLog.eventType} />
                <Detail label="Authentication Method" value={selectedLog.authMethod} />
                <Detail label="Final Outcome" value={selectedLog.finalOutcome} />
              </dl>

              <h3><Fingerprint size={16} /> Verification Results</h3>
              <dl className="bal-detail-grid">
                <Detail label="RFID Status" value={selectedLog.rfidStatus} />
                <Detail label="Face Status" value={selectedLog.faceStatus} />
                <Detail label="Face Distance" value={selectedLog.faceDistance} />
                <Detail label="Fingerprint Status" value={selectedLog.fingerprintStatus} />
                <Detail label="Fingerprint Result" value={selectedLog.fingerprintResult} />
                <Detail label="Error Type" value={selectedLog.errorType} />
              </dl>

              <h3><AlertTriangle size={16} /> Failure Reasons</h3>
              {Array.isArray(selectedLog.failureReasons) &&
              selectedLog.failureReasons.length > 0 ? (
                <div className="bal-reasons">
                  {selectedLog.failureReasons.map((reason, index) => (
                    <div key={`${reason}-${index}`}>
                      <AlertTriangle size={15} />
                      {readable(reason)}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="bal-muted">
                  No failure reasons recorded.
                </p>
              )}

              {selectedLog.evidenceId === selectedLog.id && (
                <LogEvidence key={selectedLog.id} evidenceId={selectedLog.evidenceId} />
              )}
            </div>

            <footer className="bal-modal-footer">
              <button
                type="button"
                className="bal-reset"
                onClick={() => setSelectedLogId(null)}
              >
                Close Details
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
