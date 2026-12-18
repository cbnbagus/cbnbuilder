/**
 * Tampilan (embed) postingan Facebook / Instagram dari link-nya, untuk kotak share.
 * Hanya postingan yang bisa dilihat publik yang tampil; selain itu Meta menampilkan pesan "tidak tersedia".
 */
export type SocialEmbed = { src: string; kind: "fb-video" | "fb-post" | "ig" };

export function socialEmbed(link?: string): SocialEmbed | null {
  const raw = (link ?? "").trim();
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www|m|web)\./, "");
  if (host === "facebook.com" || host === "fb.watch") {
    const href = encodeURIComponent(raw);
    const isVideo = host === "fb.watch" || /\/(videos|reel|watch)\b/.test(u.pathname) || u.searchParams.has("v");
    return isVideo
      ? { kind: "fb-video", src: `https://www.facebook.com/plugins/video.php?href=${href}&show_text=false&width=500` }
      : { kind: "fb-post", src: `https://www.facebook.com/plugins/post.php?href=${href}&show_text=true&width=500` };
  }
  if (host === "instagram.com") {
    const m = u.pathname.match(/^\/(p|reel|tv)\/([\w-]+)/);
    if (m) return { kind: "ig", src: `https://www.instagram.com/${m[1]}/${m[2]}/embed/` };
  }
  return null;
}
