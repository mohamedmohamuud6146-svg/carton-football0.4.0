import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Globe,
  Link2,
  Loader2,
  Play,
  Radio,
  RefreshCw,
  Shield,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { getTeamById } from '../data/teams';
import { friendMatchClient, type PublicRoomSummary } from '../services/friendMatchClient';
import type { GameSettings, OnlineRoomInfo } from '../types/game';

interface OnlineFriendLobbyProps {
  settings: GameSettings;
  initialRoomCode?: string;
  onStartOnlineMatch: (role: 'HOST' | 'GUEST', room: OnlineRoomInfo) => void;
}

const NAME_STORAGE_KEY = 'propitch_player_name';

export function OnlineFriendLobby({
  settings,
  initialRoomCode = '',
  onStartOnlineMatch,
}: OnlineFriendLobbyProps) {
  const isAr = settings.language === 'ar';
  const [connected, setConnected] = useState(friendMatchClient.isOpen());
  const [pingMs, setPingMs] = useState(friendMatchClient.getPingMs());
  const [playerName, setPlayerName] = useState(() => {
    try {
      return localStorage.getItem(NAME_STORAGE_KEY) || (isAr ? 'لاعب' : 'Player');
    } catch {
      return isAr ? 'لاعب' : 'Player';
    }
  });
  const [joinCode, setJoinCode] = useState(initialRoomCode.toUpperCase());
  const [room, setRoom] = useState<OnlineRoomInfo | null>(friendMatchClient.getRoom());
  const [role, setRole] = useState<'HOST' | 'GUEST' | null>(friendMatchClient.getRole());
  const [isPublic, setIsPublic] = useState(true);
  const [openRooms, setOpenRooms] = useState<PublicRoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const refreshOpenRooms = useCallback(async () => {
    setLoadingRooms(true);
    const list = await friendMatchClient.fetchOpenRooms();
    setOpenRooms(list);
    setLoadingRooms(false);
  }, []);

  useEffect(() => {
    friendMatchClient.connect();
    const unsubs = [
      friendMatchClient.on('connected', (ok) => {
        setConnected(ok);
        if (ok) void refreshOpenRooms();
      }),
      friendMatchClient.on('ping', setPingMs),
      friendMatchClient.on('roomJoined', (r, _pid, info) => {
        setRole(r);
        setRoom(info);
        setBusy(false);
        setErrorMsg('');
      }),
      friendMatchClient.on('roomUpdate', (info) => {
        setRoom(info);
      }),
      friendMatchClient.on('roomMatchStart', (info) => {
        const myRole = friendMatchClient.getRole() ?? 'GUEST';
        onStartOnlineMatch(myRole, info);
      }),
      friendMatchClient.on('roomError', (code, msg) => {
        setBusy(false);
        if (code === 'INVALID_CODE') {
          setErrorMsg(
            isAr
              ? 'رمز الغرفة غير صالح. اكتب 4-10 أحرف إنجليزية أو أرقام (مثال: ABC123).'
              : 'Invalid room code. Enter 4–10 letters/numbers (e.g., ABC123).',
          );
        } else if (code === 'NOT_FOUND') {
          setErrorMsg(
            isAr
              ? 'الغرفة غير موجودة أو انتهت صلاحيتها. تأكد من كتابة الرمز الصحيح وأنكما على نفس رابط اللعبة.'
              : 'Room not found or expired. Double-check the code and make sure both players use the same link.',
          );
        } else if (code === 'ROOM_FULL') {
          setErrorMsg(isAr ? 'الغرفة ممتلئة بالفعل (لاعبان كحد أقصى).' : 'Room is already full (max 2 players).');
        } else if (code === 'NO_GUEST') {
          setErrorMsg(isAr ? 'في انتظار انضمام صديقك أولاً!' : 'Waiting for your friend to join first!');
        } else {
          setErrorMsg(msg);
        }
      }),
      friendMatchClient.on('peerLeft', (leftRole) => {
        if (leftRole === 'HOST') {
          setErrorMsg(isAr ? 'غادر المضيف الغرفة.' : 'The host left the room.');
        }
      }),
    ];

    void refreshOpenRooms();
    const poll = window.setInterval(() => {
      if (!friendMatchClient.getRoom()) {
        void refreshOpenRooms();
      }
    }, 4500);

    return () => {
      for (const u of unsubs) u();
      clearInterval(poll);
    };
  }, [isAr, onStartOnlineMatch, refreshOpenRooms]);

  useEffect(() => {
    try {
      localStorage.setItem(NAME_STORAGE_KEY, playerName);
    } catch {
      // ignore storage errors
    }
  }, [playerName]);

  // If URL had ?room=XXXXXX, keep input synced
  useEffect(() => {
    if (initialRoomCode) setJoinCode(initialRoomCode.toUpperCase());
  }, [initialRoomCode]);

  const myTeamId =
    role === 'GUEST'
      ? settings.awayTeamId ?? 'team_barcelona'
      : settings.homeTeamId ?? 'team_real_madrid';

  const handleCreate = () => {
    setBusy(true);
    setErrorMsg('');
    friendMatchClient.createRoom({
      playerName: playerName.trim() || (isAr ? 'المضيف' : 'Host'),
      teamId: settings.homeTeamId ?? 'team_real_madrid',
      mode: settings.mode,
      weather: settings.weather,
      stadiumId: settings.stadiumId ?? 'bernabeu',
      matchMinutes: settings.matchMinutes,
      isPublic,
    });
  };

  const handleJoin = (codeOverride?: string) => {
    const clean = friendMatchClient.normalizeRoomCode(codeOverride ?? joinCode);
    if (clean.length < 4) {
      setErrorMsg(
        isAr
          ? 'أدخل رمز غرفة صحيح (4 أحرف أو أرقام على الأقل) أو الصق رابط الدعوة.'
          : 'Enter a valid room code (min 4 letters/digits) or paste the invite link.',
      );
      return;
    }
    setJoinCode(clean);
    setBusy(true);
    setErrorMsg('');
    friendMatchClient.joinRoom({
      code: clean,
      playerName: playerName.trim() || (isAr ? 'الضيف' : 'Guest'),
      teamId: myTeamId,
    });
  };

  const handleLeave = () => {
    friendMatchClient.leaveRoom();
    setRoom(null);
    setRole(null);
    setErrorMsg('');
    void refreshOpenRooms();
  };

  const handleCopyCode = () => {
    if (!room) return;
    navigator.clipboard?.writeText(room.code).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1600);
  };

  const handleCopyLink = () => {
    if (!room) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${room.code}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const pingColor =
    pingMs > 0 && pingMs < 80
      ? 'text-emerald-300'
      : pingMs >= 80 && pingMs < 180
      ? 'text-amber-300'
      : 'text-cyan-200';

  const hostTeam = getTeamById(room?.host?.teamId ?? settings.homeTeamId);
  const guestTeam = getTeamById(room?.guest?.teamId ?? settings.awayTeamId);
  const meReady = role === 'HOST' ? room?.host?.ready : room?.guest?.ready;

  return (
    <div className="flex flex-col gap-4 w-full">
      {/* Live Server Status Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-[#07113b] border border-cyan-400/30 text-xs font-bold">
        <div className="flex items-center gap-2">
          {connected ? (
            <Wifi className="w-4 h-4 text-emerald-400" />
          ) : (
            <WifiOff className="w-4 h-4 text-rose-400" />
          )}
          <span className={connected ? 'text-emerald-300' : 'text-rose-300'}>
            {connected
              ? isAr
                ? 'متصل بخادم الفرند ماتش الحقيقي (WebSocket)'
                : 'Connected to Real Friend Match Server'
              : isAr
              ? 'جاري الاتصال بالخادم...'
              : 'Connecting to server...'}
          </span>
        </div>
        {connected && pingMs > 0 && (
          <span className={`tabular-nums font-black ${pingColor}`}>PING {pingMs}ms</span>
        )}
      </div>

      {/* In-Room Live Lobby View */}
      {room ? (
        <div className="p-5 sm:p-6 rounded-2xl border border-emerald-400/50 bg-[#0d1d59] flex flex-col gap-4 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-3">
            <div>
              <div className="text-[11px] font-bold text-emerald-300 flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 animate-pulse" />
                <span>{isAr ? 'غرفة فرند ماتش مباشرة' : 'Live Friend Room'}</span>
              </div>
              <div className="flex items-center gap-2 mt-1">
                <span
                  className="text-2xl sm:text-3xl font-black tracking-widest text-white tabular-nums"
                  style={{ fontFamily: 'var(--font-score)' }}
                >
                  {room.code}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode ? (isAr ? 'تم' : 'Copied') : isAr ? 'نسخ الرمز' : 'Code'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-300/40 text-cyan-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Link2 className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? (isAr ? 'تم نسخ الرابط' : 'Link Copied') : isAr ? 'رابط الدعوة' : 'Invite Link'}</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLeave}
              className="px-3 py-1.5 rounded-lg border border-rose-400/50 text-rose-200 hover:bg-rose-500/20 text-xs font-bold cursor-pointer"
            >
              {isAr ? 'مغادرة' : 'Leave'}
            </button>
          </div>

          {/* Host vs Guest Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* HOST */}
            <div className="p-4 rounded-xl bg-[#07113b] border-2 border-cyan-400/50 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center font-black text-xs text-white border border-white/40 shrink-0"
                  style={{ backgroundColor: hostTeam.primary }}
                >
                  {hostTeam.shortName.slice(0, 3)}
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-black text-cyan-300">
                    {isAr ? 'المضيف (HOME)' : 'HOST (HOME)'}
                  </div>
                  <div className="text-sm font-extrabold truncate">{room.host?.name ?? '...'}</div>
                  <div className="text-[11px] text-blue-200/80 truncate">
                    {isAr ? hostTeam.nameAr : hostTeam.name}
                  </div>
                </div>
              </div>
              <span
                className={`px-2 py-1 rounded-md text-[10px] font-black shrink-0 ${
                  room.host?.ready ? 'bg-emerald-400 text-[#051034]' : 'bg-white/10 text-slate-300'
                }`}
              >
                {room.host?.ready ? (isAr ? 'جاهز' : 'READY') : isAr ? 'انتظار' : 'WAIT'}
              </span>
            </div>

            {/* GUEST */}
            <div
              className={`p-4 rounded-xl bg-[#07113b] border-2 flex items-center justify-between gap-3 ${
                room.guest ? 'border-amber-400/55' : 'border-dashed border-white/25'
              }`}
            >
              {room.guest ? (
                <>
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-11 h-11 rounded-xl flex items-center justify-center font-black text-xs text-white border border-white/40 shrink-0"
                      style={{ backgroundColor: guestTeam.primary }}
                    >
                      {guestTeam.shortName.slice(0, 3)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] font-black text-amber-300">
                        {isAr ? 'الضيف (AWAY)' : 'GUEST (AWAY)'}
                      </div>
                      <div className="text-sm font-extrabold truncate">{room.guest.name}</div>
                      <div className="text-[11px] text-blue-200/80 truncate">
                        {isAr ? guestTeam.nameAr : guestTeam.name}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-1 rounded-md text-[10px] font-black shrink-0 ${
                      room.guest.ready ? 'bg-emerald-400 text-[#051034]' : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {room.guest.ready ? (isAr ? 'جاهز' : 'READY') : isAr ? 'انتظار' : 'WAIT'}
                  </span>
                </>
              ) : (
                <div className="flex items-center gap-2.5 text-blue-200/80 text-xs font-bold py-2">
                  <Loader2 className="w-4 h-4 animate-spin text-amber-300" />
                  <span>
                    {isAr
                      ? 'شارك الرمز أو الرابط مع صديقك لينضم الآن...'
                      : 'Share the code or invite link for your friend to join...'}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-cyan-200/90 bg-[#07113b] px-3 py-2 rounded-xl border border-white/10">
            <span className="inline-flex items-center gap-1">
              <Shield className="w-3.5 h-3.5" />
              {room.mode}
            </span>
            <span>·</span>
            <span>
              {room.matchMinutes} {isAr ? 'دقائق' : 'min'}
            </span>
            <span>·</span>
            <span>{room.weather}</span>
            <span>·</span>
            <span>{room.isPublic ? (isAr ? 'عامة' : 'Public') : isAr ? 'خاصة' : 'Private'}</span>
          </div>

          {errorMsg && (
            <div className="px-3 py-2 rounded-lg bg-rose-500/20 border border-rose-400/50 text-xs font-bold text-rose-200">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => friendMatchClient.setReady(!meReady)}
              className={`px-5 py-3 rounded-xl font-black text-xs sm:text-sm cursor-pointer border transition-colors ${
                meReady
                  ? 'bg-emerald-500/20 border-emerald-300 text-emerald-200'
                  : 'bg-white/10 border-white/25 text-white'
              }`}
            >
              {meReady ? (isAr ? '✓ جاهز للعب' : '✓ Ready') : isAr ? 'اضغط للاستعداد' : 'Mark Ready'}
            </button>

            {role === 'HOST' ? (
              <button
                type="button"
                disabled={!room.guest}
                onClick={() => friendMatchClient.startMatch()}
                className={`flex-1 py-3 px-6 rounded-xl font-black text-sm flex items-center justify-center gap-2 transition-all ${
                  room.guest
                    ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 text-[#051034] cursor-pointer shadow-lg'
                    : 'bg-white/10 text-slate-400 cursor-not-allowed'
                }`}
              >
                <Play className="w-4 h-4 fill-current" />
                <span>
                  {room.guest
                    ? isAr
                      ? 'ابدأ المباراة الحقيقية!'
                      : 'Start Real Match!'
                    : isAr
                    ? 'في انتظار الصديق...'
                    : 'Waiting for Friend...'}
                </span>
              </button>
            ) : (
              <div className="flex-1 py-3 px-4 rounded-xl bg-[#07113b] border border-cyan-400/30 text-center text-xs font-bold text-cyan-200">
                {isAr ? 'في انتظار المضيف لبدء المباراة...' : 'Waiting for Host to start the match...'}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Create / Join + Public Open Rooms Browser */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-5 rounded-2xl border border-emerald-400/45 bg-[#0d1d59] flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-400/20 border border-emerald-300/45 flex items-center justify-center">
                <Globe className="w-5 h-5 text-emerald-300" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-extrabold">
                  {isAr ? 'فرند ماتش حقيقي أونلاين' : 'Real Online Friend Match'}
                </h3>
                <p className="text-[11px] text-emerald-200/80 font-bold">
                  {isAr
                    ? 'العب مع صديقك من أي جهاز أو متصفح عبر WebSocket مباشر'
                    : 'Play with your friend across devices via live WebSocket'}
                </p>
              </div>
            </div>

            <label className="text-[11px] font-bold text-blue-200">
              {isAr ? 'اسمك في المباراة' : 'Your Display Name'}
              <input
                type="text"
                maxLength={24}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                className="mt-1 w-full px-3.5 py-2 rounded-xl bg-[#050c2b] border border-white/25 text-white text-sm font-bold focus:outline-none focus:border-emerald-400"
              />
            </label>

            <label className="flex items-center gap-2 text-xs font-bold text-cyan-100 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="accent-emerald-400 w-4 h-4"
              />
              <span>
                {isAr ? 'إظهار الغرفة في قائمة الغرف المفتوحة' : 'Show room in open rooms list'}
              </span>
            </label>

            <button
              type="button"
              disabled={busy || !connected}
              onClick={handleCreate}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 text-[#051034] font-black text-sm cursor-pointer flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Radio className="w-4 h-4" />}
              <span>{isAr ? 'إنشاء غرفة جديدة (مضيف)' : 'Create New Room (Host)'}</span>
            </button>

            <div className="flex items-center gap-2 pt-2 border-t border-white/10">
              <input
                type="text"
                dir="ltr"
                value={joinCode}
                onChange={(e) => setJoinCode(friendMatchClient.normalizeRoomCode(e.target.value))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleJoin();
                }}
                placeholder={isAr ? 'رمز الغرفة أو رابط الدعوة' : 'ROOM CODE OR INVITE LINK'}
                className="flex-1 px-3 py-2.5 rounded-xl bg-[#050c2b] border border-white/25 text-white font-black tracking-widest uppercase text-center text-sm focus:outline-none focus:border-cyan-400"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => handleJoin()}
                className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-[#051034] font-black text-sm cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                <Users className="w-4 h-4" />
                <span>{isAr ? 'انضمام' : 'Join'}</span>
              </button>
            </div>

            {errorMsg && (
              <div className="px-3 py-2 rounded-lg bg-rose-500/20 border border-rose-400/50 text-xs font-bold text-rose-200">
                {errorMsg}
              </div>
            )}
          </div>

          {/* Open Rooms Browser */}
          <div className="p-5 rounded-2xl border border-cyan-400/35 bg-[#091445] flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-extrabold text-cyan-200 flex items-center gap-2">
                <Users className="w-4 h-4" />
                <span>{isAr ? 'غرف متاحة للانضمام الآن' : 'Open Rooms Waiting'}</span>
              </h4>
              <button
                type="button"
                onClick={() => void refreshOpenRooms()}
                className="p-1.5 rounded-lg border border-white/15 hover:bg-white/10 text-cyan-200 cursor-pointer"
                aria-label={isAr ? 'تحديث' : 'Refresh'}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingRooms ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {openRooms.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-8 text-xs font-bold text-blue-200/70 gap-2">
                <Radio className="w-6 h-6 text-cyan-400/60" />
                <span>
                  {isAr
                    ? 'لا توجد غرف مفتوحة حالياً. أنشئ غرفة وشارك رابط الدعوة مع صديقك!'
                    : 'No open rooms yet. Create one and share the invite link with your friend!'}
                </span>
              </div>
            ) : (
              <div className="flex flex-col gap-2 max-h-56 overflow-y-auto pitch-scroll">
                {openRooms.map((r) => {
                  const t = getTeamById(r.hostTeamId);
                  return (
                    <div
                      key={r.code}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#060f36] border border-white/15"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-[10px] font-black text-white shrink-0 border border-white/30"
                          style={{ backgroundColor: t.primary }}
                        >
                          {t.shortName.slice(0, 3)}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold truncate">{r.hostName}</div>
                          <div className="text-[10px] text-cyan-200/80 font-bold tabular-nums">
                            {r.code} · {r.mode} · {r.weather}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleJoin(r.code)}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-[#051034] font-black text-xs cursor-pointer shrink-0"
                      >
                        {isAr ? 'دخول' : 'Join'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
