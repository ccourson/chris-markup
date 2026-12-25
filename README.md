# Chris Markup

A browser-based, bidirectional Markdown and HTML editing workbench from Chrisbot Labs.

## Features

- Markdown and HTML panes, independently switchable between editable source and visual views
- Live, two-way conversion
- GitHub-flavored Markdown (tables, task lists, fenced code, strikethrough)
- Source syntax highlighting and line numbers; formatting toolbars in both source and visual views
- Resizable split, light/dark themes, local draft autosave
- Open Markdown and HTML files, export either format, and copy source

## Run locally

No installation or build step is necessary. Python is only used to serve the static files.

```sh
python3 -m http.server 8000
```

Visit http://localhost:8000 in your browser.

Alternatively, run `./start_server.sh`. An optional port can be provided:
`./start_server.sh 8080`.

## Smoke test

```sh
./test.sh
```

Node.js is optional for the test; when present, the test checks JavaScript syntax and a few Markdown-to-HTML features.

In the browser:

1. Edit Markdown source and verify the HTML visual view updates.
2. Switch the HTML panel to Source, change an HTML element, and verify the Markdown pane updates.
3. Switch Markdown to Visual and edit it; check HTML source again.
4. Switch HTML to Visual and edit it; verify Markdown updates.
5. Try a formatting toolbar button and the task-checkbox, table, and code-block examples.
6. Export both formats, open either file, and verify the restored content.
7. Refresh to check local draft persistence, then change the color theme and drag the splitter.
8. In each Visual pane, select text and try bold/italic/strikethrough, headings, lists, code, links, images, tables and horizontal rules. Confirm the opposite pane updates and that selection stays in the correct pane.
9. Open a long document (200+ lines) in both source views. Scroll vertically and horizontally and check caret, selection, highlighted text and line numbers at the top, middle and bottom. Try a different browser zoom level.

## Deployment

Deploy the project root as a static site, including `vendor/`. For GitHub Pages, publish from the root of the desired branch. No dependencies need to be installed.

## Conversion limits

Markdown and HTML are not entirely equivalent. HTML that cannot be represented faithfully in Markdown may remain as raw HTML. Full HTML documents convert their body, not their document metadata. Visual editing may normalize formatting and removes unsafe scripts, embeds, inline styling, and unsupported markup from the preview. Source editing and exporting keep the actual source. Drafts are stored in the current browser and are not a replacement for file backups. Basic visual formatting uses the browser’s native editing commands; structured toolbar insertions use semantic HTML and may not participate in native undo in every browser.

## Third-party component

The Markdown parser is Marked, bundled locally under its own MIT license (see `vendor/marked-LICENSE.md`).

Version: 0.1.2
