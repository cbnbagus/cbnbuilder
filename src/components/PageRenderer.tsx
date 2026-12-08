import { THEMES, pageBackground } from "@/lib/themes";
import type { Block, PageDoc } from "@/lib/types";
import TrackView from "./TrackView";

function youtubeEmbed(url: string): string | null {
  const m = url.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : null;
}

function BlockView({ block, accent }: { block: Block; accent: string }) {
  switch (block.type) {
    case "heading":
      return <h1 className="text-3xl font-bold leading-tight text-center">{block.text}</h1>;
    case "text":
      return <p className="text-base leading-relaxed text-center whitespace-pre-line text-slate-700">{block.text}</p>;
    case "image":
      // eslint-disable-next-line @next/next/no-img-element
      return <img src={block.src} alt={block.alt} className="w-full rounded-xl" />;
    case "video": {
      const src = youtubeEmbed(block.url);
      return src ? (
        <div className="aspect-video w-full overflow-hidden rounded-xl">
          <iframe src={src} title="Video" className="h-full w-full" allowFullScreen />
        </div>
      ) : null;
    }
    case "divider":
      return <hr className="border-slate-200" />;
    case "button":
      return (
        <a href={block.href} className="self-center rounded-full px-7 py-3 font-semibold text-white" style={{ background: accent }}>
          {block.label}
        </a>
      );
  }
}

export default function PageRenderer({ id, page }: { id: string; page: PageDoc }) {
  const theme = THEMES[page.theme] ?? THEMES.biru;
  return (
    <main className="min-h-screen w-full" style={{ background: pageBackground(page.theme, page.background) }}>
      <TrackView pageId={id} />
      <div className="mx-auto flex max-w-xl flex-col gap-6 px-5 py-8">
        {page.showLogo && (
          <div
            className="flex h-9 w-9 items-center justify-center rounded-lg text-xs font-bold text-white"
            style={{ background: theme.dark }}
            aria-label="CBN"
          >
            CBN
          </div>
        )}
        {(page.blocks ?? []).map((b, i) => (
          <BlockView key={i} block={b} accent={theme.primary} />
        ))}
      </div>
    </main>
  );
}
