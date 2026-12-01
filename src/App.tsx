import React from 'react';
import { ChessScene } from './scene/ChessScene';
import { TopBar } from './components/TopBar';
import { SidePanel } from './components/SidePanel';
import { SetupModal } from './components/SetupModal';
import { BattleOverlay } from './components/BattleOverlay';
import { ModelUpgradeModal } from './components/ModelUpgradeModal';

export const App: React.FC = () => {
  return (
    <main className="relative h-screen w-screen overflow-hidden">
      {/* Fullscreen 3D Battlefield */}
      <ChessScene />

      {/* Layered Floating HUD */}
      <TopBar />
      <SidePanel />
      <BattleOverlay />
      <SetupModal />
      <ModelUpgradeModal />
    </main>
  );
};

export default App;
