import { useCallback, useEffect, useRef, useState } from "react";

export default function useConversationSocket({ conversationId, userId, socket, setMessages, setConversations }) {
  const [typingUser, setTypingUser] = useState(null);
  const [sendError, setSendError] = useState("");
  const lastTypingAt = useRef(0);
  const readMessageIds = useRef(new Set());

  useEffect(() => {
    readMessageIds.current.clear();
  }, [conversationId]);

  const upsertMessage = useCallback((message) => {
    if (!message?.id) return;

    setMessages((current) => {
      const index = current.findIndex((item) => item.id === message.id);
      if (index < 0) return [...current, message];
      const next = [...current];
      next[index] = { ...next[index], ...message };
      return next;
    });

    setConversations((current) => {
      const updated = current.map((item) => item.id === message.conversationId
        ? { ...item, lastMessage: message }
        : item);
      return updated.sort((a, b) => new Date(b.lastMessage?.createdAt || 0) - new Date(a.lastMessage?.createdAt || 0));
    });
  }, [setMessages, setConversations]);

  const joinConversation = useCallback((onJoined) => {
    if (!socket || !conversationId) return;
    socket.timeout(10000).emit("join_conversation", { conversationId }, (error, response) => {
      if (error || !response?.success) {
        onJoined?.(false);
        return;
      }
      onJoined?.(true);
    });
  }, [socket, conversationId]);

  useEffect(() => {
    if (!socket || !conversationId) return;
    const join = () => joinConversation();
    if (socket.connected) join();
    socket.on("connect", join);

    return () => {
      socket.off("connect", join);
      if (socket.connected) socket.emit("leave_conversation", { conversationId });
    };
  }, [socket, conversationId, joinConversation]);

  useEffect(() => {
    if (!socket) return;
    const updateTyping = (payload, typing) => {
      if (payload?.conversationId !== conversationId || payload?.user?.id === userId) return;
      setTypingUser(typing ? payload?.user?.id || null : null);
    };
    const handleMessage = ({ message } = {}) => {
      if (!message) return;
      upsertMessage(message);
    };
    const handleLegacyTyping = (payload) => {
      if (payload?.conversationId === conversationId && payload?.userId !== userId) {
        setTypingUser(payload?.isTyping ? payload.userId : null);
      }
    };
    const handleStatus = (payload) => {
      if (!payload || (payload.conversationId && payload.conversationId !== conversationId)) return;
      const receipts = Array.isArray(payload.receipts) ? payload.receipts : null;
      const ids = receipts
        ? receipts.map((receipt) => receipt?.messageId).filter(Boolean)
        : payload.messageIds || (payload.messageId ? [payload.messageId] : []);
      if (!ids.length) return;

      setMessages((current) => current.map((message) => {
        if (!ids.includes(message.id)) return message;
        const receipt = receipts?.find((item) => item.messageId === message.id);
        return {
          ...message,
          ...(receipt ? { status: receipt.status || "READ", readAt: receipt.readAt || message.readAt } : {}),
          ...(!receipt && payload.status ? { status: payload.status } : {}),
          ...(!receipt && payload.deliveredAt ? { deliveredAt: payload.deliveredAt } : {}),
          ...(!receipt && payload.readAt ? { readAt: payload.readAt } : {})
        };
      }));
    };

    const handlers = [
      ["message_received", handleMessage],
      ["user_typing", (payload) => updateTyping(payload, true)],
      ["user_stopped_typing", (payload) => updateTyping(payload, false)],
      ["typing_update", handleLegacyTyping],
      ["message_status_updated", handleStatus],
      ["message_read_receipt", handleStatus]
    ];
    handlers.forEach(([event, handler]) => socket.on(event, handler));
    return () => handlers.forEach(([event, handler]) => socket.off(event, handler));
  }, [socket, conversationId, userId, upsertMessage, setMessages]);

  const handleMessageVisible = useCallback((message) => {
    if (
      !socket ||
      !conversationId ||
      !message?.id ||
      message.conversationId !== conversationId ||
      message.senderId === userId ||
      message.status === "READ" ||
      readMessageIds.current.has(message.id)
    ) {
      return;
    }

    readMessageIds.current.add(message.id);
    socket.emit("message_read", { conversationId, messageId: message.id });
  }, [socket, conversationId, userId]);

  const submitMessage = useCallback((body, attempt = 0) => {
    if (!socket || !conversationId) return;
    const send = (retry = attempt) => socket.timeout(10000).emit("send_message", {
      conversationId,
      body,
      clientMessageId: crypto.randomUUID()
    }, (error, response) => {
      if (error) {
        setSendError("Message could not be sent. Check your connection and try again.");
      } else if (!response?.success) {
        if (response?.error?.code === "NOT_JOINED_CONVERSATION_ROOM" && retry === 0) {
          joinConversation((joined) => joined ? send(1) : setSendError("Message could not be sent. Please try again."));
        } else {
          setSendError(response?.message || "Message could not be sent.");
        }
      } else {
        setSendError("");
        if (response.message) upsertMessage(response.message);
      }
    });
    send();
  }, [socket, conversationId, joinConversation, upsertMessage]);

  const handleSendMessage = useCallback((body) => {
    if (!socket || !conversationId) return;
    socket.emit("typing_stop", { conversationId });
    submitMessage(body);
  }, [socket, conversationId, submitMessage]);

  const handleTypingChange = useCallback((value) => {
    if (!socket || !conversationId) return;
    if (!value.trim()) {
      socket.emit("typing_stop", { conversationId });
    } else if (Date.now() - lastTypingAt.current >= 1000) {
      lastTypingAt.current = Date.now();
      socket.emit("typing_start", { conversationId });
    }
  }, [socket, conversationId]);

  return { typingUser, sendError, handleSendMessage, handleTypingChange, handleMessageVisible };
}
