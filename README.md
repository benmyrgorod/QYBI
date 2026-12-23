# QYBI

Static site in [`site/`](site/). GitHub Actions deploys it to GitHub Pages on every push to `main`.

## Pipeline

[`.github/workflows/pages.yml`](.github/workflows/pages.yml):

1. **Check** — fails the run if `site/index.html` is missing.
2. **Deploy** — uploads `site/` and publishes it with the official Pages actions.

The site will be at:

https://benmyrgorod.github.io/QYBI/

## One-time Pages setting

In the repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

The first workflow run creates the `github-pages` environment. If that run fails before the source is set to GitHub Actions, flip the setting and re-run the workflow.

## Local preview

Open `site/index.html` in a browser, or from the repo root:

```bash
python3 -m http.server 8080 --directory site
```
