# The live site: how its code is kept and sent to WordPress.com

The live site runs on WordPress.com with Tutor LMS Pro (`plan/tech-stack.md`). This folder holds the code we write for it. Wording, courses, members and settings live on the site itself, not here.

Status: **Proposed set-up, added on 9 Dec 2026.** It becomes the working method once the first deployment to the staging site has succeeded.

## What is here
| Folder | What it is |
|---|---|
| `wp-content/themes/sciencexperts/` | The theme: the look of the public pages and of the dashboard. For now it is one holding page. The pages from the mock are added one at a time. |
| `wp-content/plugins/sciencexperts/` | The plugin: the parts Tutor LMS does not have (parent accounts, timetable, live lessons, Resources and so on). Empty for now. |

`wp-content` mirrors the folder of the same name on the site. Anything put inside it is copied to the site, so notes and scratch files stay out of it.

## How the code reaches the site
WordPress.com's GitHub Deployments, in advanced mode.
1. A push to `main` runs `.github/workflows/wpcom.yml` on GitHub.
2. That file packs the contents of `site/wp-content` into a bundle named `wpcom`. The name is fixed by WordPress.com. Nothing else in the repository is packed.
3. WordPress.com copies the bundle into `/wp-content` on the site and merges it with what is there. Other themes and plugins on the site are left alone.

Two connections, one per site:
| Site | Deploys | Why |
|---|---|---|
| Staging (the private test copy) | Automatically on every push | To look at each change straight away. |
| Production (sciencexperts.co.za) | Only when the owner presses "Trigger manual deployment" | Nothing reaches the public site unseen. |

Settings for both connections: branch `main`, destination directory `/wp-content`, deployment mode Advanced, workflow file `wpcom.yml`.

## The owner's set-up, done once
Create the staging site:
1. Open the Hosting Dashboard at my.wordpress.com and click the site's title.
2. Click the **Production** drop-down under the title and choose **+ Add staging site**. It takes a few minutes.

Connect this repository to the staging site:
1. In the same drop-down, switch to the staging site.
2. In the left sidebar choose **Deployments**, then **Go to repositories**, then **Connect repository**.
3. Click **Install the WordPress.com app**. On GitHub, click **Authorize WordPress.com for Developers**, pick the account, choose **Only select repositories**, pick `sxpwebsite`, click **Install**.
4. Back on WordPress.com, click **Select** next to `sxpwebsite`.
5. Set the options in the table above (Automatic deployments on) and click **Connect**.
6. Start the first deployment: the three dots beside the repository, then **Trigger manual deployment**. Wait for "Deployed".
7. On the staging site, under Appearance, Themes, a theme named ScienceXperts should be listed.

The production site gets the same connection later, with automatic deployments off.

## Rules
- **No secrets here.** The repository is public. Licence keys, payment keys and passwords are typed into the site by the owner and never written in a file.
- A theme or plugin is switched on once on each site, by hand, after its first deployment.
- Removing a file here does not always remove it from the site (deployments merge). Check on the site when a file is deleted or renamed.
- Staging and production can be synced in both directions on WordPress.com. Syncing the database replaces the other site's users, so once real members exist, the database is never synced from staging to production. Code goes through deployments; content is made on production.
- Tutor LMS Pro's licence is for one site. The staging copy carries the same key under a different address and may show "Invalid domain". **To check with Themeum** before relying on Pro features on staging.

## Checks before a push
- `php -l` on every changed PHP file.
- The deployment result: the repository's Actions tab on GitHub shows the "Publish Website" run, and Deployments on WordPress.com shows "Deployed".

Sources (read 9 Dec 2026): [Deploy from GitHub to WordPress.com](https://wordpress.com/support/github-deployments/), [Workflow recipes](https://wordpress.com/support/github-deployments/workflow-recipes/), [Troubleshooting GitHub Deployments](https://wordpress.com/support/github-deployments/troubleshooting-github-deployments/), [Create a staging site](https://wordpress.com/support/how-to-create-a-staging-site/).
