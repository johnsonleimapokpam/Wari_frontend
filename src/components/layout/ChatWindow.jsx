import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import useMessages from "../../hooks/useMessage";
import usePresence from "../../hooks/usePresence";
import MessageList from "../chat/MessageList";
import MessageInput from "../chat/MessageInput";
import PresenceBadge from "../presence/PresenceBadge";
import { ChevronLeftIcon, MessageIcon } from "../ui/Icons";
import { getAvatarClass, getInitials } from "../../utils/user";

export default function ChatWindow({ conversation, setConversations, onBack, className }) {
  const { user } = useAuth();
  const { socket } = useSocket();
  const { messages, setMessages, loading } = useMessages(conversation?.id);
  const presence = usePresence(conversation?.otherParticipant?.id);
  const [typingUser, setTypingUser] = useState(null);
  const [sendError, setSendError] = useState("");
  const lastTypingAtRef = useRef(0);
  const conversationId = conversation?.id;

  const upsertMessage = useCallback((message) => {
    if (!message?.id) return;

    setMessages((prev) => {
      const existingIndex = prev.findIndex((item) => item.id === message.id);

      if (existingIndex === -1) {
        return [...prev, message];
      }

      const next = [...prev];
      next[existingIndex] = { ...next[existingIndex], ...message };
      return next;
    });

    setConversations((prev) => {
      const updated = prev.map((item) =>
        item.id === message.conversationId ? { ...item, lastMessage: message } : item
      );
      updated.sort((a, b) =>
        new Date(b.lastMessage?.createdAt || 0) - new Date(a.lastMessage?.createdAt || 0)
      );
      return updated;
    });
  }, [setMessages, setConversations]);

  const joinConversation = useCallback((onJoined) => {
    if (!socket || !conversationId) return;

    socket.timeout(10000).emit(
      "join_conversation",
      { conversationId },
      (error, response) => {
        if (error || !response?.success) {
          onJoined?.(false);
          return;
        }

        socket.emit("conversation_opened", { conversationId });
        onJoined?.(true);
      }
    );
  }, [socket, conversationId]);

  // Join now and again after every reconnect. The server drops room
  // membership when the socket closes, so failing to rejoin makes every
  // later send_message fail with NOT_JOINED_CONVERSATION_ROOM.
  useEffect(() => {
    if (!socket || !conversationId) return;

    const join = () => joinConversation();

    if (socket.connected) {
      join();
    }

    socket.on("connect", join);

    return () => {
      socket.off("connect", join);

      if (socket.connected) {
        socket.emit("leave_conversation", { conversationId });
      }
    };
  }, [socket, conversationId, joinConversation]);

  useEffect(() => {
    if (!socket) return;

    const handleMessage = ({ message }) => {
      if (!message) return;

      upsertMessage(message);

      // Keep the sender's read receipt current while this conversation is open.
      if (message.conversationId === conversationId && message.senderId !== user?.id) {
        socket.emit("message_read", {
          conversationId,
          messageId: message.id
        });
      }
    };

    const handleTyping = (payload) => {
      if (payload?.conversationId !== conversationId) return;
      if (payload?.user?.id === user?.id) return;
      setTypingUser(payload?.user?.id || null);
    };

    const handleStoppedTyping = (payload) => {
      if (payload?.conversationId !== conversationId) return;
      if (payload?.user?.id === user?.id) return;
      setTypingUser(null);
    };

    // Older server versions used this event name/shape.
    const handleLegacyTyping = (payload) => {
      if (payload?.conversationId !== conversationId) return;
      if (payload?.userId === user?.id) return;
      setTypingUser(payload?.isTyping ? payload.userId : null);
    };

    const handleStatusUpdate = (payload) => {
      if (!payload) return;
      if (payload.conversationId && payload.conversationId !== conversationId) return;

      if (Array.isArray(payload.receipts)) {
        for (const receipt of payload.receipts) {
          if (receipt?.messageId) {
            setMessages((prev) => prev.map((message) =>
              message.id === receipt.messageId
                ? {
                    ...message,
                    status: receipt.status || "READ",
                    readAt: receipt.readAt || message.readAt
                  }
                : message
            ));
          }
        }
        return;
      }

      const ids = payload.messageIds
        || (payload.messageId ? [payload.messageId] : []);

      if (ids.length === 0) return;

      setMessages((prev) => prev.map((message) =>
        ids.includes(message.id)
          ? {
              ...message,
              ...(payload.status ? { status: payload.status } : {}),
              ...(payload.deliveredAt ? { deliveredAt: payload.deliveredAt } : {}),
              ...(payload.readAt ? { readAt: payload.readAt } : {})
            }
          : message
      ));
    };

    socket.on("message_received", handleMessage);
    socket.on("user_typing", handleTyping);
    socket.on("user_stopped_typing", handleStoppedTyping);
    socket.on("typing_update", handleLegacyTyping);
    socket.on("message_status_updated", handleStatusUpdate);
    socket.on("message_read_receipt", handleStatusUpdate);

    return () => {
      socket.off("message_received", handleMessage);
      socket.off("user_typing", handleTyping);
      socket.off("user_stopped_typing", handleStoppedTyping);
      socket.off("typing_update", handleLegacyTyping);
      socket.off("message_status_updated", handleStatusUpdate);
      socket.off("message_read_receipt", handleStatusUpdate);
    };
  }, [socket, conversationId, user?.id, upsertMessage, setMessages]);

  const submitMessage = useCallback(function sendMessage(body, attempt = 0) {
    if (!socket || !conversationId) return;

    socket.timeout(10000).emit(
      "send_message",
      {
        conversationId,
        body,
        clientMessageId: crypto.randomUUID()
      },
      (error, response) => {
        if (error) {
          setSendError("Message could not be sent. Check your connection and try again.");
          return;
        }

        if (!response?.success) {
          // The room membership can be lost while the socket reconnects.
          // Join again and retry once before surfacing the error.
          if (response?.error?.code === "NOT_JOINED_CONVERSATION_ROOM" && attempt === 0) {
            joinConversation((joined) => {
              if (joined) {
                sendMessage(body, 1);
              } else {
                setSendError("Message could not be sent. Please try again.");
              }
            });
            return;
          }

          setSendError(response?.message || "Message could not be sent.");
          return;
        }

        setSendError("");

        // The server also broadcasts the message, so upsert by id instead of
        // blindly appending to avoid duplicates.
        if (response.message) {
          upsertMessage(response.message);
        }
      }
    );
  }, [socket, conversationId, joinConversation, upsertMessage]);

  const handleSendMessage = (body) => {
    if (!socket || !conversation) return;
    socket.emit("typing_stop", { conversationId });
    submitMessage(body);
  };

  const handleTypingChange = (value) => {
    if (!socket || !conversationId) return;

    if (!value.trim()) {
      socket.emit("typing_stop", { conversationId });
      return;
    }

    const now = Date.now();

    if (now - lastTypingAtRef.current < 1000) {
      return;
    }

    lastTypingAtRef.current = now;
    socket.emit("typing_start", { conversationId });
  };

  if (!conversation) {
    return (
      <main className={`chat-window-empty ${className ?? ""}`}>
        <div className="chat-window-empty-icon" aria-hidden="true">
          <MessageIcon size={24} />
        </div>
        <h2>Pick a conversation.</h2>
        <p>Your threads are on the left. Start a new one with the pen button.</p>
      </main>
    );
  }

  const participant = conversation.otherParticipant;
  const displayName = `${participant?.firstName ?? ""} ${participant?.lastName ?? ""}`.trim() || "Unknown person";

  return (
    <main className={`chat-window ${className ?? ""}`}>
      <header className="chat-header">
        <div className="chat-header-inner">
          <button
            className="chat-back-btn"
            type="button"
            onClick={onBack}
            aria-label="Back to conversations"
          >
            <ChevronLeftIcon size={20} />
          </button>

          <div className={`conv-avatar chat-header-avatar ${getAvatarClass(participant?.id || displayName)}`}>
            {getInitials(participant)}
          </div>

          <div className="chat-header-info">
            <div className="chat-header-name">{displayName}</div>
            <PresenceBadge presence={presence} />
          </div>
        </div>
      </header>

      {loading ? (
        <div className="chat-loading" aria-busy="true" aria-label="Loading messages">
          <div className="chat-loading-inner">
            <div className="message-skeleton theirs" />
            <div className="message-skeleton theirs short" />
            <div className="message-skeleton mine" />
            <div className="message-skeleton mine short" />
            <div className="message-skeleton theirs" />
          </div>
        </div>
      ) : (
        <MessageList messages={messages} />
      )}

      {typingUser && (
        <div className="typing-indicator" role="status" aria-live="polite">
          <div className="typing-dots" aria-hidden="true">
            <div className="typing-dot" />
            <div className="typing-dot" />
            <div className="typing-dot" />
          </div>
          {participant?.firstName} is typing…
        </div>
      )}

      {sendError && (
        <div className="chat-send-error" role="alert">
          {sendError}
        </div>
      )}

      <MessageInput onSend={handleSendMessage} onTyping={handleTypingChange} />
    </main>
  );
}
