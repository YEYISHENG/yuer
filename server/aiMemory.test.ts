import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildMessages,
  buildProposalBreakdownMessages,
  buildWeeklyOrganizationMessages,
  parseCandidates,
  parseProposalBreakdown,
  parseWeeklyOrganizationSuggestions
} from "./aiMemory.js";
import { buildQuestionMessages, parseAiQuestionAnswer } from "./aiQuestion.js";

describe("parseCandidates", () => {
  it("解析纯 JSON 候选记忆", () => {
    const parsed = parseCandidates(
      JSON.stringify({
        candidates: [
          {
            title: "周末小关心",
            content: "TA 最近项目压力偏大，周末可以问问休息状态。",
            tags: ["近况", "关心"]
          }
        ]
      })
    );

    assert.equal(parsed.candidates.length, 1);
    assert.equal(parsed.candidates[0]?.title, "周末小关心");
    assert.deepEqual(parsed.candidates[0]?.tags, ["近况", "关心"]);
  });

  it("兼容 Markdown 代码块和模型额外说明", () => {
    const parsed = parseCandidates(`整理如下：\n\n\`\`\`json
{
  "candidates": [
    {
      "title": "下次咖啡店",
      "content": "下次见面可以去那家靠窗的咖啡店坐一会儿。",
      "tags": ["支线", "约会灵感"]
    }
  ]
}
\`\`\``);

    assert.equal(parsed.candidates[0]?.title, "下次咖啡店");
    assert.deepEqual(parsed.candidates[0]?.tags, ["支线", "约会灵感"]);
  });

  it("补齐空标签并去重", () => {
    const parsed = parseCandidates(
      JSON.stringify({
        candidates: [
          {
            title: "睡眠偏好",
            content: "TA 提到最近想早点睡，晚上少安排即时聊天。",
            tags: ["偏好", "偏好", "近况"]
          },
          {
            title: "无标签记忆",
            content: "这条记忆没有标签时需要有默认标签。",
            tags: []
          }
        ]
      })
    );

    assert.deepEqual(parsed.candidates[0]?.tags, ["偏好", "近况"]);
    assert.deepEqual(parsed.candidates[1]?.tags, ["记忆"]);
  });

  it("拒绝空候选列表", () => {
    assert.throws(() => parseCandidates(JSON.stringify({ candidates: [] })));
  });
});

describe("buildMessages", () => {
  it("第二次尝试会加入修复提示", () => {
    const firstAttempt = buildMessages("今天想记录一点小事", 1);
    const secondAttempt = buildMessages("今天想记录一点小事", 2);

    assert.ok(!firstAttempt[1].content.includes("上一次输出没有通过 JSON 校验"));
    assert.ok(secondAttempt[1].content.includes("上一次输出没有通过 JSON 校验"));
    assert.ok(secondAttempt[0].content.includes("不能评价关系好坏"));
  });
});

describe("parseAiQuestionAnswer", () => {
  it("解析普通回答和可选整理建议", () => {
    const parsed = parseAiQuestionAnswer(
      JSON.stringify({
        answer: "最近可回看的内容主要是 TA 提到的咖啡店和周末慢慢坐一下午的计划。",
        suggestion: {
          title: "靠窗咖啡店支线",
          content: "TA 提到那家靠窗咖啡店适合下次慢慢坐一下午。",
          tags: ["计划", "计划", "支线"],
          sheetId: "plans"
        }
      })
    );

    assert.ok(parsed.answer.includes("咖啡店"));
    assert.equal(parsed.suggestion?.title, "靠窗咖啡店支线");
    assert.deepEqual(parsed.suggestion?.tags, ["计划", "支线"]);
  });

  it("允许只有回答而没有建议", () => {
    const parsed = parseAiQuestionAnswer(JSON.stringify({ answer: "当前材料里还没有相关记录。" }));

    assert.equal(parsed.answer, "当前材料里还没有相关记录。");
    assert.equal(parsed.suggestion, undefined);
  });
});

describe("buildQuestionMessages", () => {
  it("限制 AI 只回答整理型问题并引用传入材料", () => {
    const messages = buildQuestionMessages({
      question: "TA 最近提到什么计划？",
      context: [
        {
          type: "sharedMemory",
          title: "靠窗咖啡店",
          content: "TA 提到靠窗咖啡店适合下次慢慢坐一下午。",
          tags: ["计划"]
        }
      ],
      attempt: 1
    });

    assert.ok(messages[0].content.includes("只能基于用户提供的记录和记忆"));
    assert.ok(messages[0].content.includes("不能判断谁对谁错"));
    assert.ok(messages[0].content.includes("只回看已有记录、约定和偏好"));
    assert.ok(messages[0].content.includes("不要提出下一步关系策略"));
    assert.ok(messages[0].content.includes("不要建议冷处理、测试对方、惩罚对方、调整沟通方式或改变相处策略"));
    assert.ok(messages[0].content.includes("不要使用“不妨”“可以去”“建议你”“提醒对方”等行动建议措辞"));
    assert.ok(messages[1].content.includes("靠窗咖啡店"));
  });
});

describe("parseWeeklyOrganizationSuggestions", () => {
  it("解析每周整理建议并补充来源标签", () => {
    const parsed = parseWeeklyOrganizationSuggestions(
      JSON.stringify({
        suggestions: [
          {
            title: "少糖偏好",
            content: "TA 提到下次点奶茶可以少糖。",
            tags: ["偏好", "偏好"],
            sheetId: "preferences"
          }
        ]
      })
    );

    assert.equal(parsed.suggestions[0]?.title, "少糖偏好");
    assert.deepEqual(parsed.suggestions[0]?.tags, ["本周自动整理", "偏好"]);
    assert.equal(parsed.suggestions[0]?.sheetId, "preferences");
  });
});

describe("buildWeeklyOrganizationMessages", () => {
  it("限制每周整理只基于传入材料并保持低打扰", () => {
    const messages = buildWeeklyOrganizationMessages({
      context: [
        {
          type: "authorizedPrivateMemory",
          title: "我的私密计划",
          content: "七夕前可以准备一张手写卡片。",
          tags: ["计划"]
        }
      ],
      attempt: 1
    });

    assert.ok(messages[0].content.includes("用户明确允许整理的材料"));
    assert.ok(messages[0].content.includes("不能催促用户行动"));
    assert.ok(messages[1].content.includes("authorizedPrivateMemory"));
    assert.ok(messages[1].content.includes("整理 1-3 条低打扰建议"));
    assert.ok(messages[1].content.includes("你应该"));
  });

  it("主动再看看时允许提示模型最多整理 5 条建议", () => {
    const messages = buildWeeklyOrganizationMessages({
      context: [],
      suggestionLimit: 5,
      attempt: 1
    });

    assert.ok(messages[1].content.includes("整理 1-5 条低打扰建议"));
  });
});

describe("parseProposalBreakdown", () => {
  it("解析并去重副本阶段拆解 JSON", () => {
    const parsed = parseProposalBreakdown(`\`\`\`json
{
  "stages": [
    {
      "title": "行前准备",
      "steps": ["确认出行日期", "确认出行日期", "查看机票价格"]
    },
    {
      "title": "挑选想去的店",
      "steps": ["各自选 2 家喜欢的咖啡店"]
    }
  ]
}
\`\`\``);
    assert.equal(parsed.stages.length, 2);
    assert.equal(parsed.stages[0]?.title, "行前准备");
    assert.deepEqual(parsed.stages[0]?.steps, ["确认出行日期", "查看机票价格"]);
  });

  it("构造温柔低打扰的阶段拆解提示词", () => {
    const messages = buildProposalBreakdownMessages({
      kind: "main",
      title: "秋天去京都看枫叶",
      note: "慢慢逛不赶行程",
      attempt: 2
    });
    assert.ok(messages[0].content.includes("绝不制造催促"));
    assert.ok(messages[1].content.includes("秋天去京都看枫叶"));
    assert.ok(messages[1].content.includes("上一次输出没有通过 JSON 校验"));
  });
});
