import { Render } from "@puckeditor/core";
import { baseConfig, initialData, type PageData } from "@/puck/config";
import type { PageDoc } from "@/lib/types";
import TrackView from "./TrackView";
import RichHTML from "./RichHTML";

export default function PageRenderer({ id, page }: { id: string; page: PageDoc }) {
  const data = (page.puck as PageData | undefined) ?? initialData(page);
  return (
    <>
      <TrackView pageId={id} />
      <Render config={baseConfig} data={data} fieldTransforms={{ richtext: ({ value }) => <RichHTML value={value} /> }} />
    </>
  );
}
