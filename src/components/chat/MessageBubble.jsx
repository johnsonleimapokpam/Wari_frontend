import { useEffect, useRef } from "react";
import { useAuth } from "../../context/AuthContext";
import { CheckCheckIcon, CheckIcon } from "../ui/Icons";
import { formatClock } from "../../utils/formatTime";

export default function MessageBubble({ message, grouped = false, onVisible }) {
  const { user } = useAuth();
  const bubbleRef = useRef(null);
  const isMine = message.senderId === user?.id;

  useEffect(() => {
    if (!onVisible || isMine || !bubbleRef.current) return undefined;

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) onVisible(message);
    }, { threshold: 0.6 });

    observer.observe(bubbleRef.current);
    return () => observer.disconnect();
  }, [message, onVisible, isMine]);

  const status = message.status || "SENT";
  const TickIcon = status === "SENT" ? CheckIcon : CheckCheckIcon;

  return (
    <div ref={bubbleRef} className={`message-bubble-wrap ${isMine ? "my-message" : "other-message"} ${grouped ? "is-grouped" : ""}`}>
      <div className="bubble">{message.body}</div>
      <div className="bubble-meta">
        <span>{formatClock(message.createdAt)}</span>
        {isMine && (
          <span className={`read-tick status-${status.toLowerCase()}`} aria-label={status} title={status}>
            <TickIcon size={14} />
          </span>
        )}
      </div>
    </div>
  );
}
