import { createContext, useContext, useEffect, useState } from 'react';
import { authService } from '../services/authService';
import { onSessionExpired } from '../services/apiClient';
import { db, loadData, subscribe } from '../data/db';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => authService.currentUser());

  // Si un admin se edita a sí mismo desde el panel, la sesión muestra los datos nuevos.
  useEffect(() => subscribe(name => {
    if (name !== db.users.name || !user) return;
    const fresh = db.users.getById(user.id);
    if (fresh && JSON.stringify(fresh) !== JSON.stringify(user)) setUser(fresh);
  }), [user]);

  // Si el refresh token expiró o fue revocado, se cierra la sesión en la interfaz.
  useEffect(() => onSessionExpired(() => {
    setUser(null);
    loadData(null).catch(() => {});
  }), []);

  /** Tras iniciar o cerrar sesión se recargan los datos que corresponden al rol. */
  const switchUser = async next => {
    setUser(next);
    await loadData(next).catch(() => {});
    return next;
  };

  const value = {
    user,
    isAdmin: user?.role === 'admin',
    login: async (email, password) => switchUser(await authService.login(email, password)),
    register: async data => switchUser(await authService.register(data)),
    logout: async () => {
      await authService.logout();
      await switchUser(null);
    },
    updateProfile: async changes => {
      const updated = await authService.updateProfile(user.id, changes);
      setUser(updated);
      return updated;
    }
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return context;
}
