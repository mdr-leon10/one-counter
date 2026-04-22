import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

const STORAGE_KEY = "one-counter:counters";
const INSTALL_DISMISSED_KEY = "one-counter:install-dismissed";

const starterCounters = [
  { id: crypto.randomUUID(), name: "Morning reps", value: 0 },
  { id: crypto.randomUUID(), name: "Water glasses", value: 0 },
];

function readCounters() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(stored) && stored.length ? stored : starterCounters;
  } catch {
    return starterCounters;
  }
}

function App() {
  const [counters, setCounters] = useState(readCounters);
  const [selectedId, setSelectedId] = useState(() => new URLSearchParams(window.location.search).get("counter"));
  const [installPrompt, setInstallPrompt] = useState(null);
  const [showInstall, setShowInstall] = useState(() => localStorage.getItem(INSTALL_DISMISSED_KEY) !== "true");
  const selectedCounter = useMemo(
    () => counters.find((counter) => counter.id === selectedId),
    [counters, selectedId],
  );

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(counters));
  }, [counters]);

  useEffect(() => {
    const onPopState = () => {
      setSelectedId(new URLSearchParams(window.location.search).get("counter"));
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    const onBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
      if (localStorage.getItem(INSTALL_DISMISSED_KEY) !== "true") {
        setShowInstall(true);
      }
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
  }, []);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js");
    }
  }, []);

  useEffect(() => {
    if (selectedId && !selectedCounter) {
      navigateHome();
    }
  }, [selectedId, selectedCounter]);

  function persistCounter(id, updater) {
    setCounters((current) =>
      current.map((counter) => (counter.id === id ? { ...counter, ...updater(counter) } : counter)),
    );
  }

  function addCounter() {
    const counter = {
      id: crypto.randomUUID(),
      name: `Counter ${counters.length + 1}`,
      value: 0,
    };

    setCounters((current) => [...current, counter]);
    openCounter(counter.id);
  }

  function deleteCounter(id) {
    setCounters((current) => current.filter((counter) => counter.id !== id));
  }

  function openCounter(id) {
    const params = new URLSearchParams({ counter: id });
    window.history.pushState({}, "", `/?${params.toString()}`);
    setSelectedId(id);
  }

  function navigateHome() {
    window.history.pushState({}, "", "/");
    setSelectedId(null);
  }

  async function installApp() {
    if (!installPrompt) {
      setShowInstall(false);
      return;
    }

    await installPrompt.prompt();
    setInstallPrompt(null);
    setShowInstall(false);
  }

  function dismissInstall() {
    localStorage.setItem(INSTALL_DISMISSED_KEY, "true");
    setShowInstall(false);
  }

  return (
    <main className="app-shell">
      {selectedCounter ? (
        <CounterDetail
          counter={selectedCounter}
          onBack={navigateHome}
          onChange={(updater) => persistCounter(selectedCounter.id, updater)}
        />
      ) : (
        <CounterList counters={counters} onAdd={addCounter} onDelete={deleteCounter} onOpen={openCounter} />
      )}

      {showInstall && <InstallSheet canInstall={Boolean(installPrompt)} onInstall={installApp} onDismiss={dismissInstall} />}
    </main>
  );
}

function CounterList({ counters, onAdd, onDelete, onOpen }) {
  function confirmDelete(counter) {
    const shouldDelete = window.confirm(`Delete "${counter.name}"?`);

    if (shouldDelete) {
      onDelete(counter.id);
    }
  }

  return (
    <section className="screen">
      <header className="top-bar">
        <div>
          <h1>Counters</h1>
          <p className="eyebrow">By ZarrTech</p>
        </div>
      </header>

      <div className="counter-list" aria-label="Timers">
        {counters.map((counter) => (
          <button className="counter-row" key={counter.id} onClick={() => onOpen(counter.id)}>
            <span className="counter-meta">
              <span className="counter-name">{counter.name}</span>
              <span className="counter-value">{counter.value}</span>
            </span>
            <span
              className="icon-button delete-button"
              role="button"
              tabIndex={0}
              aria-label={`Delete ${counter.name}`}
              onClick={(event) => {
                event.stopPropagation();
                confirmDelete(counter);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  event.stopPropagation();
                  confirmDelete(counter);
                }
              }}
            >
              -
            </span>
          </button>
        ))}
      </div>

      <button className="fab" aria-label="Add timer" onClick={onAdd}>
        +
      </button>
    </section>
  );
}

function CounterDetail({ counter, onBack, onChange }) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(counter.name);

  useEffect(() => {
    setDraftName(counter.name);
  }, [counter.name]);

  function saveName() {
    const nextName = draftName.trim() || "Untitled counter";
    onChange(() => ({ name: nextName }));
    setIsEditing(false);
  }

  return (
    <section className="screen detail-screen">
      <header className="top-bar detail-bar">
        <button className="icon-button quiet" aria-label="Back to timers" onClick={onBack}>
          ‹
        </button>
        <button className="text-button" onClick={() => setIsEditing((editing) => !editing)}>
          Edit
        </button>
      </header>

      <div className="detail-content">
        {isEditing ? (
          <form
            className="name-editor"
            onSubmit={(event) => {
              event.preventDefault();
              saveName();
            }}
          >
            <label htmlFor="counter-name">Name</label>
            <input
              id="counter-name"
              autoFocus
              value={draftName}
              onChange={(event) => setDraftName(event.target.value)}
              onBlur={saveName}
            />
          </form>
        ) : (
          <h1 className="detail-title">{counter.name}</h1>
        )}

        <div className="count-display" aria-live="polite">
          {counter.value}
        </div>

        <div className="stepper" aria-label={`${counter.name} controls`}>
          <button className="step-button" aria-label="Decrease" onClick={() => onChange((current) => ({ value: current.value - 1 }))}>
            -
          </button>
          <button className="step-button primary" aria-label="Increase" onClick={() => onChange((current) => ({ value: current.value + 1 }))}>
            +
          </button>
        </div>
      </div>
    </section>
  );
}

function InstallSheet({ canInstall, onInstall, onDismiss }) {
  return (
    <div className="install-scrim" role="presentation">
      <section className="install-sheet" role="dialog" aria-modal="true" aria-labelledby="install-title">
        <p className="eyebrow">Install app</p>
        <h2 id="install-title">Keep One Counter on your home screen</h2>
        <p className="sheet-copy">
          {canInstall
            ? "Open it like a native app, even when the network is quiet."
            : "Your browser will show the install option as soon as it is available."}
        </p>
        <div className="sheet-actions">
          <button className="text-button" onClick={onDismiss}>
            Not now
          </button>
          <button className="filled-button" onClick={onInstall}>
            Install
          </button>
        </div>
      </section>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
