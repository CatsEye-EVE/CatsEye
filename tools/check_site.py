"""Check the actual Pages artifact before upload. No remote requests."""
from datetime import date
from html.parser import HTMLParser
from pathlib import Path
import sys
from urllib.parse import urljoin, urlsplit, urldefrag, unquote
import xml.etree.ElementTree as ET


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.canonical, self.alt, self.ids, self.links, self.lang = [], {}, set(), [], ''
        self.title, self.about, self.tag = '', '', ''
        self.titles = self.descriptions = 0
        self.feed(path.read_text(encoding='utf-8'))
        self.close()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.tag = tag
        if tag == 'title':
            self.titles += 1
        if tag == 'meta' and a.get('name') == 'description':
            self.descriptions += 1
            self.about = a.get('content') or ''
        if tag == 'html':
            self.lang = a.get('lang')
        if 'id' in a:
            self.ids.add(a['id'])
        if tag == 'link' and a.get('rel') == 'canonical':
            self.canonical.append(a.get('href'))
        if tag == 'link' and a.get('hreflang'):
            lang = a['hreflang']
            if lang in self.alt:
                raise ValueError(f'duplicate language {lang}')
            self.alt[lang] = a['href']
        if tag in ('a', 'link', 'script', 'img', 'source', 'video'):
            self.links.extend(a[k] for k in ('href', 'src', 'poster') if a.get(k))

    def handle_data(self, data):
        if self.tag == 'title':
            self.title += data

    def handle_endtag(self, tag):
        self.tag = ''


def check(site, base):
    def file_for(url):
        if not url.startswith(base):
            raise ValueError('URL outside site ' + url)
        rel = unquote(urlsplit(url[len(base):]).path)
        path = site / rel
        if not path.resolve().is_relative_to(site.resolve()):
            raise ValueError('Invalid path ' + rel)
        return path / 'index.html' if not rel or rel.endswith('/') else path

    pages = {}
    for row in ET.parse(site / 'sitemap.xml').findall('{*}url'):
        url = row.findtext('{*}loc')
        date.fromisoformat(row.findtext('{*}lastmod'))
        if url in pages:
            raise ValueError('Duplicate URL ' + url)
        page = pages[url] = Page(file_for(url))
        if page.canonical != [url]:
            raise ValueError(f'{url} canonical {page.canonical}')
    langs = {'ko', 'en', 'ja', 'ru', 'de', 'es', 'fr'}
    single = {base, base + 'about.html', base + 'appraisal.html', base + 'gank.html', base + 'wormholes.html', base + 'pi.html'}   # one URL for every language
    required = single | {base + 'tools/'} | {base + 'guide-' + l + '.html' for l in langs}
    required.update(base + p.parent.relative_to(site).as_posix() + '/' for p in (site / 'tools').rglob('index.html'))
    if required - pages.keys():
        raise ValueError(f'Missing from sitemap: {sorted(required - pages.keys())}')
    # what a search result shows: every page says for itself what it is, and which game it is for
    seen = {}
    for url, page in pages.items():
        if page.titles != 1 or page.descriptions != 1:
            raise ValueError('Expected one title and one description: ' + url)
        if not page.title.strip() or not page.about.strip():
            raise ValueError('No title or description: ' + url)
        if 'EVE Online' not in page.title and '이브 온라인' not in page.title and url != base + 'about.html':
            raise ValueError(f'The title of {url} does not name the game: {page.title}')
        for text in (page.title, page.about):
            if text in seen:
                raise ValueError(f'{url} and {seen[text]} say the same: {text}')
            seen[text] = url
    for url, page in pages.items():
        if url not in single:
            if set(page.alt) != langs | {'x-default'} or page.alt.get(page.lang) != url or page.alt['x-default'] != page.alt['en']:
                raise ValueError(f'Language alternatives for {url}: {page.lang}, {page.alt}')
            for lang in langs:
                other = pages[page.alt[lang]]
                if other.lang != lang or other.alt != page.alt:
                    raise ValueError('Mismatched language links ' + url)
        for ref in page.links:
            target, anchor = urldefrag(urljoin(url, ref))
            if not target.startswith(base):
                continue
            path = file_for(target)
            if not path.is_file():
                raise ValueError(f'Broken link on {url}: {ref}')
            plain = target.split('?')[0]
            if anchor and plain in pages and plain.startswith(base + 'guide-') and unquote(anchor) not in pages[plain].ids:
                raise ValueError(f'Broken guide section on {url}: {ref}')
    print(f'Validated {len(pages)} sitemap entries, canonical URLs, language links and local resources')


if __name__ == '__main__':
    check(Path(sys.argv[1]), sys.argv[2])
