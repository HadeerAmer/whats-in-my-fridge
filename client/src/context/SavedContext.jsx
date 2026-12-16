// Remembers which recipes the logged-in user has saved, so every RecipeCard can show
// the right Save / Saved button. The source of truth is the server (/api/saved).
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const SavedContext = createContext(null);

export function SavedProvider({ children }) {
  const { user } = useAuth();
  const showToast = useToast();
  const [savedIds, setSavedIds] = useState(new Set());
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    if (!user) { setSavedIds(new Set()); return; }
    api.get('/saved')
      .then((res) => setSavedIds(new Set(res.data.recipes.map((r) => r.id))))
      .catch(() => setSavedIds(new Set()));
  }, [user]);

  const isSaved = useCallback((id) => id != null && savedIds.has(id), [savedIds]);

  // Saves or un-saves a recipe. TheMealDB results without a local id are imported first.
  // Returns the local recipe id.
  const toggleSave = useCallback(async (recipe) => {
    const key = recipe.id ?? recipe.detailsId;
    setBusyId(key);
    try {
      let id = recipe.id;
      if (!id && recipe.detailsId) {
        const res = await api.get(`/recipes/${recipe.detailsId}`);
        id = res.data.recipe.id;
      }
      if (savedIds.has(id)) {
        await api.delete(`/saved/${id}`);
        setSavedIds((s) => { const n = new Set(s); n.delete(id); return n; });
        showToast('Removed from saved recipes.');
      } else {
        await api.post('/saved', { recipeId: id });
        setSavedIds((s) => new Set(s).add(id));
        showToast('Recipe saved.');
      }
      return id;
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
      return null;
    } finally {
      setBusyId(null);
    }
  }, [savedIds, showToast]);

  const value = useMemo(() => ({ isSaved, toggleSave, busyId }), [isSaved, toggleSave, busyId]);
  return <SavedContext.Provider value={value}>{children}</SavedContext.Provider>;
}

export function useSaved() {
  return useContext(SavedContext);
}
