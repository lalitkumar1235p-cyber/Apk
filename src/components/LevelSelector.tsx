/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion } from 'motion/react';
import { Star, Lock, Play, Trophy, Check, ArrowRight, Skull, ShieldAlert, Sparkles, Layers } from 'lucide-react';
import { LevelConfig, PlayerProgress } from '../types';
import { LEVEL_CONFIGS } from '../levelsConfig';

interface LevelSelectorProps {
  progress: PlayerProgress;
  onSelectLevel: (levelId: number) => void;
  onCheatUnlockAll: () => void;
}

export default function LevelSelector({ progress, onSelectLevel, onCheatUnlockAll }: LevelSelectorProps) {
  return (
    <div className="bg-slate-900/80 backdrop-blur-xl border border-purple-500/20 rounded-3xl p-6 shadow-2xl relative" id="level-selector-panel">
      {/* Dynamic Glow effects */}
      <div className="absolute top-1/4 right-1/4 w-36 h-36 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

      <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-white/5 pb-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-pink-400 via-purple-300 to-indigo-400 flex items-center gap-2">
            <Layers className="w-5 h-5 text-indigo-400" id="level-list-icon" />
            Confectionery Quests
          </h2>
          <p className="text-xs text-slate-400">Unlock delicious puzzles and earn star ratings</p>
        </div>

        {/* Cheat Code Unlock of All levels */}
        <button
          onClick={onCheatUnlockAll}
          className="text-[10px] bg-white/5 hover:bg-indigo-500/20 border border-white/10 hover:border-indigo-500/40 text-slate-300 hover:text-indigo-100 flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-all duration-300 ease-out font-mono tracking-wider active:scale-95"
          id="btn-cheat-levels"
          title="Instantly unlock all 5 challenging levels"
        >
          <Sparkles className="w-3 h-3 text-indigo-400 animate-spin" />
          CHEAT: UNLOCK ALL LEVELS
        </button>
      </header>

      {/* Grid of level cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" id="level-cards-grid">
        {LEVEL_CONFIGS.map((level, idx) => {
          const isUnlocked = progress.unlockedLevels.includes(level.id);
          const highScore = progress.highScores[level.id] || 0;
          const starsCount = progress.stars[level.id] || 0;

          // Color tags depending on level goal type
          let goalBadgeStyle = '';
          let goalName = '';

          switch (level.goalType) {
            case 'score':
              goalBadgeStyle = 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20';
              goalName = 'Target Score';
              break;
            case 'jelly':
              goalBadgeStyle = 'bg-pink-500/10 text-pink-400 border border-pink-500/20';
              goalName = 'Clear Jelly';
              break;
            case 'blockers':
              goalBadgeStyle = 'bg-orange-500/10 text-orange-400 border border-orange-500/20';
              goalName = 'Smash Chocolates';
              break;
            case 'ingredients':
              goalBadgeStyle = 'bg-purple-500/10 text-purple-400 border border-purple-500/20';
              goalName = 'Gather Color Candies';
              break;
          }

          return (
            <motion.div
              key={level.id}
              whileHover={isUnlocked ? { scale: 1.02 } : {}}
              className={`rounded-2xl p-5 border relative overflow-hidden flex flex-col justify-between transition-all duration-300 ${
                isUnlocked
                  ? 'bg-slate-950/40 border-white/5 hover:border-indigo-500/40 shadow-lg'
                  : 'bg-slate-950/60 border-white/5 opacity-50 cursor-not-allowed select-none'
              }`}
            >
              {/* Star Rating Panel on Top Right */}
              {isUnlocked && (
                <div className="absolute top-4 right-4 flex items-center gap-0.5 bg-slate-900/90 px-2 py-1 rounded-full border border-white/5 shadow-inner">
                  {[1, 2, 3].map(sNum => (
                    <Star
                      key={sNum}
                      className={`w-3 h-3 ${
                        sNum <= starsCount
                          ? 'fill-yellow-400 text-yellow-400 animate-pulse'
                          : 'text-slate-600'
                      }`}
                    />
                  ))}
                </div>
              )}

              {/* Card Body */}
              <div>
                <header className="flex items-center gap-2 mb-2">
                  <span className="text-2xl font-black text-slate-800 tracking-tighter" style={{ WebkitTextStroke: '1px rgba(255,255,255,0.06)' }}>
                    {String(level.id).padStart(2, '0')}
                  </span>
                  <div>
                    <h3 className="font-bold text-sm text-slate-100 flex items-center gap-1.5">
                      {level.name}
                      {highScore > 0 && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                    </h3>
                    <p className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-semibold font-mono tracking-wider ${goalBadgeStyle} mt-1`}>
                      {goalName.toUpperCase()}
                    </p>
                  </div>
                </header>

                <p className="text-[11px] text-slate-400 mt-2.5 leading-relaxed line-clamp-2 min-h-[32px]">
                  {level.description}
                </p>

                {/* Level parameters */}
                <div className="flex items-center gap-4 text-[10px] text-slate-500 font-mono mt-4 border-t border-white/5 pt-3">
                  <div>
                    Moves: <span className="text-slate-300 font-bold">{level.moves}</span>
                  </div>
                  <div>
                    Target: <span className="text-slate-300 font-bold">{level.targetScore}</span>
                  </div>
                  {highScore > 0 && (
                    <div>
                      Best: <span className="text-indigo-400 font-bold">{highScore}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Access Button */}
              <div className="mt-5">
                {isUnlocked ? (
                  <button
                    onClick={() => onSelectLevel(level.id)}
                    className="w-full py-2.5 px-4 bg-slate-850 hover:bg-indigo-600 active:bg-indigo-700 text-slate-300 hover:text-white rounded-xl text-xs font-bold transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer shadow-md"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    PLAY LEVEL
                    <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-all ml-1" />
                  </button>
                ) : (
                  <div className="w-full py-2.5 px-4 bg-slate-900 border border-dashed border-white/5 rounded-xl text-xs font-semibold text-slate-500 flex items-center justify-center gap-2 select-none">
                    <Lock className="w-3 h-3" />
                    LEVEL LOCKED
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
