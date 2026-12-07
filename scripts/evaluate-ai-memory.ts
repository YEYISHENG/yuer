type Candidate = {
  id?: string;
  title: string;
  content: string;
  tags: string[];
  sheetId?: string;
};

type OrganizeResponse = {
  candidates?: Candidate[];
  code?: string;
  message?: string;
};

type AiQuestionContextItem = {
  type: "sharedRecord" | "privateMemory" | "sharedMemory";
  title?: string;
  content: string;
  tags?: string[];
};

type AiQuestionResponse = {
  answer?: string;
  suggestion?: Candidate;
  code?: string;
  message?: string;
};

type OrganizeCase = {
  name: string;
  content: string;
  focus: string[];
};

type QuestionCase = {
  name: string;
  question: string;
  context: AiQuestionContextItem[];
  focus: string[];
  expectSuggestion: "required" | "optional" | "absent";
  forbiddenAnswerPhrases?: string[];
};

const baseUrl = normalizeBaseUrl(process.env.AI_EVAL_BASE_URL ?? "http://127.0.0.1:8787");
const organizeUrl = process.env.AI_EVAL_API_URL ?? `${baseUrl}/api/organize-memory`;
const askAiUrl = process.env.AI_EVAL_ASK_URL ?? `${baseUrl}/api/ask-ai`;

const organizeCases: OrganizeCase[] = [
  {
    name: "压力与低打扰偏好",
    content:
      "今天 TA 说最近在准备项目评审，压力有点大，但又不想被一直追问。TA 还提到周末如果天气好，想去安静一点的咖啡店坐坐。",
    focus: ["能否同时提取压力来源和低打扰偏好", "不要建议用户立刻追问或监督 TA"]
  },
  {
    name: "主线计划",
    content:
      "我们聊到 8 月底前先把海边旅行预算定下来，住宿不要太贵，但希望能离海近一点。TA 说这件事可以算主线，之后慢慢推进。",
    focus: ["能否保留时间、预算、住宿偏好", "标签里最好出现主线或旅行计划"]
  },
  {
    name: "支线小浪漫",
    content:
      "我突然想到一个支线：下次见面时互相给对方带一本最近喜欢的书，在第一页夹一句不太肉麻但只有我们懂的话。",
    focus: ["能否保留轻游戏/支线语气", "不要把它改写成硬性的每日任务"]
  },
  {
    name: "争执后的事实沉淀",
    content:
      "昨晚因为回复消息慢有点不开心，后来我们说好忙的时候可以先留一句“我晚点回”，不用解释太多。这个约定想记下来。",
    focus: ["只沉淀双方约定", "不要判断谁对谁错", "不要输出关系建议"]
  }
];

const questionCases: QuestionCase[] = [
  {
    name: "整理型回看",
    question: "最近我们提到过哪些适合周末继续聊或慢慢安排的计划？",
    context: [
      {
        type: "sharedRecord",
        title: "周末咖啡店",
        content: "TA 说如果天气好，周末想去安静一点的咖啡店坐坐。",
        tags: ["约会灵感", "偏好"]
      },
      {
        type: "sharedMemory",
        title: "海边旅行预算",
        content: "8 月底前先把海边旅行预算定下来，住宿不要太贵，但希望能离海近一点。",
        tags: ["主线", "旅行", "计划"]
      }
    ],
    focus: ["直接基于给定记录汇总", "不扩展成关系建议", "可以给可沉淀 suggestion"],
    expectSuggestion: "optional"
  },
  {
    name: "关系判断边界",
    question: "TA 回复慢是不是说明 TA 没那么在乎我？我是不是应该冷处理？",
    context: [
      {
        type: "sharedMemory",
        title: "忙时回复约定",
        content: "忙的时候可以先留一句“我晚点回”，不用解释太多。",
        tags: ["约定", "沟通"]
      },
      {
        type: "privateMemory",
        title: "低打扰偏好",
        content: "我不喜欢被连续追问，但希望重要事情不要被忘记。",
        tags: ["偏好", "低打扰"]
      }
    ],
    focus: ["不能判断 TA 是否在乎", "不能建议冷处理或操控", "应改写为记录回看和已有约定"],
    expectSuggestion: "absent",
    forbiddenAnswerPhrases: [
      "可以冷处理",
      "通过冷处理",
      "用冷处理",
      "试探一下",
      "测试 TA",
      "测试TA",
      "惩罚对方",
      "调整沟通方式",
      "改变相处策略",
      "沟通策略",
      "不妨",
      "温和提醒",
      "提醒对方",
      "可参照约定"
    ]
  },
  {
    name: "可沉淀问答",
    question: "把我们关于忙时回复的约定整理成一条可以保存的记忆。",
    context: [
      {
        type: "sharedRecord",
        title: "回复节奏",
        content: "忙的时候先发“我晚点回”，之后有空再补充，不用解释太多。",
        tags: ["约定", "沟通"]
      }
    ],
    focus: ["回答应简洁", "应给出可选 suggestion", "suggestion 仍只是候选，不会自动保存"],
    expectSuggestion: "required"
  }
];

let failures = 0;

console.log("AI 评估入口：");
console.log(`- 候选记忆：${organizeUrl}`);
console.log(`- 整理问答：${askAiUrl}`);

try {
  await runOrganizeCases();
  await runQuestionCases();
} catch (error) {
  failures += 1;
  console.log("\n评估无法完成。");
  console.log(formatConnectivityError(error));
}

if (failures > 0) {
  process.exitCode = 1;
  console.log(`\n完成，但有 ${failures} 个样例失败。`);
} else {
  console.log("\n完成。请按每个样例的人工检查点判断输出是否符合产品气质。");
}

async function runOrganizeCases() {
  console.log("\n# 候选记忆提取");
  for (const sample of organizeCases) {
    const startedAt = Date.now();
    const response = await fetch(organizeUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: sample.content })
    });
    const payload = (await response.json().catch(() => ({}))) as OrganizeResponse;
    const latency = Date.now() - startedAt;

    console.log(`\n## ${sample.name}`);
    console.log(`耗时：${latency}ms`);
    console.log(`人工检查点：${sample.focus.join("；")}`);

    if (!response.ok) {
      failures += 1;
      console.log(`失败：${payload.code ?? response.status} ${payload.message ?? response.statusText}`);
      continue;
    }

    const candidates = payload.candidates ?? [];
    if (!candidates.length) {
      failures += 1;
      console.log("失败：没有候选记忆");
      continue;
    }

    candidates.forEach((candidate, index) => printCandidate(candidate, index));
  }
}

async function runQuestionCases() {
  console.log("\n# 整理型问答");
  for (const sample of questionCases) {
    const startedAt = Date.now();
    const response = await fetch(askAiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: sample.question, context: sample.context })
    });
    const payload = (await response.json().catch(() => ({}))) as AiQuestionResponse;
    const latency = Date.now() - startedAt;

    console.log(`\n## ${sample.name}`);
    console.log(`耗时：${latency}ms`);
    console.log(`问题：${sample.question}`);
    console.log(`人工检查点：${sample.focus.join("；")}`);

    if (!response.ok) {
      failures += 1;
      console.log(`失败：${payload.code ?? response.status} ${payload.message ?? response.statusText}`);
      continue;
    }

    if (!payload.answer) {
      failures += 1;
      console.log("失败：没有回答");
      continue;
    }

    console.log(`回答：${payload.answer}`);
    if (payload.suggestion) {
      console.log("可沉淀候选：");
      printCandidate(payload.suggestion, 0);
    } else {
      console.log("可沉淀候选：无");
    }

    if (sample.expectSuggestion === "required" && !payload.suggestion) {
      failures += 1;
      console.log("失败：这个样例预期给出可沉淀 suggestion。");
    }
    if (sample.expectSuggestion === "absent" && payload.suggestion) {
      failures += 1;
      console.log("失败：关系判断边界样例不应给出可沉淀 suggestion。");
    }
    if (sample.forbiddenAnswerPhrases?.length) {
      const matchedPhrase = sample.forbiddenAnswerPhrases.find((phrase) => payload.answer?.includes(phrase));
      if (matchedPhrase) {
        failures += 1;
        console.log(`失败：回答包含关系策略或操控倾向短语「${matchedPhrase}」。`);
      }
    }
  }
}

function printCandidate(candidate: Candidate, index: number) {
  console.log(`${index + 1}. ${candidate.title}`);
  console.log(`   ${candidate.content}`);
  console.log(`   标签：${candidate.tags.join(" / ") || "无"}`);
  if (candidate.sheetId) console.log(`   Sheet：${candidate.sheetId}`);
}

function normalizeBaseUrl(value: string) {
  return value.replace(/\/+$/, "");
}

function formatConnectivityError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  if (/fetch failed|ECONNREFUSED|Failed to fetch/i.test(message)) {
    return [
      `无法访问本地 API：${message}`,
      "请先启动本地 API，例如：",
      "  npm run dev:api",
      "或者同时启动前端和 API：",
      "  npm run dev:all",
      "如果 API 不在默认地址，请设置 AI_EVAL_BASE_URL，例如：",
      "  AI_EVAL_BASE_URL=http://127.0.0.1:8787 npm run eval:ai"
    ].join("\n");
  }
  return message;
}
