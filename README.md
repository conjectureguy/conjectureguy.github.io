# cg.log()

Source for [conjectureguy.github.io](https://conjectureguy.github.io/), a small, text-first blog built with [Hugo](https://gohugo.io/). It has no theme, and pushing to `main` deploys it to GitHub Pages.

## Setup

```sh
brew install hugo
```

For other platforms, see the [Hugo installation guide](https://gohugo.io/installation/). Deployments use the version pinned as `HUGO_VERSION` in `.github/workflows/hugo.yaml`.

## Write a post

1. Create the file. Its name becomes the URL (`/posts/my-new-post/`):

   ```sh
   hugo new content posts/my-new-post.md
   ```

2. Fill in the front matter:

   | Field | Meaning |
   | --- | --- |
   | `title` | Post heading and page title |
   | `date` | Controls ordering. Future-dated posts are not published |
   | `draft` | `true` keeps the post off the live site |
   | `description` | One-sentence summary for search engines and link previews |
   | `tags` | Topics, such as `["algorithms", "math"]`. Each one gets a page under `/tags/` |
   | `math` | Must be `true` if the post contains math |

3. Write the body in Markdown. Start headings at `##`, since the title is already the `<h1>`. Posts with three or more `##` headings get a table of contents: beside the post on wide screens, collapsible above it on narrow ones.

**Code:** name the language after the opening fence (for example, ` ```cpp `) to get syntax highlighting.

**Math:** set `math: true`, then use `\(x^2\)` inline and `$$ ... $$` for display equations. Single dollar signs are not delimiters. Math without `math: true` fails the build.

**Callouts:** start a quote with a label, and optionally a name. Any label works, such as `NOTE`, `WARNING`, `DEFINITION`, `THEOREM`, `LEMMA`, or `PROOF`. Add `-` after the brackets to fold it:

```md
> [!THEOREM] Name of the theorem
> Statement.

> [!PROOF]-
> Argument.
```

The draft in `content/posts/feature-demo/` shows every feature; preview it at `/posts/feature-demo/`.

**Images:** make the post a folder and put the images beside its `index.md`:

```sh
hugo new content posts/my-new-post/index.md
```

Then write `![Alt text](diagram.png "Optional caption")`. Captions can contain Markdown and math.

## Preview locally

```sh
hugo server -D
```

Open <http://localhost:1313/>. The page reloads as you save, and `-D` includes drafts. Run `hugo server` without it to see only what would be published. Stop the server with Ctrl+C.

## Publish

1. Set `draft: false` in the post.
2. Commit and push:

   ```sh
   git add content/posts/my-new-post.md
   git commit -m "Add my new post"
   git push origin main
   ```

3. Follow the deployment in the repository's **Actions** tab.

To unpublish a post, delete it or set `draft: true`, then commit and push.

## Where things live

- `content/about.md`: the About page
- `hugo.toml`: site title, description, social links, navigation menu, and analytics ID
- `layouts/`: HTML templates
- `assets/js/copy-code.js`: the Copy button on code blocks
- `assets/js/toc.js`: highlights the current section in the side table of contents
- `assets/css/main.css`: styles, with all colours and fonts set at the top
- `static/fonts/`: Geist and Geist Mono, self-hosted under the SIL Open Font License
- `archetypes/default.md`: front matter for new posts

GitHub Pages must have **Settings → Pages → Source** set to **GitHub Actions**.
