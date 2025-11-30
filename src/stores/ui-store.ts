"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface UIState {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  
  // Modal states
  shareModalOpen: boolean;
  setShareModalOpen: (open: boolean) => void;
  
  // Menu states
  openMenuId: string | null;
  setOpenMenuId: (id: string | null) => void;
  
  // Editing states
  editingId: string | null;
  setEditingId: (id: string | null) => void;
  
  // Search
  searchQuery: string;
  setSearchQuery: (query: string) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sidebarOpen: false,
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
      
      shareModalOpen: false,
      setShareModalOpen: (open) => set({ shareModalOpen: open }),
      
      openMenuId: null,
      setOpenMenuId: (id) => set({ openMenuId: id }),
      
      editingId: null,
      setEditingId: (id) => set({ editingId: id }),
      
      searchQuery: "",
      setSearchQuery: (query) => set({ searchQuery: query }),
    }),
    {
      name: "akili-ui-storage",
      partialize: (state) => ({ sidebarOpen: state.sidebarOpen }), // Only persist sidebar state
    }
  )
);

