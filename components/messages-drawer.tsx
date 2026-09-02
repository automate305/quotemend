"use client";

import { useMemo, useState } from "react";
import type { ConversationMessage } from "@/lib/types";

type ConversationThread = {
  estimateId: string;
  customerName: string;
  messages: ConversationMessage[];
  latestMessage: ConversationMessage;
  unreadCount: number;
};

function getInitials(customerName: string): string {
  return customerName.split(/\s+/).filter(Boolean).slice(0, 2).map((namePart) => namePart[0]).join("").toUpperCase();
}

function formatMessageTime(value: string): string {
  const messageDate = new Date(value);
  const today = new Date();
  const sameDay = messageDate.toDateString() === today.toDateString();
  return new Intl.DateTimeFormat("en-US", sameDay
    ? { hour: "numeric", minute: "2-digit" }
    : { month: "short", day: "numeric" }).format(messageDate);
}

function buildThreads(messages: ConversationMessage[]): ConversationThread[] {
  const messagesByEstimate = new Map<string, ConversationMessage[]>();
  for (const message of messages) {
    const estimateMessages = messagesByEstimate.get(message.estimateId) ?? [];
    estimateMessages.push(message);
    messagesByEstimate.set(message.estimateId, estimateMessages);
  }

  return [...messagesByEstimate.entries()].map(([estimateId, estimateMessages]) => {
    const orderedMessages = [...estimateMessages].sort(
      (firstMessage, secondMessage) => new Date(firstMessage.sentAt).getTime() - new Date(secondMessage.sentAt).getTime(),
    );
    const latestMessage = orderedMessages[orderedMessages.length - 1];
    return {
      estimateId,
      customerName: latestMessage.customerName,
      messages: orderedMessages,
      latestMessage,
      unreadCount: orderedMessages.filter((message) => message.direction === "inbound" && message.status === "received").length,
    };
  }).sort(
    (firstThread, secondThread) => new Date(secondThread.latestMessage.sentAt).getTime() - new Date(firstThread.latestMessage.sentAt).getTime(),
  );
}

export function MessagesDrawer({
  messages,
  onClose,
  onSendMessage,
}: {
  messages: ConversationMessage[];
  onClose: () => void;
  onSendMessage: (estimateId: string, body: string) => Promise<void>;
}) {
  const threads = useMemo(() => buildThreads(messages), [messages]);
  const [selectedEstimateId, setSelectedEstimateId] = useState(threads[0]?.estimateId ?? "");
  const [messageBody, setMessageBody] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const activeThread = threads.find((thread) => thread.estimateId === selectedEstimateId) ?? threads[0] ?? null;

  async function sendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedMessage = messageBody.trim();
    if (!activeThread || !trimmedMessage) return;

    setIsSending(true);
    setErrorMessage("");
    try {
      await onSendMessage(activeThread.estimateId, trimmedMessage);
      setMessageBody("");
    } catch (sendError) {
      setErrorMessage(sendError instanceof Error ? sendError.message : "The message could not be sent.");
    } finally {
      setIsSending(false);
    }
  }

  return (
    <div className="drawer-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <aside className="messages-drawer" role="dialog" aria-modal="true" aria-labelledby="messages-title">
        <header className="messages-header">
          <div><p className="eyebrow">CONVERSATIONS</p><h2 id="messages-title">Customer messages</h2><span>{threads.length} active conversations</span></div>
          <button className="close-button" onClick={onClose} aria-label="Close customer messages">×</button>
        </header>
        {threads.length === 0 ? <div className="messages-empty"><span>◌</span><h3>No messages yet.</h3><p>Send an approved follow-up and the full customer conversation will appear here.</p></div> : <div className="messages-layout">
          <nav className="thread-list" aria-label="Customer conversations">
            {threads.map((thread) => <button className={activeThread?.estimateId === thread.estimateId ? "active" : ""} key={thread.estimateId} onClick={() => setSelectedEstimateId(thread.estimateId)}>
              <span className="avatar blue">{getInitials(thread.customerName)}</span>
              <span className="thread-copy"><strong>{thread.customerName}</strong><small>{thread.latestMessage.body}</small></span>
              <span className="thread-meta"><time>{formatMessageTime(thread.latestMessage.sentAt)}</time>{thread.unreadCount > 0 ? <i>{thread.unreadCount}</i> : null}</span>
            </button>)}
          </nav>
          {activeThread ? <section className="chat-panel" aria-label={`Conversation with ${activeThread.customerName}`}>
            <div className="chat-customer"><span className="avatar coral">{getInitials(activeThread.customerName)}</span><div><strong>{activeThread.customerName}</strong><small>SMS conversation</small></div></div>
            <div className="message-stream">
              {activeThread.messages.map((message) => <article className={`message-bubble ${message.direction}`} key={message.id}>
                <p>{message.body}</p><span>{message.direction === "outbound" ? "You" : activeThread.customerName.split(" ")[0]} · {formatMessageTime(message.sentAt)}</span>
              </article>)}
            </div>
            <form className="message-composer" onSubmit={sendMessage}>
              <label htmlFor="conversation-reply">Reply to {activeThread.customerName.split(" ")[0]}</label>
              <div><textarea id="conversation-reply" value={messageBody} onChange={(event) => setMessageBody(event.target.value)} placeholder="Write a helpful reply…" maxLength={1200} /><button type="submit" disabled={isSending || messageBody.trim().length < 10}>{isSending ? "…" : "Send"}</button></div>
              {errorMessage ? <p className="form-error" role="alert">{errorMessage}</p> : <small>Quiet hours and opt-out rules apply.</small>}
            </form>
          </section> : null}
        </div>}
      </aside>
    </div>
  );
}
