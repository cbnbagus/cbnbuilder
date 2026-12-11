"use client";

import type { Config } from "@puckeditor/core";
import { baseConfig } from "./config";
import { ImageUploadField } from "./ImageUploadField";
import { ColorField } from "./ColorField";
import { RichMenu } from "./RichMenu";

/** Konfigurasi editor = konfigurasi dasar + field yang hanya berjalan di browser. */
export function makeEditorConfig(pageId: string): Config {
    const c = baseConfig as Config;
    // Field "Link" di setiap item alur bisa upload gambar / PDF.
    type AnyField = { type: string; objectFields?: Record<string, AnyField>; arrayFields?: Record<string, AnyField> } & Record<string, unknown>;
    const rootFields = (c.root?.fields ?? {}) as Record<string, AnyField>;
    const pathsField = rootFields.paths;
    const upload: AnyField = {
      type: "custom",
      label: "Gambar / video / PDF / link / nomor WA",
      render: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
        <ImageUploadField pageId={pageId} value={value} onChange={onChange} allowPdf />
      ),
    };
    const withUpload = (screens: AnyField): AnyField => ({
      ...screens,
      arrayFields: {
        ...screens.arrayFields,
        items: { ...screens.arrayFields!.items, arrayFields: { ...screens.arrayFields!.items.arrayFields, url: upload } },
      },
    });
    return {
      ...c,
      root: {
        ...c.root,
        fields: {
          ...rootFields,
          paths: {
            ...pathsField,
            objectFields: Object.fromEntries(
              Object.entries(pathsField?.objectFields ?? {}).map(([k, v]) => [k, withUpload(v)]),
            ),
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
