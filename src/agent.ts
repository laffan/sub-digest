import { invoke } from "@tauri-apps/api/core";

export type AgentProvider = "anthropic" | "openai";

interface ProviderInfo {
  label: string;
  keyPlaceholder: string;
  /** The first is the default: the job is copying links, so cheap and quick. */
  models: { id: string; label: string }[];
}

export const PROVIDERS: Record<AgentProvider, ProviderInfo> = {
  anthropic: {
    label: "Anthropic",
    keyPlaceholder: "sk-ant-…",
    models: [{ id: "claude-haiku-4-5", label: "Claude Haiku 4.5" }],
  },
  openai: {
    label: "OpenAI",
    keyPlaceholder: "sk-…",
    // Any model added here has to take `low` reasoning effort and structured
    // outputs; see `request_body` in `src-tauri/src/agent.rs`.
    models: [
      { id: "gpt-6-luna", label: "GPT-6 Luna" },
      { id: "gpt-6.1-terra", label: "GPT-6.1 Terra" },
      { id: "gpt-6.2-sol", label: "GPT-6.2 Sol" },
      { id: "gpt-6.3-astra", label: "GPT-6.3 Astra" },
    ],
  },
};

/**
 * Which provider runs the agent, with a key and a model kept for each — so
 * switching across and back loses neither.
 */
export interface AgentSettings {
  provider: AgentProvider;
  keys: Record<AgentProvider, string>;
  models: Record<AgentProvider, string>;
}

/** What one call needs: the chosen provider's own key and model. */
export interface AgentConfig {
  provider: AgentProvider;
  model: string;
  apiKey: string;
}

export const AGENT_KEY = "subdigest.agent";
/** Before there was a choice of provider there was just this key. */
const LEGACY_ANTHROPIC_KEY = "subdigest.anthropicKey";

/** The stored choice, tolerating a model that has since left the list. */
export function loadAgentSettings(): AgentSettings {
  let stored: Partial<AgentSettings> = {};
  try {
    stored = JSON.parse(localStorage.getItem(AGENT_KEY) ?? "{}") ?? {};
  } catch {
    /* fall through to the defaults */
  }
  const model = (p: AgentProvider) => {
    const { models } = PROVIDERS[p];
    return (models.find((m) => m.id === stored.models?.[p]) ?? models[0]).id;
  };
  return {
    provider: stored.provider === "openai" ? "openai" : "anthropic",
    keys: {
      anthropic: stored.keys?.anthropic ?? localStorage.getItem(LEGACY_ANTHROPIC_KEY) ?? "",
      openai: stored.keys?.openai ?? "",
    },
    models: { anthropic: model("anthropic"), openai: model("openai") },
  };
}

export function saveAgentSettings(settings: AgentSettings): void {
  localStorage.setItem(AGENT_KEY, JSON.stringify(settings));
  // Carried across by now. Left behind, it would outlive the key being cleared.
  localStorage.removeItem(LEGACY_ANTHROPIC_KEY);
}

export function agentConfig({ provider, keys, models }: AgentSettings): AgentConfig {
  return { provider, model: models[provider], apiKey: keys[provider].trim() };
}

/** Checks that the key works and can use the model; rejects with the reason. */
export function agentTest(agent: AgentConfig): Promise<void> {
  return invoke<void>("agent_test", { agent });
}

/**
 * One article an agent-processed newsletter linked to: the newsletter's own
 * title and byline for it, the address it was fetched from, and the page as
 * Markdown.
 */
export interface AgentEntry {
  title: string;
  /** Empty when the newsletter didn't name a writer. */
  author: string;
  url: string;
  markdown: string;
}

/** Runs the agent on one newsletter body, returning one entry per article. */
export function agentProcess(
  agent: AgentConfig,
  instructions: string,
  subject: string,
  content: string
): Promise<AgentEntry[]> {
  return invoke<AgentEntry[]>("agent_process", { agent, instructions, subject, content });
}

/** What the triage pass decided about one harvested link. */
export interface Triaged {
  index: number;
  keep: boolean;
  /** Empty when the title it was given stands. */
  title: string;
  reason: string;
}

/**
 * Sorts a captured page's links into articles and the page's own furniture.
 *
 * A saved list is a mix — posts, notes that link out, profile pages, section
 * indexes — and the rules that tell them apart are the site's own, which is
 * exactly what the saved-list input refuses to encode. So the judgement goes to
 * the model, once per capture rather than once per link, over titles and
 * addresses alone: no page has been fetched yet, so none of their text is in
 * the prompt.
 */
export function agentTriage(
  agent: AgentConfig,
  pageTitle: string,
  items: { title: string; url: string }[]
): Promise<Triaged[]> {
  return invoke<Triaged[]>("agent_triage", { agent, pageTitle, items });
}
