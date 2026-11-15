/* eslint-disable react-refresh/only-export-components */
import {
    createContext,
    useCallback,
    useContext,
    useMemo,
    useState
} from "react";

const AuthContext = createContext();

export function AuthProvider({ children }) {

    const [token, setToken] = useState(
        localStorage.getItem("token")
    );

    const [user, setUser] = useState(() => {

    const savedUser =
        localStorage.getItem("user");

    if (!savedUser) {
        return null;
    }

    try {
        return JSON.parse(savedUser);
    } catch {
        localStorage.removeItem("user");
        return null;
    }
    });

    const login = useCallback((
    jwt,
    userData
    ) => {

    localStorage.setItem(
        "token",
        jwt
    );

    localStorage.setItem(
        "user",
        JSON.stringify(userData)
    );

    setToken(jwt);
    setUser(userData);
    }, []);

    const logout = useCallback(() => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        setToken(null);
        setUser(null);
    }, []);

    const value = useMemo(() => ({
        token,
        user,
        setUser,
        login,
        logout,
        isAuthenticated: !!token
    }), [token, user, login, logout]);

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}

export const useAuth = () =>
    useContext(AuthContext);