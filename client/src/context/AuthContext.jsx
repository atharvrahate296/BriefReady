import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const AUTH_TOKEN_KEY = 'briefready_auth_token_v1';
const CUSTOM_GEMINI_KEY = 'briefready_custom_gemini_key_v1';
const CUSTOM_GEMINI_MODEL_KEY = 'briefready_custom_gemini_model_v1';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [authToken, setAuthToken] = useState(() => {
    try {
      return localStorage.getItem(AUTH_TOKEN_KEY) || '';
    } catch {
      return '';
    }
  });
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(Boolean(authToken));
  const [customGeminiKey, setCustomGeminiKey] = useState(() => {
    try {
      return localStorage.getItem(CUSTOM_GEMINI_KEY) || '';
    } catch {
      return '';
    }
  });
  const [customGeminiModel, setCustomGeminiModel] = useState(() => {
    try {
      return localStorage.getItem(CUSTOM_GEMINI_MODEL_KEY) || 'gemini-2.5-flash';
    } catch {
      return 'gemini-2.5-flash';
    }
  });

  useEffect(() => {
    if (!authToken) {
      setCurrentUser(null);
      setAuthLoading(false);
      return;
    }
    let cancelled = false;
    setAuthLoading(true);
    fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${authToken}` }
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Unauthorized'))))
      .then((data) => {
        if (!cancelled) {
          setCurrentUser(data.user);
          setAuthLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          try {
            localStorage.removeItem(AUTH_TOKEN_KEY);
          } catch {
            // ignore
          }
          setAuthToken('');
          setCurrentUser(null);
          setAuthLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [authToken]);

  const login = useCallback(async ({ email, password }) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Sign in failed.');
    }
    localStorage.setItem(AUTH_TOKEN_KEY, data.token);
    setAuthToken(data.token);
    setCurrentUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async ({ name, email, password }) => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password })
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Registration failed.');
    }
    localStorage.setItem(AUTH_TOKEN_KEY, data.token);
    setAuthToken(data.token);
    setCurrentUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    try {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      localStorage.removeItem(CUSTOM_GEMINI_KEY);
      localStorage.removeItem(CUSTOM_GEMINI_MODEL_KEY);
    } catch {
      // ignore
    }
    setAuthToken('');
    setCurrentUser(null);
    setCustomGeminiKey('');
    setCustomGeminiModel('gemini-2.5-flash');
  }, []);

  const saveCustomGeminiSettings = useCallback(({ apiKey, model }) => {
    const cleanKey = (apiKey || '').trim();
    const cleanModel = (model || 'gemini-2.5-flash').trim();
    try {
      localStorage.setItem(CUSTOM_GEMINI_KEY, cleanKey);
      localStorage.setItem(CUSTOM_GEMINI_MODEL_KEY, cleanModel);
    } catch {
      // ignore
    }
    setCustomGeminiKey(cleanKey);
    setCustomGeminiModel(cleanModel);
  }, []);

  const clearCustomGeminiSettings = useCallback(() => {
    try {
      localStorage.removeItem(CUSTOM_GEMINI_KEY);
      localStorage.removeItem(CUSTOM_GEMINI_MODEL_KEY);
    } catch {
      // ignore
    }
    setCustomGeminiKey('');
    setCustomGeminiModel('gemini-2.5-flash');
  }, []);

  return (
    <AuthContext.Provider
      value={{
        authToken,
        currentUser,
        authLoading,
        customGeminiKey,
        customGeminiModel,
        saveCustomGeminiSettings,
        clearCustomGeminiSettings,
        login,
        register,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
