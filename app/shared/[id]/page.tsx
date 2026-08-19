"use client";

import { useState, useEffect, useCallback, use } from "react";
import { useRouter } from "next/navigation";
import {
  tablesDB,
  storage,
  Query,
  DATABASE_ID,
  CARDS_TABLE_ID,
  BINDERS_TABLE_ID,
  CARD_IMAGES_BUCKET_ID,
} from "@/lib/appwrite";

interface Card {
  $id: string;
  $createdAt: string;
  binderId: string;
  name: string;
  imageFileId: string;
  position: number;
}

interface Binder {
  $id: string;
  name: string;
  userId: string;
}

function getImageUrl(fileId: string) {
  return storage.getFileView({ bucketId: CARD_IMAGES_BUCKET_ID, fileId });
}

export default function SharedBinderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: binderId } = use(params);
  const router = useRouter();

  const [binder, setBinder] = useState<Binder | null>(null);
  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);
  const [previewCard, setPreviewCard] = useState<string | null>(null);

  const fetchBinder = useCallback(async () => {
    try {
      const row = await tablesDB.getRow({
        databaseId: DATABASE_ID,
        tableId: BINDERS_TABLE_ID,
        rowId: binderId,
      });
      setBinder(row as unknown as Binder);
    } catch {
      setBinder(null);
    }
  }, [binderId]);

  const fetchCards = useCallback(async () => {
    try {
      const result = await tablesDB.listRows({
        databaseId: DATABASE_ID,
        tableId: CARDS_TABLE_ID,
        queries: [
          Query.equal("binderId", binderId),
          Query.orderAsc("position"),
        ],
      });
      setCards(result.rows as unknown as Card[]);
    } catch (err) {
      console.error("Failed to fetch cards:", err);
    } finally {
      setLoading(false);
    }
  }, [binderId]);

  useEffect(() => {
    if (binderId) {
      fetchBinder();
      fetchCards();
    }
  }, [binderId, fetchBinder, fetchCards]);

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

  if (!binder) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="text-center">
          <p className="text-white/50 mb-4 text-lg">This binder was not found or is not shared.</p>
          <button onClick={() => router.push("/")} className="text-amber-400 hover:underline">
            Go back home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col min-h-screen">
      {/* Header */}
      <header className="bg-black/30 backdrop-blur-md border-b border-white/10 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push("/")}
            className="text-white/50 hover:text-white/80 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div>
            <h1 className="text-xl font-bold gradient-text">{binder.name}</h1>
            <p className="text-xs text-white/30">Shared binder (view only)</p>
          </div>
          <span className="text-xs text-white/30 bg-white/5 px-2 py-0.5 rounded-full">
            {cards.length} card{cards.length !== 1 ? "s" : ""}
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-8">
        {cards.length === 0 ? (
          <div className="text-center py-20">
            <div className="text-6xl mb-4">📭</div>
            <p className="text-white/40 text-lg">This binder has no cards yet.</p>
          </div>
        ) : (
          <div className="binder-grid">
            {cards.map((card, i) => (
              <div
                key={card.$id}
                className="bg-white/5 rounded-lg border border-white/10 overflow-hidden cursor-pointer hover:border-amber-500/40 transition-all animate-fade-in-up"
                style={{ animationDelay: `${i * 50}ms` }}
                onClick={() => setPreviewCard(card.imageFileId)}
              >
                <div className="aspect-[2.5/3.5]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getImageUrl(card.imageFileId)}
                    alt={card.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-2 bg-black/40">
                  <p className="text-xs text-white/80 font-medium truncate">{card.name}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Image preview modal */}
      {previewCard && (
        <div
          className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4"
          onClick={() => setPreviewCard(null)}
        >
          <div className="relative max-w-lg max-h-[90vh] animate-scale-in">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={getImageUrl(previewCard)}
              alt="Card preview"
              className="max-h-[85vh] rounded-xl shadow-2xl shadow-black/50"
            />
            <button
              onClick={() => setPreviewCard(null)}
              className="absolute -top-3 -right-3 bg-white/10 backdrop-blur-md rounded-full p-2 text-white/80 hover:text-white hover:bg-white/20 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
