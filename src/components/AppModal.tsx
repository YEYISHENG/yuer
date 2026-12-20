import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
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

export function AppModal({
  label,
  title,
  eyebrow,
  closeLabel,
  className = "",
  onClose,
  children
}: {
  label: string;
  title?: string;
  eyebrow?: string;
  closeLabel?: string;
  className?: string;
  onClose: () => void;
  children: ReactNode | ((close: () => void) => ReactNode);
}) {
  const [isClosing, setIsClosing] = useState(false);
  const closingRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const closeRef = useRef<() => void>(() => {});
  closeRef.current = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    setIsClosing(true);
    timerRef.current = window.setTimeout(() => onCloseRef.current(), 160);
  };

  useEffect(() => {
    const triggerClose = () => closeRef.current();
    pushModal(triggerClose);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && modalCloseStack[modalCloseStack.length - 1] === triggerClose) {
        event.preventDefault();
        triggerClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      popModal(triggerClose);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const close = () => closeRef.current();
  const content = typeof children === "function" ? children(close) : children;

  const modal = (
    <div
      className={`app-modal-backdrop ${isClosing ? "closing" : ""}`}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <section
        className={`app-modal ${className}`.trim()}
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
              onClick={() => void onConfirm()}
            >
              {confirmLabel}
            </button>
          </footer>
        </div>
      )}
    </AppModal>
  );
}
