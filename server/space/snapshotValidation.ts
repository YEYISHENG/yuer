import { averageVisitRating } from "../../shared/footprintVisit.js";
import {
  type V2StoreSnapshot,
  type V2StoreSnapshotCounts,
  type V2StoreValidationSummary,
} from "../../shared/partnerSpaceContracts.js";
import { footprintFavoriteKey, isMemoryVisibleToMember } from "./identity.js";

export function validateV2StoreSnapshot(snapshot: V2StoreSnapshot): V2StoreValidationSummary {
  const counts = getSnapshotCounts(snapshot);
  const issues: string[] = [];
  const spaceIds = new Set(snapshot.spaces.map((space) => space.id));
  const accountIds = new Set(snapshot.accounts.map((account) => account.id));
  const draftIds = new Set(snapshot.drafts.map((draft) => draft.id));
  const memoryIds = new Set(snapshot.memories.map((memory) => memory.id));
  const recordIds = new Set(snapshot.records.map((record) => record.id));
  const suggestionIds = new Set(snapshot.suggestions.map((suggestion) => suggestion.id));
  const mediaAssetIds = new Set(snapshot.mediaAssets.map((mediaAsset) => mediaAsset.id));
  const proposalIds = new Set(snapshot.proposals.map((proposal) => proposal.id));
  const memberIdsBySpace = new Map<string, Set<string>>();
  const boundSpaceIdsByAccount = new Map<string, Set<string>>();

  reportDuplicateIds("账号", snapshot.accounts.map((account) => account.id), issues);
  reportDuplicateIds("session", snapshot.sessions.map((session) => session.token), issues);
  reportDuplicateIds("伴侣空间", snapshot.spaces.map((space) => space.id), issues);
  reportDuplicateIds("邀请码", snapshot.invitations.map((invitation) => invitation.code), issues);
  reportDuplicateIds("草稿", snapshot.drafts.map((draft) => draft.id), issues);
  reportDuplicateIds("记忆卡片", snapshot.memories.map((memory) => memory.id), issues);
  reportDuplicateIds("共享记录", snapshot.records.map((record) => record.id), issues);
  reportDuplicateIds("整理建议", snapshot.suggestions.map((suggestion) => suggestion.id), issues);
  reportDuplicateIds("整理任务", snapshot.organizationJobs.map((job) => job.id), issues);
  reportDuplicateIds("摘要偏好", snapshot.summaryPreferences.map((preference) => `${preference.spaceId}:${preference.memberId}`), issues);
  reportDuplicateIds("游戏化提案", snapshot.proposals.map((proposal) => proposal.id), issues);
  reportDuplicateIds("媒体素材", snapshot.mediaAssets.map((mediaAsset) => mediaAsset.id), issues);
  reportDuplicateIds("共享卡片告知", snapshot.sharedCardNotices.map((notice) => notice.id), issues);
  reportDuplicateIds("明确提醒", snapshot.reminders.map((reminder) => reminder.id), issues);
  reportDuplicateIds("今日灵感", snapshot.todayInspirations.map((inspiration) => inspiration.id), issues);
  reportDuplicateIds("足迹模式", snapshot.footprintModes.map((mode) => `${mode.spaceId}:${mode.memberId}`), issues);
  reportDuplicateIds(
    "足迹位置",
    (snapshot.footprintLocations ?? []).map((location) => `${location.spaceId}:${location.memberId}`),
    issues
  );
  reportDuplicateIds("足迹区域", snapshot.footprintAreas.map((area) => area.id), issues);
  reportDuplicateIds("足迹收藏", (snapshot.footprintFavorites ?? []).map((favorite) => favorite.id), issues);
  reportDuplicateIds(
    "成员地点收藏",
    (snapshot.footprintFavorites ?? []).map((favorite) => footprintFavoriteKey(favorite)),
    issues
  );

  snapshot.spaces.forEach((space) => {
    const memberIds = new Set(space.members.map((member) => member.id));
    memberIdsBySpace.set(space.id, memberIds);
    reportDuplicateIds(`空间 ${space.id} 的成员`, space.members.map((member) => member.id), issues);
    space.members.forEach((member) => {
      if (member.accountId && !accountIds.has(member.accountId)) {
        issues.push(`空间 ${space.id} 的成员 ${member.id} 绑定了不存在的账号。`);
      }
      if (member.accountId) {
        const boundSpaceIds = boundSpaceIdsByAccount.get(member.accountId) ?? new Set<string>();
        boundSpaceIds.add(space.id);
        boundSpaceIdsByAccount.set(member.accountId, boundSpaceIds);
      }
    });
  });

  boundSpaceIdsByAccount.forEach((boundSpaceIds, accountId) => {
    if (boundSpaceIds.size > 1) {
      issues.push(`账号 ${accountId} 同时绑定了多个 active 伴侣空间。`);
    }
  });

  snapshot.sessions.forEach((session) => {
    if (!accountIds.has(session.accountId)) {
      issues.push(`session ${session.token} 指向不存在的账号。`);
    }
  });

  snapshot.invitations.forEach((invitation) => {
    if (!spaceIds.has(invitation.spaceId)) {
      issues.push(`邀请码 ${invitation.code} 指向不存在的伴侣空间。`);
      return;
    }
    if (!isMemberInSpace(memberIdsBySpace, invitation.spaceId, invitation.createdBy)) {
      issues.push(`邀请码 ${invitation.code} 的创建者不在对应伴侣空间中。`);
    }
    if (invitation.acceptedBy && !isMemberInSpace(memberIdsBySpace, invitation.spaceId, invitation.acceptedBy)) {
      issues.push(`邀请码 ${invitation.code} 的接受者不在对应伴侣空间中。`);
    }
  });

  snapshot.drafts.forEach((draft) => {
    requireSpaceAndMember("草稿", draft.id, draft.spaceId, draft.authorId, memberIdsBySpace, spaceIds, issues);
    draft.mediaAssetIds.forEach((mediaAssetId) => {
      const mediaAsset = snapshot.mediaAssets.find((item) => item.id === mediaAssetId);
      if (!mediaAsset) {
        issues.push(`草稿 ${draft.id} 引用了不存在的媒体素材。`);
      } else if (
        mediaAsset.spaceId !== draft.spaceId ||
        mediaAsset.ownerId !== draft.authorId ||
        mediaAsset.visibility !== "private" ||
        mediaAsset.parentType !== "draft" ||
        mediaAsset.parentId !== draft.id
      ) {
        issues.push(`草稿 ${draft.id} 引用的媒体素材不是同一空间内附加到该草稿且属于作者的私密素材。`);
      }
    });
  });

  snapshot.memories.forEach((memory) => {
    requireSpaceAndMember("记忆卡片", memory.id, memory.spaceId, memory.ownerId, memberIdsBySpace, spaceIds, issues);
    const sourceDraft = memory.sourceDraftId
      ? snapshot.drafts.find((draft) => draft.id === memory.sourceDraftId)
      : undefined;
    if (sourceDraft && (sourceDraft.spaceId !== memory.spaceId || sourceDraft.authorId !== memory.ownerId)) {
      issues.push(`记忆卡片 ${memory.id} 指向的来源草稿不是同一空间内属于卡片创建者的私密草稿。`);
    }
    const sourceRecord = memory.sourceRecordId
      ? snapshot.records.find((record) => record.id === memory.sourceRecordId)
      : undefined;
    if (memory.sourceRecordId && !sourceRecord) {
      issues.push(`记忆卡片 ${memory.id} 指向不存在的来源记录。`);
    } else if (sourceRecord && sourceRecord.spaceId !== memory.spaceId) {
      issues.push(`记忆卡片 ${memory.id} 指向的来源记录不在同一伴侣空间中。`);
    }
    if (memory.deleteRequestedBy && !isMemberInSpace(memberIdsBySpace, memory.spaceId, memory.deleteRequestedBy)) {
      issues.push(`记忆卡片 ${memory.id} 的删除请求发起人不在对应伴侣空间中。`);
    }
    if ((memory.deleteRequestedBy || memory.deleteRequestedAt) && memory.visibility !== "shared") {
      issues.push(`记忆卡片 ${memory.id} 是私密卡片，不能携带共享删除请求状态。`);
    }
    if (memory.deleteRequestedAt && !memory.deleteRequestedBy) {
      issues.push(`记忆卡片 ${memory.id} 存在删除请求时间但缺少删除请求发起人。`);
    }
    if (memory.journal?.posterId && (!memory.journal.work || !memory.mediaAssetIds.includes(memory.journal.posterId))) {
      issues.push(`记忆卡片 ${memory.id} 的作品封面未附加到该卡片。`);
    }
    for (const memberId of Object.keys(memory.reviews ?? {})) {
      if (!memory.journal?.work || !isMemberInSpace(memberIdsBySpace, memory.spaceId, memberId)) {
        issues.push(`记忆卡片 ${memory.id} 的作品评论成员不在空间中，或卡片没有作品。`);
      }
    }
    memory.mediaAssetIds.forEach((mediaAssetId) => {
      const mediaAsset = snapshot.mediaAssets.find((item) => item.id === mediaAssetId);
      if (!mediaAsset) {
        issues.push(`记忆卡片 ${memory.id} 引用了不存在的媒体素材。`);
      } else if (
        mediaAsset.spaceId !== memory.spaceId ||
        mediaAsset.visibility !== memory.visibility ||
        mediaAsset.parentType !== "memory" ||
        mediaAsset.parentId !== memory.id
      ) {
        issues.push(`记忆卡片 ${memory.id} 引用的媒体素材不是同一空间内附加到该卡片且可见性一致的素材。`);
      }
    });
  });

  snapshot.records.forEach((record) => {
    requireSpaceAndMember("共享记录", record.id, record.spaceId, record.authorId, memberIdsBySpace, spaceIds, issues);
    if (record.visit?.ratings && averageVisitRating(record.visit.ratings) !== record.visit.rating) {
      issues.push(`到访记录 ${record.id} 的均分与成员评分不一致。`);
    }
    for (const id of Object.keys(record.visit?.ratings ?? {})) {
      requireSpaceAndMember("到访评分", record.id, record.spaceId, id, memberIdsBySpace, spaceIds, issues);
    }
    if (record.visit?.footprintAreaId) {
      const area = snapshot.footprintAreas.find((item) => item.id === record.visit?.footprintAreaId);
      if (!area || area.spaceId !== record.spaceId || area.visibility !== "shared") {
        issues.push(`到访记录 ${record.id} 必须关联同一空间的共享地点。`);
      }
    }
    record.memoryCardIds.forEach((memoryId) => {
      const memory = snapshot.memories.find((item) => item.id === memoryId);
      if (!memory) {
        issues.push(`共享记录 ${record.id} 引用了不存在的记忆卡片。`);
      } else if (memory.spaceId !== record.spaceId || memory.visibility !== "shared") {
        issues.push(`共享记录 ${record.id} 引用的记忆卡片不是同一空间内的共享卡片。`);
      }
    });
    record.mediaAssetIds.forEach((mediaAssetId) => {
      const mediaAsset = snapshot.mediaAssets.find((item) => item.id === mediaAssetId);
      if (!mediaAsset) {
        issues.push(`共享记录 ${record.id} 引用了不存在的媒体素材。`);
      } else if (
        mediaAsset.spaceId !== record.spaceId ||
        mediaAsset.visibility !== "shared" ||
        mediaAsset.parentType !== "record" ||
        mediaAsset.parentId !== record.id
      ) {
        issues.push(`共享记录 ${record.id} 引用的媒体素材不是同一空间内附加到该记录的共享素材。`);
      }
    });
  });

  snapshot.suggestions.forEach((suggestion) => {
    requireSpaceAndMember("整理建议", suggestion.id, suggestion.spaceId, suggestion.ownerId, memberIdsBySpace, spaceIds, issues);
    const savedMemory = suggestion.savedAsMemoryId
      ? snapshot.memories.find((memory) => memory.id === suggestion.savedAsMemoryId)
      : undefined;
    if (suggestion.savedAsMemoryId && !savedMemory) {
      issues.push(`整理建议 ${suggestion.id} 指向不存在的已保存记忆卡片。`);
    } else if (savedMemory && (savedMemory.spaceId !== suggestion.spaceId || savedMemory.ownerId !== suggestion.ownerId)) {
      issues.push(`整理建议 ${suggestion.id} 指向的已保存记忆卡片不是同一空间内属于建议创建者的卡片。`);
    }
  });

  snapshot.organizationJobs.forEach((job) => {
    requireSpaceAndMember("整理任务", job.id, job.spaceId, job.ownerId, memberIdsBySpace, spaceIds, issues);
    job.authorizedPrivateMemoryIds.forEach((memoryId) => {
      const memory = snapshot.memories.find((item) => item.id === memoryId);
      if (!memory) {
        issues.push(`整理任务 ${job.id} 授权了不存在的私密卡片。`);
      } else if (memory.spaceId !== job.spaceId || memory.ownerId !== job.ownerId || memory.visibility !== "private") {
        issues.push(`整理任务 ${job.id} 授权的私密卡片不是同一空间内属于任务创建者的私密卡片。`);
      }
    });
    job.generatedSuggestionIds.forEach((suggestionId) => {
      const suggestion = snapshot.suggestions.find((item) => item.id === suggestionId);
      if (!suggestion) {
        issues.push(`整理任务 ${job.id} 指向不存在的整理建议。`);
      } else if (suggestion.spaceId !== job.spaceId || suggestion.ownerId !== job.ownerId) {
        issues.push(`整理任务 ${job.id} 指向的整理建议不是同一空间内属于任务创建者的个人建议。`);
      }
    });
  });

  reportDuplicateIds("时间安排", (snapshot.calendars??[]).map(c=>c.spaceId+":"+c.memberId),issues);
  for(const c of snapshot.calendars??[]) requireSpaceAndMember("时间安排",c.memberId,c.spaceId,c.memberId,memberIdsBySpace,spaceIds,issues);
  snapshot.summaryPreferences.forEach((preference) => {
    requireSpaceAndMember("摘要偏好", `${preference.spaceId}:${preference.memberId}`, preference.spaceId, preference.memberId, memberIdsBySpace, spaceIds, issues);
  });

  snapshot.proposals.forEach((proposal) => {
    requireSpaceAndMember("游戏化提案", proposal.id, proposal.spaceId, proposal.createdBy, memberIdsBySpace, spaceIds, issues);
    if (proposal.statusChangedBy && !isMemberInSpace(memberIdsBySpace, proposal.spaceId, proposal.statusChangedBy)) {
      issues.push(`游戏化提案 ${proposal.id} 的最近操作人不在对应伴侣空间中。`);
    }
    if (proposal.sourceMemoryId) {
      const sourceMemory = snapshot.memories.find((memory) => memory.id === proposal.sourceMemoryId);
      if (!sourceMemory || sourceMemory.spaceId !== proposal.spaceId) {
        issues.push(`游戏化提案 ${proposal.id} 指向不存在或跨空间的来源记忆卡片。`);
      }
    }
    proposal.stages?.forEach((stage) => {
      stage.steps.forEach((step) => {
        if (step.doneBy && !isMemberInSpace(memberIdsBySpace, proposal.spaceId, step.doneBy)) {
          issues.push(`游戏化提案 ${proposal.id} 的步骤完成人不在对应伴侣空间中。`);
        }
      });
    });
  });

  snapshot.mediaAssets.forEach((mediaAsset) => {
    requireSpaceAndMember("媒体素材", mediaAsset.id, mediaAsset.spaceId, mediaAsset.ownerId, memberIdsBySpace, spaceIds, issues);
    if (mediaAsset.parentType && !mediaAsset.parentId) {
      issues.push(`媒体素材 ${mediaAsset.id} 缺少父内容 ID。`);
      return;
    }
    if (mediaAsset.parentType === "draft" && mediaAsset.parentId) {
      const draft = snapshot.drafts.find((item) => item.id === mediaAsset.parentId);
      if (!draft) {
        issues.push(`媒体素材 ${mediaAsset.id} 挂到了不存在的草稿。`);
      } else if (
        draft.spaceId !== mediaAsset.spaceId ||
        draft.authorId !== mediaAsset.ownerId ||
        mediaAsset.visibility !== "private" ||
        !draft.mediaAssetIds.includes(mediaAsset.id)
      ) {
        issues.push(`媒体素材 ${mediaAsset.id} 与父草稿的空间、作者、可见性或反向引用不一致。`);
      }
    }
    if (mediaAsset.parentType === "memory" && mediaAsset.parentId) {
      const memory = snapshot.memories.find((item) => item.id === mediaAsset.parentId);
      if (!memory) {
        issues.push(`媒体素材 ${mediaAsset.id} 挂到了不存在的记忆卡片。`);
      } else if (
        memory.spaceId !== mediaAsset.spaceId ||
        memory.ownerId !== mediaAsset.ownerId ||
        memory.visibility !== mediaAsset.visibility ||
        !memory.mediaAssetIds.includes(mediaAsset.id)
      ) {
        issues.push(`媒体素材 ${mediaAsset.id} 与父记忆卡片的空间、创建者、可见性或反向引用不一致。`);
      }
    }
    if (mediaAsset.parentType === "record" && mediaAsset.parentId) {
      const record = snapshot.records.find((item) => item.id === mediaAsset.parentId);
      if (!record) {
        issues.push(`媒体素材 ${mediaAsset.id} 挂到了不存在的共享记录。`);
      } else if (
        record.spaceId !== mediaAsset.spaceId ||
        (record.authorId !== mediaAsset.ownerId && (!record.visit || mediaAsset.kind !== "image")) ||
        mediaAsset.visibility !== "shared" ||
        !record.mediaAssetIds.includes(mediaAsset.id)
      ) {
        issues.push(`媒体素材 ${mediaAsset.id} 与父共享记录的空间、作者、可见性或反向引用不一致。`);
      }
    }
    if (mediaAsset.parentType === "footprint" && mediaAsset.parentId) {
      const area = snapshot.footprintAreas.find((item) => item.id === mediaAsset.parentId);
      if (!area) {
        issues.push(`媒体素材 ${mediaAsset.id} 挂到了不存在的足迹区域。`);
      } else if (
        area.spaceId !== mediaAsset.spaceId ||
        area.creatorId !== mediaAsset.ownerId ||
        mediaAsset.kind !== "image" ||
        mediaAsset.visibility !== area.visibility ||
        area.coverMediaAssetId !== mediaAsset.id
      ) {
        issues.push(`媒体素材 ${mediaAsset.id} 与父足迹区域的空间、创建者、可见性或封面引用不一致。`);
      }
    }
    if (mediaAsset.parentType === "member" && mediaAsset.parentId) {
      const space = snapshot.spaces.find((item) => item.id === mediaAsset.spaceId);
      const member = space?.members.find((item) => item.id === mediaAsset.parentId);
      if (!member) {
        issues.push(`媒体素材 ${mediaAsset.id} 挂到了不存在的空间成员。`);
      } else if (
        member.id !== mediaAsset.ownerId ||
        mediaAsset.kind !== "image" ||
        mediaAsset.visibility !== "shared" ||
        member.avatarMediaId !== mediaAsset.id
      ) {
        issues.push(`媒体素材 ${mediaAsset.id} 与成员头像的空间、归属、类型、可见性或反向引用不一致。`);
      }
    }
  });

  snapshot.sharedCardNotices.forEach((notice) => {
    requireSpaceAndMember("共享卡片告知", notice.id, notice.spaceId, notice.createdBy, memberIdsBySpace, spaceIds, issues);
    reportDuplicateIds(`共享卡片告知 ${notice.id} 的关闭成员`, notice.dismissedBy, issues);
    const memory = snapshot.memories.find((item) => item.id === notice.memoryCardId);
    if (!memory) {
      issues.push(`共享卡片告知 ${notice.id} 指向不存在的记忆卡片。`);
    } else if (memory.spaceId !== notice.spaceId || memory.visibility !== "shared") {
      issues.push(`共享卡片告知 ${notice.id} 指向的不是同一空间内的共享卡片。`);
    } else if (memory.ownerId !== notice.createdBy) {
      issues.push(`共享卡片告知 ${notice.id} 的创建者不是对应共享卡片的创建者。`);
    }
    notice.dismissedBy.forEach((memberId) => {
      if (!isMemberInSpace(memberIdsBySpace, notice.spaceId, memberId)) {
        issues.push(`共享卡片告知 ${notice.id} 的关闭成员不在对应伴侣空间中。`);
      }
    });
  });

  snapshot.reminders.forEach((reminder) => {
    requireSpaceAndMember("明确提醒", reminder.id, reminder.spaceId, reminder.ownerId, memberIdsBySpace, spaceIds, issues);
    const sourceMemory = reminder.sourceMemoryId
      ? snapshot.memories.find((memory) => memory.id === reminder.sourceMemoryId)
      : undefined;
    if (reminder.sourceMemoryId && !sourceMemory) {
      issues.push(`明确提醒 ${reminder.id} 指向不存在的记忆卡片。`);
    } else if (sourceMemory && !isMemoryVisibleToMember(sourceMemory, reminder.spaceId, reminder.ownerId)) {
      issues.push(`明确提醒 ${reminder.id} 指向的记忆卡片不在同一空间，或对提醒创建者不可见。`);
    }
    if (reminder.sourceProposalId) {
      const sourceProposal = snapshot.proposals.find((proposal) => proposal.id === reminder.sourceProposalId);
      if (!sourceProposal || sourceProposal.spaceId !== reminder.spaceId) {
        issues.push(`明确提醒 ${reminder.id} 指向不存在或跨空间的提案。`);
      }
    }
  });

  snapshot.todayInspirations.forEach((inspiration) => {
    requireSpaceAndMember("今日灵感", inspiration.id, inspiration.spaceId, inspiration.ownerId, memberIdsBySpace, spaceIds, issues);
    if (inspiration.plan?.memoryId) {
      const card = snapshot.memories.find((m) => m.id === inspiration.plan?.memoryId);
      if (!card || !isMemoryVisibleToMember(card, inspiration.spaceId, inspiration.ownerId))
        issues.push("灵感引用了不可见的计划。");
    }
    if (
      inspiration.plan?.proposalId &&
      !snapshot.proposals.some((p) => p.id === inspiration.plan?.proposalId && p.spaceId === inspiration.spaceId)
    )
      issues.push("灵感引用了不可用的副本。");
    if (
      inspiration.reminderId &&
      !snapshot.reminders.some(
        (r) =>
          r.id === inspiration.reminderId && r.spaceId === inspiration.spaceId && r.ownerId === inspiration.ownerId
      )
    )
      issues.push("灵感引用了不可见的提醒。");
    if (inspiration.linkedProposalId) {
      const proposal = snapshot.proposals.find((item) => item.id === inspiration.linkedProposalId);
      if (!proposal) {
        issues.push(`今日灵感 ${inspiration.id} 指向不存在的游戏化提案。`);
      } else if (
        proposal.spaceId !== inspiration.spaceId ||
        (proposal.createdBy !== inspiration.ownerId && inspiration.plan?.proposalId !== proposal.id)
      ) {
        issues.push(`今日灵感 ${inspiration.id} 指向的游戏化提案不是同一空间内由灵感 owner 创建。`);
      }
    }

    if (inspiration.savedAsMemoryId) {
      const memory = snapshot.memories.find((item) => item.id === inspiration.savedAsMemoryId);
      if (!memory) {
        issues.push(`今日灵感 ${inspiration.id} 指向不存在的已保存记忆卡片。`);
      } else if (memory.spaceId !== inspiration.spaceId || memory.ownerId !== inspiration.ownerId) {
        issues.push(`今日灵感 ${inspiration.id} 指向的记忆卡片不是同一空间内属于灵感 owner 的卡片。`);
      }
    }
    if (inspiration.status === "accepted" && !inspiration.linkedProposalId && !(inspiration.personal && inspiration.plan)) {
      issues.push(`今日灵感 ${inspiration.id} 已接下但缺少关联提案。`);
    }
    if (inspiration.status === "saved" && !inspiration.savedAsMemoryId) {
      issues.push(`今日灵感 ${inspiration.id} 已存入记忆但缺少关联记忆卡片。`);
    }
  });

  snapshot.footprintModes.forEach((mode) => {
    requireSpaceAndMember("足迹模式", `${mode.spaceId}:${mode.memberId}`, mode.spaceId, mode.memberId, memberIdsBySpace, spaceIds, issues);
  });

  (snapshot.footprintLocations ?? []).forEach((location) => {
    requireSpaceAndMember("足迹位置", `${location.spaceId}:${location.memberId}`, location.spaceId, location.memberId, memberIdsBySpace, spaceIds, issues);
    const mode = snapshot.footprintModes.find(
      (item) => item.spaceId === location.spaceId && item.memberId === location.memberId
    );
    if (mode?.mode !== "realtime") {
      issues.push(`足迹位置 ${location.spaceId}:${location.memberId} 没有对应的实时共享模式。`);
    }
  });

  snapshot.footprintAreas.forEach((area) => {
    requireSpaceAndMember("足迹区域", area.id, area.spaceId, area.creatorId, memberIdsBySpace, spaceIds, issues);
    const visitNotes = area.visitNotes ?? [];
    reportDuplicateIds(`足迹区域 ${area.id} 的游玩备注成员`, visitNotes.map((visitNote) => visitNote.memberId), issues);
    visitNotes.forEach((visitNote) => {
      if (!isMemberInSpace(memberIdsBySpace, area.spaceId, visitNote.memberId)) {
        issues.push(`足迹区域 ${area.id} 的游玩备注作者不在对应伴侣空间中。`);
      }
      if (area.visibility === "private" && visitNote.memberId !== area.creatorId) {
        issues.push(`私密足迹区域 ${area.id} 不能包含其他成员的游玩备注。`);
      }
    });
    if (area.coverMediaAssetId) {
      const cover = snapshot.mediaAssets.find((mediaAsset) => mediaAsset.id === area.coverMediaAssetId);
      if (!cover) {
        issues.push(`足迹区域 ${area.id} 的封面图片不存在。`);
      } else if (
        cover.spaceId !== area.spaceId ||
        cover.ownerId !== area.creatorId ||
        cover.kind !== "image" ||
        cover.visibility !== area.visibility ||
        cover.parentType !== "footprint" ||
        cover.parentId !== area.id
      ) {
        issues.push(`足迹区域 ${area.id} 的封面图片与空间、创建者、可见性或附加关系不一致。`);
      }
    }
    if (area.relatedRecordId) {
      const record = snapshot.records.find((item) => item.id === area.relatedRecordId);
      if (!record) {
        issues.push(`足迹区域 ${area.id} 关联了不存在的共享记录。`);
      } else if (record.spaceId !== area.spaceId) {
        issues.push(`足迹区域 ${area.id} 关联的共享记录不在同一伴侣空间中。`);
      }
    }
    if (area.relatedMemoryCardId) {
      const memory = snapshot.memories.find((item) => item.id === area.relatedMemoryCardId);
      if (!memory) {
        issues.push(`足迹区域 ${area.id} 关联了不存在的记忆卡片。`);
      } else if (memory.spaceId !== area.spaceId || (area.visibility === "shared" && memory.visibility !== "shared")) {
        issues.push(`足迹区域 ${area.id} 关联的记忆卡片不在同一空间，或共享足迹关联了私密卡片。`);
      } else if (area.visibility === "private" && memory.visibility === "private" && memory.ownerId !== area.creatorId) {
        issues.push(`足迹区域 ${area.id} 关联的私密记忆卡片不属于地点创建者。`);
      }
    }
    if (area.relatedProposalId && !proposalIds.has(area.relatedProposalId)) {
      issues.push(`足迹区域 ${area.id} 关联了不存在的游戏化提案。`);
    }
    if (area.relatedProposalId) {
      const proposal = snapshot.proposals.find((item) => item.id === area.relatedProposalId);
      if (proposal && proposal.spaceId !== area.spaceId) {
        issues.push(`足迹区域 ${area.id} 关联的游戏化提案不在同一伴侣空间中。`);
      }
    }
    if (area.deleteRequestedBy && !isMemberInSpace(memberIdsBySpace, area.spaceId, area.deleteRequestedBy)) {
      issues.push(`足迹区域 ${area.id} 的删除请求发起人不在对应伴侣空间中。`);
    }
    if ((area.deleteRequestedBy || area.deleteRequestedAt) && area.visibility !== "shared") {
      issues.push(`足迹区域 ${area.id} 是私密地点，不能携带共享删除请求状态。`);
    }
    if (area.deleteRequestedBy && !area.deleteRequestedAt) {
      issues.push(`足迹区域 ${area.id} 存在删除请求发起人但缺少删除请求时间。`);
    }
    if (area.deleteRequestedAt && !area.deleteRequestedBy) {
      issues.push(`足迹区域 ${area.id} 存在删除请求时间但缺少删除请求发起人。`);
    }
  });

  (snapshot.footprintFavorites ?? []).forEach((favorite) => {
    requireSpaceAndMember("足迹收藏", favorite.id, favorite.spaceId, favorite.memberId, memberIdsBySpace, spaceIds, issues);
  });

  return { counts, issues };
}

export function getSnapshotCounts(snapshot: V2StoreSnapshot): V2StoreSnapshotCounts {
  return {
    accounts: snapshot.accounts.length,
    sessions: snapshot.sessions.length,
    spaces: snapshot.spaces.length,
    invitations: snapshot.invitations.length,
    drafts: snapshot.drafts.length,
    memories: snapshot.memories.length,
    records: snapshot.records.length,
    suggestions: snapshot.suggestions.length,
    organizationJobs: snapshot.organizationJobs.length,
    calendars: snapshot.calendars?.length??0,
    summaryPreferences: snapshot.summaryPreferences.length,
    proposals: snapshot.proposals.length,
    mediaAssets: snapshot.mediaAssets.length,
    sharedCardNotices: snapshot.sharedCardNotices.length,
    reminders: snapshot.reminders.length,
    todayInspirations: snapshot.todayInspirations.length,
    footprintModes: snapshot.footprintModes.length,
    footprintLocations: snapshot.footprintLocations?.length ?? 0,
    footprintAreas: snapshot.footprintAreas.length,
    footprintFavorites: snapshot.footprintFavorites?.length ?? 0
  };
}

function reportDuplicateIds(label: string, ids: string[], issues: string[]) {
  const seen = new Set<string>();
  ids.forEach((id) => {
    if (seen.has(id)) {
      issues.push(`${label} 存在重复 ID：${id}`);
      return;
    }
    seen.add(id);
  });
}

function isMemberInSpace(memberIdsBySpace: Map<string, Set<string>>, spaceId: string, memberId: string) {
  return memberIdsBySpace.get(spaceId)?.has(memberId) ?? false;
}

function requireSpaceAndMember(
  label: string,
  id: string,
  spaceId: string,
  memberId: string,
  memberIdsBySpace: Map<string, Set<string>>,
  spaceIds: Set<string>,
  issues: string[]
) {
  if (!spaceIds.has(spaceId)) {
    issues.push(`${label} ${id} 指向不存在的伴侣空间。`);
    return;
  }
  if (!isMemberInSpace(memberIdsBySpace, spaceId, memberId)) {
    issues.push(`${label} ${id} 的成员不在对应伴侣空间中。`);
  }
}
