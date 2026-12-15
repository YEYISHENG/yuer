import { Bookmark, ImageOff, MapPin, Save, Star, Upload, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { V2MediaAsset } from "../../../shared/partnerSpaceContracts";
import type { BaiduFootprintPlace } from "../../services/baiduMapSdk";
import { useV2MediaHref } from "../../services/mediaAssetUrl";
import { loadLocalFootprintCover } from "../../services/localFootprintMedia";

export function FootprintCoverImage({
  localMediaId,
  serverMediaAssetId,
  representativeImageUrl,
  mediaAssets,
  alt
}: {
  localMediaId?: string;
  serverMediaAssetId?: string;
  representativeImageUrl?: string;
  mediaAssets: V2MediaAsset[];
  alt: string;
}) {
  const [localUrl, setLocalUrl] = useState<string | null>(null);
  const serverMedia = serverMediaAssetId ? mediaAssets.find((asset) => asset.id === serverMediaAssetId) : undefined;

  useEffect(() => {
    if (!localMediaId) {
      setLocalUrl(null);
      return;
    }
    let objectUrl: string | null = null;
    let cancelled = false;
    void loadLocalFootprintCover(localMediaId).then((blob) => {
      if (cancelled || !blob) return;
      objectUrl = URL.createObjectURL(blob);
      setLocalUrl(objectUrl);
    }).catch(() => setLocalUrl(null));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [localMediaId]);

  const serverUrl = useV2MediaHref(serverMedia);
  const source = localUrl ?? serverUrl ?? representativeImageUrl;
  return source ? <img className="footprint-cover-image" src={source} alt={alt} /> : <span className="footprint-cover-placeholder"><ImageOff size={20} /></span>;
}

export function FootprintDialogShell({
  title,
  onClose,
  children
}: {
  title: string;
  onClose: () => void;
  children: (close: () => void) => ReactNode;
}) {
  const [isClosing, setIsClosing] = useState(false);
  const timerRef = useRef<number | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  function close() {
    if (isClosing) return;
    setIsClosing(true);
    timerRef.current = window.setTimeout(() => onCloseRef.current(), 150);
  }

  return (
    <div
      className={isClosing ? "footprint-dialog-backdrop closing" : "footprint-dialog-backdrop"}
      onPointerDown={(event) => { if (event.target === event.currentTarget) close(); }}
    >
      <section className="footprint-dialog" role="dialog" aria-modal="true" aria-label={title} onPointerDown={(event) => event.stopPropagation()}>
        <header className="footprint-dialog-head">
          <h3>{title}</h3>
          <button className="footprint-dialog-close" type="button" aria-label="关闭弹窗" onClick={close}><X size={18} /></button>
        </header>
        {children(close)}
      </section>
    </div>
  );
}

export function FootprintPlaceDetailDialog({
  place,
  isFavorite,
  isLit,
  busy,
  litLabel,
  onToggleFavorite,
  onToggleLit,
  onRecordVisit,
  inWishlist,
  onAddToWishlist,
  children,
  onClose
}: {
  place: BaiduFootprintPlace;
  isFavorite: boolean;
  isLit: boolean;
  busy: boolean;
  litLabel?: string;
  onToggleFavorite: () => Promise<void>;
  onToggleLit: () => Promise<void>;
  onRecordVisit: () => void;
  inWishlist: boolean;
  onAddToWishlist: () => Promise<void>;
  children?: ReactNode;
  onClose: () => void;
}) {
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<"favorite" | "lit" | "wishlist" | null>(null);

  async function runAction(action: "favorite" | "lit" | "wishlist", callback: () => Promise<void>) {
    if (busy || pendingAction) return;
    setPendingAction(action);
    setActionError(null);
    try {
      await callback();
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : "更新地点状态失败。");
    } finally {
      setPendingAction(null);
    }
  }

  return (
    <FootprintDialogShell title={place.name} onClose={onClose}>
      {(close) => (
        <div className="footprint-place-dialog-body">
          <FootprintCoverImage representativeImageUrl={place.representativeImageUrl} mediaAssets={[]} alt={`${place.name}代表图片`} />
          {place.category ? <small>{place.category}</small> : null}
          {place.address || place.city ? <p>{[place.city, place.address].filter(Boolean).join(" ")}</p> : null}
          {place.phoneNumber ? <small>电话：{place.phoneNumber}</small> : null}
          {place.detailUrl ? <a href={place.detailUrl} target="_blank" rel="noreferrer">查看百度地图地点详情</a> : null}
          <div className="footprint-place-dialog-actions">
            <button type="button" className={isFavorite ? "favorite active" : "favorite"} disabled={busy || Boolean(pendingAction)} onClick={() => void runAction("favorite", onToggleFavorite)}>
              <Star size={17} fill={isFavorite ? "currentColor" : "none"} />
              {isFavorite ? "取消收藏" : "收藏地点"}
            </button>
            <button type="button" className={isLit ? "lit active" : "lit"} disabled={busy || Boolean(pendingAction)} onClick={() => void runAction("lit", onToggleLit)}>
              <MapPin size={17} />
              {isLit ? (litLabel ?? "取消点亮") : "点亮足迹"}
            </button>
          </div>
          <button type="button" className="ghost-button" disabled={busy || Boolean(pendingAction) || inWishlist}
            onClick={() => void runAction("wishlist", onAddToWishlist)}>
            <Bookmark size={16} />{inWishlist ? "已加入想去清单" : "加入想去清单"}
          </button>
          <button type="button" className="footprint-visit-primary" disabled={busy || Boolean(pendingAction)} onClick={onRecordVisit}>
            <MapPin size={16} />记一次到访
          </button>
          {children}
          {actionError ? <small className="footprint-cover-error">{actionError}</small> : null}
          <button className="footprint-dialog-dismiss" type="button" onClick={close}>关闭</button>
        </div>
      )}
    </FootprintDialogShell>
  );
}

export function FootprintAreaEditorDialog({
  title,
  initialNote,
  localMediaId,
  serverMediaAssetId,
  representativeImageUrl,
  mediaAssets,
  canEditCover,
  memberNotes = [],
  currentMemberId,
  visitHistory,
  children,
  onSave,
  onClose
}: {
  title: string;
  initialNote: string;
  localMediaId?: string;
  serverMediaAssetId?: string;
  representativeImageUrl?: string;
  mediaAssets: V2MediaAsset[];
  canEditCover: boolean;
  memberNotes?: Array<{ memberId: string; displayName: string; content: string }>;
  currentMemberId?: string;
  visitHistory?: ReactNode;
  children?: ReactNode;
  onSave: (note: string, file: File | null, removeCover: boolean) => Promise<void>;
  onClose: () => void;
}) {
  const [note, setNote] = useState(initialNote);
  const [file, setFile] = useState<File | null>(null);
  const [removeCover, setRemoveCover] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasExistingCover = Boolean(localMediaId || serverMediaAssetId);

  useEffect(() => setNote(initialNote), [title, initialNote]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function save(close: () => void) {
    if (isSaving) return;
    if (file && !file.type.startsWith("image/")) {
      setError("请选择图片文件。");
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      await onSave(note, file, removeCover);
      close();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "保存地点纪念失败。");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <FootprintDialogShell title={title} onClose={onClose}>
      {(close) => (
        <div className="footprint-area-editor-body">
          <div className="footprint-area-editor-cover">
            {previewUrl ? (
              <img className="footprint-cover-image" src={previewUrl} alt={`${title}待上传实拍封面`} />
            ) : removeCover ? (
              <span className="footprint-cover-placeholder"><ImageOff size={20} /></span>
            ) : (
              <FootprintCoverImage
                localMediaId={localMediaId}
                serverMediaAssetId={serverMediaAssetId}
                representativeImageUrl={representativeImageUrl}
                mediaAssets={mediaAssets}
                alt={`${title}代表图片`}
              />
            )}
            {canEditCover ? (
              <div className="footprint-cover-actions">
                <label className="footprint-cover-upload">
                  <Upload size={15} />
                  {file ? "更换待上传照片" : hasExistingCover ? "更换实拍封面" : "上传实拍封面"}
                  <input type="file" accept="image/*" aria-label="上传地点实拍封面" disabled={isSaving} onChange={(event) => {
                    setFile(event.currentTarget.files?.[0] ?? null);
                    setRemoveCover(false);
                    event.currentTarget.value = "";
                  }} />
                </label>
                {hasExistingCover || file ? (
                  <button className="ghost-button" type="button" disabled={isSaving} onClick={() => { setFile(null); setRemoveCover(true); }}>
                    移除封面
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
          {visitHistory}
          <label className="footprint-area-editor-note">
            <span>游玩备注</span>
            <textarea aria-label="足迹游玩备注" maxLength={2000} value={note} onChange={(event) => setNote(event.currentTarget.value)} placeholder="记下一点当时的心情或细节" />
          </label>
          {memberNotes.filter((item) => item.memberId !== currentMemberId).map((item) => (
            <div className="footprint-editor-other-note" key={item.memberId}>
              <strong>{item.displayName}</strong>
              <p>{item.content}</p>
            </div>
          ))}
          {children}
          {error ? <small className="footprint-cover-error">{error}</small> : null}
          <footer className="footprint-dialog-footer">
            <button className="ghost-button" type="button" disabled={isSaving} onClick={close}>取消</button>
            <button className="primary-button" type="button" disabled={isSaving} onClick={() => void save(close)}>
              <Save size={15} />
              {isSaving ? "保存中" : "保存"}
            </button>
          </footer>
        </div>
      )}
    </FootprintDialogShell>
  );
}
