# Science Fiction Atlas

[Explore the map](https://l3g5.github.io/sci_fi_atlas/) · [Open the index](https://l3g5.github.io/sci_fi_atlas/#view=index) · [Read about *Solaris*](https://l3g5.github.io/sci_fi_atlas/#work=482c5ea434a) · [Privacy](https://l3g5.github.io/sci_fi_atlas/privacy.html)

Every star is a work of science fiction. Start with a book you know, follow a connection to a different part of the map and keep a few possibilities open while you decide what to read next.

[![The Atlas shows Star Maker in the reader next to a map of science fiction by theme.](preview.jpg)](https://l3g5.github.io/sci_fi_atlas/)

The **Expanded** map includes 5,538 works by 1,923 authors in 50 original languages. Each has an English synopsis. Switch to [Close readings](https://l3g5.github.io/sci_fi_atlas/#edition=readings) for the original 3,760-work map with an essay on every work. Each edition retains its own positions, connections and reading suggestions. Both share a personal library and a [source index](https://l3g5.github.io/sci_fi_atlas/#view=sources) with 6,656 records. See [coverage](COVERAGE.md) for details.

## Finding your next book

- Search for titles, authors and themes. Use **Filters** to include or exclude values, narrow the publication years, filter by reading status or rating, and save a search. Switch between map and index without losing the selection.
- Shift-click or middle-click works to open background tabs. The tab viewer keeps track of open books and their reading positions during this browser session. You can resize, float or expand the desktop reader.
- Use **Reading paths** for a guided route. **Connections** distinguishes suggested comparisons from documented historical links. **Sources** explains how the map was made.
- Choose **Library** to organize bookmarks into folders. Each book can belong to several folders. The index supports bulk edits and shift-click ranges.
- Open **Journal** to record reading progress, date finished, star rating, a review and private notes. Entries save as you edit. Use the reader's link action to share a book without sharing your journal.

| Keys | Action |
| --- | --- |
| `/` · `I` · `M` | Search, open filters, switch between map and index |
| `J` / `K` · `.` | Next or previous result, random match |
| `T` · `[` / `]` | View tabs, switch tabs |
| `X` / `Shift X` · `G` | Close or reopen a tab, toggle background opening |
| `1` through `5` · `F` | Select a reader section, expand or restore the reader |
| `B` / `Shift B` · `R` · `N` | Bookmark or file, toggle finished, edit notes |
| `?` | Show all shortcuts |

## Keeping your library

You can read and save books without signing in. Your library starts in this browser profile. **Library → Backup & Drive** lets you export a private JSON backup, merge a backup or import an older Atlas reading list. Use **Export journal (.txt)** for a readable copy of your reviews, notes, dates, ratings and links to the books. Export a JSON backup before clearing site data, moving a standalone file or switching devices. Anyone with a copy of the backup can read it.

Google Drive is optional. Use the cloud button on the hosted site, sign in, check the account and confirm the merge. The app asks about conflicting changes and offers to keep both versions of a text. You can enable automatic sync for the authorized session. No Google credentials belong in this repository.

The hosted reader shares the film catalogue's public web client on the same Pages origin. It requests `drive.appdata` and manages its own file, `science-fiction-atlas-library-v1.bin`. For another origin, enable the Drive API, authorize that site's JavaScript origin with a Google web client and update [config.js](docs/app/config.js) with the public client ID and project URLs. Read [the privacy notice](docs/privacy.html) for storage and deletion details.

## Using the Atlas offline

The hosted edition downloads its static files in the background where service workers are supported. Check for **Ready offline** in the backup panel before going offline. External links and Drive still need a connection.

For a portable copy, choose the **cloud button → Download offline reader**. This creates a single HTML file of about 25 MB with both editions and the fonts. Your journal and saved searches stay out of the file.

You can also build the same file from a clone of this repository using Python 3.10 or newer.

```sh
python3 tools/site.py --standalone build/Science-Fiction-Atlas.html
```

Open `build/Science-Fiction-Atlas.html` directly in a browser. Use JSON backups to transfer library data between the standalone and hosted copies.

## Working on the reader

The [docs](docs/) directory is the complete static site. No bundler, server database or runtime package install is required. For local development run `python3 -m http.server 8000 --directory docs` and open [localhost](http://localhost:8000/). Refresh the offline cache manifest with `python3 tools/site.py` after editing site assets.

The compressed map contains metadata for both editions. The reader fetches longer texts by volume. Use the following commands to validate the catalogue, extract both original JSON datasets and the attribution table, then rebuild after editing. Preserve work IDs so existing reading lists continue to work.

```sh
python3 tools/catalogue.py
python3 tools/catalogue.py --extract build/editions
# Edit the files under build/editions as needed.
python3 tools/catalogue.py --pack build/editions
python3 tools/site.py
```

The checks below use Python 3.10+ and Node.js 22. The browser tests use Playwright. Drive tests use a simulated account and never contact Google.

```sh
python3 tools/catalogue.py
python3 tools/site.py --check --standalone build/Science-Fiction-Atlas.html
npm ci
npm test
npx playwright install chromium
npm run test:browser
npm run test:offline
npm run test:drive
```

Run `LIVE_URL=https://l3g5.github.io/sci_fi_atlas/ npm run test:browser` to check the hosted site, including a reload with the network disabled. The optional sign-in check in [Atlas checks](https://github.com/L3G5/sci_fi_atlas/actions/workflows/checks.yml) opens Google's account prompt in a blank browser and stops before credentials.

## Publishing a new version

GitHub Pages serves the root of `gh-pages`, a snapshot of `docs/` on `main`. After refreshing the offline manifest, testing the reader and committing the changes on `main`, run `sh tools/publish.sh` in a full checkout with push access to `origin`. This checks the catalogue and site, then pushes both branches together. It refuses to replace an unfamiliar Pages snapshot or force-push a branch. Check the [Pages deployment and browser checks](https://github.com/L3G5/sci_fi_atlas/actions) after publishing.

## Sources, credit and reuse

Wikipedia section texts are by the contributors to the linked articles, licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The reader credits each section. The [compressed attribution table](docs/data/attribution.csv.gz) links works, fields and languages to articles, revisions and contributor histories. Where a revision is unavailable the credit links to the article.

These sections have been reformatted. Images, tables, reference markers, block quotations and maintenance notices were omitted. Editorial paraphrases are marked. Some series accounts were separated by volume and some spelling, punctuation and wording corrected. Retain the credits, change notices and license when sharing. Adaptations of CC BY-SA material must use the same or a compatible license. Original close readings are separately labeled. No endorsement by a source is implied.

Structured data includes [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) under CC0. [Open Library](https://openlibrary.org/) supplies selected ratings and bibliographic metadata. Links to Project Gutenberg identify editions whose availability depends on jurisdiction. Other sources include [Q. Chu’s recommendations](https://qchu.substack.com/p/science-fiction-recommendations), the Hugo and Nebula archives, Clarkesworld, Writing Atlas, contemporary reviews and author sites. Follow the source links in the reader for the underlying evidence.

The library and Drive modules adapt code from [L3G5/soviet_movies](https://github.com/L3G5/soviet_movies) under [0BSD](0BSD.txt). Inter, Newsreader and IBM Plex Mono use the SIL Open Font License. The fflate library uses the MIT license. Their notices are in [assets](docs/assets/) and included in the standalone reader.
