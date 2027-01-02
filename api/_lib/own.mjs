// Is this request from Riley's own internet connection? OWN_ADDRESSES is a setting in Vercel, a list
// split by commas, because this repo is public. The visitor's address is compared, never stored.
import { BlockList, isIP } from "node:net";

export function isOwn(req) {
  const address = String(req.headers["x-real-ip"] ?? "").trim();
  if (!isIP(address)) return false;
  const own = new BlockList();
  for (const entry of (process.env.OWN_ADDRESSES ?? "").split(",").map((part) => part.trim())) {
    if (isIP(entry) === 4) own.addAddress(entry);
    // Devices on one connection each get their own IPv6 address, but share its first half.
    else if (isIP(entry) === 6) own.addSubnet(entry, 64, "ipv6");
  }
  return own.check(address, `ipv${isIP(address)}`);
}
