/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Gift, Zap, HelpCircle, AlertCircle, RefreshCw, Sparkles, Smile } from 'lucide-react';
import { PlayerProgress } from '../types';

interface DailyRewardProps {
  progress: PlayerProgress;
  onClaim: (rewardType: string, count: number) => void;
  onResetCooldown: () => void;
}

const SECTIONS = [
  { name: 'Color Bomb', color: 'bg-indigo-600', text: 'text-white', icon: '💣', type: 'colorBomb', count: 1 },
  { name: 'Lollipop Hammer', color: 'bg-pink-500', text: 'text-white', icon: '🔨', type: 'hammer', count: 1 },
  { name: '+5 Extra Moves', color: 'bg-emerald-500', text: 'text-white', icon: '➕', type: 'extraMoves', count: 2 },
  { name: 'Striped Blast', color: 'bg-amber-500', text: 'text-white', icon: '⚡', type: 'stripedBlast', count: 1 },
  { name: 'Lollipop Hammer', color: 'bg-pink-500', text: 'text-white', icon: '🔨', type: 'hammer', count: 1 },
  { name: 'Double Bomb', color: 'bg-indigo-700', text: 'text-white', icon: '💣💣', type: 'colorBomb', count: 2 },
  { name: '+5 Extra Moves', color: 'bg-emerald-500', text: 'text-white', icon: '➕', type: 'extraMoves', count: 1 },
  { name: 'CANDY JACKPOT!', color: 'bg-gradient-to-r from-purple-500 via-pink-500 to-red-500', text: 'text-yellow-200 font-black animate-pulse', type: 'jackpot', count: 1, icon: '🌟' }
];

export default function DailyReward({ progress, onClaim, onResetCooldown }: DailyRewardProps) {
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [canClaim, setCanClaim] = useState(true);
  const [timeRemaining, setTimeRemaining] = useState<string>('');
  const [winner, setWinner] = useState<typeof SECTIONS[0] | null>(null);

  // Check claim cooldown status
  useEffect(() => {
    if (!progress.lastClaimedDaily) {
      setCanClaim(true);
      return;
    }

    const lastClaim = new Date(progress.lastClaimedDaily).getTime();
    const now = new Date().getTime();
    const coalesce24h = 24 * 60 * 60 * 1000; // 24 hours in MS

    if (now - lastClaim >= coalesce24h) {
      setCanClaim(true);
    } else {
      setCanClaim(false);

      // Timer update
      const updateTimer = () => {
        const timeNow = new Date().getTime();
        const diff = coalesce24h - (timeNow - lastClaim);
        if (diff <= 0) {
          setCanClaim(true);
          setTimeRemaining('');
        } else {
          const hours = Math.floor(diff / (1000 * 60 * 60));
          const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
          const seconds = Math.floor((diff % (1000 * 60)) / 1000);
          setTimeRemaining(`${hours}h ${minutes}m ${seconds}s`);
        }
      };

      updateTimer();
      const interval = setInterval(updateTimer, 1000);
      return () => clearInterval(interval);
    }
  }, [progress.lastClaimedDaily]);

  const handleSpin = () => {
    if (spinning || !canClaim) return;

    setSpinning(true);
    setWinner(null);

    // Pick random section index
    const winningIndex = Math.floor(Math.random() * SECTIONS.length);
    const chosen = SECTIONS[winningIndex];

    // Calculate rotation: Spin 5-8 full rounds, then land on segment
    const segmentDegrees = 360 / SECTIONS.length;
    // Align index correctly with 12 o'clock pointer (90deg offset)
    const targetDegrees = 360 - (winningIndex * segmentDegrees) + 360 * 6; 
    
    setRotation(targetDegrees);

    setTimeout(() => {
      setSpinning(false);
      setWinner(chosen);

      // Award prizes depending on selection
      if (chosen.type === 'jackpot') {
        onClaim('hammer', 2);
        onClaim('colorBomb', 2);
        onClaim('extraMoves', 2);
        onClaim('stripedBlast', 2);
      } else {
        onClaim(chosen.type, chosen.count);
      }
    }, 4500); // Animation duration
  };

  return (
    <div className="bg-slate-900/80 backdrop-blur-xl border border-pink-500/20 rounded-3xl p-6 shadow-2xl overflow-hidden relative" id="daily-reward-panel">
      {/* Visual background lights */}
      <div className="absolute -top-24 -left-24 w-48 h-48 bg-pink-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

      <header className="flex items-center justify-between border-b border-white/5 pb-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-pink-400 via-purple-300 to-indigo-400 flex items-center gap-2">
            <Gift className="w-5 h-5 text-pink-400 animate-bounce" id="daily-gift-icon" />
            Lolly Spun-wheel
          </h2>
          <p className="text-xs text-slate-400">Claim your free power-ups every 24 hours</p>
        </div>

        {/* Instants Time Warp Option */}
        <button
          onClick={onResetCooldown}
          className="text-[10px] bg-white/5 hover:bg-pink-500/20 border border-white/10 hover:border-pink-500/40 text-slate-300 hover:text-pink-100 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full transition-all duration-300 ease-out font-mono tracking-wider active:scale-95"
          title="Bypass countdown for infinite testing"
          id="btn-time-warp"
        >
          <RefreshCw className="w-3 h-3 text-pink-400" />
          TEST TIME WARP
        </button>
      </header>

      {/* Main Wheel Container */}
      <div className="flex flex-col items-center justify-center relative">
        {/* Pointer */}
        <div className="absolute -top-3 z-20 flex flex-col items-center">
          <div className="w-4 h-5 bg-yellow-400 rounded-t-full clip-triangle shadow-lg transform rotate-180 animate-pulse border-x-2 border-white" />
          <div className="w-2 h-2 bg-slate-900 rounded-full border border-white -mt-1" />
        </div>

        {/* Wheel Graphic */}
        <div className="w-72 h-72 rounded-full border-[8px] border-slate-800 shadow-[0_0_20px_rgba(244,63,94,0.15)] overflow-hidden relative flex items-center justify-center bg-slate-950">
          <motion.div
            style={{ rotate: rotation }}
            animate={spinning ? { rotate: rotation } : {}}
            transition={spinning ? { duration: 4.5, ease: [0.15, 0.85, 0.35, 1] } : { duration: 0 }}
            className="w-full h-full rounded-full relative bg-slate-900 shadow-inner"
            id="wheel-spinning-disk"
          >
            {/* Draw 8 segments */}
            {SECTIONS.map((sec, index) => {
              const rotationDeg = index * 45;
              return (
                <div
                  key={index}
                  className="absolute top-0 left-0 w-full h-full origin-center flex items-start justify-center pt-4 select-none"
                  style={{
                    transform: `rotate(${rotationDeg}deg)`,
                    clipPath: 'polygon(50% 50%, 30.6% 0%, 69.4% 0%)'
                  }}
                >
                  {/* Background segment color */}
                  <div className={`absolute inset-0 ${sec.color} opacity-40 border-r border-slate-950/20`} />
                  
                  {/* Content on segment */}
                  <div className="flex flex-col items-center justify-center z-10 select-none mt-2 rotate-180" style={{ transform: 'rotate(180deg)' }}>
                    <span className="text-2xl mt-1 drop-shadow-md select-none">{sec.icon}</span>
                    <span className="text-[9px] font-bold text-center w-14 leading-tight truncate px-1 mt-1 font-sans text-slate-100 select-none">
                      {sec.name}
                    </span>
                  </div>
                </div>
              );
            })}

            {/* Inner Wheel Cap */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 bg-slate-900 rounded-full border-4 border-slate-800 shadow-xl flex items-center justify-center z-10">
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-pink-400 to-indigo-500 animate-pulse" />
            </div>
          </motion.div>
        </div>

        {/* Action Controls */}
        <div className="mt-6 w-full text-center">
          {canClaim ? (
            <button
              onClick={handleSpin}
              disabled={spinning}
              className={`w-full py-3.5 px-6 rounded-2xl font-bold tracking-wide text-sm font-sans flex items-center justify-center gap-2 shadow-lg transition-all duration-300 ${
                spinning
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  : 'bg-gradient-to-r from-pink-500 via-purple-600 to-indigo-600 hover:from-pink-600 hover:to-indigo-750 text-white transform hover:-translate-y-0.5 active:translate-y-0 shadow-pink-500/20 hover:shadow-pink-500/40 cursor-pointer'
              }`}
              id="btn-spin-wheel"
            >
              {spinning ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-slate-500" />
                  SPINNING CONFECTIONS...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-yellow-300 animate-pulse" />
                  SPIN FOR A FREE POWER-UP!
                </>
              )}
            </button>
          ) : (
            <div className="bg-slate-950/50 border border-white/5 py-4 px-4 rounded-2xl flex flex-col items-center justify-center">
              <span className="flex items-center gap-2 text-xs text-amber-400 font-medium mb-1 font-mono">
                <AlertCircle className="w-4 h-4 text-amber-400" />
                NEXT SPIN READY IN
              </span>
              <span className="text-xl font-bold text-slate-200 font-mono tracking-widest">{timeRemaining}</span>
              <p className="text-[10px] text-slate-500 mt-1 max-w-xs text-center leading-normal">
                Enjoyed playing? Use the <span className="text-pink-400 font-semibold">TEST TIME WARP</span> button above to bypass the daily cooldown and claim again!
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Reward Popup Banner */}
      <AnimatePresence>
        {winner && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="absolute inset-0 bg-slate-950/95 flex flex-col items-center justify-center p-6 text-center z-30"
          >
            <div className="relative">
              {/* Confetti Rings */}
              <div className="absolute -inset-10 bg-gradient-to-tr from-pink-500 to-purple-500 rounded-full opacity-20 blur-xl animate-spin pointer-events-none" />
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-pink-500 to-indigo-600 flex items-center justify-center text-4xl shadow-2xl border-2 border-white/20">
                {winner.icon}
              </div>
            </div>

            <motion.h3
              initial={{ y: 20 }}
              animate={{ y: 0 }}
              className="text-xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 to-amber-500 mt-6"
            >
              CONGRATULATIONS!
            </motion.h3>
            
            <p className="text-slate-300 text-sm mt-3 max-w-xs">
              You won <span className="text-white font-bold text-base px-1.5 py-0.5 bg-white/5 border border-white/10 rounded-md">
                {winner.type === 'jackpot' ? '🌟 JACKPOT PACK (+2 of All Items)' : `${winner.name} (x${winner.count})`}
              </span>
            </p>

            <button
              onClick={() => setWinner(null)}
              className="mt-6 font-sans text-xs bg-white text-slate-950 font-bold px-6 py-2.5 rounded-full shadow-lg hover:bg-slate-100 transition active:scale-95 flex items-center gap-1 cursor-pointer"
            >
              <Smile className="w-4 h-4" />
              Sweet! Unbox Prize
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
