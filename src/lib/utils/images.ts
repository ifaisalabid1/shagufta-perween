import { PUBLIC_CF_IMAGE_DOMAIN, PUBLIC_R2_CDN_URL } from "$app/env/public";

export type CfImageFit = "scale-down" | "contain" | "cover" | "crop" | "pad";
export type CfImageFormat = "auto" | "avif" | "webp" | "jpeg" | "png";

export interface CfImageTransformOptions {
  width?: number;
  height?: number;
  quality?: number;
  fit?: CfImageFit;
  format?: CfImageFormat;
}

export interface ResponsiveImageAttrs {
  src: string;
  srcset: string | undefined;
  sizes: string | undefined;
}

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

function stripLeadingSlash(path: string): string {
  return path.replace(/^\/+/, "");
}

export function resolvePublicImageUrl(keyOrUrl: string): string {
  const trimmed = keyOrUrl.trim();
  if (!trimmed) return "";

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  const cdnBase = stripTrailingSlash(PUBLIC_R2_CDN_URL.trim());
  if (!cdnBase) {
    return `/${stripLeadingSlash(trimmed)}`;
  }

  return `${cdnBase}/${stripLeadingSlash(trimmed)}`;
}

export function buildCfImageUrl(keyOrUrl: string, options: CfImageTransformOptions = {}): string {
  const sourceUrl = resolvePublicImageUrl(keyOrUrl);
  if (!sourceUrl) return "";

  const cfDomain = stripTrailingSlash(PUBLIC_CF_IMAGE_DOMAIN.trim());
  // Only rewrite via /cdn-cgi/image when Cloudflare Images domain is configured and source is public HTTPS
  if (!cfDomain || !/^https:\/\//i.test(sourceUrl)) {
    return sourceUrl;
  }

  // Avoid double-wrapping URLs that already go through /cdn-cgi/image/
  if (sourceUrl.includes("/cdn-cgi/image/")) {
    return sourceUrl;
  }

  const directives: string[] = [];
  if (options.width) directives.push(`width=${Math.round(options.width)}`);
  if (options.height) directives.push(`height=${Math.round(options.height)}`);
  directives.push(`quality=${options.quality ?? 80}`);
  directives.push(`fit=${options.fit ?? "scale-down"}`);
  directives.push(`format=${options.format ?? "auto"}`);

  return `${cfDomain}/cdn-cgi/image/${directives.join(",")}/${sourceUrl}`;
}

export function buildResponsiveImageAttrs(
  keyOrUrl: string,
  options: {
    widths?: number[];
    defaultWidth?: number;
    sizes?: string;
    quality?: number;
    fit?: CfImageFit;
  } = {}
): ResponsiveImageAttrs {
  const widths = options.widths ?? [480, 800, 1200];
  const defaultWidth = options.defaultWidth ?? widths[1] ?? widths[0] ?? 800;
  const src = buildCfImageUrl(keyOrUrl, {
    width: defaultWidth,
    quality: options.quality,
    fit: options.fit
  });

  const cfDomain = PUBLIC_CF_IMAGE_DOMAIN.trim();
  const resolvedSource = resolvePublicImageUrl(keyOrUrl);
  if (!cfDomain || !/^https:\/\//i.test(resolvedSource)) {
    return {
      src,
      srcset: undefined,
      sizes: undefined
    };
  }

  const srcset = widths
    .map(
      (w) =>
        `${buildCfImageUrl(keyOrUrl, {
          width: w,
          quality: options.quality,
          fit: options.fit
        })} ${w}w`
    )
    .join(", ");

  return {
    src,
    srcset,
    sizes: options.sizes ?? "(max-width: 768px) 100vw, 800px"
  };
}
