import sanitizeHtml from "sanitize-html";

/** Hosts whose players may be embedded in article content. */
const EMBED_HOSTS = ["www.youtube.com", "www.youtube-nocookie.com", "player.vimeo.com", "www.facebook.com"];

/** Whitelist sanitiser for rich-text article HTML. Anything not listed is stripped. */
export const sanitizeArticleHtml = (html: string): string =>
  sanitizeHtml(html, {
    allowedTags: [
      "h2", "h3", "h4", "p", "br", "hr", "strong", "b", "em", "i", "u", "s",
      "ul", "ol", "li", "blockquote", "a", "img", "figure", "figcaption", "iframe", "div",
    ],
    allowedAttributes: {
      a: ["href", "title", "target", "rel"],
      img: ["src", "alt", "title", "width", "height"],
      iframe: ["src", "width", "height", "allow", "allowfullscreen", "frameborder", "title"],
      // The editor wraps video embeds in <div data-youtube-video> and needs it to reload them.
      div: ["data-youtube-video"],
      "*": ["style"],
    },
    allowedStyles: { "*": { "text-align": [/^(left|right|center|justify)$/] } },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: { img: ["http", "https"] },
    allowProtocolRelative: false,
    allowedIframeHostnames: EMBED_HOSTS,
    transformTags: {
      // External links always open safely.
      a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer nofollow" }),
    },
  });

/** Strips all markup, used for plain-text fields. */
export const stripHtml = (text: string) => sanitizeHtml(text, { allowedTags: [], allowedAttributes: {} });
