"use client";

import type { Config } from "@puckeditor/core";
import { baseConfig } from "./config";
import { ImageUploadField } from "./ImageUploadField";
import { ColorField } from "./ColorField";
import { RichMenu } from "./RichMenu";

/** Konfigurasi editor = konfigurasi dasar + field yang hanya berjalan di browser. */
export function makeEditorConfig(pageId: string): Config {
    const c = baseConfig as Config;
    const rootFields = (c.root?.fields ?? {}) as Record<string, { type: string; objectFields?: Record<string, unknown> }>;
    return {
      ...c,
      root: {
        ...c.root,
        fields: {
          ...rootFields,
          flow: {
            ...rootFields.flow,
            objectFields: {
              ...rootFields.flow?.objectFields,
              shareImage: {
                type: "custom",
                label: "Gambar untuk dibagikan",
                render: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
                  <ImageUploadField pageId={pageId} value={value} onChange={onChange} />
                ),
              },
            },
          },
        },
      },
      components: {
        ...c.components,
        Gambar: {
          ...c.components.Gambar,
          fields: {
            ...c.components.Gambar.fields,
            src: {
              type: "custom",
              label: "Gambar",
              render: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
                <ImageUploadField pageId={pageId} value={value} onChange={onChange} />
              ),
            },
          },
        },
        Teks: {
          ...c.components.Teks,
          fields: {
            ...c.components.Teks.fields,
            text: {
              ...(c.components.Teks.fields as Record<string, { type: "richtext" }>).text,
              type: "richtext",
              renderMenu: RichMenu,
            },
          },
        },
        Kotak: {
          ...c.components.Kotak,
          fields: {
            ...c.components.Kotak.fields,
            bg: {
              type: "custom",
              label: "Warna latar kotak",
              render: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
                <ColorField value={value} onChange={onChange} />
              ),
            },
          },
        },
      },
    } as unknown as Config;
}
