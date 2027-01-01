import {revealTheme} from "../ui/themeFlow";
import { Check } from "lucide-react";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { AppModal } from "./AppModal";

export const uiThemeCatalog = [
  {
    id: "warm",
    label: "暖米陶土",
    description: "温润手账纸感与暖陶红点缀（默认）"
  },
  {
    id: "sage",
    label: "鼠尾草茶",
    description: "奶绿柔纸与沉静鼠尾草墨绿，清新克制"
  },
  {
    id: "sakura",
    label: "樱雾奶茶",
    description: "淡杏樱花纸感与柔雾玫瑰，柔和浪漫"
  },
  {
    id: "night",
    label: "海盐静夜",
    description: "温润炭蓝暗底与暖琥珀点缀，夜间护眼"
  },
  {
    id: "rose",
    label: "玫瑰夜雾",
    description: "深紫夜色、烟粉微光与半透明玻璃"
  }
] as const;

export type UiThemeDefinition = typeof uiThemeCatalog[number];
export type UiThemeId = UiThemeDefinition["id"];
export const uiThemeIds = uiThemeCatalog.map(theme => theme.id);

const uiThemeStorageKey = "yuer:ui-theme";

function loadUiTheme(): UiThemeId {
  try {
    const saved = localStorage.getItem(uiThemeStorageKey);
    const theme = uiThemeIds.find(id => id === saved);
    if (theme) return theme;
  } catch {
    // 浏览器禁用存储时沿用默认主题。
  }
  return "warm";
}

function applyThemeToDocument(theme: UiThemeId) {
  if (typeof document === "undefined") return;
  if (theme === "warm") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", theme);
  const canvas = getComputedStyle(document.documentElement).getPropertyValue("--canvas").trim();
  if (canvas) document.querySelector('meta[name="theme-color"]')?.setAttribute("content", canvas);
}

type ThemeContextValue = {
  theme: UiThemeId;
  themeConfig: UiThemeDefinition;
  setTheme: (next: UiThemeId) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<UiThemeId>(() => {
    const initial = loadUiTheme();
    applyThemeToDocument(initial);
    return initial;
  });

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  function setTheme(next: UiThemeId) {
    setThemeState(next);
    applyThemeToDocument(next);
    try {
      localStorage.setItem(uiThemeStorageKey, next);
    } catch {
      // 忽略存储写入异常。
    }
  }

  const themeConfig = uiThemeCatalog.find((item) => item.id === theme) ?? uiThemeCatalog[0];
  const value = useMemo(() => ({ theme, themeConfig, setTheme }), [theme, themeConfig]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("主题服务未初始化");
  return value;
}

export function ThemePickerModal({ onClose }: { onClose: () => void }) {
  const { theme, setTheme } = useTheme();
  return (
    <AppModal label="选择界面主题" title="选择界面主题" className="style-picker-modal" onClose={onClose}>
      {(close) => (
        <div className="style-picker-body">
          <div className="style-picker-list" role="listbox" aria-label="界面配色列表">
            {uiThemeCatalog.map((item) => {
              const selected = item.id === theme;
              return (
                <button
                  type="button"
                  key={item.id}
                  role="option"
                  aria-selected={selected}
                  className={selected ? "style-picker-card selected" : "style-picker-card"}
                  onClick={event => {
                    if (selected) return close();
                    revealTheme(item.id,event.currentTarget,()=>{ setTheme(item.id); onClose(); });
                  }}
                >
                  <span className="theme-miniature" data-theme-swatch={item.id} aria-hidden="true">
                    <span className="theme-miniature-title" />
                    <span className="theme-miniature-panel"><span /><span /></span>
                  </span>
                  <span className="style-picker-copy">
                    <strong>{item.label}</strong>
                    <small>{item.description}</small>
                  </span>
                  {selected && <Check size={16} className="option-picker-check" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </AppModal>
  );
}
