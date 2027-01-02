import { Coffee, Hospital, Trees, Utensils, Store, Landmark, Bookmark, ImageOff, MapPin, Save, Sparkles, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { V2MediaAsset } from "../../../shared/partnerSpaceContracts";
import type { FootprintPlace } from "../../services/baiduMapSdk";
import { useV2MediaHref } from "../../services/mediaAssetUrl";
import { loadLocalFootprintCover } from "../../services/localFootprintMedia";
import { preparePhotoFile } from "../../services/photoUpload";
import { AppModal, type ClosePolicy } from "../AppModal";
import type { SharedExpandOrigin } from "../../ui/sharedExpand";

export function FootprintCoverImage({
  localMediaId,
  serverMediaAssetId,
  representativeImageUrl,
  mediaAssets,
  alt, category, fallback, preview = false
}: {
  preview?: boolean;
  fallback?: ReactNode;
  category?: string;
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

  const serverUrl = useV2MediaHref(serverMedia, preview);
  const [failed, setFailed] = useState<string[]>([]);
  const source = [localUrl, serverUrl, representativeImageUrl].find(url => url && !failed.includes(url));
  if (source) return <img className="footprint-cover-image" src={source} alt={alt}
    onError={() => setFailed(previous => [...previous, source])} />;
  const hint = category || alt;
  const Icon = /公园|自然|绿地|植物/.test(hint) ? Trees : /医疗|医院|就医/.test(hint) ? Hospital
    : /咖啡|甜品|茶饮/.test(hint) ? Coffee : /餐|美食|吃|火锅/.test(hint) ? Utensils
    : /展览|博物|景点/.test(hint) ? Landmark : /店|购物/.test(hint) ? Store : MapPin;
  return fallback ?? <span className="footprint-cover-placeholder"><Icon aria-hidden="true" size={20} /></span>;
}

export function FootprintDialogShell({
  title,
  eyebrow,
  closePolicy,
  expandOrigin,
  expandHeroSelector,
  onClose,
  children
}: {
  title: string;
  eyebrow?: string;
  closePolicy?: ClosePolicy;
  expandOrigin?: SharedExpandOrigin;
  expandHeroSelector?: string;
  onClose: () => void;
  children: (close: () => void) => ReactNode;
}) {
  return (
    <AppModal
      label={title}
      title={title}
      eyebrow={eyebrow}
      closeLabel="关闭弹窗"
      closePolicy={closePolicy}
      expandOrigin={expandOrigin}
      expandHeroSelector={expandHeroSelector}
      className="footprint-dialog"
      onClose={onClose}
    >
      {children}
    </AppModal>
  );
}

export function FootprintPlaceDetailDialog({
  place,
  isLit,
  busy,
  litLabel,
  onRenamePlace,
  onToggleLit,
  onRecordVisit,
  inWishlist,
  onAddToWishlist,
  children,
  onClose
}: {
  place: FootprintPlace;
  isFavorite?: boolean;
  isLit: boolean;
  busy: boolean;
  litLabel?: string;
  onRenamePlace?: (name: string) => void;
  onToggleFavorite?: () => Promise<void>;
  onToggleLit: () => Promise<void>;
  onRecordVisit: () => void;
  inWishlist: boolean;
  onAddToWishlist: () => Promise<void>;
  children?: ReactNode;
  onClose: () => void;
}) {
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<"lit" | "wishlist" | null>(null);
  const [pulseNonce, setPulseNonce] = useState(0);
  const [draftName, setDraftName] = useState(place.name);
  useEffect(() => setDraftName(place.name), [place.id, place.name]);

  async function runAction(action: "lit" | "wishlist", callback: () => Promise<void>) {
    if (busy || pendingAction) return;
    setPendingAction(action);
    setActionError(null);
    try {
      await callback();
      if (action === "lit") setPulseNonce((n) => n + 1);
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : "更新地点状态失败。");
    } finally {
      setPendingAction(null);
    }
  }

  const addressLine = place.address && place.city && place.address.startsWith(place.city)
    ? place.address
    : [place.city, place.address].filter(Boolean).join(" ");

  return (
    <FootprintDialogShell title={place.name} eyebrow={place.category ?? "地图地点"} onClose={onClose}>
      {(close) => (
        <div className="footprint-place-dialog-body">
          <div className={`footprint-place-cover-stage${place.representativeImageUrl ? " has-photo" : " is-radar"}${isLit ? " is-lit" : ""}`}>
            {place.representativeImageUrl ? (
              <FootprintCoverImage representativeImageUrl={place.representativeImageUrl} mediaAssets={[]} alt={`${place.name}代表图片`} />
            ) : (
              <div className="footprint-place-radar" aria-hidden="true">
                <svg className="footprint-radar-grid" viewBox="0 0 320 96" fill="none">
                  <path d="M0 28 Q 92 14, 174 42 T 320 26" />
                  <path d="M0 72 Q 108 56, 204 80 T 320 64" />
                  <path d="M76 0 L 98 96" />
                  <path d="M196 0 L 172 96" />
                  <path d="M262 0 L 280 96" />
                </svg>
                <span key={`r-${pulseNonce}-${isLit ? "1" : "0"}`} className="footprint-radar-beacon">
                  <i className="footprint-radar-ring is-first" />
                  <i className="footprint-radar-ring is-second" />
                  <span className="footprint-radar-core"><MapPin size={14} /></span>
                </span>
              </div>
            )}
            <span className={`footprint-place-signal${isLit ? " is-lit" : ""}`} data-pulse={pulseNonce || undefined}>
              <i aria-hidden="true" />
              <span>{isLit ? "已点亮" : "未点亮"}</span>
            </span>
          </div>
          {onRenamePlace && (place.custom || !isLit) ? (
            <label className="footprint-place-rename">
              <span>地点名称</span>
              <input
                value={draftName}
                maxLength={80}
                placeholder="给这个地点起个名字"
                onChange={(event) => {
                  const next = event.currentTarget.value;
                  setDraftName(next);
                  if (next.trim()) onRenamePlace(next.trim());
                }}
              />
            </label>
          ) : null}
          {addressLine ? <p>{addressLine}</p> : null}
          {place.phoneNumber ? <small>电话：{place.phoneNumber}</small> : null}
          {place.detailUrl ? (
            <a href={place.detailUrl} target="_blank" rel="noreferrer">
              {place.coordinateSystem === "wgs84" ? "在 OpenStreetMap 查看位置" : "查看百度地图地点详情"}
            </a>
          ) : null}
          <button
            type="button"
            className="footprint-visit-primary footprint-optical-cta"
            disabled={busy || Boolean(pendingAction)}
            onClick={onRecordVisit}
          >
            <Sparkles size={16} className="footprint-cta-glyph" aria-hidden="true" />
            <span>记一次到访</span>
          </button>
          <div className="footprint-place-split-actions">
            <button
              type="button"
              className={`footprint-place-split-btn${inWishlist ? " is-active" : ""}`}
              disabled={busy || Boolean(pendingAction) || inWishlist}
              onClick={() => void runAction("wishlist", onAddToWishlist)}
            >
              <Bookmark size={15} fill={inWishlist ? "currentColor" : "none"} aria-hidden="true" />
              <span>{inWishlist ? "已加入想去清单" : "加入想去清单"}</span>
            </button>
            <span className="footprint-place-split-divider" aria-hidden="true" />
            <button
              type="button"
              className={`footprint-place-split-btn${isLit ? " is-active" : ""}`}
              disabled={busy || Boolean(pendingAction)}
              onClick={() => void runAction("lit", onToggleLit)}
            >
              <MapPin size={15} aria-hidden="true" />
              <span>{isLit ? (litLabel ?? "取消点亮") : "点亮足迹"}</span>
            </button>
          </div>
          {children}
          {actionError ? <small className="footprint-cover-error">{actionError}</small> : null}
          <footer className="modal-footer">
            <button className="ghost-button" type="button" onClick={close}>返回</button>
          </footer>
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
  expandOrigin,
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
  expandOrigin?: SharedExpandOrigin;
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
      const prepared = file ? await preparePhotoFile(file) : null;
      await onSave(note, prepared, removeCover);
      close();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "保存地点纪念失败。");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <FootprintDialogShell
      title={title}
      expandOrigin={expandOrigin}
      expandHeroSelector=".footprint-area-editor-cover .footprint-cover-image"
      onClose={onClose}
    >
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
                  <button className="ghost-button" type="button" disabled={isSaving} onClick={e => {
                    prepareSand(e.currentTarget, "sand", "danger")();
                    setFile(null);
                    setRemoveCover(true);
                  }}>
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
import { prepareSand } from "../../ui/effects";
