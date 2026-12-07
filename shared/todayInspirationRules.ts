import type { InspirationSeed, InspirationSharedContext } from "./partnerSpaceContracts.js";

export function assembleInspirationBatch(options: {
  candidates: readonly InspirationSeed[];
  localSuggestions: readonly InspirationSeed[];
  recentTitles?: readonly string[];
  limit: 3 | 5;
}): InspirationSeed[] {
  const titleKey = (title: string) => title.trim().toLowerCase().replace(/\s+/g, " ");
  const recent = new Set(options.recentTitles?.map(titleKey));
  const used = new Set<string>();
  const batch: InspirationSeed[] = [];

  function add(items: readonly InspirationSeed[], target: number, allowRecent = false) {
    for (const item of items) {
      if (batch.length >= target) break;
      const key = titleKey(item.title);
      if (used.has(key) || (!allowRecent && recent.has(key))) continue;
      used.add(key);
      batch.push(item);
    }
  }

  add(options.candidates, options.limit);
  add(options.localSuggestions, 3);
  // 近期本地建议都用过时，仍保证同一批内不重复。
  add(options.localSuggestions, 3, true);
  return batch;
}

export function buildTodayInspirationSeeds(options: InspirationSharedContext & {
  city?: string;
  preference?: string;
}): Array<Omit<InspirationSeed, "source">> {
  const memory = options.sharedMemories.find((item) =>
    /(咖啡|公园|散步|想去|约|旅行|吃|店|展|电影)/.test(`${item.title} ${item.content} ${item.tags.join(" ")}`)
  );
  const record = options.sharedRecords.find((item) => /(想去|下次|周末|散步|吃|附近|新店)/.test(item.content));
  const proposal = options.acceptedProposals[0];
  const area = options.sharedFootprintAreas[0];
  const cityText = options.city ? `${options.city} ` : "";
  const cityTopicText = options.city ? `${options.city}的` : "附近的";
  const preferenceText = options.preference ? `，偏向${trimText(options.preference, 24)}` : "";

  return [
    {
      title: memory ? `${trimText(memory.title, 18)}附近支线` : `${cityText}附近小店支线`,
      content: memory
        ? `从共享记忆「${trimText(memory.title, 18)}」出发，挑一个不赶路的下午去附近坐坐，只记录一件舒服的小事。`
        : `在${cityText || "附近"}挑一家没去过的小店${preferenceText}，只负责一起尝一份新东西。`,
      reason: memory ? "来自双方可见的共享记忆卡片。" : "没有真实外部 API 时使用本地规则生成的低打扰候选。",
      kindHint: "side",
      tags: ["附近探索", "本地规则"]
    },
    {
      title: area ? `${trimText(area.name, 18)}旁边的新地图` : "傍晚散步新地图",
      content: area
        ? `从已点亮的共同区域「${trimText(area.name, 18)}」往旁边多走一小段，找一个下次还想再来的岔路口。`
        : record
          ? `把共享记录里提到的「${trimText(record.content, 24)}」变成 30 分钟以内的小探索。`
          : "选一段 30 分钟以内的公园、河边或街区，把它当成一张还没命名的新地图。",
      reason: area ? "参考了足迹里已点亮的共同区域。" : record ? "来自双方可见的共享记录。" : "足迹还很安静，适合先用手动方式点亮。",
      kindHint: "side",
      tags: ["足迹", "新地图"]
    },
    {
      title: proposal ? `${trimText(proposal.title, 18)}番外` : "随机美食 DLC",
      content: proposal
        ? `给共同提案「${trimText(proposal.title, 18)}」加一个很小的番外：只做其中最轻的一步，回来后再决定要不要继续。`
        : "把今天的晚饭当成随机事件，挑一个平时会犹豫的口味，只负责尝第一口。",
      reason: proposal ? "来自双方可见的游戏化提案。" : "没有天气/活动/美食 provider 时使用本地规则回退。",
      kindHint: "dlc",
      tags: ["随机事件", "美食"]
    },
    {
      title: "共享记忆主线回看",
      content: memory
        ? `把「${trimText(memory.title, 18)}」当作一个主线回看入口，各自补一句现在还记得的细节。`
        : "不用出门也可以接下：各自说一个最近想保留下来的小瞬间，之后再决定要不要变成正式计划。",
      reason: "今日灵感也可以是安静的主线倾向，不把它做成每日任务。",
      kindHint: "main",
      tags: ["主线倾向", "低打扰"]
    },
    {
      title: area ? `${trimText(area.name, 16)}附近再点亮` : "手动点亮一个备选地点",
      content: area
        ? `在「${trimText(area.name, 16)}」附近选一个还没一起去过的小区域，先当成私密备选地点，确认后再共享。`
        : "先手动标一个想一起去的区域，保持私密；等真的想分享时再转为共享足迹。",
      reason: "来自足迹的手动模式边界，不需要开启实时定位。",
      kindHint: "side",
      tags: ["手动点亮", "隐私"]
    },
    {
      title: `${cityText}节日活动特典`,
      content: `把今天当成一个小节日，找一个灯光、展览或市集类活动${preferenceText}，只接下最轻的一段。`,
      reason: "本地规则预留节日和活动 provider 的方向；没有外部 API 时仍保持候选边界。",
      kindHint: "dlc",
      tags: ["节日活动", "特典"]
    },
    {
      title: "甜品存档支线",
      content: "挑一家只需要路过就能买到的甜品或饮料店，把共同口味更新进记忆卡片。",
      reason: "来自 PRD 的美食灵感方向，先用本地规则保持 Demo 可体验。",
      kindHint: "side",
      tags: ["美食", "偏好"]
    },
    {
      title: "民俗小新闻番外",
      content: `查一个${cityTopicText}地名、节气或今日轻新闻里的小故事，散步时只讲 3 分钟。`,
      reason: "本地规则模拟民俗轶事和当日轻新闻，不做关系判断或任务催办。",
      kindHint: "dlc",
      tags: ["民俗", "轻新闻"]
    }
  ];
}

function trimText(value: string, maxLength: number) {
  return value.length > maxLength ? `${value.slice(0, maxLength)}…` : value;
}
