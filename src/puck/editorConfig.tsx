"use client";

import type { Config } from "@puckeditor/core";
import { baseConfig } from "./config";
import { ImageUploadField } from "./ImageUploadField";
import { ColorField } from "./ColorField";
import { RichMenu } from "./RichMenu";
import { ScreenItemsField } from "./ScreenItemsField";
import type { StepItem } from "@/lib/paths";

/** Konfigurasi editor = konfigurasi dasar + field yang hanya berjalan di browser. */
export function makeEditorConfig(pageId: string): Config {
    const c = baseConfig as Config;
    type AnyField = { type: string; objectFields?: Record<string, AnyField>; arrayFields?: Record<string, AnyField> } & Record<string, unknown>;
    const rootFields = (c.root?.fields ?? {}) as Record<string, AnyField>;
    const pathsField = rootFields.paths;
    // Isi setiap layar: daftar centang + pengaturan per item (lihat ScreenItemsField).
    const itemsField: AnyField = {
      type: "custom",
      label: "Isi layar",
      render: ({ value, onChange }: { value: StepItem[]; onChange: (v: StepItem[]) => void }) => (
        <ScreenItemsField pageId={pageId} value={value} onChange={onChange} />
      ),
    };
    const withUpload = (screens: AnyField): AnyField => ({
      ...screens,
      arrayFields: { ...screens.arrayFields, items: itemsField },
    });
    return {
      ...c,
      root: {
        ...c.root,
        // Pengaturan gambar latar hanya muncul kalau "Latar halaman" = Gambar.
        resolveFields: (data: { props?: Record<string, unknown> }, { fields }: { fields: Record<string, unknown> }) => {
          if (data.props?.background === "gambar") return fields;
          const rest = { ...fields };
          for (const k of ["bgImage", "bgFit", "bgVeil", "bgColor"]) delete rest[k];
          return rest;
        },
        fields: {
          ...rootFields,
          bgImage: {
            type: "custom",
            label: "Gambar latar",
            render: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
              <ImageUploadField pageId={pageId} value={value ?? ""} onChange={onChange} />
            ),
          },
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
