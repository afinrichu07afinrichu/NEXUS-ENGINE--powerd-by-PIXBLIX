import { useEffect, useRef, useState, type FormEvent } from "react";
import { AIBridge, type AIMessage } from "./AIProvider";
import { aiProviderRegistry } from "./AIProviderPlugins";
import { parseAIProjectActions } from "./AIProjectCommands";
import { ChatGPTPlanProvider } from "./ChatGPTPlanProvider";

interface AIChatPanelProps {
  open: boolean;
  projectContext: string;
  onClose: () => void;
  onApplyActions: (actions: unknown) => void;
}

const SYSTEM_PROMPT = "You are the NEXUS ENGINE development assistant. Help users create and edit scenes, objects, materials, and scripts. When the user requests an actual project edit, respond with a short explanation and one tagged JSON block using the exact format \\x60\\x60\\x60nexus-actions newline {\\\"actions\\\":[...]} newline \\x60\\x60\\x60. Supported commands: create_object(kind box|sphere|plane, optional name, optional position [x,y,z]); rename_object(objectId,name); set_transform(objectId, optional position/rotation/scale vectors); set_material(objectId,color as #RRGGBB); set_script(objectId,source,optional enabled); delete_object(objectId). Use only object IDs present in project context. Do not invent IDs. Scripts are stored as project data and are not executed by this command system. Never claim an edit was applied until the user presses Apply actions. Keep commands within 100 actions and valid project limits.";

export function AIChatPanel({ open, projectContext, onClose, onApplyActions }: AIChatPanelProps) {
  const bridgeRef = useRef(new AIBridge());
  const abortRef = useRef<AbortController | null>(null);
  const plugins = aiProviderRegistry.list();
  const [providerId, setProviderId] = useState("openai-compatible");
  const [endpoint, setEndpoint] = useState(plugins[0].defaultEndpoint);
  const [model, setModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [connected, setConnected] = useState(false);
  const [connectionType, setConnectionType] = useState<"api" | "chatgpt">("api");
  const [chatgptModels, setChatgptModels] = useState<Array<{ slug: string; displayName: string }>>([]);
  const [chatgptModel, setChatgptModel] = useState("");
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingActions, setPendingActions] = useState<unknown | null>(null);
  const [notice, setNotice] = useState("Choose an AI provider plugin, then configure its model and credentials.");
  const selectedPlugin = plugins.find(plugin => plugin.id === providerId) ?? plugins[0];

  useEffect(() => () => abortRef.current?.abort(), []);
  if (!open) return null;

  const changeProvider = (nextId: string) => {
    const nextPlugin = plugins.find(plugin => plugin.id === nextId);
    if (!nextPlugin) return;
    setProviderId(nextId);
    setEndpoint(nextPlugin.defaultEndpoint);
    setModel("");
    setApiKey("");
    setConnectionType("api");
    setNotice(nextPlugin.description);
  };

  const connectChatGPT = async () => {
    if (!window.nexusChatGPT) {
      setNotice("ChatGPT account sign-in is available in the installed NEXUS desktop app. The hosted web editor uses an OpenAI API key.");
      return;
    }
    setBusy(true);
    try {
      let session;
      try {
        session = await window.nexusChatGPT.status();
      } catch {
        session = { connected: false, sharing: false, email: "", models: [] };
      }
      if (!session.connected || !session.sharing) session = await window.nexusChatGPT.connect();
      if (!session.sharing) throw new Error("ChatGPT plan usage permission was not granted.");
      if (!session.models.length) throw new Error("No models are available to this ChatGPT account.");
      const selected = session.models.find(item => item.slug === chatgptModel) ?? session.models[0];
      setChatgptModels(session.models);
      setChatgptModel(selected.slug);
      bridgeRef.current.connect(new ChatGPTPlanProvider(selected.slug));
      setConnectionType("chatgpt");
      setConnected(true);
      setNotice("Connected to ChatGPT plan" + (session.email ? " for " + session.email : "") + ". AI usage follows your ChatGPT plan limits.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not connect ChatGPT.");
    } finally {
      setBusy(false);
    }
  };

  const connect = (event: FormEvent) => {
    event.preventDefault();
    try {
      const provider = aiProviderRegistry.create(providerId, { endpoint, model, apiKey });
      bridgeRef.current.connect(provider);
      setConnectionType("api");
      setConnected(true);
      setApiKey("");
      setNotice("Connected to " + selectedPlugin.label + ". The credential remains in memory only.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not configure AI provider.");
    }
  };

  const disconnect = async () => {
    abortRef.current?.abort();
    abortRef.current = null;
    bridgeRef.current.disconnect();
    setConnected(false);
    setBusy(false);
    setMessages([]);
    setPendingActions(null);
    setApiKey("");
    if (connectionType === "chatgpt" && window.nexusChatGPT) {
      try {
        const result = await window.nexusChatGPT.disconnect();
        setNotice(result.remoteRevocationConfirmed
          ? "ChatGPT disconnected and the remote session was revoked."
          : "ChatGPT disconnected locally. Remote revocation was not confirmed; you can also disconnect NEXUS in ChatGPT settings.");
      } catch {
        setNotice("ChatGPT disconnected locally. Remote revocation was not confirmed.");
      }
    } else {
      setNotice("AI provider disconnected. No API credentials were saved.");
    }
    setConnectionType("api");
  };
  const closePanel = () => {
    abortRef.current?.abort();
    bridgeRef.current.disconnect();
    setConnected(false);
    onClose();
  };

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
      setNotice(actions ? "AI proposed project edits. Review the response, then explicitly apply them." : (response.model ? "Response from " + response.model : "AI response received."));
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
        <div><strong> NEXUS AI BRIDGE</strong><small>POWERED BY LUMONEXA · PLUGGABLE AI PROVIDERS</small></div>
        <button type="button" className="tiny" onClick={closePanel} aria-label="Close AI Bridge">×</button>
      </header>
      <div className="ai-provider-form">
        <strong>Use your ChatGPT plan</strong>
        <span>Connect your ChatGPT account in the installed desktop app. You approve whether NEXUS may use your plan allowance.</span>
        {connected && connectionType === "chatgpt" ? <>
          <label>ChatGPT model
            <select value={chatgptModel} onChange={event => {
              setChatgptModel(event.target.value);
              bridgeRef.current.connect(new ChatGPTPlanProvider(event.target.value));
            }}>
              {chatgptModels.map(item => <option key={item.slug} value={item.slug}>{item.displayName}</option>)}
            </select>
          </label>
          <div className="ai-provider-actions">
            <button type="button" onClick={() => window.nexusChatGPT?.openUsage()}>Manage ChatGPT usage</button>
            <span className="ai-connected">CHATGPT PLAN CONNECTED</span>
          </div>
        </> : <button type="button" className="ai-open-button" onClick={connectChatGPT} disabled={connected || busy}>Continue with ChatGPT</button>}
      </div>
      <form className="ai-provider-form" onSubmit={connect}>
        <label className="ai-provider-select">AI provider plugin
          <select value={providerId} onChange={event => changeProvider(event.target.value)} disabled={connected}>
            {plugins.map(plugin => <option key={plugin.id} value={plugin.id}>{plugin.label}</option>)}
          </select>
          <span>{selectedPlugin.description}</span>
        </label>
        <label className="ai-provider-endpoint">API endpoint
          <input type="url" required value={endpoint} onChange={event => setEndpoint(event.target.value)} disabled={connected}/>
        </label>
        <label>Model
          <input required value={model} onChange={event => setModel(event.target.value)} placeholder="Enter the model ID" disabled={connected}/>
        </label>
        <label>API key <span>(required by hosted providers; local servers may not need one)</span>
          <input type="password" autoComplete="off" value={apiKey} onChange={event => setApiKey(event.target.value)} placeholder={connected ? "Credential held in memory" : "Enter provider API key"} disabled={connected}/>
        </label>
        <div className="ai-provider-actions">
          {connected ? <button type="button" onClick={disconnect}>Disconnect</button> : <button type="submit">Connect provider</button>}
          <span className={connected ? "ai-connected" : "ai-disconnected"}>{connected ? "CONNECTED" : "NOT CONNECTED"}</span>
        </div>
      </form>
      <div className="ai-security-note">OpenAI API, OpenRouter, Groq, DeepSeek, Mistral, Together, Fireworks, Ollama and LM Studio are available through provider plugins. Anthropic and Gemini use native adapters. ChatGPT plan sign-in is a separate, optional desktop-only connection; the user must approve plan usage and requests count toward the user's existing allowance. The hosted web editor still uses API-key connections, which have separate billing. API keys entered in the web editor remain in browser memory only and are not a secure key vault. Prompts and project context are sent to the selected provider. AI project edits still require the user's explicit Apply action.</div>
      <div className="ai-chat-history" aria-live="polite">
        {messages.length === 0 && <p className="ai-empty">Connect the AI service you use, then ask NEXUS to create or edit scene objects, materials, transforms, and project scripts.</p>}
        {messages.map((message, index) => <article key={index} className={"ai-message " + message.role}><b>{message.role === "user" ? "YOU" : "NEXUS AI"}</b><p>{message.content}</p></article>)}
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
