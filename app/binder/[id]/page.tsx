"use client";

import { useState, useEffect, useCallback, useRef, use } from "react";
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

export default function BinderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: binderId } = use(params);
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [binder, setBinder] = useState<Binder | null>(null);
  const [cards, setCards] = useState<Card[]>([]);
  const [loadingBinder, setLoadingBinder] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [previewCard, setPreviewCard] = useState<string | null>(null);
  const [cardNameInput, setCardNameInput] = useState("");
  const [showNameModal, setShowNameModal] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);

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
      setLoadingBinder(false);
    }
  }, [binderId]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (binderId) {
      fetchBinder();
      fetchCards();
    }
  }, [binderId, fetchBinder, fetchCards]);

  const isOwner = user && binder && user.$id === binder.userId;

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPendingFile(file);
    setCardNameInput(file.name.replace(/\.[^.]+$/, "")); // default name from filename
    setShowNameModal(true);
  };

  const handleUploadConfirm = async () => {
    if (!pendingFile || !user || !cardNameInput.trim()) return;

    setUploading(true);
    setShowNameModal(false);
    try {
      const fileId = ID.unique();
      await storage.createFile({
        bucketId: CARD_IMAGES_BUCKET_ID,
        fileId,
        file: pendingFile,
        permissions: [
          Permission.read(Role.any()),
          Permission.delete(Role.user(user.$id)),
        ],
      });

      const nextPosition = cards.length;
      await tablesDB.createRow({
        databaseId: DATABASE_ID,
        tableId: CARDS_TABLE_ID,
        rowId: ID.unique(),
        data: {
          binderId,
          name: cardNameInput.trim(),
          imageFileId: fileId,
          position: nextPosition,
        },
        permissions: [
          Permission.read(Role.any()),
          Permission.update(Role.user(user.$id)),
          Permission.delete(Role.user(user.$id)),
        ],
      });

      await fetchCards();
    } catch (err) {
      console.error("Upload failed:", err);
    } finally {
      setUploading(false);
      setPendingFile(null);
      setCardNameInput("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDeleteCard = async (card: Card) => {
    if (!confirm("Delete this card?")) return;
    try {
      await storage.deleteFile({ bucketId: CARD_IMAGES_BUCKET_ID, fileId: card.imageFileId });
      await tablesDB.deleteRow({
        databaseId: DATABASE_ID,
        tableId: CARDS_TABLE_ID,
        rowId: card.$id,
      });
      await fetchCards();
    } catch (err) {
      console.error("Delete failed:", err);
    }
  };

  const getShareLink = () => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/shared/${binderId}`;
  };

  const copyShareLink = async () => {
    await navigator.clipboard.writeText(getShareLink());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (authLoading || loadingBinder) {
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
          <p className="text-white/50 mb-4 text-lg">Binder not found.</p>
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
          <h1 className="text-xl font-bold gradient-text">{binder.name}</h1>
          <span className="text-xs text-white/30 bg-white/5 px-2 py-0.5 rounded-full">
            {cards.length} card{cards.length !== 1 ? "s" : ""}
          </span>
        </div>
        {isOwner && (
          <button
            onClick={() => router.push("/")}
            className="text-sm text-white/40 hover:text-white/70 transition-colors"
          >
            Home
          </button>
        )}
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-8 space-y-6">
        {/* Share link (only for owner) */}
        {isOwner && (
          <div className="bg-white/5 rounded-xl border border-white/10 p-4 flex items-center gap-3 backdrop-blur-sm">
            <div className="flex-1 min-w-0">
              <p className="text-xs text-white/40 mb-1">Share link</p>
              <p className="text-sm text-white/70 font-mono truncate">{getShareLink()}</p>
            </div>
            <button
              onClick={copyShareLink}
              className="shrink-0 rounded-lg bg-amber-500/20 text-amber-400 px-4 py-2 text-sm font-semibold hover:bg-amber-500/30 transition-colors"
            >
              {copied ? "Copied!" : "Copy"}
            </button>
          </div>
        )}

        {/* Cards grid */}
        <div className="binder-grid">
          {cards.map((card, i) => (
            <div
              key={card.$id}
              className="group relative bg-white/5 rounded-lg border border-white/10 overflow-hidden cursor-pointer hover:border-amber-500/40 transition-all animate-fade-in-up"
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
              {/* Card name label */}
              <div className="p-2 bg-black/40">
                <p className="text-xs text-white/80 font-medium truncate">{card.name}</p>
              </div>
              {isOwner && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteCard(card);
                  }}
                  className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 bg-black/60 rounded-full p-1.5 text-white/70 hover:text-red-400 transition-opacity"
                  title="Delete card"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              )}
            </div>
          ))}

          {/* Upload button */}
          {isOwner && (
            <div
              className="relative rounded-lg border-2 border-dashed border-white/20 hover:border-amber-500/50 transition-colors cursor-pointer flex items-center justify-center group"
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="aspect-[2.5/3.5] flex flex-col items-center justify-center text-white/30 group-hover:text-amber-400/70 transition-colors">
                {uploading ? (
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
                    <p className="text-xs">Uploading...</p>
                  </div>
                ) : (
                  <>
                    <svg className="w-10 h-10 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v16m8-8H4" />
                    </svg>
                    <p className="text-sm font-medium">Upload New Card</p>
                  </>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
                disabled={uploading}
              />
            </div>
          )}
        </div>
      </main>

      {/* Card name modal */}
      {showNameModal && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1e1e3a] rounded-2xl border border-white/10 p-6 w-full max-w-sm animate-scale-in">
            <h3 className="text-lg font-bold text-white mb-4">Name Your Card</h3>
            <input
              type="text"
              value={cardNameInput}
              onChange={(e) => setCardNameInput(e.target.value)}
              placeholder="Card name..."
              className="w-full rounded-lg bg-white/8 border border-white/15 text-white px-4 py-2.5 text-sm placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-amber-500/50 mb-4"
              autoFocus
              onKeyDown={(e) => e.key === "Enter" && handleUploadConfirm()}
            />
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => {
                  setShowNameModal(false);
                  setPendingFile(null);
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
                className="px-4 py-2 text-sm text-white/50 hover:text-white/80 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleUploadConfirm}
                disabled={!cardNameInput.trim()}
                className="rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 text-black px-5 py-2 text-sm font-bold hover:from-amber-400 hover:to-amber-500 disabled:opacity-40 transition-all"
              >
                Upload
              </button>
            </div>
          </div>
        </div>
      )}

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
