import React, { useEffect, useState } from 'react';
import { Check, Copy, Loader2, Navigation, Users, Wifi, WifiOff, X } from 'lucide-react';
import {
  DEFAULT_MULTIPLAYER_URL,
  sanitizeNickname,
  sanitizeRoomCode,
  sanitizeWsUrl,
} from '../game/network';
import type { MultiplayerStatus, RemotePlayerMarker } from '../game/types';

interface MultiplayerModalProps {
  open: boolean;
  status: MultiplayerStatus;
  statusMessage?: string;
  serverUrl: string;
  roomCode: string;
  nickname: string;
  remotePlayers: RemotePlayerMarker[];
  onClose: () => void;
  onConnect: (serverUrl: string, room: string, name: string) => void;
  onDisconnect: () => void;
  onTeleportToPlayer: (playerId: string) => void;
}

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  open,
  status,
  statusMessage,
  serverUrl,
  roomCode,
  nickname,
  remotePlayers,
  onClose,
  onConnect,
  onDisconnect,
  onTeleportToPlayer,
}) => {
  const [roomInput, setRoomInput] = useState(roomCode);
  const [nameInput, setNameInput] = useState(nickname);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setRoomInput(roomCode);
      setNameInput(nickname);
    }
  }, [open, roomCode, nickname]);

  if (!open) return null;

  const isOnline = status === 'connected';
  const isBusy = status === 'connecting' || status === 'reconnecting';
  const validUrl = sanitizeWsUrl(serverUrl) || DEFAULT_MULTIPLAYER_URL;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConnect(validUrl, sanitizeRoomCode(roomInput), sanitizeNickname(nameInput));
  };

  const handleCopyInvite = async () => {
    const shareUrl = new URL(window.location.origin + window.location.pathname);
    shareUrl.searchParams.set('room', sanitizeRoomCode(roomInput));
    if (validUrl !== DEFAULT_MULTIPLAYER_URL) {
      shareUrl.searchParams.set('ws', validUrl);
    }
    try {
      await navigator.clipboard.writeText(shareUrl.toString());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(9, 15, 12, 0.78)' }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Play Online Together"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-white/15 p-4 shadow-2xl sm:p-5"
        style={{ backgroundColor: 'rgba(11, 18, 15, 0.97)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-fuchsia-300" />
            <h2 className="font-display text-base font-bold text-white sm:text-lg">
              Drive Together Online
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-stone-200 transition-colors hover:bg-white/20"
            aria-label="Close multiplayer menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Status Bar */}
        <div className="mb-3 flex items-center justify-between rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-xs">
          <span className="flex items-center gap-2 font-semibold">
            {isOnline ? (
              <>
                <Wifi className="h-4 w-4 text-emerald-400" />
                <span className="text-emerald-300">
                  Connected · {remotePlayers.length + 1} in world
                </span>
              </>
            ) : isBusy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-amber-300" />
                <span className="text-amber-200">
                  {status === 'reconnecting' ? 'Reconnecting...' : 'Connecting...'}
                </span>
              </>
            ) : (
              <>
                <WifiOff className="h-4 w-4 text-stone-400" />
                <span className="text-stone-300">Offline (Solo Mode)</span>
              </>
            )}
          </span>
          {isOnline && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-stone-100 hover:bg-white/20"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-amber-300" />
                  <span>Invite Link</span>
                </>
              )}
            </button>
          )}
        </div>

        {statusMessage && status === 'error' && (
          <p className="mb-3 rounded-xl border border-rose-400/35 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
            {statusMessage}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="mp-nickname"
                className="mb-1 block text-[11px] font-semibold text-stone-300"
              >
                Your Name
              </label>
              <input
                id="mp-nickname"
                type="text"
                maxLength={16}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Dad"
                disabled={isOnline}
                className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder-stone-500 focus:border-fuchsia-400 focus:outline-none disabled:opacity-60"
              />
            </div>
            <div>
              <label
                htmlFor="mp-room"
                className="mb-1 block text-[11px] font-semibold text-stone-300"
              >
                World Code
              </label>
              <input
                id="mp-room"
                type="text"
                maxLength={24}
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value)}
                placeholder="family"
                disabled={isOnline}
                className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder-stone-500 focus:border-fuchsia-400 focus:outline-none disabled:opacity-60"
              />
            </div>
          </div>

          {isOnline ? (
            <div className="space-y-2.5 pt-1">
              <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
                <div className="mb-1.5 text-[11px] font-semibold text-stone-400">
                  Players in “{sanitizeRoomCode(roomInput)}”
                </div>
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-200">
                    <span>{sanitizeNickname(nameInput)} (You)</span>
                  </div>
                  {remotePlayers.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-fuchsia-500/15 px-2.5 py-1.5"
                    >
                      <span className="truncate text-xs font-semibold text-fuchsia-100">
                        {p.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onTeleportToPlayer(p.id);
                          onClose();
                        }}
                        className="flex shrink-0 items-center gap-1 rounded-md bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-stone-950 transition-colors hover:bg-amber-300"
                      >
                        <Navigation className="h-3 w-3 shrink-0" />
                        <span>Go To</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={onDisconnect}
                className="w-full rounded-xl border border-rose-400/40 bg-rose-500/20 py-2.5 text-xs font-bold text-rose-200 transition-colors hover:bg-rose-500/30"
              >
                Leave World
              </button>
            </div>
          ) : (
            <button
              type="submit"
              disabled={!validUrl || isBusy}
              className="w-full rounded-xl bg-fuchsia-400 py-2.5 text-xs font-bold text-stone-950 transition-colors hover:bg-fuchsia-300 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isBusy ? 'Connecting...' : 'Join World'}
            </button>
          )}
        </form>
      </div>
    </div>
  );
};
