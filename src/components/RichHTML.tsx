import "server-only";
import { generateHTML, generateJSON } from "@tiptap/html/server";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import { RICH_EXTENSIONS } from "@/puck/rich";

// Daftar ini harus mencakup semua format yang bisa dibuat di editor.
const EXTENSIONS = [
  StarterKit.configure({ codeBlock: false, code: false }),
  TextAlign.configure({ types: ["heading", "paragraph"] }),
  ...RICH_EXTENSIONS,
];

type Doc = { type: "doc"; content?: unknown[] };

/** Ubah isi teks kaya (HTML / JSON / teks biasa) menjadi HTML yang sudah dibersihkan. */
export default function RichHTML({ value }: { value: unknown }) {
  let doc: Doc;
  if (value && typeof value === "object" && (value as Doc).type === "doc") {
    doc = value as Doc;
  } else if (typeof value === "string" && value) {
    doc = /<\/?[a-z][\s\S]*>/i.test(value)
      ? (generateJSON(value, EXTENSIONS) as Doc)
      : { type: "doc", content: value.split(/\n{2,}/).map((t) => ({ type: "paragraph", content: [{ type: "text", text: t }] })) };
  } else {
    return null;
  }
  const html = generateHTML(doc as Parameters<typeof generateHTML>[0], EXTENSIONS);
  return <div className="cbn-rich" dangerouslySetInnerHTML={{ __html: html }} />;
}
