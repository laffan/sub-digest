import { useState } from "react";
import {
  PROVIDERS,
  agentConfig,
  agentTest,
  type AgentProvider,
  type AgentSettings,
} from "../agent";

interface Props {
  agent: AgentSettings;
  onAgentChange: (agent: AgentSettings) => void;
  /** How many posts are remembered as already processed. */
  processedCount: number;
  onForgetProcessed: () => void;
  onClose: () => void;
}

type TestState = { status: "idle" | "testing" | "ok" | "error"; message?: string };

export function SettingsModal({
  agent,
  onAgentChange,
  processedCount,
  onForgetProcessed,
  onClose,
}: Props) {
  const [test, setTest] = useState<TestState>({ status: "idle" });
  const { provider } = agent;
  const info = PROVIDERS[provider];

  // A result is about the key and model it was run with, so it goes when they do.
  const change = (patch: Partial<AgentSettings>) => {
    setTest({ status: "idle" });
    onAgentChange({ ...agent, ...patch });
  };

  const runTest = async () => {
    setTest({ status: "testing" });
    try {
      await agentTest(agentConfig(agent));
      setTest({ status: "ok", message: "Connected" });
    } catch (e) {
      setTest({ status: "error", message: String(e) });
    }
  };

  // The fields stay put while a test runs, so its answer is about what's shown.
  const testing = test.status === "testing";

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h2>Settings</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close settings">
            ✕
          </button>
        </div>

        <h3 className="modal-section">AI agent</h3>
        <label>
          Provider
          <select
            value={provider}
            disabled={testing}
            onChange={(e) => change({ provider: e.target.value as AgentProvider })}
          >
            {Object.entries(PROVIDERS).map(([id, p]) => (
              <option key={id} value={id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Model
          <select
            value={agent.models[provider]}
            disabled={testing}
            onChange={(e) => change({ models: { ...agent.models, [provider]: e.target.value } })}
          >
            {info.models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          API key
          <input
            type="password"
            value={agent.keys[provider]}
            disabled={testing}
            onChange={(e) => change({ keys: { ...agent.keys, [provider]: e.target.value } })}
            placeholder={info.keyPlaceholder}
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <div className="test-row">
          <button
            className="secondary"
            onClick={runTest}
            disabled={testing || agent.keys[provider].trim().length === 0}
          >
            {testing ? "Testing…" : "Test key"}
          </button>
          {test.status === "ok" && <span className="test-ok">✓ {test.message}</span>}
          {test.status === "error" && <span className="test-err">{test.message}</span>}
        </div>

        <h3 className="modal-section">Processed posts</h3>
        <div className="processed-row">
          <span className="hint">
            {processedCount === 0
              ? "Nothing remembered yet."
              : `${processedCount.toLocaleString()} post${processedCount === 1 ? "" : "s"} remembered.`}
          </span>
          <button className="secondary" disabled={processedCount === 0} onClick={onForgetProcessed}>
            Clear
          </button>
        </div>

        <div className="modal-foot">
          <button className="primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
