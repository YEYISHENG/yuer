import type { V2MediaAsset } from "../../shared/partnerSpaceContracts";
import { useV2MediaHref } from "../services/mediaAssetUrl";

export type MemberAvatarSize = "xs" | "sm" | "lg";

export function MemberAvatar({
  name,
  avatarMediaId,
  mediaById,
  size = "sm",
  className = ""
}: {
  name: string;
  avatarMediaId?: string;
  mediaById?: Map<string, V2MediaAsset>;
  size?: MemberAvatarSize;
  className?: string;
}) {
  const asset = avatarMediaId ? mediaById?.get(avatarMediaId) : undefined;
  const href = useV2MediaHref(asset);
  const initial = Array.from(name.trim())[0] ?? "尔";

  return (
    <span
      className={`member-avatar member-avatar-${size} ${href ? "has-image" : ""} ${className}`.trim()}
      aria-hidden="true"
    >
      {href ? <img src={href} alt="" /> : initial}
    </span>
  );
}
