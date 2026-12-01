import { create } from 'zustand';

export type ActiveGame = 'xiangqi' | 'chess';

interface AppState {
  activeGame: ActiveGame;
  setActiveGame: (game: ActiveGame) => void;
}

export const useAppStore = create<AppState>((set) => ({
  activeGame: 'chess',
  setActiveGame: (activeGame) => set({ activeGame }),
}));
