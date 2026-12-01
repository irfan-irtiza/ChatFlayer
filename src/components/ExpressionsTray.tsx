import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { Search, Smile, Sticker, Film, Plus, X, Sparkles, Loader2, RefreshCw } from 'lucide-react';
import {
  EMOJI_CATEGORIES,
  SKIN_TONES,
  STICKER_PACKS,
  GIF_CATALOG,
  StickerItem,
  GifItem,
  createIllustratedSticker
} from '../data/expressionsCatalog';

interface ExpressionsTrayProps {
  initialTab?: 'emojis' | 'gifs' | 'stickers';
  onSelectEmoji: (emoji: string) => void;
  onSelectSticker: (sticker: StickerItem) => void;
  onSelectGif: (gif: GifItem) => void;
  onClose: () => void;
}

// Global GIF & Sticker Engine Configuration
const GIPHY_API_KEY = (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_GIPHY_API_KEY) || '';
const PAGE_SIZE = 24;

interface CategoryChip {
  id: string;
  label: string;
  query: string;
}

const GIF_CHIPS: CategoryChip[] = [
  { id: 'trending', label: '🔥 Trending', query: '' },
  { id: 'memes', label: '😂 Memes', query: 'meme' },
  { id: 'anime', label: '✨ Anime', query: 'anime' },
  { id: 'love', label: '❤️ Love', query: 'love' },
  { id: 'gaming', label: '🎮 Gaming', query: 'gaming' },
  { id: 'movies', label: '🍿 Movies', query: 'movie' },
  { id: 'cats', label: '🐱 Cats & Dogs', query: 'cat cute' },
  { id: 'party', label: '🎉 Party', query: 'party celebration' },
  { id: 'reactions', label: '👏 Reactions', query: 'reaction applause' },
  { id: 'shock', label: '🤯 Shock & OMG', query: 'omg shock' },
  { id: 'sports', label: '⚽ Sports', query: 'sports goal' },
  { id: 'dance', label: '💃 Dance', query: 'dance vibing' },
  { id: 'sleep', label: '😴 Mood', query: 'mood tired' }
];

const STICKER_CHIPS: CategoryChip[] = [
  { id: 'trending-stickers', label: '✨ Global Trending', query: '' },
  { id: 'meme-stickers', label: '😂 Meme Stickers', query: 'meme sticker' },
  { id: 'anime-stickers', label: '🌸 Anime & Chibi', query: 'anime sticker' },
  { id: 'cats-stickers', label: '🐱 Cats & Animals', query: 'cat sticker' },
  { id: 'love-stickers', label: '❤️ Hearts & Love', query: 'love sticker' },
  { id: 'reactions-stickers', label: '💬 Reactions', query: 'reaction sticker' },
  { id: 'gaming-stickers', label: '🎮 Gaming', query: 'gaming sticker' },
  { id: 'party-stickers', label: '🎉 Party', query: 'party sticker' },
  { id: 'curated-packs', label: '📦 Curated Packs', query: '__curated__' },
  { id: 'custom-maker', label: '🎨 Custom Studio', query: '__custom__' }
];

export const ExpressionsTray: React.FC<ExpressionsTrayProps> = ({
  initialTab = 'emojis',
  onSelectEmoji,
  onSelectSticker,
  onSelectGif,
  onClose
}) => {
  const [activeTab, setActiveTab] = useState<'emojis' | 'gifs' | 'stickers'>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');

  // Synchronize activeTab whenever initialTab changes from parent
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Emoji State
  const [selectedEmojiPackId, setSelectedEmojiPackId] = useState<string>(EMOJI_CATEGORIES[0].id);
  const [selectedSkinTone, setSelectedSkinTone] = useState<string>('');
  const [recentEmojis, setRecentEmojis] = useState<string[]>([
    '😂', '❤️', '🔥', '🚀', '🎉', '🙌', '✨', '💯', '🤩', '🫡', '🫶', '⚡', '🥹', '💀', '👀', '😎', '💃', '😴'
  ]);

  // GIF Engine State (Live Global Search)
  const [selectedGifChip, setSelectedGifChip] = useState<string>('trending');
  const [onlineGifs, setOnlineGifs] = useState<GifItem[]>([]);
  const [gifOffset, setGifOffset] = useState(0);
  const [isLoadingGifs, setIsLoadingGifs] = useState(false);
  const [isLoadingMoreGifs, setIsLoadingMoreGifs] = useState(false);
  const [hasMoreGifs, setHasMoreGifs] = useState(true);

  // Sticker Engine State (Live Global Transparent Stickers)
  const [selectedStickerChip, setSelectedStickerChip] = useState<string>('trending-stickers');
  const [onlineStickers, setOnlineStickers] = useState<StickerItem[]>([]);
  const [stickerOffset, setStickerOffset] = useState(0);
  const [isLoadingStickers, setIsLoadingStickers] = useState(false);
  const [isLoadingMoreStickers, setIsLoadingMoreStickers] = useState(false);
  const [hasMoreStickers, setHasMoreStickers] = useState(true);

  // Curated Sticker State
  const [selectedStickerPackId, setSelectedStickerPackId] = useState<string>(STICKER_PACKS[0].id);
  const [customStickers, setCustomStickers] = useState<StickerItem[]>([]);
  const [customEmojiInput, setCustomEmojiInput] = useState('🚀');
  const [customCaptionInput, setCustomCaptionInput] = useState('SHIP IT!');
  const [customGradIndex, setCustomGradIndex] = useState(0);

  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  const CUSTOM_GRADIENTS: [string, string][] = [
    ['#0A0A0C', '#27272A'],
    ['#18181B', '#52525B'],
    ['#27272A', '#71717A'],
    ['#000000', '#3F3F46']
  ];

  // Helper to fetch GIFs from GIPHY
  const fetchGifs = useCallback(
    async (query: string, offset: number, append: boolean = false) => {
      if (!GIPHY_API_KEY) {
        setHasMoreGifs(false);
        return;
      }
      if (offset === 0) {
        setIsLoadingGifs(true);
      } else {
        setIsLoadingMoreGifs(true);
      }

      try {
        const endpoint = query.trim()
          ? `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_API_KEY}&q=${encodeURIComponent(
              query.trim()
            )}&limit=${PAGE_SIZE}&offset=${offset}&rating=g`
          : `https://api.giphy.com/v1/gifs/trending?api_key=${GIPHY_API_KEY}&limit=${PAGE_SIZE}&offset=${offset}&rating=g`;

        const res = await fetch(endpoint);
        if (!res.ok) throw new Error('Network error');
        const data = await res.json();
        const items: GifItem[] = (data.data || []).map((item: any) => ({
          id: item.id,
          title: item.title || 'Animated GIF',
          category: query || 'trending',
          url:
            item.images?.downsized_medium?.url ||
            item.images?.fixed_height?.url ||
            item.images?.original?.url,
          keywords: item.title || query
        }));

        setOnlineGifs((prev) => (append ? [...prev, ...items] : items));
        setHasMoreGifs(items.length >= PAGE_SIZE);
      } catch (err) {
        console.warn('GIPHY fetch failed, using offline catalog fallback:', err);
        if (!append) {
          setOnlineGifs(GIF_CATALOG);
        }
      } finally {
        setIsLoadingGifs(false);
        setIsLoadingMoreGifs(false);
      }
    },
    []
  );

  // Helper to fetch transparent stickers from GIPHY
  const fetchStickers = useCallback(
    async (query: string, offset: number, append: boolean = false) => {
      if (!GIPHY_API_KEY) {
        setHasMoreStickers(false);
        return;
      }
      if (offset === 0) {
        setIsLoadingStickers(true);
      } else {
        setIsLoadingMoreStickers(true);
      }

      try {
        const endpoint = query.trim()
          ? `https://api.giphy.com/v1/stickers/search?api_key=${GIPHY_API_KEY}&q=${encodeURIComponent(
              query.trim()
            )}&limit=${PAGE_SIZE}&offset=${offset}&rating=g`
          : `https://api.giphy.com/v1/stickers/trending?api_key=${GIPHY_API_KEY}&limit=${PAGE_SIZE}&offset=${offset}&rating=g`;

        const res = await fetch(endpoint);
        if (!res.ok) throw new Error('Network error');
        const data = await res.json();
        const items: StickerItem[] = (data.data || []).map((item: any) => ({
          id: item.id,
          packId: 'giphy-earth',
          title: item.title || 'Animated Sticker',
          url:
            item.images?.fixed_height?.url ||
            item.images?.downsized_medium?.url ||
            item.images?.original?.url,
          keywords: item.title || query
        }));

        setOnlineStickers((prev) => (append ? [...prev, ...items] : items));
        setHasMoreStickers(items.length >= PAGE_SIZE);
      } catch (err) {
        console.warn('GIPHY sticker fetch failed:', err);
      } finally {
        setIsLoadingStickers(false);
        setIsLoadingMoreStickers(false);
      }
    },
    []
  );

  // Debounced search / chip change effect for GIFs
  useEffect(() => {
    if (activeTab !== 'gifs') return;
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    const activeQuery =
      searchQuery.trim() ||
      GIF_CHIPS.find((c) => c.id === selectedGifChip)?.query ||
      '';

    if (!searchQuery.trim()) {
      setGifOffset(0);
      fetchGifs(activeQuery, 0, false);
      return;
    }

    debounceTimerRef.current = setTimeout(() => {
      setGifOffset(0);
      fetchGifs(activeQuery, 0, false);
    }, 250);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [activeTab, searchQuery, selectedGifChip, fetchGifs]);

  // Debounced search / chip change effect for Stickers
  useEffect(() => {
    if (activeTab !== 'stickers') return;
    if (selectedStickerChip === 'curated-packs' || selectedStickerChip === 'custom-maker') return;

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    const activeQuery =
      searchQuery.trim() ||
      STICKER_CHIPS.find((c) => c.id === selectedStickerChip)?.query ||
      '';

    if (!searchQuery.trim()) {
      setStickerOffset(0);
      fetchStickers(activeQuery, 0, false);
      return;
    }

    debounceTimerRef.current = setTimeout(() => {
      setStickerOffset(0);
      fetchStickers(activeQuery, 0, false);
    }, 250);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [activeTab, searchQuery, selectedStickerChip, fetchStickers]);

  const handleLoadMoreGifs = () => {
    const nextOffset = gifOffset + PAGE_SIZE;
    setGifOffset(nextOffset);
    const activeQuery =
      searchQuery.trim() ||
      GIF_CHIPS.find((c) => c.id === selectedGifChip)?.query ||
      '';
    fetchGifs(activeQuery, nextOffset, true);
  };

  const handleLoadMoreStickers = () => {
    const nextOffset = stickerOffset + PAGE_SIZE;
    setStickerOffset(nextOffset);
    const activeQuery =
      searchQuery.trim() ||
      STICKER_CHIPS.find((c) => c.id === selectedStickerChip)?.query ||
      '';
    fetchStickers(activeQuery, nextOffset, true);
  };

  const applySkinTone = (emoji: string): string => {
    if (!selectedSkinTone) return emoji;
    const skinModifiable = [
      '👋', '🤚', '🖐️', '✋', '🖖', '👌', '🤌', '🤏', '✌️', '🤞', '🫰', '🤟', '🤘', '🤙',
      '👈', '👉', '👆', '🖕', '👇', '☝️', '🫵', '👍', '👎', '✊', '👊', '🤛', '🤜', '👏',
      '🙌', '🫶', '👐', '🤲', '🤝', '🙏', '✍️', '💅', '🤳', '💪'
    ];
    if (skinModifiable.includes(emoji)) {
      return emoji.replace(/\uFE0F/g, '') + selectedSkinTone;
    }
    return emoji;
  };

  const handlePickEmoji = (rawEmoji: string) => {
    const finalEmoji = applySkinTone(rawEmoji);
    onSelectEmoji(finalEmoji);
    setRecentEmojis((prev) => {
      const next = [finalEmoji, ...prev.filter((e) => e !== finalEmoji)].slice(0, 18);
      return next;
    });
  };

  const activeStickerPack = useMemo(() => {
    return STICKER_PACKS.find((p) => p.id === selectedStickerPackId) || STICKER_PACKS[0];
  }, [selectedStickerPackId]);

  const displayedCuratedStickers = useMemo(() => {
    const baseList =
      selectedStickerPackId === 'custom'
        ? customStickers
        : activeStickerPack.stickers;
    if (!searchQuery.trim()) return baseList;
    const q = searchQuery.toLowerCase();
    return STICKER_PACKS.flatMap((p) => p.stickers)
      .concat(customStickers)
      .filter((s) => s.title.toLowerCase().includes(q) || s.keywords.toLowerCase().includes(q));
  }, [selectedStickerPackId, activeStickerPack, customStickers, searchQuery]);

  const handleCreateCustomSticker = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customCaptionInput.trim()) return;
    const [c1, c2] = CUSTOM_GRADIENTS[customGradIndex % CUSTOM_GRADIENTS.length];
    const newSticker: StickerItem = {
      id: `custom-${Date.now()}`,
      packId: 'custom',
      title: customCaptionInput.toUpperCase(),
      keywords: `${customCaptionInput.toLowerCase()} custom`,
      url: createIllustratedSticker(
        c1,
        c2,
        '#FFFFFF',
        customEmojiInput || '✨',
        'CUSTOM',
        customCaptionInput.toUpperCase()
      )
    };
    setCustomStickers((prev) => [newSticker, ...prev]);
    onSelectSticker(newSticker);
  };

  return (
    <div className="w-[calc(100vw-1.5rem)] sm:w-[440px] md:w-[480px] max-w-[480px] h-[480px] max-h-[82vh] bg-white dark:bg-[#0B0B0D] border border-zinc-200 dark:border-zinc-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden z-40 animate-in fade-in slide-in-from-bottom-2 duration-150">
      {/* Top Header Mode Switcher Bar: Emojis | GIFs | Stickers */}
      <div className="px-3 pt-2.5 pb-2 bg-zinc-50 dark:bg-[#141418] border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 shrink-0">
        <div className="segmented-track flex-1">
          <button
            type="button"
            onClick={() => {
              setActiveTab('emojis');
              setSearchQuery('');
            }}
            className={`segmented-tab flex-1 ${
              activeTab === 'emojis' ? 'segmented-tab-active' : ''
            }`}
          >
            <Smile className="w-3.5 h-3.5" />
            <span>Emojis</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('gifs');
              setSearchQuery('');
            }}
            className={`segmented-tab flex-1 ${
              activeTab === 'gifs' ? 'segmented-tab-active' : ''
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            <span>GIFs</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('stickers');
              setSearchQuery('');
            }}
            className={`segmented-tab flex-1 ${
              activeTab === 'stickers' ? 'segmented-tab-active' : ''
            }`}
          >
            <Sticker className="w-3.5 h-3.5" />
            <span>Stickers</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="btn-icon-sm"
          title="Close picker"
          aria-label="Close expressions picker"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Dynamic Search Bar with Real-time hint */}
      <div className="px-3 py-2 border-b border-zinc-100 dark:border-zinc-800 flex items-center space-x-2 shrink-0">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-zinc-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              activeTab === 'emojis'
                ? 'Search all emojis (e.g. fire, heart, party)...'
                : activeTab === 'gifs'
                ? 'Search every single GIF on Earth (e.g. cat, messi, anime)...'
                : 'Search every Sticker on Earth (e.g. pepe, doge, love, dance)...'
            }
            className="w-full pl-8 pr-7 py-1.5 text-xs bg-zinc-100 dark:bg-[#141418] rounded-xl text-zinc-950 dark:text-white placeholder-zinc-400 focus:outline-none border border-transparent focus:border-zinc-950 dark:focus:border-white"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-2 text-zinc-400 hover:text-zinc-600 dark:hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Skin Tone Selector when in Emoji mode */}
        {activeTab === 'emojis' && (
          <div className="flex items-center space-x-1 bg-zinc-100 dark:bg-[#141418] px-1.5 py-1 rounded-xl shrink-0">
            {SKIN_TONES.map((tone) => (
              <button
                key={tone.id}
                type="button"
                onClick={() => setSelectedSkinTone(tone.modifier)}
                style={{ backgroundColor: tone.swatch }}
                className={`w-4 h-4 rounded-full ${
                  selectedSkinTone === tone.modifier
                    ? 'ring-2 ring-offset-1 ring-black dark:ring-white scale-110'
                    : 'opacity-70 hover:opacity-100'
                }`}
                title={`Skin tone: ${tone.label}`}
              />
            ))}
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: ALL UNICODE EMOJIS                                                */}
      {/* ========================================================================= */}
      {activeTab === 'emojis' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Category Icon Strip */}
          <div className="px-2 py-1.5 bg-zinc-50 dark:bg-[#141418] border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between shrink-0 overflow-x-auto no-scrollbar">
            {EMOJI_CATEGORIES.map((pack) => (
              <button
                key={pack.id}
                type="button"
                onClick={() => setSelectedEmojiPackId(pack.id)}
                className={`px-2 py-1 rounded-lg text-sm flex items-center space-x-1 cursor-pointer transition ${
                  selectedEmojiPackId === pack.id
                    ? 'bg-black text-white dark:bg-white dark:text-black shadow-xs'
                    : 'opacity-75 hover:opacity-100 hover:bg-zinc-200/50 dark:hover:bg-zinc-800'
                }`}
                title={pack.name}
              >
                <span>{pack.icon}</span>
              </button>
            ))}
          </div>

          {/* Scrollable Emoji Grid */}
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {/* Frequently Used Row */}
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                Frequently Used
              </p>
              <div className="grid grid-cols-9 gap-1">
                {recentEmojis.map((emoji, i) => (
                  <button
                    key={`${emoji}-${i}`}
                    type="button"
                    onClick={() => handlePickEmoji(emoji)}
                    className="h-8 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center text-lg hover:scale-120 transition cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            {/* Active or Filtered Emoji Packs */}
            {EMOJI_CATEGORIES.filter((p) =>
              searchQuery.trim()
                ? p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  p.emojis.some((e) => e.keywords.toLowerCase().includes(searchQuery.toLowerCase()))
                : p.id === selectedEmojiPackId
            ).map((pack) => {
              const emojisToShow = searchQuery.trim()
                ? pack.emojis.filter((e) =>
                    e.keywords.toLowerCase().includes(searchQuery.toLowerCase())
                  )
                : pack.emojis;
              return (
                <div key={pack.id}>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-950 dark:text-white mb-1.5 flex items-center space-x-1">
                    <span>{pack.icon}</span>
                    <span>
                      {pack.name} ({emojisToShow.length})
                    </span>
                  </p>
                  <div className="grid grid-cols-9 gap-1">
                    {emojisToShow.map((item, idx) => {
                      const toned = applySkinTone(item.char);
                      return (
                        <button
                          key={`${pack.id}-${idx}`}
                          type="button"
                          onClick={() => handlePickEmoji(item.char)}
                          className="h-8 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center text-lg hover:scale-120 transition cursor-pointer"
                          title={item.keywords}
                        >
                          {toned}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: EVERY SINGLE GIF ON EARTH (Live GIPHY Global Search & Trending)    */}
      {/* ========================================================================= */}
      {activeTab === 'gifs' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Quick GIF Category Chips */}
          <div className="px-3 py-1.5 bg-zinc-50 dark:bg-[#141418] border-b border-zinc-100 dark:border-zinc-800 flex items-center space-x-1.5 overflow-x-auto no-scrollbar shrink-0">
            {GIF_CHIPS.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => {
                  setSelectedGifChip(chip.id);
                  setSearchQuery('');
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer transition ${
                  selectedGifChip === chip.id && !searchQuery
                    ? 'bg-black text-white dark:bg-white dark:text-black shadow-xs'
                    : 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-300/80'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Results Stream / Infinite GIF Grid */}
          <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
            {isLoadingGifs ? (
              <div className="grid grid-cols-2 gap-2">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-28 rounded-2xl bg-zinc-100 dark:bg-zinc-800/60 animate-pulse border border-zinc-200/60 dark:border-zinc-800"
                  />
                ))}
              </div>
            ) : onlineGifs.length === 0 ? (
              <div className="h-48 flex flex-col items-center justify-center text-center p-4">
                <Film className="w-8 h-8 text-zinc-400 mb-2 opacity-50" />
                <p className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
                  No GIFs found for &quot;{searchQuery}&quot;
                </p>
                <p className="text-[10px] text-zinc-500 mt-1">
                  Try searching for emotions, movie stars, anime, or gaming memes.
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2">
                  {onlineGifs.map((gif, index) => (
                    <button
                      key={`${gif.id}-${index}`}
                      type="button"
                      onClick={() => onSelectGif(gif)}
                      className="group relative h-28 rounded-2xl overflow-hidden bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:ring-2 hover:ring-black dark:hover:ring-white transition shadow-xs cursor-pointer"
                    >
                      <img
                        src={gif.url}
                        alt={gif.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-200"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent flex items-end justify-between p-2">
                        <span className="text-[10px] font-semibold text-white truncate max-w-[80%]">
                          {gif.title}
                        </span>
                        <span className="px-1 py-0.5 rounded bg-black/80 text-white font-mono text-[8px] font-bold uppercase shrink-0">
                          GIF
                        </span>
                      </div>
                    </button>
                  ))}
                </div>

                {/* Load More Button */}
                {hasMoreGifs && (
                  <div className="pt-2 pb-1 text-center">
                    <button
                      type="button"
                      onClick={handleLoadMoreGifs}
                      disabled={isLoadingMoreGifs}
                      className="px-4 py-1.5 rounded-full bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-bold transition flex items-center justify-center gap-1.5 mx-auto cursor-pointer"
                    >
                      {isLoadingMoreGifs ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Loading more GIFs...</span>
                        </>
                      ) : (
                        <>
                          <RefreshCw className="w-3 h-3" />
                          <span>Load More GIFs</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Footer Attribution */}
          <div className="px-3 py-1 bg-zinc-50 dark:bg-[#141418] border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-[9px] text-zinc-400 font-mono shrink-0">
            <span>Every single GIF on Earth</span>
            <span className="font-bold">Powered by GIPHY</span>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: EVERY SINGLE STICKER ON EARTH (Live GIPHY Transparent Stickers)    */}
      {/* ========================================================================= */}
      {activeTab === 'stickers' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Sticker Category Chips */}
          <div className="px-3 py-1.5 bg-zinc-50 dark:bg-[#141418] border-b border-zinc-100 dark:border-zinc-800 flex items-center space-x-1.5 overflow-x-auto no-scrollbar shrink-0">
            {STICKER_CHIPS.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => {
                  setSelectedStickerChip(chip.id);
                  if (chip.id !== 'curated-packs' && chip.id !== 'custom-maker') {
                    setSearchQuery('');
                  }
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer transition ${
                  selectedStickerChip === chip.id && !searchQuery
                    ? 'bg-black text-white dark:bg-white dark:text-black shadow-xs'
                    : 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-300/80'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Mode 1: Custom Sticker Studio */}
          {selectedStickerChip === 'custom-maker' ? (
            <form onSubmit={handleCreateCustomSticker} className="flex-1 p-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-950 dark:text-white flex items-center space-x-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-zinc-950 dark:text-white" />
                    <span>Custom Sticker Studio</span>
                  </span>
                  <span className="text-[10px] text-zinc-400 font-mono">Vector SVG</span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold text-zinc-500 mb-1">
                      Center Emoji
                    </label>
                    <input
                      type="text"
                      value={customEmojiInput}
                      onChange={(e) => setCustomEmojiInput(e.target.value)}
                      maxLength={4}
                      className="w-full px-2.5 py-1.5 text-center text-base rounded-lg bg-zinc-100 dark:bg-[#141418] text-zinc-950 dark:text-white border border-zinc-200 dark:border-zinc-800"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-[10px] font-semibold text-zinc-500 mb-1">
                      Sticker Caption
                    </label>
                    <input
                      type="text"
                      value={customCaptionInput}
                      onChange={(e) => setCustomCaptionInput(e.target.value)}
                      maxLength={14}
                      placeholder="e.g. LGTM!"
                      className="w-full px-3 py-1.5 text-xs font-bold uppercase rounded-lg bg-zinc-100 dark:bg-[#141418] text-zinc-950 dark:text-white border border-zinc-200 dark:border-zinc-800"
                    />
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <span className="text-[10px] font-semibold text-zinc-500">Theme:</span>
                  {CUSTOM_GRADIENTS.map(([c1], idx) => (
                    <button
                      key={c1}
                      type="button"
                      onClick={() => setCustomGradIndex(idx)}
                      style={{ backgroundColor: c1 }}
                      className={`w-5 h-5 rounded-full border border-zinc-400 ${
                        customGradIndex === idx ? 'ring-2 ring-offset-1 ring-black dark:ring-white' : 'opacity-70'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="w-full btn-primary !py-2.5"
              >
                Create & Send Sticker
              </button>
            </form>
          ) : selectedStickerChip === 'curated-packs' ? (
            /* Mode 2: Curated Offline Packs (WhatsApp 3D, Cyber Neon, Cats) */
            <div className="flex-1 flex flex-col overflow-hidden">
              <div className="px-2.5 py-1.5 bg-zinc-50 dark:bg-[#141418] border-b border-zinc-100 dark:border-zinc-800 flex items-center space-x-1.5 overflow-x-auto no-scrollbar shrink-0">
                {STICKER_PACKS.map((pack) => (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => setSelectedStickerPackId(pack.id)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-semibold flex items-center space-x-1 whitespace-nowrap cursor-pointer ${
                      selectedStickerPackId === pack.id
                        ? 'bg-black text-white dark:bg-white dark:text-black shadow-xs'
                        : 'bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-300/60'
                    }`}
                  >
                    <span>{pack.icon}</span>
                    <span>{pack.name}</span>
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto p-3">
                <div className="grid grid-cols-4 gap-2.5">
                  {displayedCuratedStickers.map((sticker) => (
                    <button
                      key={sticker.id}
                      type="button"
                      onClick={() => onSelectSticker(sticker)}
                      className="group p-1.5 rounded-2xl bg-zinc-50 dark:bg-[#141418] hover:bg-zinc-200/60 dark:hover:bg-zinc-800 border border-transparent hover:border-zinc-300 dark:hover:border-zinc-700 flex flex-col items-center justify-center cursor-pointer transition"
                      title={sticker.title}
                    >
                      <img
                        src={sticker.url}
                        alt={sticker.title}
                        className="w-16 h-16 object-contain group-hover:scale-110 transition duration-150 drop-shadow-sm"
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* Mode 3: Every Single Sticker on Earth (Live GIPHY Transparent Animated Stickers) */
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {isLoadingStickers ? (
                <div className="grid grid-cols-4 gap-2.5">
                  {Array.from({ length: 12 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="w-full aspect-square rounded-2xl bg-zinc-100 dark:bg-zinc-800/60 animate-pulse border border-zinc-200/60 dark:border-zinc-800"
                    />
                  ))}
                </div>
              ) : onlineStickers.length === 0 ? (
                <div className="h-48 flex flex-col items-center justify-center text-center p-4">
                  <Sticker className="w-8 h-8 text-zinc-400 mb-2 opacity-50" />
                  <p className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
                    No stickers found for &quot;{searchQuery}&quot;
                  </p>
                  <p className="text-[10px] text-zinc-500 mt-1">
                    Try searching for characters, meme stickers, anime, or emotions.
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-4 gap-2.5">
                    {onlineStickers.map((sticker, index) => (
                      <button
                        key={`${sticker.id}-${index}`}
                        type="button"
                        onClick={() => onSelectSticker(sticker)}
                        className="group p-2 rounded-2xl bg-zinc-50 dark:bg-[#141418] hover:bg-zinc-200/60 dark:hover:bg-zinc-800 border border-transparent hover:border-zinc-300 dark:hover:border-zinc-700 flex items-center justify-center cursor-pointer transition shadow-xs"
                        title={sticker.title}
                      >
                        <img
                          src={sticker.url}
                          alt={sticker.title}
                          loading="lazy"
                          className="w-18 h-18 object-contain group-hover:scale-115 transition duration-150 drop-shadow-sm"
                        />
                      </button>
                    ))}
                  </div>

                  {/* Load More Button */}
                  {hasMoreStickers && (
                    <div className="pt-2 pb-1 text-center">
                      <button
                        type="button"
                        onClick={handleLoadMoreStickers}
                        disabled={isLoadingMoreStickers}
                        className="px-4 py-1.5 rounded-full bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-bold transition flex items-center justify-center gap-1.5 mx-auto cursor-pointer"
                      >
                        {isLoadingMoreStickers ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Loading more stickers...</span>
                          </>
                        ) : (
                          <>
                            <RefreshCw className="w-3 h-3" />
                            <span>Load More Stickers</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Footer Attribution */}
          <div className="px-3 py-1 bg-zinc-50 dark:bg-[#141418] border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-[9px] text-zinc-400 font-mono shrink-0">
            <span>Every single Sticker on Earth</span>
            <span className="font-bold">Transparent Animated GIPHY</span>
          </div>
        </div>
      )}
    </div>
  );
};
