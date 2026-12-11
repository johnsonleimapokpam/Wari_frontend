import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import useMessages from "../../hooks/useMessage";
import usePresence from "../../hooks/usePresence";
import useConversationSocket from "../../hooks/useConversationSocket";
import MessageList from "../chat/MessageList";
import MessageInput from "../chat/MessageInput";
import PresenceBadge from "../presence/PresenceBadge";
import { ChevronLeftIcon, MessageIcon } from "../ui/Icons";
import { getAvatarClass, getInitials } from "../../utils/user";

function EmptyChat({ className }) {
  return (
    <main className={`chat-window-empty ${className ?? ""}`}>
      <div className="chat-window-empty-icon" aria-hidden="true"><MessageIcon size={24} /></div>
      <h2>Pick a conversation.</h2>
      <p>Your threads are on the left. Start a new one with the pen button.</p>
    </main>
  );
}

function MessageLoadingState() {
  return (
    <div className="chat-loading" aria-busy="true" aria-label="Loading messages">
      <div className="chat-loading-inner">
        <div className="message-skeleton theirs" />
        <div className="message-skeleton theirs short" />
        <div className="message-skeleton mine" />
        <div className="message-skeleton mine short" />
        <div className="message-skeleton theirs" />
      </div>
    </div>
  );
}

export default function ChatWindow({ conversation, setConversations, onBack, className }) {
  const { user } = useAuth();
  const { socket } = useSocket();
  const conversationId = conversation?.id;
  const { messages, setMessages, loading } = useMessages(conversationId);
  const participant = conversation?.otherParticipant;
  const presence = usePresence(participant?.id);
  const { typingUser, sendError, handleSendMessage, handleTypingChange, handleMessageVisible } = useConversationSocket({
    conversationId,
    userId: user?.id,
    socket,
    setMessages,
    setConversations
  });

  if (!conversation) return <EmptyChat className={className} />;

  const displayName = `${participant?.firstName ?? ""} ${participant?.lastName ?? ""}`.trim() || "Unknown person";

  return (
    <main className={`chat-window ${className ?? ""}`}>
      <header className="chat-header">
        <div className="chat-header-inner">
          <button className="chat-back-btn" type="button" onClick={onBack} aria-label="Back to conversations">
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

      {loading ? <MessageLoadingState /> : <MessageList messages={messages} onMessageVisible={handleMessageVisible} />}

      {typingUser && (
        <div className="typing-indicator" role="status" aria-live="polite">
          <div className="typing-dots" aria-hidden="true">
            <div className="typing-dot" /><div className="typing-dot" /><div className="typing-dot" />
          </div>
          {participant?.firstName} is typing…
        </div>
      )}

      {sendError && <div className="chat-send-error" role="alert">{sendError}</div>}
      <MessageInput onSend={handleSendMessage} onTyping={handleTypingChange} />
    </main>
  );
}
