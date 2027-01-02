import { prepareSand } from "../ui/effects";
import {feedback} from "../ui/feedback";
import {
  playSharedExpandClose,
  playSharedExpandOpen,
  type SharedExpandOrigin
} from "../ui/sharedExpand";
import { X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";

// 用栈维护打开的弹窗，保证按 Esc 只关闭最顶层弹窗且嵌套弹窗正确锁定滚动。
const modalCloseStack: Array<() => void> = [];
let savedBodyOverflow = "";

function pushModal(closeFn: () => void) {
  if (modalCloseStack.length === 0) {
    savedBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  modalCloseStack.push(closeFn);
}

function popModal(closeFn: () => void) {
  const index = modalCloseStack.lastIndexOf(closeFn);
  if (index !== -1) modalCloseStack.splice(index, 1);
  if (modalCloseStack.length === 0) {
    document.body.style.overflow = savedBodyOverflow;
  }
}

export type ClosePolicy = "allow" | "confirm" | "block";

export function AppModal({
  label,
  title,
  eyebrow,
  closeLabel,
  className = "",
  onClose,
  followKeyboard = true,
  controlledClose = false,
  closePolicy = "allow",
  expandOrigin,
  expandHeroSelector,
  children
}: {
  label: string;
  title?: string;
  eyebrow?: string;
  closeLabel?: string;
  className?: string;
  onClose: () => void;
  followKeyboard?: boolean;
  controlledClose?: boolean;
  closePolicy?: ClosePolicy;
  expandOrigin?: SharedExpandOrigin;
  expandHeroSelector?: string;
  children: ReactNode | ((close: () => void) => ReactNode);
}) {
  const [isClosing, setIsClosing] = useState(false);
  const outside = useRef(false);
  const backdrop = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const expandOriginRef = useRef(expandOrigin);
  expandOriginRef.current = expandOrigin;
  const expandHeroSelectorRef = useRef(expandHeroSelector);
  expandHeroSelectorRef.current = expandHeroSelector;
  const hasSharedExpand = Boolean(expandOrigin);

  useLayoutEffect(() => {
    if (!panel.current || !expandOriginRef.current) return;
    return playSharedExpandOpen(panel.current, expandOriginRef.current, expandHeroSelectorRef.current);
  }, []);

  useEffect(() => {
    const viewport = window.visualViewport;
    const layer = backdrop.current;
    if (!followKeyboard || !viewport || !layer) return;
    function resize() {
      layer!.style.top = viewport!.offsetTop + "px";
      layer!.style.height = viewport!.height + "px";
    }
    resize();
    viewport.addEventListener("resize", resize);
    viewport.addEventListener("scroll", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", resize);
    };
  }, [followKeyboard]);

  const [confirming, setConfirming] = useState(false);
  const policy = useRef(closePolicy);
  policy.current = closePolicy;

  function close() {
    if (policy.current === "block") return;
    if (policy.current === "confirm") setConfirming(true);
    else if (controlledClose) onCloseRef.current();
    else setIsClosing(true);
  }

  useLayoutEffect(() => {
    if (!isClosing || !panel.current || !expandOriginRef.current) return;
    playSharedExpandClose(panel.current, expandOriginRef.current, expandHeroSelectorRef.current);
  }, [isClosing]);

  useEffect(() => {
    if (!isClosing || !backdrop.current || !panel.current) return;
    // 只等待遮罩与面板自身的退出动效，内容中的循环动画不参与关闭。
    const animations = [...backdrop.current.getAnimations(), ...panel.current.getAnimations()];
    let active = true;
    void Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
      if (active) onCloseRef.current();
    });
    return () => { active = false; };
  }, [isClosing]);

  useEffect(() => {
    const previous = document.activeElement;
    pushModal(close);
    if (!panel.current?.contains(document.activeElement)) panel.current?.focus({ preventScroll: true });
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || modalCloseStack.at(-1) !== close || !panel.current) return;
      if (event.key === "Tab") {
        const targets = Array.from(panel.current.querySelectorAll<HTMLElement>(
          'button, input, textarea, select, a[href], [tabindex]'
        )).filter(node => node.tabIndex >= 0 && !node.matches(":disabled") && node.getClientRects().length);
        const first = targets[0] ?? panel.current;
        const last = targets.at(-1) ?? panel.current;
        if (!targets.includes(document.activeElement as HTMLElement) || document.activeElement === (event.shiftKey ? first : last)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      popModal(close);
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);

  const content = typeof children === "function" ? children(close) : children;

  const modal = (
    <div
      ref={backdrop}
      className={`app-modal-backdrop ${isClosing ? "closing" : ""}`}
      onPointerDown={event=>{outside.current=event.target===event.currentTarget;}}
      onClick={(event) => {
        if (outside.current && event.target === event.currentTarget) close();
      }}
    >
      <section
        ref={panel}
        tabIndex={-1}
        className={`app-modal ${hasSharedExpand ? "is-shared-expand " : ""}${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onClick={(event) => event.stopPropagation()}
      >
        {title ? (
          <header className="modal-heading">
            <div className="modal-heading-text">
              {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
              <h2>{title}</h2>
            </div>
            <button
              className="icon-button"
              type="button"
              onClick={close}
              aria-label={closeLabel ?? `关闭${title}`}
            >
              <X size={18} />
            </button>
          </header>
        ) : null}
        <div className="modal-scroll">{content}</div>
        {confirming && (
          <ConfirmModal title="放弃这次编辑？" description="还没有保存，放弃后将失去本次修改。"
            confirmLabel="放弃修改" cancelLabel="继续编辑" danger onClose={() => setConfirming(false)}
            onConfirm={() => {
              prepareSand(panel.current, "sand", "danger")();
              setConfirming(false);
              setIsClosing(true);
            }} />
        )}
      </section>
    </div>
  );

  return typeof document === "undefined" ? modal : createPortal(modal, document.body);
}

export function ConfirmModal({
  title,
  eyebrow,
  description,
  confirmLabel = "确认",
  cancelLabel = "取消",
  danger = false,
  busy = false,
  onConfirm,
  onClose
}: {
  title: string;
  eyebrow?: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
}) {
  return (
    <AppModal label={title} title={title} eyebrow={eyebrow} className="confirm-modal" onClose={onClose}>
      {(close) => (
        <div className="confirm-modal-body">
          <p>{description}</p>
          <footer className="modal-footer">
            <button className="ghost-button" type="button" disabled={busy} onClick={close}>
              {cancelLabel}
            </button>
            <button
              className={danger ? "primary-button danger-button" : "primary-button"}
              type="button"
              disabled={busy}
              onClick={() => { if(danger)feedback("warning","danger"); void onConfirm(); }}
            >
              {confirmLabel}
            </button>
          </footer>
        </div>
      )}
    </AppModal>
  );
}
