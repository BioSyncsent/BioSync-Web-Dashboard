
import { useState } from "react";
import {
  Monitor,
  Laptop,
  Cpu,
  Radio,
  ScanFace,
  Fingerprint,
  Camera,
  ShieldCheck,
  CheckCircle2,
  Clock3,
  ChevronDown,
  Activity,
  Wifi,
  WifiOff,
  Server,
  ArrowRight,
  Volume2,
  Database,
  Settings2,
  Layers3,
  Usb,
  HardDrive,
  Info,
  ListChecks,
} from "lucide-react";

import "./Devices.css";

const TERMINALS = [
  {
    id: "TERMINAL_01",
    title: "Attendance Terminal 01",
    os: "Ubuntu Linux",
    machine: "GMKtec NucBox G10",
    platform: "Physical Attendance Kiosk",
    application: "Python · PySide6",
    purpose: "Primary attendance gateway",
    stage: "operational",
    location: "Physical BioSync Terminal",
    description:
      "Dedicated physical attendance terminal with RFID identification, biometric verification, touchscreen interface and sound feedback.",
    icon: Monitor,
    components: [
      {
        name: "Processing Hub",
        detail: "GMKtec NucBox G10 · Ubuntu Linux",
        status: "tested",
        icon: Cpu,
      },
      {
        name: "RFID Reader",
        detail: "ESP32 · RC522 · USB serial communication",
        status: "tested",
        icon: Radio,
      },
      {
        name: "Face Verification",
        detail: "OpenCV · Face recognition library",
        status: "tested",
        icon: ScanFace,
      },
      {
        name: "Fingerprint Sensor",
        detail: "Waveshare Sensor E · UART integration",
        status: "tested",
        icon: Fingerprint,
      },
      {
        name: "USB Webcam",
        detail: "Logitech Brio 100",
        status: "tested",
        icon: Camera,
      },
      {
        name: "Touchscreen Interface",
        detail: "7-inch display · PySide6 fullscreen GUI",
        status: "tested",
        icon: Monitor,
      },
      {
        name: "Audio Feedback",
        detail: "RFID, error and success WAV notifications",
        status: "tested",
        icon: Volume2,
      },
    ],
  },
  {
    id: "TERMINAL_02",
    title: "Attendance Terminal 02",
    os: "Windows",
    machine: "Windows Development PC",
    platform: "Secondary Testing Environment",
    application: "Python · PySide6",
    purpose: "Cross-terminal verification testing",
    stage: "development",
    location: "Development Workstation",
    description:
      "Secondary Windows environment intended for testing biometric-template retrieval, verification and multi-terminal consistency.",
    icon: Laptop,
    components: [
      {
        name: "Windows Platform",
        detail: "Windows PC · Python development environment",
        status: "tested",
        icon: Laptop,
      },
      {
        name: "Terminal Application",
        detail: "PySide6 · Windows compatibility testing",
        status: "testing",
        icon: Monitor,
      },
      {
        name: "RFID Integration",
        detail: "ESP32 serial connection when hardware is attached",
        status: "planned",
        icon: Radio,
      },
      {
        name: "Face Verification",
        detail: "Secondary-PC biometric verification testing",
        status: "testing",
        icon: ScanFace,
      },
      {
        name: "Fingerprint Integration",
        detail: "Sensor availability and template synchronization",
        status: "planned",
        icon: Fingerprint,
      },
      {
        name: "Firestore Synchronization",
        detail: "Shared user records and encrypted templates",
        status: "testing",
        icon: Database,
      },
    ],
  },
];

const STATUS = {
  tested: "Tested",
  testing: "Testing",
  planned: "Pending",
};

const CHECKLIST = [
  { id: "ubuntu", label: "Configure Ubuntu processing hub" },
  { id: "rfid", label: "Integrate ESP32 and RFID reader" },
  { id: "touchscreen", label: "Implement PySide6 touchscreen interface" },
  { id: "audio", label: "Enable physical terminal audio feedback" },
  { id: "windows", label: "Validate secondary Windows terminal" },
  { id: "sync", label: "Complete cross-terminal biometric synchronization" },
];

const INITIAL_COMPLETED = CHECKLIST.map((task) => task.id);

function Devices() {
  const [selectedId, setSelectedId] = useState("TERMINAL_01");
  const [showHardware, setShowHardware] = useState(true);
  const [completedTasks, setCompletedTasks] = useState(INITIAL_COMPLETED);

  const terminal = TERMINALS.find(
    (item) => item.id === selectedId
  ) || TERMINALS[0];

  const TerminalIcon = terminal.icon;

  const testedCount = terminal.components.filter(
    (item) => item.status === "tested"
  ).length;

  const progress = 100;

  const isUbuntu = terminal.id === "TERMINAL_01";

  function toggleTask(id) {
    setCompletedTasks((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id]
    );
  }

  return (
    <div className="bdev-page">
      <header className="bdev-hero">
        <div className="bdev-hero-grid" aria-hidden="true" />

        <div className="bdev-hero-copy">
          <span className="bdev-eyebrow">
            <Server size={14} />
            MULTI-TERMINAL MANAGEMENT
          </span>

          <h1>BioSync Devices</h1>

          <p>
            Manage BioSync attendance terminals, review hardware
            integration and track deployment readiness across
            Ubuntu and Windows environments.
          </p>

          <div className="bdev-hero-meta">
            <span>
              <span className="bdev-dot" />
              Multi-platform environment
            </span>
            <span>BioSync Sentinel</span>
          </div>
        </div>

        <div className="bdev-hero-icon">
          <Layers3 size={42} strokeWidth={1.4} />
        </div>
      </header>

      <section className="bdev-summary">
        <div className="bdev-stat">
          <span className="bdev-stat-icon">
            <Server size={21} />
          </span>
          <div>
            <span className="bdev-stat-label">Registered in this view</span>
            <strong>02</strong>
            <small>Ubuntu and Windows terminals</small>
          </div>
        </div>

        <div className="bdev-stat">
          <span className="bdev-stat-icon bdev-tone-green">
            <CheckCircle2 size={21} />
          </span>
          <div>
            <span className="bdev-stat-label">Primary kiosk</span>
            <strong className="bdev-stat-word">Operational</strong>
            <small>Terminal 01 · Ubuntu</small>
          </div>
        </div>

        <div className="bdev-stat">
          <span className="bdev-stat-icon bdev-tone-amber">
            <Settings2 size={21} />
          </span>
          <div>
            <span className="bdev-stat-label">Secondary terminal</span>
            <strong className="bdev-stat-word">Development</strong>
            <small>Terminal 02 · Windows</small>
          </div>
        </div>
      </section>

      <section className="bdev-selector-section">
        <div className="bdev-selector-heading">
          <div>
            <span className="bdev-eyebrow">
              AVAILABLE ENVIRONMENTS
            </span>
            <h2>Terminal Overview</h2>
            <p>Select a terminal to view its details.</p>
          </div>
          <span className="bdev-selector-count">
            02 environments
          </span>
        </div>

        <div className="bdev-terminal-picker">
          {TERMINALS.map((item) => {
            const Icon = item.icon;
            const selected = item.id === selectedId;

            return (
              <button
                key={item.id}
                type="button"
                className={`bdev-terminal-option ${
                  selected ? "bdev-terminal-option-active" : ""
                }`}
                onClick={() => {
                  setSelectedId(item.id);
                  setShowHardware(true);
                }}
                aria-pressed={selected}
              >
                <span className="bdev-terminal-option-icon">
                  <Icon size={27} strokeWidth={1.5} />
                </span>

                <span className="bdev-terminal-option-copy">
                  <span className="bdev-terminal-option-id">
                    {item.id}
                  </span>
                  <strong>{item.title}</strong>
                  <small>{item.os} · {item.machine}</small>
                </span>

                <span className={`bdev-terminal-stage ${
                  item.stage === "operational"
                    ? "bdev-terminal-stage-ready"
                    : "bdev-terminal-stage-dev"
                }`}>
                  {item.stage === "operational"
                    ? "Operational"
                    : "Development"}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="bdev-main-grid">
        <section className="bdev-card bdev-terminal">
          <div className="bdev-card-heading">
            <div>
              <span className="bdev-eyebrow">
                {terminal.id}
              </span>
              <h2>{terminal.title}</h2>
              <p>{terminal.description}</p>
            </div>

            <span className={`bdev-badge ${
              isUbuntu
                ? "bdev-badge-tested"
                : "bdev-badge-testing"
            }`}>
              {isUbuntu ? "Operational" : "Development"}
            </span>
          </div>

          <div className="bdev-terminal-banner">
            <div className="bdev-terminal-symbol">
              <TerminalIcon size={37} strokeWidth={1.5} />
            </div>

            <div>
              <strong>{terminal.machine}</strong>
              <p>{terminal.platform}</p>
              <span className="bdev-terminal-location">
                <Cpu size={13} />
                {terminal.location}
              </span>
            </div>
          </div>

          <dl className="bdev-spec-grid">
            <div>
              <dt>Operating system</dt>
              <dd>{terminal.os}</dd>
            </div>
            <div>
              <dt>Application</dt>
              <dd>{terminal.application}</dd>
            </div>
            <div>
              <dt>Terminal identifier</dt>
              <dd>{terminal.id}</dd>
            </div>
            <div>
              <dt>Purpose</dt>
              <dd>{terminal.purpose}</dd>
            </div>
          </dl>

          <div className="bdev-device-capabilities">
            <span className="bdev-eyebrow">
              SYSTEM CAPABILITIES
            </span>

            <div className="bdev-capability-chips">
              <span><Radio size={13} /> RFID</span>
              <span><ScanFace size={13} /> Face</span>
              <span><Fingerprint size={13} /> Fingerprint</span>
              <span><Database size={13} /> Firebase</span>
              <span><ShieldCheck size={13} /> Authentication</span>
            </div>

            <p>
              Capabilities represent the BioSync system design.
              Actual availability depends on the selected terminal's
              hardware and integration status below.
            </p>
          </div>

          <div className="bdev-hardware-heading">
            <div>
              <h3>Hardware & Integration Status</h3>
              <p>
                {testedCount} of {terminal.components.length}
                {" "}components marked as tested.
              </p>
            </div>

            <button
              type="button"
              className="bdev-icon-button"
              onClick={() => setShowHardware((value) => !value)}
              aria-expanded={showHardware}
              aria-controls="bdev-hardware-list"
              aria-label="Toggle hardware list"
            >
              <ChevronDown
                size={18}
                className={
                  showHardware ? "bdev-chevron-open" : ""
                }
              />
            </button>
          </div>

          {showHardware && (
            <div
              className="bdev-hardware-list"
              id="bdev-hardware-list"
            >
              {terminal.components.map((component) => {
                const Icon = component.icon;

                return (
                  <div
                    className="bdev-component"
                    key={component.name}
                  >
                    <span className="bdev-component-icon">
                      <Icon size={18} />
                    </span>

                    <div className="bdev-component-copy">
                      <strong>{component.name}</strong>
                      <p>{component.detail}</p>
                    </div>

                    <span className={`bdev-badge bdev-badge-${
                      component.status
                    }`}>
                      {STATUS[component.status]}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <aside className="bdev-side-column">
          <section className="bdev-card">
            <div className="bdev-section-title">
              <span className="bdev-section-icon">
                <ShieldCheck size={18} />
              </span>
              <div>
                <h2>Verification Flow</h2>
                <p>Designed attendance authentication sequence</p>
              </div>
            </div>

            <ol className="bdev-flow">
              <li>
                <span>01</span>
                <div>
                  <strong>RFID Identification</strong>
                  <p>Identify the claimed student account.</p>
                </div>
              </li>
              <li>
                <span>02</span>
                <div>
                  <strong>Face Verification</strong>
                  <p>Compare the captured face with the enrolled template.</p>
                </div>
              </li>
              <li>
                <span>03</span>
                <div>
                  <strong>Fingerprint Fallback</strong>
                  <p>
                    Use fingerprint verification as an alternative
                    when face verification cannot be completed.
                  </p>
                </div>
              </li>
              <li>
                <span>04</span>
                <div>
                  <strong>Attendance Record</strong>
                  <p>Save a verified attendance result to Firestore.</p>
                </div>
              </li>
            </ol>

            <div className="bdev-flow-result">
              <ArrowRight size={15} />
              <span>
                Access is granted only after the required
                verification checks succeed.
              </span>
            </div>
          </section>

          <section className="bdev-card">
            <div className="bdev-section-title">
              <span className="bdev-section-icon">
                <ListChecks size={18} />
              </span>
              <div>
                <h2>Deployment Progress</h2>
                <p>Project development checklist</p>
              </div>
            </div>

            <div className="bdev-progress-heading">
              <span>
                Deployment progress
              </span>
              <strong>{progress}%</strong>
            </div>

            <div
              className="bdev-progress"
              role="progressbar"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <span style={{ width: `${progress}%` }} />
            </div>

            <div className="bdev-checklist">
              {CHECKLIST.map((task) => {
                const done = completedTasks.includes(task.id);

                return (
                  <label
                    key={task.id}
                    className={`bdev-task ${
                      done ? "bdev-task-done" : ""
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={done}
                      onChange={() => toggleTask(task.id)}
                    />

                    {done
                      ? <CheckCircle2 size={17} />
                      : <Clock3 size={17} />}

                    <span>{task.label}</span>
                  </label>
                );
              })}
            </div>

            <p className="bdev-checklist-note">
              This checklist is locally editable for review only.
              Changes reset after a refresh; they are not saved
              to Firestore.
            </p>
          </section>
        </aside>
      </div>

      <div className="bdev-bottom-note">
        <Info size={16} />
        <span>
          Terminal configurations are currently documented in
          the dashboard. Real-time connectivity, sensor health
          and remote monitoring require a terminal heartbeat service.
        </span>
      </div>
    </div>
  );
}

export default Devices;
