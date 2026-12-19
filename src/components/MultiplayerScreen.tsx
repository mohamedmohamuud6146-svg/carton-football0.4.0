import { ArrowLeft, Gamepad2, Users } from 'lucide-react';
import type { GameSettings, OnlineRoomInfo } from '../types/game';
import { OnlineFriendLobby } from './OnlineFriendLobby';

interface MultiplayerScreenProps {
  settings: GameSettings;
  initialRoomCode?: string;
  onStartLocalMP: () => void;
  onStartOnlineMatch: (role: 'HOST' | 'GUEST', room: OnlineRoomInfo) => void;
  onBack: () => void;
}

export function MultiplayerScreen({
  settings,
  initialRoomCode = '',
  onStartLocalMP,
  onStartOnlineMatch,
  onBack,
}: MultiplayerScreenProps) {
  const isAr = settings.language === 'ar';

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col text-slate-100"
      style={{
        background:
          'radial-gradient(ellipse at 20% 0%, rgba(16, 185, 129, 0.22) 0%, transparent 48%), linear-gradient(180deg, #0a164b 0%, #060d2d 60%, #04081c 100%)',
      }}
    >
      <header className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3.5 border-b border-white/15 bg-[#081240]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border border-white/20 rounded-xl hover:bg-white/10 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isAr ? 'الرئيسية' : 'Back'}</span>
          </button>
          <h2 className="text-lg lg:text-xl font-extrabold flex items-center gap-2">
            <Users className="w-5 h-5 text-emerald-400" />
            <span>{isAr ? 'الفرند ماتش الحقيقي واللعب الجماعي' : 'Real Friend Match & Multiplayer'}</span>
          </h2>
        </div>
      </header>

      <main className="flex-1 p-4 sm:p-6 lg:p-10 overflow-y-auto pitch-scroll max-w-5xl w-full mx-auto flex flex-col gap-6">
        <OnlineFriendLobby
          settings={settings}
          initialRoomCode={initialRoomCode}
          onStartOnlineMatch={onStartOnlineMatch}
        />

        {/* Local Same-Keyboard 2 Player */}
        <section className="p-5 sm:p-6 rounded-2xl bg-[#0d1d59] border border-amber-400/40 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-400/20 border border-amber-300/45 flex items-center justify-center shrink-0">
              <Gamepad2 className="w-6 h-6 text-amber-300" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-white">
                {isAr ? 'مباراة صديق محلية (لاعبين على نفس الجهاز)' : 'Local 2-Player Match (Same Keyboard)'}
              </h3>
              <p className="text-xs text-blue-100/80 mt-1">
                <strong className="text-cyan-300">{isAr ? 'اللاعب 1:' : 'P1:'}</strong> WASD + J/U/L + Shift
                {'  ·  '}
                <strong className="text-amber-300">{isAr ? 'اللاعب 2:' : 'P2:'}</strong>{' '}
                {isAr ? 'الأسهم' : 'Arrows'} + ,/Enter/Shift
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onStartLocalMP}
            className="w-full md:w-auto px-7 py-3 bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 text-[#051034] font-black text-sm rounded-xl cursor-pointer shrink-0"
          >
            {isAr ? 'ابدأ فرند ماتش محلي' : 'Start Local 2P'}
          </button>
        </section>
      </main>
    </div>
  );
}
