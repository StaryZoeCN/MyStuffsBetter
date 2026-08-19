"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import {
  tablesDB,
  storage,
  ID,
  Query,
  Permission,
  Role,
  DATABASE_ID,
  BINDERS_TABLE_ID,
  CARDS_TABLE_ID,
  CARD_IMAGES_BUCKET_ID,
} from "@/lib/appwrite";

interface Card {
  $id: string;
  imageFileId: string;
}

interface BinderWithCards {
  $id: string;
  $createdAt: string;
  $updatedAt: string;
  name: string;
  userId: string;
  cards: Card[];
}

/* Binder color palette for variety */
const BINDER_COLORS = [
  "from-red-800 to-red-950",
  "from-blue-800 to-blue-950",
  "from-emerald-800 to-emerald-950",
  "from-purple-800 to-purple-950",
  "from-amber-700 to-amber-950",
  "from-teal-800 to-teal-950",
  "from-rose-800 to-rose-950",
  "from-indigo-800 to-indigo-950",
];

function getBinderColor(index: number) {
  return BINDER_COLORS[index % BINDER_COLORS.length];
}

function getImageUrl(fileId: string) {
  return storage.getFileView({ bucketId: CARD_IMAGES_BUCKET_ID, fileId });
}

/* ============================================
   Featured Binder (large, center stage)
   ============================================ */
function FeaturedBinder({
  binder,
  colorIndex,
  flipDir,
  onOpen,
  onDelete,
}: {
  binder: BinderWithCards;
  colorIndex: number;
  flipDir: "in" | "out";
  onOpen: () => void;
  onDelete: () => void;
}) {
  const color = getBinderColor(colorIndex);
  const previewCards = binder.cards.slice(0, 4);

  return (
    <div
      className={`binder-cover w-64 sm:w-72 md:w-80 aspect-[3/4] cursor-pointer ${
        flipDir === "in" ? "flip-in" : "flip-out"
      }`}
      onClick={onOpen}
    >
      {/* Spine rings */}
      <div className="binder-spine-rings">
        {[...Array(5)].map((_, i) => (
          <span key={i} />
        ))}
      </div>

      {/* Cover background gradient */}
      <div className={`absolute inset-0 bg-gradient-to-br ${color} z-0`} />

      {/* Card preview (50% opacity) */}
      {previewCards.length > 0 && (
        <div className="binder-card-preview">
          {previewCards.map((card) => (
            <img
              key={card.$id}
              src={getImageUrl(card.imageFileId)}
              alt="Card preview"
              className="opacity-50"
            />
          ))}
          {/* Fill empty slots with placeholders */}
          {[...Array(Math.max(0, 4 - previewCards.length))].map((_, i) => (
            <div
              key={`empty-${i}`}
              className="rounded border border-white/10 bg-white/5"
            />
          ))}
        </div>
      )}

      {/* Title area */}
      <div className="absolute inset-x-0 bottom-0 z-10 p-5 bg-gradient-to-t from-black/70 via-black/30 to-transparent">
        <h3 className="text-xl font-bold text-white drop-shadow-lg leading-tight">
          {binder.name}
        </h3>
        <p className="text-xs text-white/60 mt-1">
          {binder.cards.length} card{binder.cards.length !== 1 ? "s" : ""}
        </p>
      </div>

      {/* Delete button */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        className="absolute top-3 right-3 z-20 w-8 h-8 rounded-full bg-black/40 text-white/70 hover:text-red-400 hover:bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
        title="Delete binder"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

/* ============================================
   Small Binder (secondary row)
   ============================================ */
function SmallBinder({
  binder,
  colorIndex,
  isHighlighted,
  onOpen,
  onDelete,
}: {
  binder: BinderWithCards;
  colorIndex: number;
  isHighlighted: boolean;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const color = getBinderColor(colorIndex);
  const previewCards = binder.cards.slice(0, 4);

  return (
    <div
      className={`binder-cover binder-small w-32 sm:w-36 aspect-[3/4] cursor-pointer group ${
        isHighlighted ? "binder-highlighted" : ""
      }`}
      onClick={onOpen}
    >
      <div className="binder-spine-rings">
        {[...Array(3)].map((_, i) => (
          <span key={i} />
        ))}
      </div>

      <div className={`absolute inset-0 bg-gradient-to-br ${color} z-0`} />

      {previewCards.length > 0 && (
        <div className="binder-card-preview binder-card-preview-small">
          {previewCards.map((card) => (
            <img
              key={card.$id}
              src={getImageUrl(card.imageFileId)}
              alt="Card preview"
            />
          ))}
        </div>
      )}

      <div className="absolute inset-x-0 bottom-0 z-10 p-2.5 bg-gradient-to-t from-black/70 via-black/30 to-transparent">
        <h4 className="text-xs font-bold text-white truncate drop-shadow">
          {binder.name}
        </h4>
      </div>

      <button
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        className="absolute top-1.5 right-1.5 z-20 w-6 h-6 rounded-full bg-black/40 text-white/70 hover:text-red-400 hover:bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
        title="Delete binder"
      >
        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

/* ============================================
   Main Page
   ============================================ */
export default function HomePage() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const [binders, setBinders] = useState<BinderWithCards[]>([]);
  const [newBinderName, setNewBinderName] = useState("");
  const [shareLink, setShareLink] = useState("");
  const [creating, setCreating] = useState(false);
  const [loadingBinders, setLoadingBinders] = useState(true);
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [flipDir, setFlipDir] = useState<"in" | "out">("in");

  const fetchBinders = useCallback(async () => {
    if (!user) return;
    setLoadingBinders(true);
    try {
      const result = await tablesDB.listRows({
        databaseId: DATABASE_ID,
        tableId: BINDERS_TABLE_ID,
        queries: [
          Query.equal("userId", user.$id),
          Query.orderDesc("$updatedAt"),
        ],
      });
      const binderList = result.rows as unknown as BinderWithCards[];

      // Fetch first 4 cards for each binder
      const bindersWithCards = await Promise.all(
        binderList.map(async (binder) => {
          try {
            const cardResult = await tablesDB.listRows({
              databaseId: DATABASE_ID,
              tableId: CARDS_TABLE_ID,
              queries: [
                Query.equal("binderId", binder.$id),
                Query.orderAsc("position"),
                Query.limit(4),
              ],
            });
            return { ...binder, cards: cardResult.rows as unknown as Card[] };
          } catch {
            return { ...binder, cards: [] };
          }
        })
      );

      setBinders(bindersWithCards);
      // Reset featured index if it's out of bounds
      if (featuredIndex >= bindersWithCards.length) {
        setFeaturedIndex(0);
      }
    } catch (err) {
      console.error("Failed to fetch binders:", err);
    } finally {
      setLoadingBinders(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (user) {
      fetchBinders();
    }
  }, [user, fetchBinders]);

  const createBinder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBinderName.trim() || !user) return;
    setCreating(true);
    try {
      await tablesDB.createRow({
        databaseId: DATABASE_ID,
        tableId: BINDERS_TABLE_ID,
        rowId: ID.unique(),
        data: { name: newBinderName.trim(), userId: user.$id },
        permissions: [
          Permission.read(Role.user(user.$id)),
          Permission.update(Role.user(user.$id)),
          Permission.delete(Role.user(user.$id)),
          Permission.read(Role.any()),
        ],
      });
      setNewBinderName("");
      await fetchBinders();
    } catch (err) {
      console.error("Failed to create binder:", err);
    } finally {
      setCreating(false);
    }
  };

  const handleShareLink = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = shareLink.trim();
    if (!trimmed) return;
    const match = trimmed.match(/\/(?:binder|shared)\/([^/?#]+)/);
    if (match) {
      router.push(`/shared/${match[1]}`);
    } else {
      router.push(`/shared/${trimmed}`);
    }
    setShareLink("");
  };

  const handleDeleteBinder = async (binderId: string) => {
    if (!confirm("Delete this binder and all its cards?")) return;
    try {
      await tablesDB.deleteRow({
        databaseId: DATABASE_ID,
        tableId: BINDERS_TABLE_ID,
        rowId: binderId,
      });
      await fetchBinders();
    } catch (err) {
      console.error("Failed to delete binder:", err);
    }
  };

  const cycleBinder = (direction: "prev" | "next") => {
    if (binders.length <= 1) return;
    setFlipDir("out");
    setTimeout(() => {
      setFeaturedIndex((prev) => {
        if (direction === "next") return (prev + 1) % binders.length;
        return (prev - 1 + binders.length) % binders.length;
      });
      setFlipDir("in");
    }, 350);
  };

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-3 border-amber-400 border-t-transparent rounded-full animate-spin" />
          <p className="text-white/50">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  const featuredBinder = binders[featuredIndex];
  const otherBinders = binders.filter((_, i) => i !== featuredIndex);

  return (
    <div className="flex flex-1 flex-col min-h-screen">
      {/* Header */}
      <header className="bg-black/30 backdrop-blur-md border-b border-white/10 px-6 py-4 flex items-center justify-between">
        <h1 className="text-2xl font-extrabold gradient-text">MyStuffsBetter</h1>
        <div className="flex items-center gap-4">
          <span className="text-sm text-white/60">{user.name || user.email}</span>
          <button
            onClick={logout}
            className="text-sm text-white/40 hover:text-white/70 transition-colors"
          >
            Sign Out
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8 space-y-10">
        {/* Create binder + Share link */}
        <div className="flex flex-col sm:flex-row gap-3">
          <form onSubmit={createBinder} className="flex gap-2 flex-1">
            <input
              type="text"
              value={newBinderName}
              onChange={(e) => setNewBinderName(e.target.value)}
              placeholder="New binder name..."
              className="flex-1 rounded-lg bg-white/8 border border-white/15 text-white px-4 py-2.5 text-sm placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500/50"
            />
            <button
              type="submit"
              disabled={creating || !newBinderName.trim()}
              className="rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 text-black px-5 py-2.5 text-sm font-bold hover:from-amber-400 hover:to-amber-500 disabled:opacity-40 transition-all shadow-lg shadow-amber-500/20"
            >
              {creating ? "..." : "+ Create"}
            </button>
          </form>
          <form onSubmit={handleShareLink} className="flex gap-2 flex-1">
            <input
              type="text"
              value={shareLink}
              onChange={(e) => setShareLink(e.target.value)}
              placeholder="Paste shared binder link..."
              className="flex-1 rounded-lg bg-white/8 border border-white/15 text-white px-4 py-2.5 text-sm placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-rose-500/50 focus:border-rose-500/50"
            />
            <button
              type="submit"
              disabled={!shareLink.trim()}
              className="rounded-lg bg-gradient-to-r from-rose-500 to-rose-600 text-white px-5 py-2.5 text-sm font-bold hover:from-rose-400 hover:to-rose-500 disabled:opacity-40 transition-all shadow-lg shadow-rose-500/20"
            >
              Open
            </button>
          </form>
        </div>

        {/* Binders section */}
        {loadingBinders ? (
          <div className="flex justify-center py-16">
            <div className="w-8 h-8 border-3 border-amber-400 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : binders.length === 0 ? (
          <div className="text-center py-20">
            <div className="text-6xl mb-4">📚</div>
            <p className="text-white/40 text-lg">
              No binders yet. Create your first binder above!
            </p>
          </div>
        ) : (
          <>
            {/* Featured binder (hero) */}
            <section className="bookshelf">
              <div className="flex items-center justify-center gap-6 min-h-[380px]">
                {/* Left arrow */}
                <button
                  onClick={() => cycleBinder("prev")}
                  className="nav-arrow shrink-0"
                  disabled={binders.length <= 1}
                  aria-label="Previous binder"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>

                {/* Featured binder */}
                {featuredBinder && (
                  <div key={featuredBinder.$id} className="group">
                    <FeaturedBinder
                      binder={featuredBinder}
                      colorIndex={featuredIndex}
                      flipDir={flipDir}
                      onOpen={() => router.push(`/binder/${featuredBinder.$id}`)}
                      onDelete={() => handleDeleteBinder(featuredBinder.$id)}
                    />
                  </div>
                )}

                {/* Right arrow */}
                <button
                  onClick={() => cycleBinder("next")}
                  className="nav-arrow shrink-0"
                  disabled={binders.length <= 1}
                  aria-label="Next binder"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>

              {/* Binder name label */}
              {featuredBinder && (
                <div className="text-center mt-4">
                  <p className="text-sm text-white/40">
                    {featuredIndex + 1} / {binders.length}
                  </p>
                </div>
              )}
            </section>

            {/* Other binders (smaller row) */}
            {otherBinders.length > 0 && (
              <section>
                <h2 className="text-sm font-semibold text-white/40 uppercase tracking-wider mb-4">
                  Other Binders
                </h2>
                <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-thin">
                  {otherBinders.map((binder) => {
                    const originalIndex = binders.findIndex((b) => b.$id === binder.$id);
                    return (
                      <SmallBinder
                        key={binder.$id}
                        binder={binder}
                        colorIndex={originalIndex}
                        isHighlighted={false}
                        onOpen={() => {
                          // Set this as featured first, then open
                          setFeaturedIndex(originalIndex);
                          router.push(`/binder/${binder.$id}`);
                        }}
                        onDelete={() => handleDeleteBinder(binder.$id)}
                      />
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
