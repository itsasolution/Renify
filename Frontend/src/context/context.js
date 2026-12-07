import React, { createContext, useCallback, useState } from 'react';
import axios from 'axios';

// Support cookie auth (custom domains) and Bearer token auth (cross-origin deployments)
axios.defaults.withCredentials = true;

axios.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        if (token && !config.headers.Authorization) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

export const UserContext = createContext();

const getInitialUser = () => {
    try {
        const stored = localStorage.getItem('userdata');
        return stored ? JSON.parse(stored) : null;
    } catch {
        localStorage.removeItem('userdata');
        localStorage.removeItem('token');
        return null;
    }
};

// UserContextProvider component to wrap your application
export const UserContextProvider = ({ children }) => {
    const url = process.env.REACT_APP_API_URL || 'https://renify-backend.vercel.app';

    const [user, setUser] = useState(getInitialUser);
    const [MyVehicles, setMyVehicles] = useState([]);
    const [loader, setLoader] = useState(false);

    const saveSession = useCallback((userdata, token) => {
        if (userdata) {
            setUser({ ...userdata });
            localStorage.setItem('userdata', JSON.stringify(userdata));
        }
        if (token) {
            localStorage.setItem('token', token);
        }
    }, []);

    const clearSession = useCallback(() => {
        localStorage.removeItem('userdata');
        localStorage.removeItem('token');
        setUser(null);
        setMyVehicles([]);
    }, []);

    return (
        <UserContext.Provider
            value={{
                user,
                url,
                setUser,
                saveSession,
                clearSession,
                loader,
                setLoader,
                MyVehicles,
                setMyVehicles,
            }}
        >
            {children}
        </UserContext.Provider>
    );
};
