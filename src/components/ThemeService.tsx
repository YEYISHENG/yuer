import { Check, ChevronRight, Palette } from "lucide-react";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { AppModal } from "./AppModal";

export const uiThemeIds = ["warm", "sage", "sakura", "night"] as const;
export type UiThemeId = typeof uiThemeIds[number];

export type UiThemeDefinition = {
  id: UiThemeId;
  label: string;
  description: string;
  swatches: readonly [string, string, string];
};

export const uiThemeCatalog: ReadonlyArray<UiThemeDefinition> = [
  {
    id: "warm",
    label: "暖米陶土",
    description: "温润手账纸感与暖陶红点缀（默认）",
    swatches: ["#fbf2e8", "#f3e7db", "#a94733"]
  },
  {
    id: "sage",
    label: "鼠尾草茶",
    description: "奶绿柔纸与沉静鼠尾草墨绿，清新克制",
    swatches: ["#f3f8f4", "#e6f0e8", "#3d7362"]
  },
  {
    id: "sakura",
    label: "樱雾奶茶",
    description: "淡杏樱花纸感与柔雾玫瑰，柔和浪漫",
    swatches: ["#fdf4f2", "#f6e7e5", "#b75c6f"]
  },
  {
    id: "night",
    label: "海盐静夜",
    description: "温润炭蓝暗底与暖琥珀点缀，夜间护眼",
    swatches: ["#1b2028", "#262e39", "#d99268"]
  }
];

const uiThemeStorageKey = "yuer:ui-theme";

function loadUiTheme(): UiThemeId {
  try {
    const saved = localStorage.getItem(uiThemeStorageKey);
    if (saved && (uiThemeIds as readonly string[]).includes(saved)) return saved as UiThemeId;
  } catch {
    // 浏览器禁用存储时沿用默认主题。
  }
  return "warm";
}

function applyThemeToDocument(theme: UiThemeId) {
  if (typeof document === "undefined") return;
  if (theme === "warm") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", theme);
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

export function ThemeSettings() {
  const { theme, themeConfig, setTheme } = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <section className="v2-space-panel settings-data-tools" aria-label="外观与主题">
      <div className="section-heading"><Palette size={17} /><h2>外观与主题</h2></div>
      <button type="button" className="settings-entry-row" onClick={() => setOpen(true)}>
        <span className="settings-entry-copy">
          <strong>界面配色风格</strong>
          <small>当前：{themeConfig.label} · {themeConfig.description}</small>
        </span>
        <ChevronRight size={17} aria-hidden="true" />
      </button>

      {open ? (
        <AppModal label="选择界面主题" eyebrow="外观与主题" title="选择界面配色" className="style-picker-modal" onClose={() => setOpen(false)}>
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
                      onClick={() => {
                        setTheme(item.id);
                        close();
                      }}
                    >
                      <span className="style-swatch" aria-hidden="true">
                        {item.swatches.map((color, index) => (
                          <span key={index} style={{ background: color }} />
                        ))}
                      </span>
                      <span className="style-picker-copy">
                        <strong>{item.label}</strong>
                        <small>{item.description}</small>
                      </span>
                      <span className="option-picker-check" aria-hidden="true">
                        {selected ? <Check size={16} /> : null}
                      </span>
                    </button>
                  );
                })}
              </div>
              <footer className="modal-footer">
                <button type="button" className="ghost-button" onClick={close}>返回</button>
              </footer>
            </div>
          )}
        </AppModal>
      ) : null}
    </section>
  );
}
