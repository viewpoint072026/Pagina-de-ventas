import type { Request } from "express";

export type ClientInfo = { ip?: string; userAgent?: string };

export function clientInfo(req: Request): ClientInfo {
  return { ip: req.ip, userAgent: req.get("user-agent")?.slice(0, 255) };
}
