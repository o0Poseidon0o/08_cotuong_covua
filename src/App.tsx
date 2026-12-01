import React from 'react';
import { useAppStore } from './store/appStore';
import { ChessScene } from './scene/ChessScene';
import { WizardChessScene } from './chessScene/WizardChessScene';
import { TopBar } from './components/TopBar';
import { SidePanel } from './components/SidePanel';
import { SetupModal } from './components/SetupModal';
import { BattleOverlay } from './components/BattleOverlay';
import { ModelUpgradeModal } from './components/ModelUpgradeModal';
import { PromotionModal } from './components/PromotionModal';

export const App: React.FC = () => {
  const activeGame = useAppStore((s) => s.activeGame);

  return (
    <main className="relative h-screen w-screen overflow-hidden">
      {/* Fullscreen 3D Battlefield: Switch instantaneously between Xiangqi & Harry Potter Wizard's Chess */}
      {activeGame === 'chess' ? <WizardChessScene /> : <ChessScene />}

      {/* Unified Floating HUD */}
      <TopBar />
      <SidePanel />
      <BattleOverlay />
      <SetupModal />
      <ModelUpgradeModal />
      {activeGame === 'chess' && <PromotionModal />}
    </main>
  );
};

export default App;
