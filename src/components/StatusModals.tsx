import type { Language } from '../game/i18n';
import { getChildhoodStory } from '../game/stories';
import type { HudSnapshot } from '../game/types';

interface StatusModalsProps {
  lang: Language;
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  onRevive: () => void;
  onDeclineRevive: () => void;
  onOpenCollection: () => void;
  onOpenShop: () => void;
}

export function StatusModals({
  lang,
  hud,
  onResume,
  onRestart,
  onReturnTitle,
  onRevive,
  onDeclineRevive,
  onOpenCollection,
  onOpenShop,
}: StatusModalsProps) {
  if (hud.phase === 'title' || hud.phase === 'playing') return null;

  const isEn = lang === 'en';
  const story = getChildhoodStory(hud.mapId);
  const canAffordRevive = hud.coins >= hud.reviveCost;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#1E1B18]/55 animate-hb-fade">
      {hud.phase === 'paused' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-title"
          className="w-full max-w-sm max-h-[92vh] overflow-y-auto touch-pan-y overscroll-contain rounded-xl hb-paper-surface border-2 border-[#1E1B18] shadow-[0_6px_0_#1E1B18] p-5 sm:p-6 text-center animate-hb-panel"
        >
          <h2 id="pause-title" className="font-bengali-display font-bold text-2xl text-[#1E1B18]">
            {isEn ? 'Taking a Breather' : 'একটু জিরিয়ে নেওয়া'}
          </h2>
          <div className="hb-kantha-rule w-14 mx-auto my-2" aria-hidden="true" />
          <p className="text-sm font-bold text-[#5C5042]">
            {isEn
              ? `${hud.mapName} (${story.childNameEn}) · ${hud.districtName}`
              : `${hud.mapNameBn} (${story.childNameBn}) · ${hud.districtNameBn}`}{' '}
            · {hud.distanceTiles} {isEn ? 'm' : 'মি'}
          </p>
          <p className="mt-1 text-xs font-medium text-[#5C5042]">
            {isEn ? story.pauseNoteEn : story.pauseNoteBn}
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="w-full py-3 rounded-lg bg-[#174E3B] hover:bg-[#113B2C] text-[#F5EEDB] font-display font-extrabold text-base border-2 border-[#1E1B18] shadow-[0_3px_0_#1E1B18] cursor-pointer"
            >
              {isEn ? 'Resume Run' : 'দৌড় চালিয়ে যাই'}
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="w-full py-2.5 rounded-lg bg-[#EAE0C8] hover:bg-[#DFD2B4] text-[#1E1B18] font-display font-extrabold text-sm border-2 border-[#1E1B18] shadow-[0_3px_0_#1E1B18] cursor-pointer"
            >
              {isEn ? 'Restart' : 'আবার শুরু'}
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="w-full py-2.5 rounded-lg bg-[#FAF5E8] hover:bg-[#EAE0C8] text-[#1E1B18] font-bold text-sm border-2 border-[#1E1B18] cursor-pointer"
            >
              {isEn ? 'Back to Home' : 'মূল পাতায় ফিরি'}
            </button>
          </div>
        </div>
      )}

      {hud.phase === 'revive' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="revive-title"
          className="w-full max-w-md max-h-[92vh] overflow-y-auto touch-pan-y overscroll-contain rounded-xl hb-paper-surface border-2 border-[#1E1B18] shadow-[0_6px_0_#1E1B18] p-5 sm:p-6 text-center animate-hb-panel"
        >
          <h2 id="revive-title" className="font-bengali-display font-bold text-2xl text-[#A84432]">
            {isEn ? 'Bounce Back?' : 'আবার উঠে দাঁড়াবেন?'}
          </h2>
          <div className="hb-kantha-rule w-14 mx-auto my-2" aria-hidden="true" />
          <p className="text-sm font-bold text-[#5C5042]">
            {isEn ? (
              <>
                Continue from checkpoint <span className="text-[#1E1B18]">{hud.lastCheckpointName}</span>.
              </>
            ) : (
              <>
                শেষ চেকপয়েন্ট <span className="text-[#1E1B18]">{hud.lastCheckpointName}</span> থেকে দৌড় শুরু করতে পারেন।
              </>
            )}
          </p>

          <div className="mt-5 grid grid-cols-2 gap-3 text-left">
            <div className="p-3 rounded-xl bg-[#EAE0C8] border-2 border-[#1E1B18]/80">
              <div className="text-xs font-bold text-[#5C5042]">
                {isEn ? 'Revive Cost' : 'প্রয়োজন'}
              </div>
              <div className="font-mono-num text-xl font-extrabold text-[#1E1B18]">
                {hud.reviveCost} {isEn ? 'Coins' : 'কয়েন'}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#174E3B]/12 border-2 border-[#1E1B18]/80">
              <div className="text-xs font-bold text-[#5C5042]">
                {isEn ? 'Your Coins' : 'আপনার কয়েন'}
              </div>
              <div className="font-mono-num text-xl font-extrabold text-[#1E1B18]">
                {hud.coins} {isEn ? 'Coins' : 'কয়েন'}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              disabled={!canAffordRevive}
              onClick={onRevive}
              className={`w-full py-3 rounded-lg font-display font-extrabold text-base border-2 border-[#1E1B18] shadow-[0_3px_0_#1E1B18] ${
                canAffordRevive
                  ? 'bg-[#174E3B] hover:bg-[#113B2C] text-[#F5EEDB] cursor-pointer'
                  : 'bg-[#EAE0C8] text-[#5C5042] cursor-not-allowed shadow-none'
              }`}
            >
              {canAffordRevive
                ? isEn
                  ? `Bounce Back (-${hud.reviveCost} Coins)`
                  : `উঠে দাঁড়াই (-${hud.reviveCost} কয়েন)`
                : isEn
                  ? `Need ${hud.reviveCost - hud.coins} More Coins`
                  : `আরও ${hud.reviveCost - hud.coins} কয়েন প্রয়োজন`}
            </button>
            <button
              type="button"
              onClick={onDeclineRevive}
              className="w-full py-2.5 rounded-lg bg-[#FAF5E8] hover:bg-[#EAE0C8] text-[#1E1B18] font-bold text-sm border-2 border-[#1E1B18] cursor-pointer"
            >
              {isEn ? 'End Run' : 'দৌড় শেষ করি'}
            </button>
          </div>
        </div>
      )}

      {hud.phase === 'gameover' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gameover-title"
          className="w-full max-w-md max-h-[92vh] overflow-y-auto touch-pan-y overscroll-contain rounded-xl hb-paper-surface border-2 border-[#1E1B18] shadow-[0_6px_0_#1E1B18] p-5 sm:p-6 text-center animate-hb-panel"
        >
          <h2 id="gameover-title" className="font-bengali-display font-bold text-2xl text-[#A84432]">
            {isEn ? 'Sack Tumbled!' : 'পড়ে যাওয়া শেষ নয়!'}
          </h2>
          <div className="hb-kantha-rule w-14 mx-auto my-2" aria-hidden="true" />
          <p className="text-sm font-bold text-[#5C5042]">
            {isEn
              ? `${story.childNameEn} · ${story.tumbleNoteEn}`
              : `${story.childNameBn} · ${story.tumbleNoteBn}`}
          </p>

          <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="p-2.5 rounded-xl bg-[#EAE0C8] border-2 border-[#1E1B18]/80">
              <div className="text-xs font-bold text-[#5C5042]">{isEn ? 'Score' : 'স্কোর'}</div>
              <div className="font-mono-num text-lg font-extrabold text-[#1E1B18]">
                {hud.score}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#FAF5E8] border-2 border-[#1E1B18]/80">
              <div className="text-xs font-bold text-[#5C5042]">{isEn ? 'Distance' : 'দূরত্ব'}</div>
              <div className="font-mono-num text-lg font-extrabold text-[#1E1B18]">
                {hud.distanceTiles} {isEn ? 'm' : 'মি'}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#A84432]/12 border-2 border-[#1E1B18]/80">
              <div className="text-xs font-bold text-[#5C5042]">{isEn ? 'Gold' : 'ঐতিহ্য মুদ্রা'}</div>
              <div className="font-mono-num text-lg font-extrabold text-[#1E1B18]">
                {hud.gold}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#174E3B]/12 border-2 border-[#1E1B18]/80">
              <div className="text-xs font-bold text-[#5C5042]">{isEn ? 'Coins' : 'কয়েন'}</div>
              <div className="font-mono-num text-lg font-extrabold text-[#1E1B18]">
                {hud.coins}
              </div>
            </div>
          </div>

          {/* Reflex Mode Performance Report */}
          <div
            data-testid="reflex-performance-report"
            className="mt-3 p-2.5 rounded-xl bg-[#1E3148]/8 border border-[#1E1B18]/35 text-left"
          >
            <div className="flex items-center justify-between text-[11px] font-extrabold text-[#174E3B] mb-1.5">
              <span>{isEn ? 'Reflex Performance' : 'রিফ্লেক্স পারফরম্যান্স'}</span>
              <span className="font-mono-num text-[#A84432]">
                {isEn ? 'Reflex Score' : 'রিফ্লেক্স স্কোর'}: {hud.runStats.reflexScore}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 text-center">
              <div className="px-2 py-1.5 rounded-lg bg-[#FAF5E8] border border-[#1E1B18]/25">
                <div className="text-[10px] font-bold text-[#5C5042]">
                  {isEn ? 'Avoided' : 'এড়িয়েছেন'}
                </div>
                <div className="font-mono-num text-sm font-extrabold text-[#1E1B18]">
                  {hud.runStats.obstaclesAvoided}
                </div>
              </div>
              <div className="px-2 py-1.5 rounded-lg bg-[#FAF5E8] border border-[#1E1B18]/25">
                <div className="text-[10px] font-bold text-[#5C5042]">
                  {isEn ? 'Best Combo' : 'সেরা কম্বো'}
                </div>
                <div className="font-mono-num text-sm font-extrabold text-[#174E3B]">
                  {hud.runStats.bestCombo}x
                </div>
              </div>
              <div className="px-2 py-1.5 rounded-lg bg-[#FAF5E8] border border-[#1E1B18]/25">
                <div className="text-[10px] font-bold text-[#5C5042]">
                  {isEn ? 'Accuracy' : 'নির্ভুলতা'}
                </div>
                <div className="font-mono-num text-sm font-extrabold text-[#1E1B18]">
                  {hud.runStats.accuracyPct}%
                </div>
              </div>
            </div>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5 text-[10px] font-bold text-[#5C5042] text-center">
              <span>
                {isEn ? 'Response Pace' : 'খেলার সাড়া'}:{' '}
                <strong className="font-mono-num text-[#1E1B18]">
                  {hud.runStats.avgReactionMs > 0 ? `${hud.runStats.avgReactionMs}ms` : '—'}
                </strong>
              </span>
              <span>
                {isEn ? 'Jumps' : 'লাফ'}:{' '}
                <strong className="font-mono-num text-[#1E1B18]">
                  {hud.runStats.successfulJumps}
                </strong>
              </span>
              <span>
                {isEn ? 'Drops' : 'নিচে নামা'}:{' '}
                <strong className="font-mono-num text-[#1E1B18]">
                  {hud.runStats.successfulFastFalls}
                </strong>
              </span>
            </div>
          </div>

          <div className="mt-2.5 px-3 py-2 rounded-xl bg-[#FAF5E8] border border-[#1E1B18]/30 flex items-center justify-between text-xs font-bold text-[#5C5042]">
            <span>
              {isEn ? 'Total Coins' : 'মোট কয়েন'}:{' '}
              <span className="font-mono-num text-[#1E1B18]">{hud.walletCoins}</span>
            </span>
            <span>
              {isEn ? 'Total Distance' : 'মোট দূরত্ব'}:{' '}
              <span className="font-mono-num text-[#1E1B18]">
                {Math.floor(hud.lifetimeDistanceMetres).toLocaleString()} {isEn ? 'm' : 'মি'}
              </span>
            </span>
          </div>

          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="w-full py-3 rounded-lg bg-[#A84432] hover:bg-[#913727] text-[#F5EEDB] font-display font-extrabold text-base border-2 border-[#1E1B18] shadow-[0_3px_0_#1E1B18] cursor-pointer"
            >
              {isEn ? 'Play Again' : 'আবার খেলি'}
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onOpenShop}
                className="w-full py-2.5 rounded-lg bg-[#EAE0C8] hover:bg-[#DFD2B4] text-[#1E1B18] font-extrabold text-xs sm:text-sm border-2 border-[#1E1B18] cursor-pointer"
              >
                {isEn ? 'Basta Shop' : 'বস্তার হাট'}
              </button>
              <button
                type="button"
                onClick={onOpenCollection}
                className="w-full py-2.5 rounded-lg bg-[#FAF5E8] hover:bg-[#EAE0C8] text-[#1E1B18] font-extrabold text-xs sm:text-sm border-2 border-[#1E1B18] cursor-pointer"
              >
                {isEn ? 'Collection' : 'আমার সংগ্রহ'}
              </button>
            </div>
            <button
              type="button"
              onClick={onReturnTitle}
              className="w-full py-2.5 rounded-lg bg-[#EAE0C8]/70 hover:bg-[#EAE0C8] text-[#1E1B18] font-bold text-sm border border-[#1E1B18]/75 cursor-pointer"
            >
              {isEn ? 'Back to Home' : 'মূল পাতায় ফিরি'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
