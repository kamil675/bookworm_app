import { create } from "zustand";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_URL } from "../constants/api";

/* ================= STORAGE HELPERS ================= */
const getItem = async (key) => {
  if (Platform.OS === "web") return localStorage.getItem(key);
  return AsyncStorage.getItem(key);
};

const setItem = async (key, value) => {
  if (Platform.OS === "web") {
    localStorage.setItem(key, value);
    return;
  }
  return AsyncStorage.setItem(key, value);
};

const removeItem = async (key) => {
  if (Platform.OS === "web") {
    localStorage.removeItem(key);
    return;
  }
  return AsyncStorage.removeItem(key);
};

/* ================= AUTH STORE ================= */
export const useAuthStore = create((set, get) => ({
  user: null,
  token: null,
  isLoading: false,
  isCheckingAuth: true,
  books: [],

  /* ========= CENTRAL LOGOUT (ONE SOURCE OF TRUTH) ========= */
  clearAuth: async () => {
    await removeItem("token");
    await removeItem("user");

    set({
      token: null,
      user: null,
      books: [],
    });
  },

  /* ========= TOKEN ERROR HANDLER ========= */
  handleTokenError: async () => {
    console.log("⚠️ Token invalid / expired → clearing auth");
    await get().clearAuth();
  },

  /* ========== REGISTER ========== */
  register: async (username, email, password) => {
    set({ isLoading: true });
    try {
      const res = await fetch(`${API_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email, password }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message);

      await setItem("token", data.token);
      await setItem("user", JSON.stringify(data.user));

      set({ token: data.token, user: data.user });
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    } finally {
      set({ isLoading: false });
    }
  },

  /* ========== LOGIN ========== */
  login: async (email, password) => {
    set({ isLoading: true });
    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message);

      await setItem("token", data.token);
      await setItem("user", JSON.stringify(data.user));

      set({ token: data.token, user: data.user });
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    } finally {
      set({ isLoading: false });
    }
  },

  /* ========== CHECK AUTH ON APP START ========== */
  checkAuth: async () => {
    try {
      const token = await getItem("token");
      const userJson = await getItem("user");
      const user = userJson ? JSON.parse(userJson) : null;

      if (!token || !user) {
        set({ token: null, user: null });
      } else {
        set({ token, user });
      }
    } catch (err) {
      console.log("checkAuth error", err);
      set({ token: null, user: null });
    } finally {
      set({ isCheckingAuth: false });
    }
  },

  /* ========== LOGOUT (MANUAL) ========== */
  logout: async () => {
    await get().clearAuth();
  },

  /* ========== FETCH USER BOOKS ========== */
  fetchBooks: async () => {
    const { token, handleTokenError } = get();
    if (!token) return; // 🔒 STOP API CALL

    set({ isLoading: true });
    try {
      const res = await fetch(`${API_URL}/books/user`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.status === 401) {
        await handleTokenError(); // 🔥 AUTO LOGOUT
        return;
      }

      const data = await res.json();
      set({ books: data });
    } catch (err) {
      console.log("Fetch books error", err);
    } finally {
      set({ isLoading: false });
    }
  },

  /* ========== ADD BOOK ========== */
  addBook: async (title, caption, rating, image) => {
    const { token, books, handleTokenError } = get();
    if (!token) return { success: false };

    set({ isLoading: true });
    try {
      const res = await fetch(`${API_URL}/books`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ title, caption, rating, image }),
      });

      if (res.status === 401) {
        await handleTokenError();
        return { success: false };
      }

      const data = await res.json();
      set({ books: [data, ...books] });
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    } finally {
      set({ isLoading: false });
    }
  },

  /* ========== DELETE BOOK ========== */
  deleteBook: async (bookId) => {
    const { token, books, handleTokenError } = get();
    if (!token) return;

    set({ isLoading: true });
    try {
      const res = await fetch(`${API_URL}/books/${bookId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.status === 401) {
        await handleTokenError();
        return;
      }

      set({ books: books.filter((b) => b._id !== bookId) });
    } catch (err) {
      console.log("Delete book error", err);
    } finally {
      set({ isLoading: false });
    }
  },
}));
