import { type V2MemoryCard, type V3FootprintFavorite } from "../../shared/partnerSpaceContracts.js";

export function isMemoryVisibleToMember(memory: V2MemoryCard, spaceId: string, memberId: string) {
  return memory.spaceId === spaceId && (memory.visibility === "shared" || memory.ownerId === memberId);
}

export function footprintFavoriteKey({ spaceId, memberId, placeId, wishlistPriority }: Pick<V3FootprintFavorite, "spaceId" | "memberId" | "placeId" | "wishlistPriority">): string {
  return JSON.stringify([spaceId, wishlistPriority ? null : memberId, placeId]);
}
