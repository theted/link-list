// An <img> can't say who is asking, so each link comes with a key to its
// pictures. Whoever has the key was given the link.

import { createHmac, timingSafeEqual } from "node:crypto";
import { authSecret } from "../../config";

// A secret of its own, so a key can never pass for a session token
const secret = createHmac("sha256", authSecret).update("link pictures").digest();

export const pictureKey = (linkId: number) =>
  createHmac("sha256", secret).update(String(linkId)).digest("base64url").slice(0, 22);

export const isPictureKey = (linkId: number, key: unknown) => {
  if (typeof key !== "string") return false;
  const given = Buffer.from(key);
  const right = Buffer.from(pictureKey(linkId));
  return given.length === right.length && timingSafeEqual(given, right);
};

export const withPictureKey = <T extends { id: number }>(link: T) => ({
  ...link,
  pictureKey: pictureKey(link.id),
});
