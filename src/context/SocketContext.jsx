/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState
} from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";

const SocketContext = createContext();

const resolveSocketUrl = () => {
  const explicitUrl = import.meta.env.VITE_SOCKET_URL?.trim();

  if (explicitUrl) {
    return explicitUrl.replace(/\/$/, "");
  }

  const apiUrl = import.meta.env.VITE_API_URL?.trim();

  if (apiUrl) {
    if (/^https?:\/\//i.test(apiUrl)) {
      return apiUrl.replace(/\/api\/?$/i, "").replace(/\/$/, "");
    }

    return window.location.origin;
  }

  return window.location.origin;
};

export function SocketProvider({ children }) {
  const { token, logout } = useAuth();
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState(null);

  useEffect(() => {
    if (!token) {
      return undefined;
    }

    const socketInstance = io(resolveSocketUrl(), {
      auth: { token },
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 500,
      reconnectionDelayMax: 5000,
      timeout: 20000
    });

    const handleConnect = () => {
      setIsConnected(true);
      setConnectionError(null);
    };

    const handleDisconnect = () => {
      setIsConnected(false);
    };

    const handleConnectError = (error) => {
      const message = error?.message || "Unable to reach the chat server";
      setConnectionError(message);

      // A bad or expired token will never succeed. Stop the reconnect loop
      // and return the person to the login screen instead of spamming errors.
      if (/unauthorized/i.test(message)) {
        socketInstance.disconnect();
        logout();
      }
    };

    socketInstance.on("connect", handleConnect);
    socketInstance.on("disconnect", handleDisconnect);
    socketInstance.on("connect_error", handleConnectError);

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSocket(socketInstance);

    return () => {
      socketInstance.off("connect", handleConnect);
      socketInstance.off("disconnect", handleDisconnect);
      socketInstance.off("connect_error", handleConnectError);
      socketInstance.disconnect();
      setSocket((current) => (current === socketInstance ? null : current));
      setIsConnected(false);
      setConnectionError(null);
    };
  }, [token, logout]);

  const value = useMemo(() => ({
    socket,
    isConnected,
    connectionError
  }), [socket, isConnected, connectionError]);

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
}

export const useSocket = () => useContext(SocketContext);