import { useEffect, useState } from "react";
import api from "../api/axios";
import { useSocket } from "../context/SocketContext";

export default function usePresence(userId) {

  const [presence, setPresence] =  useState(null);

  const { socket } = useSocket();

  useEffect(() => {

    if (!userId) {
      return;
    }

    let cancelled = false;

    const loadPresence =
      async () => {

        try {
          const response =
            await api.get(
              `/users/${userId}/presence`
            );

          if (!cancelled) {
            setPresence(
              response.data.data
            );
          }
        } catch {
          if (!cancelled) {
            setPresence(null);
          }
        }
      };

    loadPresence();

    return () => {
      cancelled = true;
    };

  }, [userId]);

  useEffect(() => {

    if (!socket || !userId) {
      return;
    }

    const handlePresence =
      (snapshot) => {

        if (
          snapshot.userId === userId
        ) {
          setPresence(snapshot);
        }
      };

    socket.on(
      "presence_updated",
      handlePresence
    );

    socket.on(
      "user_online",
      handlePresence
    );

    socket.on(
      "user_offline",
      handlePresence
    );

    return () => {

      socket.off(
        "presence_updated",
        handlePresence
      );

      socket.off(
        "user_online",
        handlePresence
      );

      socket.off(
        "user_offline",
        handlePresence
      );
    };

  }, [socket, userId]);

  return userId ? presence : null;
}
