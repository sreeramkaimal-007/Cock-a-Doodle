import React, { useState, useEffect } from 'react';
import { CalendarCheck, ChevronDown, ChevronUp, Clock, Check, Gift } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { DailyChallengesSave } from '../game/types';
import {
  getDailyChallengesWithStatus,
  getTimeUntilDailyReset,
} from '../game/dailyChallenges';
import { PixelQuestIcon, PixelCoins } from './PixelIcons';

export interface DailyQuestPanelProps {
  dailyChallenges?: DailyChallengesSave;
  onClaimChallenge: (challengeId: string, rewardCoins: number) => void;
  onClaimAllBonus: () => void;
  defaultExpanded?: boolean;
  embedded?: boolean;
}

export const DailyQuestPanel: React.FC<DailyQuestPanelProps> = ({
  dailyChallenges,
  onClaimChallenge,
  onClaimAllBonus,
  defaultExpanded = true,
  embedded = false,
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(defaultExpanded);
  const [now, setNow] = useState<Date>(() => new Date());
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000 * 30);
    return () => clearInterval(timer);
  }, []);

  const summary = getDailyChallengesWithStatus(dailyChallenges, now);
  const resetCountdown = getTimeUntilDailyReset(now);

  const renderChallengeRows = () => (
    <div className="space-y-2.5">
      {summary.challenges.map((challenge, idx) => {
        const pct = Math.min(100, Math.round((challenge.current / challenge.target) * 100));
        return (
          <motion.div
            key={challenge.id}
            initial={prefersReducedMotion ? false : { opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.24, delay: idx * 0.05, ease: [0.16, 1, 0.3, 1] }
            }
            className={`p-2.5 border-2 transition-colors flex items-center justify-between gap-2.5 will-change-transform ${
              challenge.claimed
                ? 'bg-slate-950/55 border-slate-800/80 opacity-75'
                : challenge.completed
                ? 'bg-emerald-950/35 border-emerald-500/80'
                : 'bg-slate-950/85 border-slate-800'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div
                className={`w-8 h-8 border flex items-center justify-center shrink-0 ${
                  challenge.completed
                    ? 'bg-emerald-950/80 border-emerald-400/70'
                    : 'bg-slate-900 border-slate-700'
                }`}
              >
                <PixelQuestIcon name={challenge.icon} className="w-4 h-4" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-pixel-arcade text-[9px] sm:text-[9.5px] text-slate-100 font-bold truncate">
                    {challenge.title}
                  </span>
                  <span className="font-pixel-arcade text-[8px] text-slate-400 tabular-nums shrink-0">
                    {challenge.current}/{challenge.target}
                  </span>
                </div>
                <p className="font-body text-[10.5px] text-slate-400 truncate mt-0.5">
                  {challenge.description}
                </p>
                <div className="w-full h-1.5 bg-slate-900 border border-slate-800 mt-1.5 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      challenge.completed ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="shrink-0 flex flex-col items-end justify-center">
              {challenge.claimed ? (
                <span className="flex items-center gap-1 font-pixel-arcade text-[8px] text-emerald-400 font-bold whitespace-nowrap">
                  <Check className="w-3 h-3 stroke-[3]" />
                  <span>CLAIMED</span>
                </span>
              ) : challenge.completed ? (
                <button
                  type="button"
                  onClick={() => onClaimChallenge(challenge.id, challenge.rewardCoins)}
                  className="min-h-[34px] px-2.5 py-1.5 bg-gradient-to-b from-yellow-300 via-amber-400 to-amber-500 hover:from-yellow-200 hover:via-amber-300 hover:to-amber-400 text-slate-950 font-pixel-arcade text-[8.5px] font-bold border-2 border-amber-700 shadow-[0_2px_0_#78350f] active:translate-y-0.5 active:shadow-none cursor-pointer flex items-center gap-1 whitespace-nowrap"
                >
                  <PixelCoins className="w-3 h-3 shrink-0" />
                  <span>CLAIM +{challenge.rewardCoins}</span>
                </button>
              ) : (
                <div className="flex items-center gap-1 font-pixel-arcade text-[8.5px] text-amber-300 font-bold tabular-nums whitespace-nowrap">
                  <PixelCoins className="w-3 h-3 shrink-0" />
                  <span>+{challenge.rewardCoins}</span>
                </div>
              )}
            </div>
          </motion.div>
        );
      })}

      {/* All-Clear Daily Bonus Row */}
      <div
        className={`p-2.5 border-2 flex items-center justify-between gap-2.5 ${
          summary.bonusClaimed
            ? 'bg-slate-950/50 border-slate-800/80 opacity-80'
            : summary.canClaimAllBonus
            ? 'bg-amber-950/45 border-yellow-400'
            : 'bg-slate-950/70 border-slate-800/90'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 bg-amber-500/15 border border-amber-400/70 flex items-center justify-center shrink-0">
            <Gift className="w-4 h-4 text-yellow-300" />
          </div>
          <div className="min-w-0">
            <div className="font-pixel-arcade text-[8.5px] sm:text-[9px] text-yellow-300 font-bold truncate">
              DAILY BONUS CHEST
            </div>
            <p className="font-body text-[10px] text-slate-400 truncate">
              Finish all 3 daily challenges ({summary.completedCount}/3)
            </p>
          </div>
        </div>

        <div className="shrink-0">
          {summary.bonusClaimed ? (
            <span className="flex items-center gap-1 font-pixel-arcade text-[8px] text-emerald-400 font-bold whitespace-nowrap">
              <Check className="w-3 h-3 stroke-[3]" />
              <span>CLAIMED</span>
            </span>
          ) : summary.canClaimAllBonus ? (
            <button
              type="button"
              onClick={onClaimAllBonus}
              className="min-h-[34px] px-2.5 py-1.5 bg-gradient-to-b from-yellow-300 via-amber-400 to-amber-500 hover:from-yellow-200 hover:via-amber-300 hover:to-amber-400 text-slate-950 font-pixel-arcade text-[8.5px] font-bold border-2 border-amber-700 shadow-[0_2px_0_#78350f] active:translate-y-0.5 active:shadow-none cursor-pointer flex items-center gap-1 whitespace-nowrap"
            >
              <PixelCoins className="w-3 h-3 shrink-0" />
              <span>CLAIM +{summary.allBonusCoins}</span>
            </button>
          ) : (
            <div className="flex items-center gap-1 font-pixel-arcade text-[8.5px] text-yellow-300/90 font-bold tabular-nums whitespace-nowrap">
              <PixelCoins className="w-3 h-3 shrink-0" />
              <span>+{summary.allBonusCoins}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (embedded) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between text-[10px] font-body text-slate-300 px-0.5">
          <span className="font-pixel-arcade text-[9px] text-amber-300">
            TODAY&apos;S CHALLENGES · {summary.completedCount}/3 COMPLETE
          </span>
          <span className="flex items-center gap-1 text-slate-400 tabular-nums">
            <Clock className="w-3 h-3 text-amber-400 shrink-0" />
            <span>Resets in {resetCountdown}</span>
          </span>
        </div>
        {renderChallengeRows()}
      </div>
    );
  }

  return (
    <section
      aria-label="Daily Quest"
      className="w-full bg-slate-900/95 border-2 border-amber-400/80 shadow-[0_3px_0_#020617] text-left"
    >
      {/* Header Toggle */}
      <button
        type="button"
        onClick={() => setIsExpanded(prev => !prev)}
        aria-expanded={isExpanded}
        className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-800/80 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300 focus-visible:-outline-offset-2"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <CalendarCheck className="w-4 h-4 text-amber-400 stroke-[2.2] shrink-0" />
          <div className="min-w-0 text-left">
            <div className="font-pixel-arcade text-[9.5px] sm:text-[10.5px] text-yellow-300 font-bold truncate">
              DAILY QUEST
            </div>
            <div className="font-body text-[10px] text-slate-400 flex items-center gap-1.5 tabular-nums">
              <span>{summary.completedCount}/3 done</span>
              <span aria-hidden="true">·</span>
              <span>Resets in {resetCountdown}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {summary.unclaimedCount > 0 ? (
            <span className="font-pixel-arcade text-[8.5px] text-emerald-300 font-bold whitespace-nowrap tabular-nums">
              {summary.unclaimedCount} READY
            </span>
          ) : (
            <span className="font-pixel-arcade text-[8.5px] text-amber-300/90 font-bold whitespace-nowrap tabular-nums">
              +COINS
            </span>
          )}
          {isExpanded ? (
            <ChevronUp className="w-4 h-4 text-amber-300 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-amber-300 shrink-0" />
          )}
        </div>
      </button>

      {isExpanded && (
        <div className="px-3.5 pb-3.5 pt-2.5 border-t border-slate-800">
          {renderChallengeRows()}
        </div>
      )}
    </section>
  );
};
