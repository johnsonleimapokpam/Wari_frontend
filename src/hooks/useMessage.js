import { useEffect, useState } from  "react";
import { getMessages } from "../services/messageServices";

export default function useMessages(conversationId){
    const [ messages, setMessages ] = useState([]);
    const [ loading, setLoading ] = useState(false);
    
    useEffect(() => {
        if (!conversationId) {
            return;
        }

        let cancelled = false;

        const load = async () => {
            try {
                setLoading(true);
                setMessages([]);

                const data = await getMessages(conversationId);

                if (!cancelled) {
                    setMessages(data.data);
                }
            }
            catch {
                if (!cancelled) {
                    setMessages([]);
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        load();

        return () => {
            cancelled = true;
        };
    },[conversationId]);

    return {
        messages,
        setMessages,
        loading
    };
}
