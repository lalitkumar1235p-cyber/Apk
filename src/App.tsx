/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Trophy, Gift, Sparkles, Layers, BookOpen, RotateCcw, HelpCircle,
  Sparkle, ShieldAlert, BadgeInfo, PlayCircle, Star
} from 'lucide-react';
import { PlayerProgress, LevelConfig } from './types';
import { LEVEL_CONFIGS } from './levelsConfig';
import LevelSelector from './components/LevelSelector';
import DailyReward from './components/DailyReward';
import Board from './components/Board';

const STORAGE_KEY = 'candy_match_player_progress_v2';

const DEFAULT_PROGRESS: PlayerProgress = {
  unlockedLevels: [1],
  highScores: {},
  stars: {},
  powerups: {
    hammer: 3,
    colorBomb: 2,
    extraMoves: 3,
    stripedBlast: 2,
  },
  lastClaimedDaily: null,
};

export default function App() {
  const [progress, setProgress] = useState<PlayerProgress>(DEFAULT_PROGRESS);
  const [activeLevelId, setActiveLevelId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<'quest' | 'spinner' | 'guide'>('quest');

  // Load progress from localStorage on initialization
  useEffect(() => {
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        // Safety validation fallback
        if (parsed && Array.isArray(parsed.unlockedLevels) && parsed.powerups) {
          setProgress(parsed);
          return;
        }
      }
    } catch (e) {
      console.warn('Failed to load local storage progress:', e);
    }
    setProgress(DEFAULT_PROGRESS);
  }, []);

  // Save progress changes
  const saveProgress = (next: PlayerProgress) => {
    setProgress(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (e) {
      console.error('Failed to commit progress to local storage:', e);
    }
  };

  // Select a level to play
  const handleSelectLevel = (levelId: number) => {
    setActiveLevelId(levelId);
  };

  // Powerup updates
  const handleDeductPowerup = (powerupType: 'hammer' | 'colorBomb' | 'extraMoves' | 'stripedBlast') => {
    const next = { ...progress };
    if (next.powerups[powerupType] > 0) {
      next.powerups[powerupType]--;
      saveProgress(next);
    }
  };

  const handleAddPowerup = (powerupType: 'hammer' | 'colorBomb' | 'extraMoves' | 'stripedBlast', count: number) => {
    const next = { ...progress };
    next.powerups[powerupType] = (next.powerups[powerupType] || 0) + count;
    saveProgress(next);
  };

  // Claim Daily Spun-wheel Reward
  const handleClaimDaily = (rewardType: any, count: number) => {
    const next = { ...progress };
    // If jackpot, award is handled by custom callback, but safely handle singulars
    if (rewardType in next.powerups) {
      next.powerups[rewardType as keyof typeof next.powerups] += count;
    }
    next.lastClaimedDaily = new Date().toISOString();
    saveProgress(next);
  };

  // Cheat code: Reset Cooldown
  const handleResetCooldown = () => {
    const next = { ...progress, lastClaimedDaily: null };
    saveProgress(next);
  };

  // Cheat code: Unlock all 5 levels
  const handleCheatUnlockAll = () => {
    const next = {
      ...progress,
      unlockedLevels: [1, 2, 3, 4, 5],
    };
    saveProgress(next);
  };

  // Reset progress entirely back to demo default
  const handleFullReset = () => {
    if (window.confirm('Clear all unlocked levels and reset back to original state?')) {
      saveProgress(DEFAULT_PROGRESS);
      setActiveLevelId(null);
      setActiveTab('quest');
    }
  };

  // Level Win/Victory callback
  const handleLevelComplete = (levelId: number, score: number, stars: number) => {
    const next = { ...progress };

    // Record high-scores
    const prevBest = next.highScores[levelId] || 0;
    if (score > prevBest) {
      next.highScores[levelId] = score;
    }

    const prevStars = next.stars[levelId] || 0;
    if (stars > prevStars) {
      next.stars[levelId] = stars;
    }

    // Unlock subsequent level if exists
    const nextLevelId = levelId + 1;
    const hasNext = LEVEL_CONFIGS.some(lvl => lvl.id === nextLevelId);
    if (hasNext && !next.unlockedLevels.includes(nextLevelId)) {
      next.unlockedLevels.push(nextLevelId);
    }

    saveProgress(next);
  };

  // Sum total stars earned by player
  const totalStars = Object.values(progress.stars).reduce((sum, val) => (sum as number) + (val as number), 0);

  // Active level config
  const activeLevelConfig = LEVEL_CONFIGS.find(lvl => lvl.id === activeLevelId);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-pink-500/30 selection:text-pink-200">
      
      {/* Decorative Background Mesh elements */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute top-[10%] left-[5%] w-[35rem] h-[35rem] rounded-full bg-pink-900/10 blur-[130px] animate-pulse" />
        <div className="absolute bottom-[20%] right-[5%] w-[45rem] h-[45rem] rounded-full bg-purple-900/10 blur-[150px]" />
      </div>

      {/* Main Header */}
      <header className="relative z-10 border-b border-white/5 bg-slate-900/40 backdrop-blur-md sticky top-0" id="main-navigation-header">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          
          {/* Logo Brand */}
          <div 
            onClick={() => setActiveLevelId(null)} 
            className="flex items-center gap-2.5 cursor-pointer select-none group"
            id="brand-logo"
          >
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-pink-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-pink-500/20 group-hover:scale-105 duration-300">
              <span className="text-xl">🍭</span>
            </div>
            <div>
              <h1 className="text-lg font-black tracking-tight text-white flex items-center gap-1">
                Candy Match Game
                <Sparkle className="w-4 h-4 text-pink-400 animate-spin" style={{ animationDuration: '6s' }} />
              </h1>
              <p className="text-[10px] text-slate-400 font-medium">Bouncing Match-3 Confectionery Universe</p>
            </div>
          </div>

          {/* Stats Bar and Reset toggle */}
          <div className="flex items-center gap-4 text-xs font-mono">
            
            <div className="flex items-center gap-1 bg-slate-900/80 px-3 py-1.5 rounded-full border border-white/5">
              <Trophy className="w-3.5 h-3.5 text-yellow-400" />
              <span>STARS: <b className="text-yellow-400 font-bold">{totalStars}</b></span>
            </div>

            <button
              onClick={handleFullReset}
              className="text-[10px] text-slate-500 hover:text-red-400 flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-red-500/5 hover:border hover:border-red-500/10 transition duration-200 cursor-pointer"
              title="Clear progress and start from scratch"
            >
              <RotateCcw className="w-3 h-3" />
              RESET
            </button>
          </div>

        </div>
      </header>

      {/* Primary viewport */}
      <main className="flex-1 relative z-10 max-w-7xl w-full mx-auto px-4 py-8 flex flex-col justify-stretch" id="applet-main-section">
        
        <AnimatePresence mode="wait">
          {activeLevelId !== null && activeLevelConfig ? (
            
            // IMMERSIVE ACTIVE BOARD PANEL
            <motion.div
              key="active-board"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ ease: 'easeOut', duration: 0.3 }}
              className="w-full h-full"
            >
              <Board
                level={activeLevelConfig}
                progress={progress}
                onGoBack={() => setActiveLevelId(null)}
                onLevelComplete={handleLevelComplete}
                onDeductPowerup={handleDeductPowerup}
                onAddPowerup={handleAddPowerup}
              />
            </motion.div>

          ) : (
            
            // DASHBOARD COMPONENT WITH DESKTOP MULTI-COLUMN & TABS SELECTION
            <motion.div
              key="dashboard"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col gap-6"
            >
              {/* Dashboard Navigation Tabs */}
              <div className="flex bg-slate-900/60 p-1.5 rounded-2xl max-w-md border border-white/5 mx-auto w-full mb-2">
                <button
                  onClick={() => setActiveTab('quest')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition duration-200 cursor-pointer ${
                    activeTab === 'quest'
                      ? 'bg-gradient-to-r from-pink-500 to-purple-600 text-white shadow-md shadow-pink-500/15'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Layers className="w-4 h-4" />
                  Quest Map
                </button>
                <button
                  onClick={() => setActiveTab('spinner')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition duration-200 cursor-pointer ${
                    activeTab === 'spinner'
                      ? 'bg-gradient-to-r from-pink-500 to-purple-600 text-white shadow-md shadow-pink-500/15'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Gift className="w-4 h-4" />
                  Daily Rewards
                </button>
                <button
                  onClick={() => setActiveTab('guide')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition duration-200 cursor-pointer ${
                    activeTab === 'guide'
                      ? 'bg-gradient-to-r from-pink-500 to-purple-600 text-white shadow-md shadow-pink-500/15'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <BookOpen className="w-4 h-4" />
                  Rules
                </button>
              </div>

              {/* Tab Render Area */}
              <div className="min-h-[480px]">
                {activeTab === 'quest' && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25 }}
                  >
                    <LevelSelector
                      progress={progress}
                      onSelectLevel={handleSelectLevel}
                      onCheatUnlockAll={handleCheatUnlockAll}
                    />
                  </motion.div>
                )}

                {activeTab === 'spinner' && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25 }}
                    className="max-w-lg mx-auto"
                  >
                    <DailyReward
                      progress={progress}
                      onClaim={handleClaimDaily}
                      onResetCooldown={handleResetCooldown}
                    />
                  </motion.div>
                )}

                {activeTab === 'guide' && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25 }}
                    className="max-w-2xl mx-auto bg-slate-900/80 backdrop-blur-xl border border-white/5 rounded-3xl p-6 shadow-2xl"
                  >
                    <header className="border-b border-white/5 pb-4 mb-5">
                      <h2 className="text-xl font-bold text-white flex items-center gap-2">
                        <BookOpen className="w-5 h-5 text-pink-400" />
                        Candy Match Rulebook
                      </h2>
                      <p className="text-xs text-slate-400">Master the puzzle tactics to achieve multi-combo blasts</p>
                    </header>

                    <div className="space-y-4 text-xs text-slate-300 leading-relaxed font-sans">
                      <div>
                        <h3 className="font-extrabold text-slate-100 flex items-center gap-1 mb-1.5">
                          <span className="text-lg">🎮</span> Core Interaction
                        </h3>
                        <p>
                          Touch/click the candies, then drag them or click an adjacent slot to perform a swap. A swap is valid ONLY if it results in a line match of 3 or more of the same colored confections. If invalid, the elements revert automatically!
                        </p>
                      </div>

                      <div className="border-t border-white/5 pt-3.5">
                        <h3 className="font-extrabold text-slate-100 flex items-center gap-1 mb-1.5">
                          <span className="text-lg">⚡</span> Unlocking Special Candies
                        </h3>
                        <ul className="list-disc list-inside space-y-1 pl-1">
                          <li>
                            <b className="text-yellow-400 font-mono">Striped Candies</b>: Form a match of exactly 4. Matching striped candie triggers a line-clear beam zapping a full row or column.
                          </li>
                          <li>
                            <b className="text-pink-400 font-mono">Wrapped Candies</b>: Form intersecting T or L shapes of the same color. Eliminating a wrapped candy generates a powerful double 3x3 surrounding blast.
                          </li>
                          <li>
                            <b className="text-purple-400 font-mono">Rainbow Color Bomb (💣)</b>: Form a direct line match of 5 or more. Swap the Color Bomb with any adjacent candy color, and it instantly obliterates ALL candies of that color from the board! Swapping two Color Bombs together clears the whole board!
                          </li>
                        </ul>
                      </div>

                      <div className="border-t border-white/5 pt-3.5">
                        <h3 className="font-extrabold text-slate-100 flex items-center gap-1 mb-1.5">
                          <span className="text-lg">🔨</span> Premium Powerups
                        </h3>
                        <p>
                          Armed items from daily rewards can be triggered mid-game without using one of your active level moves:
                        </p>
                        <ul className="list-disc list-inside space-y-1 pl-1 mt-1 font-mono">
                          <li>
                            <b className="text-pink-400">Lollipop Hammer</b>: Destroys any chosen single block / clears any blocker instantly.
                          </li>
                          <li>
                            <b className="text-indigo-400">Color Bomb Pack</b>: Deploys a sparkling Color Bomb directly onto a random candy cell.
                          </li>
                          <li>
                            <b className="text-emerald-400">Extra Moves</b>: Adds +5 moves directly to the count when running low.
                          </li>
                          <li>
                            <b className="text-amber-400">Striped Blast</b>: Zaps horizontal or vertical beams from the target cell.
                          </li>
                        </ul>
                      </div>
                    </div>
                  </motion.div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

      </main>

      {/* Decorative footer */}
      <footer className="relative z-10 border-t border-white/5 bg-slate-950 py-6 mt-12 text-center text-[11px] text-slate-500 font-mono">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row justify-between items-center gap-2">
          <p>🍭 Candy Match Game Ⓒ 2026. All confections fully simulated.</p>
          <div className="flex items-center gap-3">
            <span>Powered by <b className="text-pink-450 hover:text-pink-400 transition">motion/react</b> & Canvas Physics</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
