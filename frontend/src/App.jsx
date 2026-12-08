import { useCallback, useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { useRegisterSW } from "virtual:pwa-register/react";
import "./App.css";

const API_ROOT = `${import.meta.env.VITE_API_BASE_URL}/api`;
const SESSION_STORAGE_KEY = "locallink.participant";

function createRequestId() {
  if (typeof window.crypto?.randomUUID === "function") {
    return window.crypto.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (typeof window.crypto?.getRandomValues === "function") {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }

  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});

  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (options.token) {
    headers.set("Authorization", `Bearer ${options.token}`);
  }

  const response = await fetch(`${API_ROOT}${path}`, {
    ...options,
    headers,
  });
  const responseText = await response.text();
  let payload = null;

  if (responseText) {
    try {
      payload = JSON.parse(responseText);
    } catch {
      if (response.ok) {
        throw new Error("The server returned an unreadable response.");
      }
      payload = { detail: responseText };
    }
  }

  if (!response.ok) {
    const detail = payload?.detail;
    const message = Array.isArray(detail)
      ? detail.map((item) => item.msg).join(" ")
      : detail;
    throw new Error(message || `Request failed (${response.status}).`);
  }

  return payload;
}

function getInitialState() {
  const requestedSessionId = new URLSearchParams(window.location.search).get(
    "session",
  );
  let savedSession = null;
  let error = "";

  try {
    const value = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    savedSession = value ? JSON.parse(value) : null;
  } catch {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    error =
      "Your saved session could not be restored. You can join again with its link.";
  }

  if (
    savedSession?.sessionId &&
    savedSession?.participantToken &&
    (!requestedSessionId || requestedSessionId === savedSession.sessionId)
  ) {
    return { screen: "chat", session: savedSession, joinSessionId: "", error };
  }

  if (requestedSessionId) {
    return {
      screen: "join",
      session: null,
      joinSessionId: requestedSessionId,
      error,
    };
  }

  return { screen: "landing", session: null, joinSessionId: "", error };
}

function updateSessionUrl(sessionId) {
  const url = new URL(window.location.href);
  url.searchParams.set("session", sessionId);
  window.history.replaceState(
    {},
    "",
    `${url.pathname}${url.search}${url.hash}`,
  );
}

function clearSessionUrl() {
  const url = new URL(window.location.href);
  url.searchParams.delete("session");
  window.history.replaceState(
    {},
    "",
    `${url.pathname}${url.search}${url.hash}`,
  );
}

function buildInviteUrl(sessionId) {
  const url = new URL(window.location.href);
  url.searchParams.set("session", sessionId);
  return url.toString();
}

function mergeMessages(serverMessages, currentMessages) {
  const currentById = new Map(
    currentMessages.map((message) => [message.id, message]),
  );
  const serverIds = new Set(serverMessages.map((message) => message.id));
  const merged = serverMessages.map((message) => {
    const currentMessage = currentById.get(message.id);
    if (
      currentMessage &&
      currentMessage.translation_status !== "pending" &&
      message.translation_status === "pending"
    ) {
      return currentMessage;
    }
    return message;
  });

  currentMessages.forEach((message) => {
    if (!serverIds.has(message.id)) {
      merged.push(message);
    }
  });
  return merged;
}

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 32 32" fill="none">
        <path
          d="M16 3.5c-5.3 0-9.5 4-9.5 9.1 0 6.7 9.5 15.9 9.5 15.9s9.5-9.2 9.5-15.9c0-5.1-4.2-9.1-9.5-9.1Z"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path
          d="M11 12.5h10M11 16.5h6"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M4 10h12m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function Brand({ onClick, asButton = false }) {
  const content = (
    <>
      <BrandMark />
      <span>LocalLink</span>
    </>
  );

  if (asButton) {
    return (
      <button
        className="brand"
        type="button"
        onClick={onClick}
        aria-label="LocalLink home"
      >
        {content}
      </button>
    );
  }

  return <div className="brand">{content}</div>;
}

function LandingPage({
  onCreate,
  onJoin,
  onInstall,
  isInstalled,
  installMessage,
  onDismissInstallMessage,
}) {
  return (
    <>
      <header className="topbar landing-topbar">
        <Brand />
        <a className="topbar-note" href="#how-it-works">
          A little more understanding
        </a>
        {!isInstalled && (
          <button
            className="text-button install-button"
            type="button"
            onClick={onInstall}
          >
            Install app
          </button>
        )}
        <button className="text-button" type="button" onClick={onJoin}>
          Join a session <ArrowIcon />
        </button>
      </header>

      {installMessage && (
        <p className="install-feedback" role="status">
          {installMessage}
          <button
            type="button"
            onClick={onDismissInstallMessage}
            aria-label="Dismiss install message"
          >
            ×
          </button>
        </p>
      )}

      <main>
        <section className="landing-hero">
          <div className="hero-copy">
            <h1>
              Different languages.
              <br />
              <em>One conversation.</em>
            </h1>
            <p className="hero-description">
              LocalLink helps two people understand each other in real time,
              with translations shaped around the conversation.
            </p>
            <div className="hero-actions">
              <button
                className="button button-primary"
                type="button"
                onClick={onCreate}
              >
                Create a session <ArrowIcon />
              </button>
              <button
                className="button button-secondary"
                type="button"
                onClick={onJoin}
              >
                Join with a code
              </button>
            </div>
            <p className="privacy-note">
              <span className="privacy-check" aria-hidden="true">
                ✓
              </span>
              No account needed. Just start talking.
            </p>
          </div>

          <div
            className="conversation-art"
            aria-label="Example translated conversation"
          >
            <div className="art-orbit orbit-one" />
            <div className="art-orbit orbit-two" />
            <div className="art-language language-top">
              <span>EN</span> English
            </div>
            <div className="art-language language-bottom">
              <span>MS</span> Malay
            </div>
            <div className="art-card art-card-top">
              <div className="art-card-meta">
                <span className="avatar avatar-sun">J</span>
                <span>Jamie · English</span>
                <span className="art-time">now</span>
              </div>
              <p>Is there a good place to eat nearby?</p>
            </div>
            <div className="translation-bridge">
              <span>↕</span>
              <small>UNDERSTOOD</small>
            </div>
            <div className="art-card art-card-bottom">
              <div className="art-card-meta">
                <span className="avatar avatar-leaf">A</span>
                <span>Aina · Malay</span>
                <span className="art-time">now</span>
              </div>
              <p>Ada tempat makan yang sedap berdekatan?</p>
              <div className="art-translation">
                A natural translation, with context.
              </div>
            </div>
            <span className="sparkle sparkle-one">✳</span>
            <span className="sparkle sparkle-two">✳</span>
          </div>
        </section>

        <section className="how-section" id="how-it-works">
          <div>
            <h2>
              Start with a link.
              <br />
              <em>Leave with understanding.</em>
            </h2>
          </div>
          <div className="steps-row">
            <article className="step-card">
              <span className="step-number">01</span>
              <h3>Create or join</h3>
              <p>
                Choose your language and invite one other person to the
                conversation.
              </p>
            </article>
            <article className="step-card">
              <span className="step-number">02</span>
              <h3>Talk naturally</h3>
              <p>
                Send a message in your language. Your partner sees it in theirs.
              </p>
            </article>
            <article className="step-card">
              <span className="step-number">03</span>
              <h3>Understand more</h3>
              <p>
                Get helpful context and a suggested reply when you need one.
              </p>
            </article>
          </div>
        </section>
      </main>
      <footer className="site-footer">
        <Brand />
        <span>Built for better conversations.</span>
      </footer>
    </>
  );
}

function FlowHeader({ onBack, title }) {
  return (
    <header className="topbar flow-topbar">
      <Brand asButton onClick={onBack} />
      <span className="flow-title">{title}</span>
      <button
        className="text-button back-button"
        type="button"
        onClick={onBack}
      >
        Back
      </button>
    </header>
  );
}

function FormShell({ eyebrow, title, description, children, onBack }) {
  return (
    <div className="flow-page">
      <FlowHeader onBack={onBack} title="Start a conversation" />
      <main className="form-layout">
        <div className="form-aside">
          <p className="eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
          <p>{description}</p>
          <div className="form-aside-note">
            <span aria-hidden="true">✦</span>
            No account or app download required.
          </div>
        </div>
        <section className="form-card">{children}</section>
      </main>
    </div>
  );
}

function App() {
  const [initialState] = useState(getInitialState);
  const [isOnline, setIsOnline] = useState(() => window.navigator.onLine);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installMessage, setInstallMessage] = useState("");
  const [isInstalled, setIsInstalled] = useState(
    () =>
      window.navigator.standalone === true ||
      (typeof window.matchMedia === "function" &&
        window.matchMedia("(display-mode: standalone)").matches),
  );
  const [pwaError, setPwaError] = useState("");
  const [screen, setScreen] = useState(initialState.screen);
  const [session, setSession] = useState(initialState.session);
  const [joinSessionId, setJoinSessionId] = useState(
    initialState.joinSessionId,
  );
  const [initialError, setInitialError] = useState(initialState.error);
  const [contexts, setContexts] = useState([]);
  const [languages, setLanguages] = useState([]);
  const [lookupError, setLookupError] = useState("");
  const [lookupsLoading, setLookupsLoading] = useState(true);
  const [contextId, setContextId] = useState("");
  const [languageCode, setLanguageCode] = useState("en");
  const [actionError, setActionError] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [conversation, setConversation] = useState(null);
  const [pollError, setPollError] = useState("");
  const [draft, setDraft] = useState("");
  const [pendingSend, setPendingSend] = useState(null);
  const [sendError, setSendError] = useState("");
  const [sending, setSending] = useState(false);
  const [ending, setEnding] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [inviteStatus, setInviteStatus] = useState("");
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(error) {
      setPwaError(error instanceof Error ? error.message : String(error));
    },
  });

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handleBeforeInstall = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const handleInstalled = () => {
      setInstallPrompt(null);
      setIsInstalled(true);
      setInstallMessage("LocalLink is installed on this device.");
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function loadOptions() {
      setLookupsLoading(true);
      setLookupError("");
      try {
        const [contextData, languageData] = await Promise.all([
          request("/contexts"),
          request("/languages"),
        ]);
        if (active) {
          setContexts(contextData);
          setLanguages(languageData);
        }
      } catch (error) {
        if (active) {
          setLookupError(error.message);
        }
      } finally {
        if (active) {
          setLookupsLoading(false);
        }
      }
    }

    loadOptions();
    return () => {
      active = false;
    };
  }, []);

  const languageName = useCallback(
    (code) => {
      return languages.find((language) => language.code === code)?.name || code;
    },
    [languages],
  );

  useEffect(() => {
    if (
      screen !== "chat" ||
      !session?.sessionId ||
      !session?.participantToken
    ) {
      return undefined;
    }

    let active = true;
    let timer;
    let controller;

    async function pollMessages() {
      controller = new AbortController();
      try {
        const data = await request(
          `/sessions/${encodeURIComponent(session.sessionId)}/messages`,
          { token: session.participantToken, signal: controller.signal },
        );
        if (!active) return;
        setConversation((current) =>
          current
            ? {
                ...data,
                messages: mergeMessages(data.messages, current.messages),
              }
            : data,
        );
        setPollError("");
        if (data.session.status === "active") {
          timer = window.setTimeout(pollMessages, 2500);
        }
      } catch (error) {
        if (!active || error.name === "AbortError") return;
        setPollError(error.message);
        timer = window.setTimeout(pollMessages, 5000);
      }
    }

    pollMessages();
    return () => {
      active = false;
      window.clearTimeout(timer);
      controller?.abort();
    };
  }, [screen, session]);

  useEffect(() => {
    if (!showQr) return undefined;

    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setShowQr(false);
      }
    };

    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [showQr]);

  const backToLanding = () => {
    clearSessionUrl();
    setScreen("landing");
    setJoinSessionId("");
    setActionError("");
    setInitialError("");
  };

  const showCreate = () => {
    clearSessionUrl();
    setScreen("create");
    setActionError("");
  };

  const showJoin = () => {
    setScreen("join");
    setActionError("");
  };

  const activateSession = (newSession) => {
    window.sessionStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify(newSession),
    );
    updateSessionUrl(newSession.sessionId);
    setSession(newSession);
    setConversation(null);
    setPollError("");
    setDraft("");
    setPendingSend(null);
    setSendError("");
    setScreen("chat");
    setActionError("");
    setConfirmEnd(false);
    setConfirmLeave(false);
    setShowQr(false);
  };

  const createSession = async (event) => {
    event.preventDefault();
    setActionError("");
    setActionLoading(true);
    try {
      const selectedContextId = contextId || contexts[0]?.id;
      if (!selectedContextId) {
        throw new Error("Choose a conversation context before continuing.");
      }
      const data = await request("/sessions", {
        method: "POST",
        body: JSON.stringify({
          context_id: Number(selectedContextId),
          language_code: languageCode,
        }),
      });
      const selectedContext = contexts.find(
        (context) => context.id === Number(selectedContextId),
      );
      activateSession({
        sessionId: data.session_id,
        participantToken: data.participant_token,
        languageCode,
        contextName: selectedContext?.name || "Conversation",
        isCreator: true,
      });
    } catch (error) {
      setActionError(error.message);
    } finally {
      setActionLoading(false);
    }
  };

  const joinSession = async (event) => {
    event.preventDefault();
    setActionError("");
    const id = joinSessionId.trim();
    if (!id) {
      setActionError("Enter the session code or open an invite link.");
      return;
    }
    setActionLoading(true);
    try {
      const data = await request(`/sessions/${encodeURIComponent(id)}/join`, {
        method: "POST",
        body: JSON.stringify({ language_code: languageCode }),
      });
      activateSession({
        sessionId: data.session_id,
        participantToken: data.participant_token,
        languageCode,
        contextName: "Shared conversation",
        isCreator: false,
      });
    } catch (error) {
      setActionError(error.message);
    } finally {
      setActionLoading(false);
    }
  };

  const sendMessage = async (event) => {
    event.preventDefault();
    if (!session || sending) return;

    const currentPending = pendingSend || {
      requestId: createRequestId(),
      text: draft.trim(),
    };
    if (!currentPending.text) {
      setSendError("Write a message before sending.");
      return;
    }

    setPendingSend(currentPending);
    setSending(true);
    setSendError("");
    try {
      const message = await request(
        `/sessions/${encodeURIComponent(session.sessionId)}/messages`,
        {
          method: "POST",
          token: session.participantToken,
          body: JSON.stringify({
            request_id: currentPending.requestId,
            text: currentPending.text,
          }),
        },
      );
      setConversation((current) => {
        if (!current) return current;
        const messages = current.messages.filter(
          (item) => item.id !== message.id,
        );
        return { ...current, messages: [...messages, message] };
      });
      setDraft("");
      setPendingSend(null);
    } catch (error) {
      setSendError(error.message);
    } finally {
      setSending(false);
    }
  };

  const endSession = async () => {
    if (!session) return;
    setEnding(true);
    setActionError("");
    try {
      await request(`/sessions/${encodeURIComponent(session.sessionId)}/end`, {
        method: "POST",
        token: session.participantToken,
      });
      setConversation((current) =>
        current
          ? { ...current, session: { ...current.session, status: "closed" } }
          : current,
      );
      setConfirmEnd(false);
      setConfirmLeave(false);
    } catch (error) {
      setActionError(error.message);
    } finally {
      setEnding(false);
    }
  };

  const copyInviteLink = async () => {
    if (!session) return;
    try {
      await window.navigator.clipboard.writeText(
        buildInviteUrl(session.sessionId),
      );
      setInviteStatus("Invite link copied");
    } catch {
      setInviteStatus(
        `Clipboard unavailable. Share this session code: ${session.sessionId}`,
      );
    }
  };

  const installApp = async () => {
    setInstallMessage("");
    if (!installPrompt) {
      setInstallMessage(
        "Use your browser menu and choose Install or Add to Home Screen.",
      );
      return;
    }

    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setIsInstalled(true);
        setInstallMessage("LocalLink is being installed on this device.");
      } else {
        setInstallMessage(
          "Installation was dismissed. You can try again from your browser menu.",
        );
      }
    } catch (error) {
      setInstallMessage(
        `The install prompt could not be opened: ${error.message}`,
      );
    } finally {
      setInstallPrompt(null);
    }
  };

  const applyPwaUpdate = async () => {
    try {
      await updateServiceWorker(true);
    } catch (error) {
      setPwaError(`The update could not be applied: ${error.message}`);
    }
  };

  const dismissPwaNotice = () => {
    setOfflineReady(false);
    setNeedRefresh(false);
    setPwaError("");
  };

  const requestLeave = () => {
    if (isClosed) {
      leaveSession();
      return;
    }
    setConfirmEnd(false);
    setConfirmLeave(true);
  };

  const requestEnd = () => {
    setConfirmLeave(false);
    setConfirmEnd(true);
  };

  const leaveSession = () => {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    setSession(null);
    setConversation(null);
    setConfirmEnd(false);
    setConfirmLeave(false);
    setShowQr(false);
    setInviteStatus("");
    backToLanding();
  };

  const isClosed = conversation?.session.status === "closed";
  const participantCount = conversation?.session.participant_count ?? 1;

  return (
    <div className="app-shell">
      {!isOnline && (
        <div className="offline-banner" role="status">
          You’re offline. The app can open, but joining sessions and sending
          messages need internet.
        </div>
      )}
      {(offlineReady || needRefresh || pwaError) && (
        <div className="pwa-banner" role="status">
          <span>
            {pwaError
              ? `Service worker problem: ${pwaError}`
              : needRefresh
                ? "A LocalLink update is ready."
                : "LocalLink is ready to open offline. Live sessions still need internet."}
          </span>
          <div className="pwa-banner-actions">
            {needRefresh && (
              <button
                className="button button-primary"
                type="button"
                onClick={applyPwaUpdate}
              >
                Update app
              </button>
            )}
            <button
              className="pwa-dismiss"
              type="button"
              onClick={dismissPwaNotice}
              aria-label="Dismiss PWA notice"
            >
              ×
            </button>
          </div>
        </div>
      )}
      {initialError && (
        <div className="global-notice" role="status">
          {initialError}
          <button
            type="button"
            onClick={() => setInitialError("")}
            aria-label="Dismiss notice"
          >
            ×
          </button>
        </div>
      )}

      {screen === "landing" && (
        <LandingPage
          onCreate={showCreate}
          onJoin={showJoin}
          onInstall={installApp}
          isInstalled={isInstalled}
          installMessage={installMessage}
          onDismissInstallMessage={() => setInstallMessage("")}
        />
      )}

      {screen === "create" && (
        <FormShell
          eyebrow="Create a conversation"
          title={
            <>
              Make space for
              <br />
              <em>understanding.</em>
            </>
          }
          description="Choose a topic and the language you’ll speak. You can invite one other person once your session is ready."
          onBack={backToLanding}
        >
          <form className="session-form" onSubmit={createSession}>
            <div className="form-card-heading">
              <span className="form-step">01 / 02</span>
              <h2>Your side of the conversation</h2>
            </div>
            {lookupError && (
              <p className="error-message" role="alert">
                {lookupError}
              </p>
            )}
            <label htmlFor="context">What are you talking about?</label>
            <select
              id="context"
              value={contextId || (contexts[0]?.id ?? "")}
              onChange={(event) => setContextId(event.target.value)}
              disabled={lookupsLoading || contexts.length === 0}
              required
            >
              {contexts.map((context) => (
                <option key={context.id} value={context.id}>
                  {context.name}
                </option>
              ))}
            </select>

            <label htmlFor="create-language">Your language</label>
            <select
              id="create-language"
              value={languageCode}
              onChange={(event) => setLanguageCode(event.target.value)}
              disabled={lookupsLoading || languages.length === 0}
              required
            >
              {languages.map((language) => (
                <option key={language.code} value={language.code}>
                  {language.name}
                </option>
              ))}
            </select>

            {actionError && (
              <p className="error-message" role="alert">
                {actionError}
              </p>
            )}
            <button
              className="button button-primary form-submit"
              type="submit"
              disabled={
                lookupsLoading ||
                contexts.length === 0 ||
                languages.length === 0 ||
                actionLoading
              }
            >
              {actionLoading ? "Creating session…" : "Create session"}{" "}
              <ArrowIcon />
            </button>
            <p className="form-footnote">
              Your session is private to the two people who join it.
            </p>
          </form>
        </FormShell>
      )}

      {screen === "join" && (
        <FormShell
          eyebrow="Join a conversation"
          title={
            <>
              Pick up the
              <br />
              <em>conversation.</em>
            </>
          }
          description="Enter the session code from your invite, then choose the language you’ll use."
          onBack={backToLanding}
        >
          <form className="session-form" onSubmit={joinSession}>
            <div className="form-card-heading">
              <span className="form-step">02 / 02</span>
              <h2>Join your conversation</h2>
            </div>
            {lookupError && (
              <p className="error-message" role="alert">
                {lookupError}
              </p>
            )}
            <label htmlFor="session-code">Session code</label>
            <input
              id="session-code"
              type="text"
              autoComplete="off"
              placeholder="Paste the invite code"
              value={joinSessionId}
              onChange={(event) => setJoinSessionId(event.target.value)}
              required
            />
            <label htmlFor="join-language">Your language</label>
            <select
              id="join-language"
              value={languageCode}
              onChange={(event) => setLanguageCode(event.target.value)}
              disabled={lookupsLoading || languages.length === 0}
              required
            >
              {languages.map((language) => (
                <option key={language.code} value={language.code}>
                  {language.name}
                </option>
              ))}
            </select>
            {actionError && (
              <p className="error-message" role="alert">
                {actionError}
              </p>
            )}
            <button
              className="button button-primary form-submit"
              type="submit"
              disabled={
                lookupsLoading || languages.length === 0 || actionLoading
              }
            >
              {actionLoading ? "Joining session…" : "Join session"}{" "}
              <ArrowIcon />
            </button>
            <p className="form-footnote">Only two people can join a session.</p>
          </form>
        </FormShell>
      )}

      {screen === "chat" && session && (
        <main className="chat-page">
          <header className="topbar chat-topbar">
            <Brand asButton onClick={requestLeave} />
            <div className="chat-topbar-center">
              <span
                className={`status-pill ${isClosed ? "status-closed" : ""}`}
              >
                <span className="status-dot" />
                {isClosed
                  ? "Session closed"
                  : conversation
                    ? "Session live"
                    : "Connecting"}
              </span>
              <span className="session-code">
                Session · {session.sessionId.slice(-6).toUpperCase()}
              </span>
            </div>
            <button
              className="text-button back-button"
              type="button"
              onClick={requestLeave}
            >
              Leave
            </button>
          </header>

          <section className="chat-layout">
            <div className="chat-heading">
              <div>
                <p className="eyebrow">{session.contextName}</p>
                <h1>
                  A conversation
                  <br className="mobile-break" /> across languages.
                </h1>
                <p className="chat-language-line">
                  You’re speaking{" "}
                  <strong>{languageName(session.languageCode)}</strong>
                  <span className="language-separator">·</span>
                  {participantCount === 2
                    ? "Both people are here"
                    : "Waiting for the other person"}
                </p>
              </div>
              <div className="chat-actions">
                {session.isCreator && !isClosed && participantCount < 2 && (
                  <>
                    <button
                      className="button button-secondary invite-button"
                      type="button"
                      onClick={() => {
                        setInviteStatus("");
                        setShowQr(true);
                      }}
                    >
                      Show invite QR
                    </button>
                    <button
                      className="button button-secondary invite-button"
                      type="button"
                      onClick={copyInviteLink}
                    >
                      Copy invite link
                    </button>
                  </>
                )}
                {!isClosed && !confirmEnd && !confirmLeave && (
                  <button
                    className="button button-close"
                    type="button"
                    onClick={requestEnd}
                  >
                    Close session
                  </button>
                )}
              </div>
            </div>

            {inviteStatus && (
              <p className="invite-status" role="status">
                {inviteStatus}
              </p>
            )}
            {actionError && (
              <p className="error-message chat-action-error" role="alert">
                {actionError}
              </p>
            )}

            {confirmEnd && !isClosed && (
              <div className="confirm-banner" role="alert">
                <span>Close this conversation for both people?</span>
                <div>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => setConfirmEnd(false)}
                  >
                    Keep open
                  </button>
                  <button
                    className="button button-danger"
                    type="button"
                    onClick={endSession}
                    disabled={ending}
                  >
                    {ending ? "Closing…" : "Close session"}
                  </button>
                </div>
              </div>
            )}

            {confirmLeave && !isClosed && (
              <div className="confirm-banner leave-banner" role="alert">
                <span>
                  Leave this browser? The session stays open and your place
                  won’t be freed. You may not be able to rejoin.
                </span>
                <div>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => setConfirmLeave(false)}
                  >
                    Stay here
                  </button>
                  <button
                    className="button button-danger"
                    type="button"
                    onClick={leaveSession}
                  >
                    Leave anyway
                  </button>
                </div>
              </div>
            )}

            {pollError && (
              <p className="connection-notice" role="status">
                Couldn’t refresh the conversation: {pollError}. Retrying…
              </p>
            )}

            <section
              className="messages-panel"
              aria-label="Conversation messages"
            >
              <div className="messages-header">
                <span>Messages</span>
                <span>
                  {conversation?.messages.length ?? 0} in this session
                </span>
              </div>
              {!conversation && !pollError && (
                <div className="empty-chat loading-chat">
                  <span className="loading-indicator" />
                  <p>Opening your conversation…</p>
                </div>
              )}
              {conversation?.messages.length === 0 && (
                <div className="empty-chat">
                  <span className="empty-chat-icon" aria-hidden="true">
                    ↗
                  </span>
                  <h2>Your conversation starts here</h2>
                  <p>
                    Send a message in your language. LocalLink will help your
                    partner understand.
                  </p>
                </div>
              )}
              <div className="message-list" aria-live="polite">
                {conversation?.messages.map((message) => (
                  <article
                    className={`message-row ${message.is_mine ? "message-mine" : "message-theirs"}`}
                    key={message.id}
                  >
                    <div className="message-bubble">
                      <p className="message-original">
                        {message.original_text}
                      </p>
                      {message.translation && (
                        <div className="message-translation">
                          <span>
                            {message.is_mine
                              ? "For your partner"
                              : "Translation"}
                          </span>
                          <p>{message.translation}</p>
                        </div>
                      )}
                      {message.translation_status === "failed" && (
                        <p className="translation-failed">
                          Translation is temporarily unavailable.
                        </p>
                      )}
                      {!message.is_mine && message.explanation && (
                        <div className="message-context">
                          <span>Context</span>
                          <p>{message.explanation}</p>
                        </div>
                      )}
                      {!message.is_mine && message.suggested_reply && (
                        <div className="suggested-reply">
                          <span>A possible reply</span>
                          <p>{message.suggested_reply}</p>
                        </div>
                      )}
                      <time dateTime={message.created_at}>
                        {new Intl.DateTimeFormat(undefined, {
                          hour: "numeric",
                          minute: "2-digit",
                        }).format(new Date(message.created_at))}
                      </time>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <form className="composer" onSubmit={sendMessage}>
              {isClosed ? (
                <div className="closed-message">
                  <span className="status-dot" /> This session is closed.
                  Messages are read-only.
                </div>
              ) : (
                <>
                  {sendError && (
                    <div className="send-error" role="alert">
                      <span>{sendError}</span>
                      {pendingSend && !sending && (
                        <button
                          className="text-button"
                          type="button"
                          onClick={() => {
                            setPendingSend(null);
                            setSendError("");
                          }}
                        >
                          Edit message
                        </button>
                      )}
                    </div>
                  )}
                  <label className="sr-only" htmlFor="message-draft">
                    Write a message
                  </label>
                  <textarea
                    id="message-draft"
                    rows="1"
                    placeholder={
                      participantCount < 2
                        ? "Your message will be ready when someone joins…"
                        : "Write in your language…"
                    }
                    value={pendingSend ? pendingSend.text : draft}
                    onChange={(event) => {
                      setDraft(event.target.value);
                      setPendingSend(null);
                      setSendError("");
                    }}
                    disabled={participantCount < 2 || sending}
                    maxLength={1000}
                  />
                  <div className="composer-bottom">
                    <span>Messages are translated for the other person.</span>
                    <button
                      className="send-button"
                      type="submit"
                      aria-label={
                        sending
                          ? "Sending message"
                          : pendingSend
                            ? "Retry sending message"
                            : "Send message"
                      }
                      disabled={
                        participantCount < 2 ||
                        sending ||
                        (!draft.trim() && !pendingSend)
                      }
                    >
                      {sending ? "Sending…" : pendingSend ? "Retry" : "Send"}{" "}
                      <ArrowIcon />
                    </button>
                  </div>
                </>
              )}
            </form>
            <div className="chat-bottom">
              <span>LocalLink · A little more understanding</span>
              {!isClosed && !confirmEnd && !confirmLeave && (
                <button
                  className="text-button"
                  type="button"
                  onClick={requestEnd}
                >
                  End conversation
                </button>
              )}
              {isClosed && (
                <button
                  className="text-button"
                  type="button"
                  onClick={leaveSession}
                >
                  Back to home
                </button>
              )}
            </div>
          </section>
          {showQr && !isClosed && session.isCreator && participantCount < 2 && (
            <div
              className="qr-overlay"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setShowQr(false);
              }}
            >
              <section
                className="qr-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="qr-title"
              >
                <button
                  className="qr-close"
                  type="button"
                  autoFocus
                  aria-label="Close invite QR"
                  onClick={() => setShowQr(false)}
                >
                  ×
                </button>
                <p className="eyebrow">Bring someone in</p>
                <h2 id="qr-title">Scan to join the conversation</h2>
                <p className="qr-description">
                  Ask the other person to scan this with their phone camera,
                  then choose their language.
                </p>
                <div className="qr-code-frame">
                  <QRCodeSVG
                    value={buildInviteUrl(session.sessionId)}
                    size={216}
                    level="M"
                    bgColor="#fffefa"
                    fgColor="#1c3028"
                    title="QR code for the LocalLink session invite"
                  />
                </div>
                <p className="qr-session-code">
                  Session code <code>{session.sessionId}</code>
                </p>
                <button
                  className="button button-primary qr-copy-button"
                  type="button"
                  onClick={copyInviteLink}
                >
                  Copy invite link
                </button>
                {inviteStatus && (
                  <p className="qr-status" role="status">
                    {inviteStatus}
                  </p>
                )}
              </section>
            </div>
          )}
        </main>
      )}
    </div>
  );
}

export default App;
