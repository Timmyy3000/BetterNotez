import { z } from "zod";
import { AnnotationId, FolderId, LectureId, PlannerCardId, SubjectId, TaskId } from "./ids.js";

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

const calendarDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
  }, "Not a real calendar date");

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const timestamp = z.iso.datetime();
const label = z.string().trim().min(1);
const unitInterval = z.number().min(0).max(1);
const timeOfDay = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const PageNumber = z.number().int().min(1);

export const LibraryFile = z.object({ version: z.literal(1) });

export const Subject = z.object({
  id: SubjectId,
  name: label,
  color: hexColor,
  createdAt: timestamp,
});
export type Subject = z.infer<typeof Subject>;

export const Lecture = z.object({
  id: LectureId,
  subjectId: SubjectId,
  title: label,
  date: calendarDate.optional(),
  pageCount: z.number().int().min(1),
  createdAt: timestamp,
  updatedAt: timestamp,
});
export type Lecture = z.infer<typeof Lecture>;

const author = z.enum(["user", "ai"]);

export const TextBox = z.object({
  id: AnnotationId,
  kind: z.literal("text"),
  page: PageNumber,
  author,
  x: unitInterval,
  y: unitInterval,
  width: unitInterval,
  height: unitInterval,
  text: z.string(),
  /** Points. Omitted for the default size, see TEXT_BOX_DEFAULTS. */
  fontSize: z.number().positive().optional(),
  color: hexColor,
  /** Each style flag is left out until it is set, so a file written before it existed keeps its look. */
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
  underline: z.boolean().optional(),
  font: z.enum(["sans", "serif", "mono"]).optional(),
});
export type TextBox = z.infer<typeof TextBox>;

export type TextFont = NonNullable<TextBox["font"]>;

/**
 * How a text box is drawn when its style fields are left out. Italic serif is the look of boxes saved before
 * the flags existed. New boxes set both.
 */
export const TEXT_BOX_DEFAULTS = { fontSize: 14, bold: false, italic: true, underline: false, font: "serif" } as const;

export interface TextBoxStyle {
  readonly fontSize: number;
  readonly bold: boolean;
  readonly italic: boolean;
  readonly underline: boolean;
  readonly font: TextFont;
  readonly color: string;
}

/** The style a text box is drawn with, with the defaults filled in for each field it leaves out. */
export function textBoxStyle(
  box: Pick<TextBox, "fontSize" | "bold" | "italic" | "underline" | "font" | "color">,
): TextBoxStyle {
  return {
    fontSize: box.fontSize ?? TEXT_BOX_DEFAULTS.fontSize,
    bold: box.bold ?? TEXT_BOX_DEFAULTS.bold,
    italic: box.italic ?? TEXT_BOX_DEFAULTS.italic,
    underline: box.underline ?? TEXT_BOX_DEFAULTS.underline,
    font: box.font ?? TEXT_BOX_DEFAULTS.font,
    color: box.color,
  };
}

export const Ink = z.object({
  id: AnnotationId,
  kind: z.literal("ink"),
  page: PageNumber,
  author,
  points: z.array(z.tuple([unitInterval, unitInterval, unitInterval])).min(1),
  color: hexColor,
  size: z.number().positive(),
  /** Omitted for an opaque stroke. The app's highlighter sets it. */
  opacity: unitInterval.optional(),
});
export type Ink = z.infer<typeof Ink>;

/** A box on a page, normalized to the page size so it keeps its place at any zoom. */
export const PageRect = z.object({
  x: unitInterval,
  y: unitInterval,
  width: unitInterval,
  height: unitInterval,
});
export type PageRect = z.infer<typeof PageRect>;

export const Highlight = z.object({
  id: AnnotationId,
  kind: z.literal("highlight"),
  page: PageNumber,
  author,
  /** One box per line of the highlighted text. A box with no area would be stored and never seen, so it is refused. */
  rects: z.array(PageRect.refine((rect) => rect.width > 0 && rect.height > 0, "A highlight box needs an area")).min(1),
  /** The highlighted text, so an assistant can read what a highlight covers without the PDF. */
  text: label,
  color: hexColor,
});
export type Highlight = z.infer<typeof Highlight>;

/** The image formats a picture is stored in. These are the two a PDF can hold, so an export needs no conversion. */
export const IMAGE_TYPES = { "image/png": "png", "image/jpeg": "jpg" } as const;
export type ImageType = keyof typeof IMAGE_TYPES;

/** The file name of a picture in a material's images folder. The pattern keeps it inside that folder. */
export const ImageName = z.string().regex(/^[0-9A-Za-z][0-9A-Za-z_-]{0,63}\.(png|jpg)$/);

export const ImageBox = z.object({
  id: AnnotationId,
  kind: z.literal("image"),
  page: PageNumber,
  author,
  x: unitInterval,
  y: unitInterval,
  width: unitInterval,
  height: unitInterval,
  image: ImageName,
});
export type ImageBox = z.infer<typeof ImageBox>;

/** Files written before highlights or images existed still parse. */
export const Annotation = z.discriminatedUnion("kind", [TextBox, Ink, Highlight, ImageBox]);
export type Annotation = z.infer<typeof Annotation>;
export type AnnotationDraft = DistributiveOmit<z.input<typeof Annotation>, "id">;

/** The note on each page of a material, keyed by page number. A page with no note has no key. */
export const PageNotes = z.object({
  version: z.literal(1),
  pages: z.record(z.string().regex(/^[1-9]\d*$/), z.string()),
});
export type PageNotes = z.infer<typeof PageNotes>;

export const PlannerCard = z
  .object({
    id: PlannerCardId,
    subjectId: SubjectId,
    day: z.number().int().min(0).max(6),
    start: timeOfDay,
    end: timeOfDay,
    location: label.optional(),
  })
  .refine((card) => card.start < card.end, {
    message: "End time must be after start time",
    path: ["end"],
  });
export type PlannerCard = z.infer<typeof PlannerCard>;

export const TaskStatus = z.enum(["todo", "doing", "done"]);
export type TaskStatus = z.infer<typeof TaskStatus>;

export const Task = z.object({
  id: TaskId,
  title: label,
  status: TaskStatus,
  order: z.number(),
  subjectId: SubjectId.optional(),
  lectureId: LectureId.optional(),
  due: calendarDate.optional(),
});
export type Task = z.infer<typeof Task>;

export const LectureStatus = z.enum(["reading", "done"]);
export type LectureStatus = z.infer<typeof LectureStatus>;

export const Folder = z.object({
  id: FolderId,
  name: label,
  createdAt: timestamp,
});
export type Folder = z.infer<typeof Folder>;

/**
 * Where one material sits in its subject. A field is left out until it is set. The status is kept as stored text, so a
 * status a newer version wrote is still there after a write that does not change it.
 */
export const LecturePlacement = z.object({
  status: z.string().optional(),
  folderId: FolderId.optional(),
});
export type LecturePlacement = z.infer<typeof LecturePlacement>;

/** subjects/<subjectId>/organization.json. Only builds that know folders write it, so older builds never change it. */
export const OrganizationFile = z.object({
  version: z.literal(1),
  folders: z.array(Folder),
  lectures: z.record(LectureId, LecturePlacement),
});
export type OrganizationFile = z.infer<typeof OrganizationFile>;
