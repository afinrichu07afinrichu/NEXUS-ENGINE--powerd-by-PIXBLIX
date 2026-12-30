import { useEffect, useRef, useState, type FormEvent } from "react";
import { AIBridge, type AIMessage } from "./AIProvider";
import { OpenAICompatibleProvider } from "./OpenAICompatibleProvider";
import { parseAIProjectActions } from "./AIProjectCommands";
import { getAIProviderPreset, AI_PROVIDER_PRESETS } from "./AIProviderCatalog";

interface AIChatPanelProps {
  open: boolean;
  projectContext: string;
  onClose: () => void;
  onApplyActions: (actions: unknown) => void;
}

const SYSTEM_PROMPT = "You are the NEXUS ENGINE development assistant. Help users create and edit scenes, objects, materials, and scripts. When the user requests an actual project edit, respond with a short explanation and one tagged JSON block using the exact format \x60\x60\x60nexus-actions newline {\"actions\":[...]} newline \x60\x60\x60. Supported commands: create_object(kind box|sphere|plane, optional name, optional position [x,y,z]); rename_object(objectId,name); set_transform(objectId, optional position/rotation/scale vectors); set_material(objectId,color as #RRGGBB); set_script(objectId,source,optional enabled); delete_object(objectId). Use only object IDs present in project context. Do not invent IDs. Scripts are stored as project data and are not executed by this command system. Never claim an edit was applied until the user presses Apply actions. Keep commands within 100 actions and valid project limits.";

export function AIChatPanel({ open, projectContext, onClose, onApplyActions }: AIChatPanelProps) {
  const bridgeRef = useRef(new AIBridge());
  const abortRef = useRef<AbortController | null>(null);
  const [providerId, setProviderId] = useState("openai");
  const [endpoint, setEndpoint] = useState("https://api.openai.com/v1/chat/completions");
  const [model, setModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [connected, setConnected] = useState(false);
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingActions, setPendingActions] = useState<unknown | null>(null);
  const [notice, setNotice] = useState("Choose an AI provider or configure a trusted compatible endpoint.");

  useEffect(() => () => abortRef.current?.abort(), []);
  if (!open) return null;

  const connect = (event: FormEvent) => {
    event.preventDefault();
    try {
      const preset = getAIProviderPreset(providerId);
      if (preset?.apiKeyRequired && !apiKey.trim()) throw new Error(`An API key is required for ${preset.label}.`);
      const provider = new OpenAICompatibleProvider({ endpoint, model, apiKey, id: preset?.id ?? "custom", label: preset?.label ?? "Custom OpenAI-compatible provider" });
      bridgeRef.current.connect(provider);
      setConnected(true);
      setApiKey("");
      setNotice("Connected. Credentials remain in memory until you disconnect or close this editor.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not configure AI provider.");
    }
  };

  const disconnect = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    bridgeRef.current.disconnect();
    setConnected(false);
    setBusy(false);
    setMessages([]);
    setPendingActions(null);
    setApiKey("");
    setNotice("AI provider disconnected. No credentials were saved.");
  };
  const closePanel = () => { disconnect(); onClose(); };

  const send = async (event: FormEvent) => {
    event.preventDefault();
    const content = draft.trim();
    if (!content || !connected || busy) return;
    const nextMessages = [...messages, { role: "user" as const, content }].slice(-60);
    setMessages(nextMessages);
    setPendingActions(null);
    setDraft("");
    setBusy(true);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const response = await bridgeRef.current.generate({
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...nextMessages],
        projectContext: projectContext.slice(0, 20_000)
      }, controller.signal);
      setMessages(current => [...current, { role: "assistant", content: response.content }]);
      const actions = parseAIProjectActions(response.content);
      setPendingActions(actions);
      setNotice(actions ? "AI proposed project edits. Review the response, then explicitly apply them." : (response.model ? `Response from ${response.model}` : "AI response received."));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "AI request failed.");
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setBusy(false);
    }
  };

  const applyActions = () => {
    if (pendingActions === null) return;
    try {
      onApplyActions(pendingActions);
      setPendingActions(null);
      setNotice("AI project actions applied.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "AI actions could not be applied.");
    }
  };

  return <div className="ai-dialog-backdrop" role="presentation" onMouseDown={event => {
    if (event.target === event.currentTarget && !busy) closePanel();
  }}>
    <section className="ai-dialog" role="dialog" aria-modal="true" aria-label="NEXUS AI Bridge">
      <header className="ai-dialog-header">
        <div><strong> NEXUS AI PLUGIN HUB</strong><small>POWERED BY LUMONEXA · SCENE CONTROL</small></div>
        <button type="button" className="tiny" onClick={closePanel} aria-label="Close AI Bridge">×</button>
      </header>
      <form className="ai-provider-form" onSubmit={connect}>
        <label>AI provider<select value={providerId} onChange={event => { const nextId = event.target.value; setProviderId(nextId); const preset = getAIProviderPreset(nextId); if (preset) setEndpoint(preset.endpoint); }} disabled={connected}><option value="openai">OpenAI</option>{AI_PROVIDER_PRESETS.filter(preset => preset.id !== "openai").map(preset => <option key={preset.id} value={preset.id}>{preset.label}</option>)}<option value="custom">Custom OpenAI-compatible endpoint</option></select></label>
        <label>API-compatible endpoint<input type="url" required value={endpoint} onChange={event => { setEndpoint(event.target.value); setProviderId("custom"); }} disabled={connected}/></label>
        <label>Model<input required value={model} onChange={event => setModel(event.target.value)} placeholder={getAIProviderPreset(providerId)?.modelPlaceholder ?? "Enter the model name"} disabled={connected}/></label>
        <label>API key <span>{getAIProviderPreset(providerId)?.apiKeyRequired ? "required by this provider" : "optional for local/self-hosted endpoints"}</span><input type="password" autoComplete="off" value={apiKey} onChange={event => setApiKey(event.target.value)} placeholder={connected ? "Credential held in memory" : (getAIProviderPreset(providerId)?.apiKeyRequired ? "Paste provider API key" : "Optional for local endpoints")} disabled={connected}/></label>
        <div className="ai-provider-actions">
          {connected ? <button type="button" onClick={disconnect}>Disconnect</button> : <button type="submit">Connect provider</button>}
          <span className={connected ? "ai-connected" : "ai-disconnected"}>{connected ? "CONNECTED" : "NOT CONNECTED"}</span>
        </div>
      </form>
      <div className="ai-security-note">{getAIProviderPreset(providerId)?.note ?? "Custom endpoint: verify its protocol, security and terms before connecting."} Only connect to an endpoint you trust. Your prompts and project context are sent to that provider and may be processed under its terms. API credentials are held in memory only and are not saved by NEXUS. AI changes require your explicit Apply action.</div>
      <div className="ai-chat-history" aria-live="polite">
        {messages.length === 0 && <p className="ai-empty">Connect a provider, then ask NEXUS AI to create or edit scene objects, materials, transforms, and project scripts. Choose a provider model ID supported by your account.</p>}
        {messages.map((message, index) => <article key={index} className={`ai-message ${message.role}`}><b>{message.role === "user" ? "YOU" : "NEXUS AI"}</b><p>{message.content}</p></article>)}
        {pendingActions !== null && <button type="button" className="ai-open-button" onClick={applyActions}>Apply AI project actions</button>}
      </div>
      <form className="ai-chat-form" onSubmit={send}>
        <textarea value={draft} onChange={event => setDraft(event.target.value)} placeholder={connected ? "Ask NEXUS AI to build or edit your scene…" : "Connect an AI provider first"} rows={2} disabled={!connected || busy} maxLength={8000}/>
        {busy ? <button type="button" onClick={() => abortRef.current?.abort()}>Stop</button> : <button type="submit" disabled={!connected || !draft.trim()}>Send</button>}
      </form>
      <footer className="ai-dialog-footer"><span>{notice}</span><button type="button" onClick={closePanel}>Close</button></footer>
    </section>
  </div>;
}
