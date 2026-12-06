import React, { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { getStoredUser, getStoredToken, logout } from '../services/auth.js';
import { isTokenExpired } from '../services/session.js';

export const getRedirectPath = (role) => {
  if (role === 'admin') return '/admin/dashboard';
  if (role === 'teacher') return '/admin/dashboard';
  if (role === 'student') return '/home';
  if (role === 'reviewer') return '/review';
  return '/login';
};

// Clears the dead session after the redirect is committed. Doing it during
// render broke under StrictMode's double render: the second pass saw no token
// and took the plain redirect, dropping the "session expired" message.
function ExpiredSessionRedirect() {
  useEffect(() => {
    logout();
  }, []);

  return <Navigate to="/login" replace state={{ sessionExpired: true }} />;
}

function ProtectedRoute({ children, role }) {
  const token = getStoredToken();
  const user = getStoredUser();

  const allowedRoles = Array.isArray(role) ? role : role ? [role] : [];

  // The token in storage can outlive the session (JWTs last 24h). Entering a
  // page with a dead token used to make every API call fail behind the user's
  // back, so an expired token is treated exactly like no token.
  if (token && isTokenExpired(token)) {
    return <ExpiredSessionRedirect />;
  }

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  // Volunteer reviewers may only ever see the /review area: any protected
  // route that does not explicitly allow them sends them back there.
  if (user.role === 'reviewer' && !allowedRoles.includes('reviewer')) {
    return <Navigate to="/review" replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return <Navigate to={getRedirectPath(user.role)} replace />;
  }

  return children;
}

export default ProtectedRoute;
