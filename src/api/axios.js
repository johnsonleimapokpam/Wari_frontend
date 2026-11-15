import axios from "axios";

const baseURL =
    import.meta.env.VITE_API_URL?.trim() ||
    (import.meta.env.DEV ? "http://localhost:5000/api" : "/api");

const api = axios.create({
    baseURL,
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem("token");

    if(token){
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        const status = error.response?.status;
        const requestUrl = error.config?.url || "";
        const isAuthRequest = requestUrl.startsWith("/auth/");

        // An expired or invalid session should send the person back to login
        // instead of leaving the app stuck in a failing request loop.
        if (status === 401 && !isAuthRequest) {
            localStorage.removeItem("token");
            localStorage.removeItem("user");

            if (window.location.pathname !== "/login") {
                window.location.assign("/login");
            }
        }

        return Promise.reject(error);
    }
);

export default api;
