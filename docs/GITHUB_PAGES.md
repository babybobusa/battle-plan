# GitHub Pages deploy

The live site is published from the `gh-pages` branch (legacy Pages: branch `gh-pages`, folder `/`), the same way the other apps in this account are published.

Asset URLs in the page are relative (`./css/game.css`, `./js/main.js`). That works at `https://<user>.github.io/<repo>/` and at a local server root.

The Actions workflow is saved here as `github-pages-workflow.yml`. It is not in `.github/workflows/` because a GitHub token without the `workflow` scope rejects any push that includes workflow files.

To switch to Actions later, copy `github-pages-workflow.yml` to `.github/workflows/deploy.yml` with a token that has the `workflow` scope, then set Pages to “GitHub Actions.”

`404.html` keeps one leading path segment, then returns to that folder. Project sites need 1. A user site at the domain root would need 0.
