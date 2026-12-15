# alexacanaan23.github.io/me

Personal website and portfolio of Alexa Canaan — AI builder, 
designer, and researcher based in Washington, DC.

## About

This site is my corner of the internet. It's where I share 
selected work spanning software, design, and research.

Forked from erinnlee/erinnlee.github.io and extensively 
customized to reflect my own work, aesthetic, and portfolio.

## Built With

- HTML, CSS, JavaScript
- Hosted on GitHub Pages, with Jekyll for posts

## Structure

me/
├── index.html          # Homepage
├── portfolio.html      # Selected work: software, design, research, posts
├── _posts/             # Blog posts (Markdown), one file per post
├── posts/index.html    # The posts page: every post, with a scrolling index
├── _drafts/            # Unpublished drafts + TEMPLATE.md
├── _layouts/post.html  # Page template every post uses
├── _config.yml         # Jekyll settings (post URLs, defaults)
├── css/                # site.css (shared), post.css, style.css (homepage)
└── README.md           # You are here

## Writing a post

1. Copy `_drafts/TEMPLATE.md` to `_posts/YYYY-MM-DD-short-name.md`.
2. Fill in `title`, `kind` (thoughts / prototyping / design notes) and
   `description`, then write the post in Markdown.
3. Commit and push. GitHub Pages builds it with Jekyll: the post goes live at
   `/me/posts/short-name/`, on the posts page, and in the "posts" pile on the portfolio.

**Posts are switched off for now.** Until you flip the "posts switch" in
`_config.yml` (three lines, marked ◀), visitors see no posts link, no posts pile,
no posts page and no individual posts, even if files exist in `_posts/`.

Posts dated in the future are skipped (they appear on the first push after that date). Put images in `img/posts/`.

## Live Site

[alexacanaan23.github.io/me](https://alexacanaan23.github.io/me)
