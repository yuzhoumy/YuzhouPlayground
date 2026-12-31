'use strict';

const { createSha1Hash, Permalink, slugize, url_for } = require('hexo-util');
const pathUtil = require('path');
const fs = require('fs');
const moment = require('moment-timezone');
const paginate = require('hexo-pagination');

const LANG_ORDER = ['en', 'zh-TW', 'zh-CN', 'my'];
const LANG_LABELS = {
  en: 'English',
  'zh-TW': '繁體中文',
  'zh-CN': '简体中文',
  my: 'Bahasa Melayu'
};
const LANG_PATTERN = /^[a-z]{2}(?:-[A-Z]{2})?$/;

function normalizePath(path) {
  return String(path || '').replace(/\\/g, '/');
}

function stripExtension(path) {
  return path.replace(/\.[^/.]+$/, '');
}

function trimSlashes(path) {
  return path.replace(/^\/+|\/+$/g, '');
}

function withTrailingSlash(path) {
  return path.endsWith('/') ? path : `${path}/`;
}

function langRank(lang) {
  const index = LANG_ORDER.indexOf(lang);
  return index === -1 ? LANG_ORDER.length : index;
}

function sortLanguages(a, b) {
  const rank = langRank(a.lang) - langRank(b.lang);
  return rank || a.lang.localeCompare(b.lang);
}

function parseLangSource(source) {
  const normalized = normalizePath(source);
  const parts = stripExtension(normalized).split('/');
  const lang = parts[parts.length - 1];

  if (!LANG_PATTERN.test(lang) || parts.length < 2) return null;

  if ((parts[0] === '_posts' || parts[0] === '_drafts') && parts.length >= 3) {
    const slug = parts.slice(1, -1).join('/');
    return {
      type: 'post',
      collection: parts[0],
      slug,
      lang,
      key: `${parts[0]}/${slug}`
    };
  }

  const slug = parts.slice(0, -1).join('/');
  if (!slug) return null;

  return {
    type: 'page',
    slug,
    lang,
    key: slug
  };
}

function itemArray(collection) {
  if (!collection) return [];
  if (Array.isArray(collection)) return collection;
  if (typeof collection.toArray === 'function') return collection.toArray();
  if (Array.isArray(collection.data)) return collection.data;
  return [];
}

function categorySlug(post, defaultCategory) {
  const categories = post.categories;
  if (categories && categories.length) return categories.last().slug;
  return defaultCategory;
}

function defaultPostPermalink(hexo, data) {
  const { id, _id, slug, title, date } = data;
  let { __permalink } = data;
  const { post_asset_folder } = hexo.config;

  if (__permalink) {
    if (post_asset_folder && !__permalink.endsWith('/') && !__permalink.endsWith('.html')) {
      __permalink += '/';
    }
    return __permalink.startsWith('/') ? __permalink : `/${__permalink}`;
  }

  const hash = slug && date
    ? createSha1Hash().update(slug + date.unix().toString()).digest('hex').slice(0, 12)
    : null;
  const meta = {
    id: id || _id,
    title: slug,
    name: typeof slug === 'string' ? pathUtil.basename(slug) : '',
    post_title: slugize(title, { transform: 1 }),
    year: date.format('YYYY'),
    month: date.format('MM'),
    day: date.format('DD'),
    hour: date.format('HH'),
    minute: date.format('mm'),
    second: date.format('ss'),
    i_month: date.format('M'),
    i_day: date.format('D'),
    timestamp: date.format('X'),
    hash,
    category: hexo.config.default_category
  };

  if (data.categories && data.categories.length) {
    meta.category = data.categories.last().slug;
  }

  const keys = Object.keys(data);
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(meta, key)) continue;
    Object.defineProperty(meta, key, Object.getOwnPropertyDescriptor(data, key));
  }

  if (hexo.config.permalink_defaults) {
    for (const key of Object.keys(hexo.config.permalink_defaults)) {
      if (!Object.prototype.hasOwnProperty.call(meta, key)) {
        meta[key] = hexo.config.permalink_defaults[key];
      }
    }
  }

  let result = new Permalink(hexo.config.permalink, {}).stringify(meta);
  if (post_asset_folder && !result.endsWith('/') && !result.endsWith('.html')) result += '/';
  return result;
}

function postBasePath(hexo, post, slug) {
  const originalSlug = post.slug;
  post.slug = slug;
  const result = defaultPostPermalink(hexo, post);
  post.slug = originalSlug;
  return withTrailingSlash(trimSlashes(result));
}

function pageBasePath(source) {
  return withTrailingSlash(trimSlashes(source.slug));
}

function groupForPost(hexo, source) {
  return itemArray(hexo.model('Post')).map(item => ({ item, source: parseLangSource(item.source) }))
    .filter(entry => entry.source && entry.source.type === 'post' && entry.source.key === source.key)
    .sort((a, b) => sortLanguages(a.source, b.source));
}

function groupForPage(site, source) {
  return itemArray(site.pages).map(item => ({ item, source: parseLangSource(item.source) }))
    .filter(entry => entry.source && entry.source.type === 'page' && entry.source.key === source.key)
    .sort((a, b) => sortLanguages(a.source, b.source));
}

function defaultEntry(entries) {
  return entries.find(entry => entry.source.lang === 'en') || entries[0];
}

function postPath(hexo, post, source) {
  const entries = groupForPost(hexo, source);
  const defaultLang = entries.length ? defaultEntry(entries).source.lang : source.lang;
  const basePath = postBasePath(hexo, post, source.slug);

  return source.lang === defaultLang ? basePath : withTrailingSlash(`${basePath}${source.lang}`);
}

function pagePath(source) {
  const basePath = pageBasePath(source);
  return source.lang === 'en' ? basePath : withTrailingSlash(`${basePath}${source.lang}`);
}

function languageUrlFor(item, source) {
  if (source.type === 'post') return item.path;
  return pagePath(source);
}

function aliasPathFor(item, source) {
  const basePath = source.type === 'post'
    ? withTrailingSlash(trimSlashes(item.path).replace(new RegExp(`/${source.lang}/?$`), ''))
    : pageBasePath(source);

  return source.lang === 'en' ? withTrailingSlash(`${basePath}en`) : withTrailingSlash(`${basePath}${source.lang}`);
}

function isDefaultVariant(hexo, item, source) {
  if (source.type === 'post') {
    return defaultEntry(groupForPost(hexo, source)).source.lang === source.lang;
  }

  const site = hexo.locals.toObject();
  return defaultEntry(groupForPage(site, source)).source.lang === source.lang;
}

function fallback404Html(root) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Redirecting...</title>
</head>
<body>
<script>
(function () {
  var pattern = /^[a-z]{2}(?:-[A-Z]{2})?$/;
  var path = window.location.pathname.replace(/\\/+$/, '');
  var parts = path.split('/');
  var last = parts[parts.length - 1];
  if (pattern.test(last)) {
    parts.pop();
    var fallback = parts.join('/') + '/';
    window.location.replace(fallback + window.location.search + window.location.hash);
    return;
  }
  window.location.replace(${JSON.stringify(root || '/')} + window.location.search + window.location.hash);
})();
</script>
</body>
</html>`;
}

const postPermalinkFilters = hexo.extend.filter.store.post_permalink;
if (postPermalinkFilters) postPermalinkFilters.length = 0;

hexo.extend.filter.register('post_permalink', function multilingualPostPermalink(data) {
  const source = parseLangSource(data.source);
  if (!source || source.type !== 'post') return defaultPostPermalink(hexo, data);
  return postPath(hexo, data, source);
});

hexo.extend.generator.register('multilingual_aliases', function multilingualAliases(locals) {
  const routes = [];

  itemArray(locals.posts).forEach(post => {
    const source = parseLangSource(post.source);
    if (!source || source.type !== 'post' || !isDefaultVariant(hexo, post, source)) return;

    post.__post = true;
    routes.push({
      path: aliasPathFor(post, source),
      layout: ['post', 'page', 'index'],
      data: post
    });
  });

  itemArray(locals.pages).forEach(page => {
    const source = parseLangSource(page.source);
    if (!source || source.type !== 'page' || !isDefaultVariant(hexo, page, source)) return;

    page.__page = true;
    routes.push({
      path: aliasPathFor(page, source),
      layout: ['page', 'post', 'index'],
      data: page
    });
  });

  routes.push({
    path: '404.html',
    data: fallback404Html(hexo.config.root || '/')
  });

  return routes;
});

function resolveDateLocale(ctx, locale) {
  const lang = locale || ctx.page.lang || ctx.page.language || ctx.config.language;
  if (!lang) return 'en';
  if (lang === 'my') return 'ms';
  return String(lang).toLowerCase().replace('_', '-');
}

hexo.extend.helper.register('date', function dateHelper(date, format, locale) {
  const { config } = this;
  const momentDate = date == null
    ? moment()
    : (moment.isMoment(date) ? date : moment(date));
  const targetLocale = resolveDateLocale(this, locale);

  if (targetLocale) {
    momentDate.locale(targetLocale);
  }

  return momentDate.format(format || config.date_format);
});

hexo.extend.helper.register('language_variants', function languageVariants(item) {
  const source = parseLangSource(item && item.source);
  if (!source) return [];

  const entries = source.type === 'post'
    ? groupForPost(hexo, source)
    : groupForPage(this.site, source);

  if (entries.length <= 1) return [];

  return entries.map(entry => ({
    lang: entry.source.lang,
    label: LANG_LABELS[entry.source.lang] || entry.source.lang,
    url: url_for.call(this, languageUrlFor(entry.item, entry.source)),
    active: entry.source.lang === source.lang
  }));
});
function postVariantEntries(hexo, post) {
  const source = parseLangSource(post && post.source);
  if (!source || source.type !== 'post') return [];

  return groupForPost(hexo, source).map(entry => ({
    item: entry.item,
    lang: entry.source.lang,
    label: LANG_LABELS[entry.source.lang] || entry.source.lang,
    url: languageUrlFor(entry.item, entry.source),
    title: entry.item.title
  }));
}

hexo.extend.helper.register('post_language_entries', function postLanguageEntries(post) {
  return postVariantEntries(hexo, post).map(entry => ({
    lang: entry.lang,
    label: entry.label,
    url: url_for.call(this, entry.url),
    title: entry.title,
    date: entry.item.date,
    categories: entry.item.categories,
    tags: entry.item.tags,
    excerpt: entry.item.excerpt,
    content: entry.item.content
  }));
});

hexo.extend.helper.register('is_primary_post_variant', function isPrimaryPostVariant(post) {
  const source = parseLangSource(post && post.source);
  if (!source || source.type !== 'post') return true;
  return defaultEntry(groupForPost(hexo, source)).source.lang === source.lang;
});

hexo.extend.helper.register('post_title_variants', function postTitleVariants(post) {
  return postVariantEntries(hexo, post).map(entry => ({
    lang: entry.lang,
    label: entry.label,
    url: url_for.call(this, entry.url),
    title: entry.title
  }));
});
function primaryPostFor(hexo, post) {
  const source = parseLangSource(post && post.source);
  if (!source || source.type !== 'post') return post;
  const group = groupForPost(hexo, source);
  return group.length ? defaultEntry(group).item : post;
}

hexo.extend.helper.register('primary_post_variant', function primaryPostVariant(post) {
  return primaryPostFor(hexo, post);
});
hexo.extend.helper.register('post_navigation', function postNavigation(post) {
  const source = parseLangSource(post && post.source);
  if (!source || source.type !== 'post') return { previous: null, next: null };

  const groups = [];
  const seen = new Set();
  itemArray(hexo.model('Post')).forEach(item => {
    const itemSource = parseLangSource(item && item.source);
    if (!itemSource || itemSource.type !== 'post' || itemSource.collection !== '_posts' || seen.has(itemSource.key)) return;
    seen.add(itemSource.key);
    groups.push({ key: itemSource.key, entries: groupForPost(hexo, itemSource), date: item.date });
  });
  groups.sort((a, b) => b.date - a.date);

  const currentIndex = groups.findIndex(group => group.key === source.key);
  if (currentIndex === -1) return { previous: null, next: null };

  const linkFor = step => {
    for (let index = currentIndex + step; index >= 0 && index < groups.length; index += step) {
      const group = groups[index];
      const entry = group.entries.find(candidate => candidate.source.lang === source.lang);
      if (entry) {
        return {
          url: url_for.call(this, languageUrlFor(entry.item, entry.source)),
          title: entry.item.title
        };
      }
    }
    return null;
  };

  return {
    previous: linkFor(1),
    next: linkFor(-1)
  };
});
hexo.extend.helper.register('gitalk_post_id', function gitalkPostId(post) {
  const primaryPost = primaryPostFor(hexo, post);
  const id = url_for.call(this, primaryPost.path);
  return id.length < 50
    ? id
    : createSha1Hash().update(id).digest('hex');
});

function plainTextLength(html) {
  const text = String(html || '')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(?:x([0-9a-f]+)|(\d+));/gi, (match, hex, dec) =>
      String.fromCodePoint(parseInt(hex || dec, hex ? 16 : 10)))
    .replace(/&(?:amp|lt|gt|quot|apos);/gi, match => ({
      '&amp;': '&',
      '&lt;': '<',
      '&gt;': '>',
      '&quot;': '"',
      '&apos;': "'"
    })[match.toLowerCase()] || match);
  return Array.from(text).length;
}

function countMedia(html) {
  return (String(html || '').match(/<(?:img|video|iframe)\b[^>]*>/gi) || []).length;
}

hexo.extend.helper.register('home_background_images', function homeBackgroundImages(directory) {
  const sourceDir = pathUtil.join(hexo.base_dir, 'source', 'images', directory);
  if (!fs.existsSync(sourceDir)) return [];
  return fs.readdirSync(sourceDir)
    .filter(name => /\.(?:webp|png|jpe?g)$/i.test(name))
    .sort((a, b) => a.localeCompare(b))
    .map(name => url_for.call(this, 'images/' + directory + '/' + name));
});

hexo.extend.helper.register('home_feed_content', function homeFeedContent(html, characterLimit) {
  const source = String(html || '').replace(/<video\b([^>]*)>/gi, (tag, attributes) => {
    const safeAttributes = attributes.replace(/\s+preload\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i, '');
    return `<video${safeAttributes} preload="none">`;
  });
  const limit = Number.isFinite(Number(characterLimit)) ? Math.max(1, parseInt(characterLimit, 10)) : 500;
  const textLength = plainTextLength(source);
  const mediaCount = countMedia(source);

  if (textLength <= limit && mediaCount < 2) return source;

  const inlineTags = new Set(['a', 'abbr', 'b', 'code', 'em', 'i', 'mark', 's', 'small', 'span', 'strong', 'sub', 'sup', 'u']);
  const voidTags = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
  const parts = [];
  const openTags = [];
  let textCharacters = 0;
  let visibleMediaCount = 0;
  let stopAfterClosingMedia = null;
  let stopped = false;
  const mixedPattern = /<!--[\s\S]*?-->|<![^>]*>|<\/?[a-z][^>]*>|[^<]+/gi;
  let mixed;
  while (!stopped && (mixed = mixedPattern.exec(source))) {
    const token = mixed[0];

    if (token.startsWith('<')) {
      if (token.startsWith('<!--') || token.startsWith('<!')) {
        parts.push(token);
        continue;
      }

      const closingMatch = token.match(/^<\/([a-z][\w-]*)/i);
      if (closingMatch) {
        const tagName = closingMatch[1].toLowerCase();
        parts.push(token);
        const openIndex = openTags.lastIndexOf(tagName);
        if (openIndex !== -1) openTags.splice(openIndex, 1);
        if (stopAfterClosingMedia === tagName) stopped = true;
        if (textCharacters >= limit && inlineTags.has(tagName)) stopped = true;
        continue;
      }

      const openingMatch = token.match(/^<([a-z][\w-]*)/i);
      const tagName = openingMatch ? openingMatch[1].toLowerCase() : '';
      parts.push(token);

      if (['img', 'video', 'iframe'].includes(tagName)) {
        visibleMediaCount++;
        if (tagName === 'img' && visibleMediaCount >= 2) stopped = true;
        if (['video', 'iframe'].includes(tagName) && visibleMediaCount >= 2) {
          stopAfterClosingMedia = tagName;
        }
      } else if (!voidTags.has(tagName)) {
        openTags.push(tagName);
      }
      continue;
    }

    const remaining = limit - textCharacters;
    const inInlineFormat = openTags.some(tagName => inlineTags.has(tagName));

    if (textCharacters >= limit && !inInlineFormat) {
      stopped = true;
      continue;
    }

    if (textCharacters + Array.from(token).length <= limit) {
      parts.push(token);
      textCharacters += Array.from(token).length;
      continue;
    }

    if (inInlineFormat) {
      parts.push(token);
      textCharacters += Array.from(token).length;
      continue;
    }

    const characters = Array.from(token);
    let cut = Math.max(0, remaining);
    if (cut < characters.length) {
      const segment = characters.slice(0, cut).join('');
      const boundary = Math.max(segment.lastIndexOf(' '), segment.lastIndexOf('\n'));
      if (boundary > 0) cut = boundary + 1;
    }
    parts.push(characters.slice(0, cut).join(''));
    textCharacters += cut;
    stopped = true;
  }

  for (let index = openTags.length - 1; index >= 0; index--) {
    if (inlineTags.has(openTags[index])) {
      parts.push(`</${openTags[index]}>`);
    }
  }

  parts.push(' ......');

  for (let index = openTags.length - 1; index >= 0; index--) {
    if (!inlineTags.has(openTags[index])) {
      parts.push(`</${openTags[index]}>`);
    }
  }

  return parts.join('');
});

hexo.extend.helper.register('post_group_key', function postGroupKey(post) {
  const source = parseLangSource(post && post.source);
  if (!source || source.type !== 'post') return (post && (post.source || post.path || post._id)) || '';
  return source.key;
});
hexo.extend.helper.register('language_route_map', function languageRouteMap(item) {
  const source = parseLangSource(item && item.source);
  if (!source) return {};

  const entries = source.type === 'post'
    ? groupForPost(hexo, source)
    : groupForPage(this.site, source);

  return entries.reduce((result, entry) => {
    result[entry.source.lang] = url_for.call(this, languageUrlFor(entry.item, entry.source));
    return result;
  }, {});
});

hexo.extend.helper.register('post_langs', function postLangs(post) {
  return postVariantEntries(hexo, post).map(entry => entry.lang).join(' ');
});

// The stock index generator paginates every translated source file separately.
// Paginate only each post group's primary variant so every homepage page has
// visible posts and the configured per_page count matches the rendered cards.
hexo.extend.generator.register('index', function generatePrimaryPostIndex(locals) {
  const config = this.config;
  const primaryPosts = locals.posts.sort(config.index_generator.order_by).toArray()
    .filter(post => {
      const source = parseLangSource(post && post.source);
      return !source || source.type !== 'post' ||
        defaultEntry(groupForPost(hexo, source)).source.lang === source.lang;
    })

  primaryPosts.sort((a, b) => (b.sticky || 0) - (a.sticky || 0));

  const paginationDir = config.index_generator.pagination_dir || config.pagination_dir || 'page';
  return paginate(config.index_generator.path || '', primaryPosts, {
    perPage: config.index_generator.per_page,
    layout: config.index_generator.layout || ['index', 'archive'],
    format: `${paginationDir}/%d/`,
    data: { __index: true }
  });
});
