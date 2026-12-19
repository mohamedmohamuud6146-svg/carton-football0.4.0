import { useState } from 'react';
import { ArrowLeft, Coins, Crown, FastForward, Play, RotateCcw, Shield, Trophy } from 'lucide-react';
import type { DifficultyLevel, SaveData } from '../types/game';
import {
  createInitialTournaments,
  loadTournaments,
  recordUclMatchResult,
  saveTournaments,
  simulateLeagueRound,
  type TournamentBundle,
} from '../utils/league';

interface CupScreenProps {
  save: SaveData;
  onStartCupMatch: (difficulty: DifficultyLevel, context?: 'CUP' | 'LEAGUE' | 'UCL') => void;
  onResetCup: () => void;
  onBack: () => void;
}

const ROUNDS: Array<{
  round: 1 | 2 | 3;
  nameAr: string;
  nameEn: string;
  opponentAr: string;
  opponentEn: string;
  difficulty: DifficultyLevel;
  reward: number;
}> = [
  { round: 1, nameAr: 'ربع النهائي', nameEn: 'Quarter-Final', opponentAr: 'أتلتيكو بورتو', opponentEn: 'Atletico Porto', difficulty: 'NORMAL', reward: 300 },
  { round: 2, nameAr: 'نصف النهائي', nameEn: 'Semi-Final', opponentAr: 'ريال ماريديا', opponentEn: 'Real Maridia', difficulty: 'HARD', reward: 600 },
  { round: 3, nameAr: 'النهائي الكبير', nameEn: 'Grand Final', opponentAr: 'نجوم العالم XI', opponentEn: 'World Stars XI', difficulty: 'PRO', reward: 1500 },
];

type HubTab = 'UCL' | 'LEAGUE' | 'CUP';

export function CupScreen({ save, onStartCupMatch, onResetCup, onBack }: CupScreenProps) {
  const isAr = save.settings.language === 'ar';
  const cup = save.cup;
  const activeRound = ROUNDS.find((r) => r.round === cup.round) ?? ROUNDS[0];
  const isChampion = cup.round === 4 && !cup.eliminated;

  const [tab, setTab] = useState<HubTab>('UCL');
  const [bundle, setBundle] = useState<TournamentBundle>(() => loadTournaments());

  const maxMd = Math.max(...bundle.league.fixtures.map((f) => f.matchday));
  const leagueFinished = bundle.league.matchday > maxMd;
  const nextFixture = bundle.league.fixtures.find(
    (f) => f.matchday === bundle.league.matchday && (f.homeId === 'user_club' || f.awayId === 'user_club'),
  );
  const nextOppId = nextFixture ? (nextFixture.homeId === 'user_club' ? nextFixture.awayId : nextFixture.homeId) : null;
  const nextOppRow = bundle.league.table.find((r) => r.id === nextOppId);

  const handleSimLeague = () => {
    setBundle((prev) => simulateLeagueRound(prev));
  };

  const handleResetLeague = () => {
    const next: TournamentBundle = {
      ...bundle,
      league: createInitialTournaments(bundle.league.titles, bundle.ucl.titles, bundle.league.season + 1).league,
    };
    saveTournaments(next);
    setBundle(next);
  };

  const handleSimUcl = () => {
    const ug = Math.floor(Math.random() * 4) + 1;
    const og = Math.floor(Math.random() * 3);
    setBundle((prev) => recordUclMatchResult(prev, ug, og));
  };

  const handleResetUcl = () => {
    const next: TournamentBundle = {
      ...bundle,
      ucl: createInitialTournaments(bundle.league.titles, bundle.ucl.titles, bundle.league.season).ucl,
    };
    saveTournaments(next);
    setBundle(next);
  };

  const uclStageLabel = () => {
    switch (bundle.ucl.stage) {
      case 'GROUP':
        return isAr ? `دور المجموعات — الجولة ${bundle.ucl.groupMatchday}/3` : `Group Stage — MD ${bundle.ucl.groupMatchday}/3`;
      case 'QF':
        return isAr ? 'ربع النهائي (UCL)' : 'Quarter-Final';
      case 'SF':
        return isAr ? 'نصف النهائي (UCL)' : 'Semi-Final';
      case 'FINAL':
        return isAr ? 'النهائي الأوروبي الكبير!' : 'UCL Grand Final';
      case 'CHAMPION':
        return isAr ? 'بطل دوري الأبطال 🏆' : 'Champions League Winner!';
      case 'ELIMINATED':
        return isAr ? 'خرجت من البطولة' : 'Eliminated';
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#060b14] text-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-white/10 bg-[#0b1322] shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border border-white/15 rounded-md hover:bg-white/10 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isAr ? 'الرئيسية' : 'Back'}</span>
          </button>
          <h2 className="text-base sm:text-xl font-extrabold flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            <span>{isAr ? 'البطولات والدوريات' : 'Competitions'}</span>
          </h2>
        </div>

        {/* Competition Tabs */}
        <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-slate-950 p-1">
          <button
            type="button"
            onClick={() => setTab('UCL')}
            className={`rounded-lg px-3 py-1.5 text-xs font-extrabold cursor-pointer transition ${
              tab === 'UCL' ? 'bg-blue-500 text-white shadow' : 'text-slate-300 hover:text-white'
            }`}
          >
            {isAr ? 'دوري الأبطال' : 'Champions'}
          </button>
          <button
            type="button"
            onClick={() => setTab('LEAGUE')}
            className={`rounded-lg px-3 py-1.5 text-xs font-extrabold cursor-pointer transition ${
              tab === 'LEAGUE' ? 'bg-emerald-500 text-slate-950 shadow' : 'text-slate-300 hover:text-white'
            }`}
          >
            {isAr ? 'الدوري التفاعلي' : 'League'}
          </button>
          <button
            type="button"
            onClick={() => setTab('CUP')}
            className={`rounded-lg px-3 py-1.5 text-xs font-extrabold cursor-pointer transition ${
              tab === 'CUP' ? 'bg-amber-400 text-slate-950 shadow' : 'text-slate-300 hover:text-white'
            }`}
          >
            {isAr ? 'الكأس' : 'Cup'}
          </button>
        </div>
      </header>

      <main className="flex-1 p-4 sm:p-6 overflow-y-auto pitch-scroll max-w-5xl w-full mx-auto flex flex-col gap-5">
        {/* ==================== CHAMPIONS LEAGUE TAB ==================== */}
        {tab === 'UCL' && (
          <>
            <section className="rounded-2xl border border-blue-400/40 bg-gradient-to-br from-[#0c1d4a] via-[#091532] to-[#060d1f] p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-extrabold text-cyan-300">
                  <Crown className="w-4 h-4 text-amber-300" />
                  <span>{uclStageLabel()}</span>
                  <span className="text-amber-300">· {isAr ? `الألقاب: ${bundle.ucl.titles}` : `Titles: ${bundle.ucl.titles}`}</span>
                </div>
                <div className="text-2xl font-extrabold text-white mt-1">
                  {bundle.ucl.stage === 'CHAMPION'
                    ? isAr ? 'المجد الأوروبي لك!' : 'Champions of Europe!'
                    : bundle.ucl.stage === 'ELIMINATED'
                    ? isAr ? 'حاول مجدداً في النسخة القادمة' : 'Try next season'
                    : isAr ? `الخصم القادم: ${bundle.ucl.lastOpponentAr}` : `Next: ${bundle.ucl.lastOpponentEn}`}
                </div>
                <p className="text-xs text-blue-200/80 mt-1">
                  {isAr
                    ? 'تصدر المجموعة ثم تجاوز ربع النهائي ونصف النهائي لرفع الكأس ذات الأذنين!'
                    : 'Top the group and survive knockout rounds to lift the trophy!'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {bundle.ucl.stage === 'CHAMPION' || bundle.ucl.stage === 'ELIMINATED' ? (
                  <button
                    type="button"
                    onClick={handleResetUcl}
                    className="flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-400 text-slate-950 font-extrabold text-sm cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>{isAr ? 'نسخة جديدة' : 'New UCL'}</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleSimUcl}
                      className="flex items-center gap-1.5 px-4 py-3 rounded-xl border border-blue-400/40 bg-blue-500/20 text-blue-100 font-bold text-xs cursor-pointer"
                    >
                      <FastForward className="w-4 h-4" />
                      <span>{isAr ? 'محاكاة' : 'Sim'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onStartCupMatch(
                          bundle.ucl.stage === 'FINAL' ? 'PRO' : bundle.ucl.stage === 'SF' ? 'HARD' : 'NORMAL',
                          'UCL',
                        )
                      }
                      className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 font-extrabold text-sm shadow-lg cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>{isAr ? 'العب المباراة' : 'Play UCL'}</span>
                    </button>
                  </>
                )}
              </div>
            </section>

            {/* UCL Group Standings Table */}
            <section className="rounded-2xl border border-white/15 bg-[#0a1324] overflow-hidden">
              <div className="px-4 py-2.5 border-b border-white/10 text-xs font-extrabold text-blue-200 flex items-center justify-between">
                <span>{isAr ? 'ترتيب المجموعة A (يتأهل الأول والثاني)' : 'Group A Standings'}</span>
                <span className="text-emerald-300">{isAr ? 'أجواء ليلة الأبطال' : 'Champions Nights'}</span>
              </div>
              <table className="w-full text-xs text-center tabular-nums">
                <thead className="bg-white/5 text-slate-400">
                  <tr>
                    <th className="py-2 px-3 text-start">{isAr ? 'الفريق' : 'Team'}</th>
                    <th>{isAr ? 'لعب' : 'P'}</th>
                    <th>{isAr ? 'ف' : 'W'}</th>
                    <th>{isAr ? 'ت' : 'D'}</th>
                    <th>{isAr ? 'خ' : 'L'}</th>
                    <th>{isAr ? 'فارق' : 'GD'}</th>
                    <th className="text-amber-300">{isAr ? 'نقاط' : 'PTS'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {bundle.ucl.groupTable.map((row, idx) => (
                    <tr key={row.id} className={row.isUser ? 'bg-cyan-500/15 font-extrabold' : ''}>
                      <td className="py-2.5 px-3 text-start flex items-center gap-2">
                        <span className={`text-[11px] font-black w-4 ${idx < 2 ? 'text-emerald-400' : 'text-slate-400'}`}>
                          {idx + 1}
                        </span>
                        <span className="h-3 w-3 rounded-full shrink-0 border border-white/25" style={{ backgroundColor: row.badgeColor }} />
                        <span>{isAr ? row.nameAr : row.nameEn}</span>
                      </td>
                      <td>{row.p}</td>
                      <td>{row.w}</td>
                      <td>{row.d}</td>
                      <td>{row.l}</td>
                      <td>{row.gf - row.ga}</td>
                      <td className="font-black text-amber-300">{row.pts}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        )}

        {/* ==================== INTERACTIVE LEAGUE TAB ==================== */}
        {tab === 'LEAGUE' && (
          <>
            <section className="rounded-2xl border border-emerald-400/35 bg-gradient-to-br from-[#0a231c] to-[#08121c] p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-300">
                  <Shield className="w-4 h-4" />
                  <span>{isAr ? `الموسم ${bundle.league.season} · الجولة ${Math.min(bundle.league.matchday, maxMd)}/${maxMd}` : `Season ${bundle.league.season}`}</span>
                  <span className="text-amber-300">· {isAr ? `الألقاب: ${bundle.league.titles}` : `Titles: ${bundle.league.titles}`}</span>
                </div>
                <div className="text-xl sm:text-2xl font-extrabold text-white mt-1">
                  {leagueFinished
                    ? isAr ? `انتهى الموسم! المركز: #${bundle.league.table.findIndex((r) => r.isUser) + 1}` : 'Season Complete!'
                    : isAr ? `المباراة القادمة: ضد ${nextOppRow?.nameAr ?? 'ريال ماريديا'}` : `Next: vs ${nextOppRow?.nameEn ?? 'Opponent'}`}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {leagueFinished ? (
                  <button
                    type="button"
                    onClick={handleResetLeague}
                    className="flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-400 text-slate-950 font-extrabold text-sm cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>{isAr ? 'موسم جديد' : 'New Season'}</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleSimLeague}
                      className="flex items-center gap-1.5 px-4 py-3 rounded-xl border border-emerald-400/40 bg-emerald-500/20 text-emerald-100 font-bold text-xs cursor-pointer"
                    >
                      <FastForward className="w-4 h-4" />
                      <span>{isAr ? 'محاكاة الجولة' : 'Sim Round'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartCupMatch('NORMAL', 'LEAGUE')}
                      className="flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>{isAr ? 'خض الجولة الآن' : 'Play Match'}</span>
                    </button>
                  </>
                )}
              </div>
            </section>

            {/* Full Interactive League Table */}
            <section className="rounded-2xl border border-white/15 bg-[#0a1320] overflow-x-auto">
              <table className="w-full text-xs text-center tabular-nums min-w-[500px]">
                <thead className="bg-white/5 text-slate-400">
                  <tr>
                    <th className="py-2.5 px-3 text-start">{isAr ? 'النادي' : 'Club'}</th>
                    <th>{isAr ? 'لعب' : 'P'}</th>
                    <th>{isAr ? 'ف' : 'W'}</th>
                    <th>{isAr ? 'ت' : 'D'}</th>
                    <th>{isAr ? 'خ' : 'L'}</th>
                    <th>{isAr ? 'له' : 'GF'}</th>
                    <th>{isAr ? 'عليه' : 'GA'}</th>
                    <th>{isAr ? 'فارق' : 'GD'}</th>
                    <th>{isAr ? 'آخر النتائج' : 'Form'}</th>
                    <th className="text-amber-300">{isAr ? 'نقاط' : 'PTS'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {bundle.league.table.map((row, idx) => (
                    <tr key={row.id} className={row.isUser ? 'bg-emerald-500/15 font-extrabold' : ''}>
                      <td className="py-2.5 px-3 text-start flex items-center gap-2">
                        <span className={`w-4 text-[11px] font-black ${idx === 0 ? 'text-amber-300' : idx < 4 ? 'text-emerald-400' : 'text-slate-400'}`}>
                          {idx + 1}
                        </span>
                        <span className="h-3 w-3 rounded-full shrink-0 border border-white/25" style={{ backgroundColor: row.badgeColor }} />
                        <span className="truncate">{isAr ? row.nameAr : row.nameEn}</span>
                      </td>
                      <td>{row.p}</td>
                      <td>{row.w}</td>
                      <td>{row.d}</td>
                      <td>{row.l}</td>
                      <td>{row.gf}</td>
                      <td>{row.ga}</td>
                      <td>{row.gf - row.ga}</td>
                      <td>
                        <div className="flex items-center justify-center gap-0.5">
                          {row.form.slice(0, 4).map((res, fi) => (
                            <span
                              key={fi}
                              className={`inline-flex h-4 w-4 items-center justify-center rounded text-[9px] font-black ${
                                res === 'W' ? 'bg-emerald-500 text-slate-950' : res === 'D' ? 'bg-amber-400 text-slate-950' : 'bg-rose-500 text-white'
                              }`}
                            >
                              {res}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="font-black text-amber-300 text-sm">{row.pts}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        )}

        {/* ==================== KNOCKOUT CUP TAB ==================== */}
        {tab === 'CUP' && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {ROUNDS.map((r) => {
                const cleared = cup.round > r.round && !cup.eliminated;
                const current = cup.round === r.round && !cup.eliminated;
                return (
                  <div
                    key={r.round}
                    className={`p-5 rounded-2xl border transition-colors ${
                      cleared
                        ? 'bg-emerald-950/50 border-emerald-400/60'
                        : current
                        ? 'bg-[#131e2c] border-amber-400'
                        : 'bg-[#0e1520] border-white/10 opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold mb-2">
                      <span className={cleared ? 'text-emerald-300' : current ? 'text-amber-300' : 'text-slate-400'}>
                        {isAr ? r.nameAr : r.nameEn}
                      </span>
                      <span className="text-slate-400">{r.difficulty}</span>
                    </div>
                    <div className="text-lg font-extrabold text-white mb-2">
                      {isAr ? r.opponentAr : r.opponentEn}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400 tabular-nums">
                      <Coins className="w-3.5 h-3.5" />
                      <span>+{r.reward} {isAr ? 'كوينز' : 'Coins'}</span>
                    </div>
                    <div className="mt-3 text-[11px] font-bold">
                      {cleared ? (
                        <span className="text-emerald-400">{isAr ? 'تم الفوز ✓' : 'Won ✓'}</span>
                      ) : current ? (
                        <span className="text-amber-300">{isAr ? 'المباراة القادمة' : 'Next Match'}</span>
                      ) : (
                        <span className="text-slate-500">{isAr ? 'مغلق' : 'Locked'}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-6 rounded-2xl bg-[#101824] border border-white/15 flex flex-col sm:flex-row items-center justify-between gap-4">
              {isChampion ? (
                <>
                  <div>
                    <div className="text-2xl font-extrabold text-amber-400">
                      {isAr ? 'أنت بطل الكأس!' : 'Cup Champion!'}
                    </div>
                    <p className="text-xs text-slate-300 mt-1">
                      {isAr ? 'أنهيت جميع الأدوار وحصلت على الجائزة الكبرى.' : 'You won every round and lifted the trophy.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onResetCup}
                    className="flex items-center gap-2 px-6 py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm rounded-xl cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>{isAr ? 'بطولة جديدة' : 'New Cup Run'}</span>
                  </button>
                </>
              ) : cup.eliminated ? (
                <>
                  <div>
                    <div className="text-xl font-extrabold text-rose-300">
                      {isAr ? 'خرجت من البطولة' : 'Eliminated from the Cup'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onResetCup}
                    className="flex items-center gap-2 px-6 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm rounded-xl cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>{isAr ? 'إعادة البطولة' : 'Restart Cup'}</span>
                  </button>
                </>
              ) : (
                <>
                  <div>
                    <div className="text-xs font-bold text-amber-300">{isAr ? activeRound.nameAr : activeRound.nameEn}</div>
                    <div className="text-2xl font-extrabold text-white mt-0.5">
                      {isAr ? `ضد ${activeRound.opponentAr}` : `vs ${activeRound.opponentEn}`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onStartCupMatch(activeRound.difficulty, 'CUP')}
                    className="flex items-center gap-2 px-7 py-3.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm rounded-xl cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-slate-950" />
                    <span>{isAr ? 'خض المباراة الآن' : 'Play Cup Match'}</span>
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
