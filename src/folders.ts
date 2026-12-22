import { z } from "zod";
export const folder = z.object({
  id: z.string(),
  name: z.string().trim().min(1).max(40),
  drills: z.array(z.string()).max(1000),
});
export type Folder = z.infer<typeof folder>;
export const most = 50;
const plain = (s: string) => s.trim().toLowerCase();

/** A free name for a folder, or undefined when it is empty or taken. */
export function freeName(list: Folder[], name: string, except = "") {
  const clean = name.trim().slice(0, 40).trim();
  return clean &&
    !list.some((f) => f.id !== except && plain(f.name) === plain(clean))
    ? clean
    : undefined;
}
/** Puts a drill in the folder or takes it out. */
export const toggle = (list: Folder[], id: string, drill: string) =>
  list.map((f) =>
    f.id !== id
      ? f
      : {
          ...f,
          drills: f.drills.includes(drill)
            ? f.drills.filter((x) => x !== drill)
            : [...f.drills, drill],
        },
  );
