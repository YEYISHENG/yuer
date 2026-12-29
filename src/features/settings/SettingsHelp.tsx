import { AppModal } from "../../components/AppModal";

const usageTips = [
  ["换手机怎么找回数据？", "邮箱账号用同一邮箱登录即可找回空间。本机账号使用恢复码。本机记录可以先导出 ZIP 备份，再在新设备选择备份并确认合并。"],
  ["双人空间怎么同步？", "加入同一个空间后，共享记录、想去清单和共同足迹会保存到该空间。私密卡片与草稿由各自账号保管。"],
  ["为什么有的到访没出现在地图上？", "地图只显示关联了地点的记录。撤下地图地点后，之前的到访仍可在到访列表回看。"],
  ["App 更新后记录还在吗？", "使用同一个浏览器和网站地址，常规更新会保留本机资料。换浏览器、换站点或清除浏览器数据前，可以先导出备份。"],
  ["怎么加到手机桌面？", "在手机浏览器菜单中选择「添加到主屏幕」或「安装应用」。不同浏览器的菜单叫法可能不同。"]
] as const;

export function SettingsHelp({ onClose }: { onClose: () => void }) {
  return (
    <AppModal label="使用帮助" title="使用帮助" className="settings-modal" onClose={onClose}>
      <div className="settings-detail settings-help">
        {usageTips.map(([question, answer]) => (
          <details key={question}>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </AppModal>
  );
}
