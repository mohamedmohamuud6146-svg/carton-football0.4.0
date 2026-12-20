import { useEffect, useState } from 'react';
import { Award, Cloud, Medal, RefreshCw, Trophy, X } from 'lucide-react';
import {
  fetchTopLeaderboard,
  type CloudLeaderboardItem,
} from '../services/cloudSync';
import type { SaveData } from '../types/game';

interface LeaderboardModalProps {
  open: boolean;
  isAr: boolean;
  save: SaveData;
  currentUid?: string | null;
  onClose: () => void;
}

export function LeaderboardModal({
  open,
  isAr,
  save,
  currentUid = null,
  onClose,
}: LeaderboardModalProps) {
  const [rows, setRows] = useState<CloudLeaderboardItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errText, setErrText] = useState('');

  const refresh = async () => {
    if (!currentUid) {
      setRows([]);
      setErrText(
        isAr
          ? 'سجّل الدخول بحساب جوجل لعرض قائمة المتصدرين السحابية.'
          : 'Sign in with Google Cloud Save to view live global rankings.',
      );
      return;
    }
    setLoading(true);
    setErrText('');
    try {
      const data = await fetchTopLeaderboard(20);
      setRows(data);
    } catch {
      setErrText(
        isAr
          ? 'تعذر تحميل قائمة المتصدرين السحابية حالياً — حاول التحديث بعد لحظة.'
          : 'Unable to load global leaderboard right now — please try refreshing.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      void refresh();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, currentUid]);

  if (!open) return null;

  const localPoints = save.wins * 3 + save.draws;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-2xl max-h-[86dvh] flex flex-col rounded-2xl border border-white/15 bg-[#06102b] text-white shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-[#040a1f]">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-amber-300" />
            <div>
              <h2 className="text-base font-extrabold">
                {isAr ? 'لوحة المتصدرين العالمية' : 'Global Leaderboard'}
              </h2>
              <p className="text-[11px] text-slate-300">
                {isAr ? 'ترتيب الأندية السحابي المباشر' : 'Live Cloud Club Standings'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={loading}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-white/15 hover:bg-white/10 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{isAr ? 'تحديث' : 'Refresh'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={isAr ? 'إغلاق' : 'Close'}
              className="w-8 h-8 rounded-lg border border-white/15 hover:bg-white/10 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-5 py-3 border-b border-white/10 bg-cyan-500/10 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-bold text-cyan-200">
            <Award className="w-4 h-4 text-amber-300" />
            <span>{isAr ? 'إحصائيات ناديك الحالية:' : 'Your Club Record:'}</span>
          </div>
          <div className="flex items-center gap-3 tabular-nums font-bold">
            <span className="text-amber-300">{localPoints} PTS</span>
            <span>{save.wins}W · {save.draws}D · {save.losses}L</span>
            <span className="text-emerald-300">{save.goalsScored} {isAr ? 'هدف' : 'Goals'}</span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {errText && (
            <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-100 flex items-center gap-2">
              <Cloud className="w-4 h-4 shrink-0 text-amber-300" />
              <span>{errText}</span>
            </div>
          )}

          {!loading && !errText && rows.length === 0 && (
            <div className="text-center py-8 text-xs text-slate-300">
              {isAr
                ? 'لا توجد نتائج مسجلة بعد على السحابة — العب مباراة ومزامن حسابك لتتصدر!'
                : 'No cloud entries recorded yet — play a match and sync your account to take #1!'}
            </div>
          )}

          {rows.map((item, idx) => {
            const isMe = currentUid && item.uid === currentUid;
            return (
              <div
                key={item.uid}
                className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border ${
                  isMe
                    ? 'border-cyan-400/60 bg-cyan-500/15'
                    : 'border-white/10 bg-[#0b173c]/70'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                      idx === 0
                        ? 'bg-amber-400 text-slate-950'
                        : idx === 1
                        ? 'bg-slate-300 text-slate-950'
                        : idx === 2
                        ? 'bg-amber-700 text-white'
                        : 'bg-white/10 text-slate-200'
                    }`}
                  >
                    {idx < 3 ? <Medal className="w-4 h-4" /> : idx + 1}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">
                      {item.displayName}{' '}
                      {isMe && (
                        <span className="text-[10px] text-cyan-300 font-extrabold">
                          ({isAr ? 'أنت' : 'YOU'})
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-300 truncate">
                      {item.clubName} · OVR {item.teamOvr}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs tabular-nums font-bold shrink-0">
                  <span className="text-emerald-300">{item.wins}W</span>
                  <span className="text-slate-300 hidden sm:inline">{item.goalsScored}G</span>
                  <span className="px-2 py-0.5 rounded bg-amber-400/20 text-amber-200">
                    {item.points} PTS
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
