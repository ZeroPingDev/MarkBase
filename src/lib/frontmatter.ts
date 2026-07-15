import matter from "gray-matter";
import { v4 as uuidv4 } from "uuid";
import type { NoteMeta } from "@/types";

const DEFAULT_META: Omit<NoteMeta, "id" | "created" | "updated"> = {
  archived: false,
  trashed: false,
};

export function parseFrontmatter(raw: string): {
  meta: NoteMeta;
  content: string;
} {
  const parsed = matter(raw);
  const data = parsed.data as Partial<NoteMeta>;
  const now = new Date().toISOString();

  const meta: NoteMeta = {
    id: typeof data.id === "string" ? data.id : uuidv4(),
    created: typeof data.created === "string" ? data.created : now,
    updated: typeof data.updated === "string" ? data.updated : now,
    archived: Boolean(data.archived),
    trashed: Boolean(data.trashed),
  };

  return { meta, content: parsed.content.trimStart() };
}

export function serializeFrontmatter(meta: NoteMeta, content: string): string {
  const body = content.endsWith("\n") ? content : `${content}\n`;
  return matter.stringify(body, {
    id: meta.id,
    created: meta.created,
    updated: meta.updated,
    archived: meta.archived,
    trashed: meta.trashed,
  });
}

export function createDefaultMeta(): NoteMeta {
  const now = new Date().toISOString();
  return {
    id: uuidv4(),
    created: now,
    updated: now,
    ...DEFAULT_META,
  };
}

export function touchMeta(meta: NoteMeta): NoteMeta {
  return { ...meta, updated: new Date().toISOString() };
}

export function extractTitle(content: string, filename: string): string {
  const heading = content.match(/^#\s+(.+)$/m);
  if (heading?.[1]) return heading[1].trim();
  return filename.replace(/\.(md|mdx)$/i, "");
}

export function titleToFilename(
  title: string,
  extension: ".md" | ".mdx" = ".mdx",
): string {
  const slug = title
    .trim()
    .replace(/[<>:"/\\|?*]/g, "")
    .replace(/\s+/g, " ")
    .slice(0, 80);
  const base = slug || "Untitled";
  return base.replace(/\.(md|mdx)$/i, "") + extension;
}
