import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { API_BASE_URL } from '../config';

export { API_BASE_URL };

const AppContext = createContext(null);

export const useAppContext = () => {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return ctx;
};

export const AppProvider = ({ children }) => {
  // The access token lives in memory only (never localStorage), so page scripts can't
  // leave with it. The httpOnly refresh cookie restores it after a reload.
  const [token, setToken] = useState(null);
  const [userType, setUserType] = useState(null);
  const [isRestoringSession, setIsRestoringSession] = useState(true);
  const [isFetchingUser, setIsFetchingUser] = useState(false);
  const [currentUserId, setCurrentUserId] = useState(null);

  // Businesses the logged-in business user owns or has staff access to, and
  // which one is currently active across the business-owner screens.
  const [myBusinesses, setMyBusinesses] = useState([]);
  const [myBusinessesLoaded, setMyBusinessesLoaded] = useState(false);
  const [activeBusinessId, setActiveBusinessId] = useState(
    () => Number(window.localStorage.getItem('bookingAppActiveBusinessId')) || null
  );
  const [showCreateBusinessModal, setShowCreateBusinessModal] = useState(false);

  // Swap the refresh cookie for a fresh access token. Only a 401 means the session is over;
  // a network hiccup keeps the current token.
  const renewSession = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/users/refresh`, { method: 'POST', credentials: 'include' });
      if (response.ok) {
        setToken((await response.json()).access_token);
      } else if (response.status === 401) {
        setToken(null);
      }
    } catch (error) {
      console.error('Error renewing session:', error);
    }
  }, []);

  // Restore the session on first load.
  useEffect(() => {
    renewSession().finally(() => setIsRestoringSession(false));
  }, [renewSession]);

  // Keep the 15-minute access token fresh while signed in, and renew straight away when the
  // tab wakes up (a sleeping laptop can miss the timer).
  const isSignedIn = Boolean(token);
  useEffect(() => {
    if (!isSignedIn) return;
    const timer = setInterval(renewSession, 13 * 60 * 1000);
    const onVisible = () => document.visibilityState === 'visible' && renewSession();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [isSignedIn, renewSession]);

  // Once signed in, find out who the user is.
  useEffect(() => {
    if (!token || userType || isFetchingUser) return;

    const fetchUser = async () => {
      setIsFetchingUser(true);
      try {
        const response = await fetch(`${API_BASE_URL}/users/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (response.ok) {
          const userData = await response.json();
          setCurrentUserId(userData.id);
          setUserType(userData.is_customer ? 'customer' : 'business');
        } else {
          setToken(null);
        }
      } catch (error) {
        console.error('Error fetching user:', error);
        setToken(null);
      } finally {
        setIsFetchingUser(false);
      }
    };

    fetchUser();
  }, [token, userType, isFetchingUser]);

  const refreshMyBusinesses = useCallback(async () => {
    if (!token) return;
    try {
      const response = await fetch(`${API_BASE_URL}/business/mine`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const businesses = await response.json();
        setMyBusinesses(businesses);
        setActiveBusinessId((current) => {
          if (current && businesses.some((business) => business.id === current)) {
            return current;
          }
          return businesses.length > 0 ? businesses[0].id : null;
        });
      }
    } catch (error) {
      console.error('Error fetching my businesses:', error);
    } finally {
      setMyBusinessesLoaded(true);
    }
  }, [token]);

  // Once we know this is a business user, load the businesses they can manage.
  useEffect(() => {
    if (!token || userType !== 'business') return;
    refreshMyBusinesses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, userType]);

  // Persist which business is currently active.
  useEffect(() => {
    if (activeBusinessId) {
      window.localStorage.setItem('bookingAppActiveBusinessId', String(activeBusinessId));
    } else {
      window.localStorage.removeItem('bookingAppActiveBusinessId');
    }
  }, [activeBusinessId]);

  const handleBusinessCreated = useCallback((newBusiness) => {
    setMyBusinesses((prev) => [...prev, { ...newBusiness, role: 'owner' }]);
    setActiveBusinessId(newBusiness.id);
    setShowCreateBusinessModal(false);
  }, []);

  const handleLogout = useCallback(() => {
    fetch(`${API_BASE_URL}/users/logout`, { method: 'POST', credentials: 'include' }).catch(() => {});
    setToken(null);
    setUserType(null);
    setCurrentUserId(null);
    setMyBusinesses([]);
    setMyBusinessesLoaded(false);
    setActiveBusinessId(null);
    setShowCreateBusinessModal(false);
  }, []);

  const activeBusiness = useMemo(
    () => myBusinesses.find((business) => business.id === activeBusinessId) || null,
    [myBusinesses, activeBusinessId]
  );

  const isLoadingUser = isRestoringSession || (Boolean(token) && !userType);

  const value = useMemo(() => ({
    apiBaseUrl: API_BASE_URL,
    token,
    setToken,
    userType,
    isLoadingUser,
    currentUserId,
    myBusinesses,
    myBusinessesLoaded,
    refreshMyBusinesses,
    activeBusinessId,
    setActiveBusinessId,
    activeBusiness,
    isOwnerOfActive: activeBusiness?.role === 'owner',
    showCreateBusinessModal,
    setShowCreateBusinessModal,
    handleBusinessCreated,
    handleLogout,
  }), [
    token, userType, isLoadingUser, currentUserId, myBusinesses, myBusinessesLoaded,
    refreshMyBusinesses, activeBusinessId, activeBusiness, showCreateBusinessModal,
    handleBusinessCreated, handleLogout,
  ]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};
