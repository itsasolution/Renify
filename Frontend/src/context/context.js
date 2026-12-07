import React, { createContext, useState } from 'react';
import axios from 'axios';

// Ensure httpOnly JWT cookies are sent with cross-origin requests
axios.defaults.withCredentials = true;

export const UserContext = createContext();

const getInitialUser = () => {
    try {
        const stored = localStorage.getItem("userdata");
        return stored ? JSON.parse(stored) : null;
    } catch {
        localStorage.removeItem("userdata");
        return null;
    }
};

// UserContextProvider component to wrap your application
export const UserContextProvider = ({ children }) => {
    const url = process.env.REACT_APP_API_URL || "https://renify-backend.vercel.app";

    const [user, setUser] = useState(getInitialUser);
    const [MyVehicles, setMyVehicles] = useState([]);
    const [loader, setLoader] = useState(false);

    return (
        <UserContext.Provider value={{ user, url, setUser, loader, setLoader, MyVehicles, setMyVehicles }}>
            {children}
        </UserContext.Provider>
    );
};
