import { lazy, Suspense, useState, type ReactNode } from "react";
import type { Schedule } from "../../../shared/planner";
import { ScheduleEditor } from "./ScheduleEditor";
import {FeedbackSettings} from "./FeedbackSettings";
import { Vibrate, CalendarDays, ChevronRight, DatabaseBackup, Map, Palette, Layers, CircleHelp, MonitorSmartphone, Sparkles, type LucideIcon } from "lucide-react";
import { AppModal } from "../../components/AppModal";
import { MapSettings, MapStyleModal, useMapService } from "../../components/MapService";
import { PartnerSpaceSettings, type PartnerSpaceSettingsProps } from "../../components/PartnerSpaceSettings";
import { ThemePickerModal, useTheme } from "../../components/ThemeService";
import { AccountSettings } from "./AccountSettings";
import type { SettingsBackupProps } from "./BackupSettings";
import { SettingsHelp } from "./SettingsHelp";

const AiServices = lazy(() => import("../../components/AiServices"));
const BackupSettings = lazy(() => import("./BackupSettings"));

type SettingsDialog = "summary" | "feedback" | "schedule" | "theme" | "mapStyle" | "account" | "backup" | "ai" | "map" | "help";

function SettingsRow({ icon: Icon, title, value, preview, onOpen }: {
  icon: LucideIcon;
  title: string;
  value?: string;
  preview?: ReactNode;
  onOpen: () => void;
}) {
  return (
    <button type="button" className="settings-entry-row settings-home-row" aria-haspopup="dialog" onClick={onOpen}>
      <Icon size={18} aria-hidden="true" />
      <strong>{title}</strong>
      <span className="settings-home-value">
        {preview}
        {value && <span>{value}</span>}
      </span>
      <ChevronRight size={16} aria-hidden="true" />
    </button>
  );
}

export function SettingsView({
  summaryLabel, summaryControls, schedule, saveSchedule, spaceSettings, user, recoveryCode, backup, onRecover, onSignOut, onServiceChange
}: {
  schedule?: Schedule;
  summaryLabel: string;
  summaryControls?: React.ReactNode;
  saveSchedule?: (s: Schedule) => Promise<void>;
  spaceSettings: PartnerSpaceSettingsProps;
  user?: string;
  recoveryCode?: string;
  backup: SettingsBackupProps;
  onRecover: (code: string) => Promise<boolean>;
  onSignOut: () => Promise<boolean>;
  onServiceChange: () => Promise<void>;
}) {
  const [dialog, setDialog] = useState<SettingsDialog>();
  const { theme, themeConfig } = useTheme();
  const { mapStyleConfig, provider } = useMapService();

  function open(next: SettingsDialog) {
    spaceSettings.onClearError();
    setDialog(next);
  }
  const close = () => setDialog(undefined);

  return (
    <div className="settings-home">
      <header>
        <h1 className="page-heading">设置</h1>
        <p className="page-intro">按照你喜欢的方式，装扮我们的空间。</p>
      </header>
      <PartnerSpaceSettings {...spaceSettings} error={dialog ? null : spaceSettings.error} />

      <section className="settings-home-section" aria-label="外观">
        <h2 className="section-title">外观</h2>
        <div className="settings-home-group">
          <SettingsRow icon={Palette} title="界面主题" value={themeConfig.label}
            preview={<span className="style-swatch settings-home-swatch" data-theme-swatch={theme} aria-hidden="true"><span /><span /><span /></span>}
            onOpen={() => open("theme")} />
          <SettingsRow icon={Vibrate} title="触感反馈" value="触感与动效" onOpen={()=>open("feedback")}/>
          <SettingsRow icon={Layers} title="地图风格" value={mapStyleConfig.label} onOpen={() => open("mapStyle")} />
        </div>
      </section>

      <section className="settings-home-section" aria-label="账户与数据">
        <h2 className="section-title">账户与数据</h2>
        <div className="settings-home-group">
          <SettingsRow icon={MonitorSmartphone} title="账号与设备" value={user ? "邮箱登录" : undefined} onOpen={() => open("account")} />
          {(backup.local || backup.personal) && <SettingsRow icon={DatabaseBackup} title="备份与恢复" onOpen={() => open("backup")} />}
        </div>
      </section>

      <section className="settings-home-section" aria-label="服务与帮助">
        <h2 className="section-title">服务与帮助</h2>
        <div className="settings-home-group">
          {saveSchedule&&<SettingsRow icon={CalendarDays} title="我的时间安排" value={schedule?.rules.length? schedule.rules.length+" 个时段":"日程与灵感"} onOpen={()=>open("schedule")}/>}
          {saveSchedule&&dialog==="schedule"&&<ScheduleEditor initial={schedule} save={saveSchedule} close={close}/>}
          {summaryControls && <SettingsRow icon={CalendarDays} title="本周摘要" value={summaryLabel} onOpen={() => open("summary")} />}
          {user && <SettingsRow icon={Sparkles} title="AI 服务" onOpen={() => open("ai")} />}
          <SettingsRow icon={Map} title="地图服务" value={provider === "baidu" ? "百度地图" : "默认底图"} onOpen={() => open("map")} />
          <SettingsRow icon={CircleHelp} title="使用帮助" onOpen={() => open("help")} />
        </div>
      </section>

      {dialog === "summary" && <AppModal label="本周摘要" title="本周摘要" onClose={close}>{summaryControls}</AppModal>}
      {dialog === "theme" && <ThemePickerModal onClose={close} />}
      {dialog === "mapStyle" && <MapStyleModal onClose={close} />}
      {dialog === "account" && (
        <AccountSettings emailMode={Boolean(user)} recoveryCode={recoveryCode} busy={spaceSettings.status !== "idle"}
          error={spaceSettings.error} onRecover={onRecover} onSignOut={onSignOut} onClose={close} />
      )}
      {dialog === "backup" && (
        <AppModal label="备份与恢复" title="备份与恢复" className="settings-modal" onClose={close}>
          <Suspense fallback={<p role="status">正在打开备份工具…</p>}><BackupSettings {...backup} /></Suspense>
        </AppModal>
      )}
      {dialog === "ai" && user && (
        <AppModal label="AI 服务" title="AI 服务" className="settings-modal" onClose={close}>
          <Suspense fallback={<p role="status">正在加载 AI 服务…</p>}><AiServices user={user} onChange={onServiceChange} /></Suspense>
        </AppModal>
      )}
      {dialog === "map" && (
        <AppModal label="地图服务" title="地图服务" className="settings-modal" onClose={close}><MapSettings /></AppModal>
      )}
      {dialog==="feedback"&&<FeedbackSettings close={close}/>}
      {dialog === "help" && <SettingsHelp onClose={close} />}
    </div>
  );
}
