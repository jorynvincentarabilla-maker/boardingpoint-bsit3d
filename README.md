# BoardingPoint

Your starting point for finding one.

Compare sample rooms around DOrSU Mati, split monthly costs and manage your own listings. This ITPFE 1 project extends the group’s BoardingEase Week 5 work. The local Git baseline is a reconstruction using the group files and matching classroom material, not a backup of the entire Drive folder. The original materials stay separate.

## Project team

- [Joryn Vincent S. Arabilla](https://github.com/jorynvincentarabilla-maker) — Team leader
- [Jarelt Rallos](https://github.com/rallosjarelt29)
- [Joshua Vic Pascual](https://github.com/Joshua28-2003)
- [Christian Magbasa](https://github.com/christianmagbasa2004-commits)
- [Miko Lipomano](https://github.com/mikolipomano9-commits)

## Run locally

## Run locally

Use Node.js 22.13 or later with npm. In the folder containing `package.json`, run these commands in order. The first step needs npm registry access.

**Windows PowerShell** (use `npm.cmd` if script execution policy blocks plain `npm`):

```powershell
npm.cmd ci
npm.cmd run setup
npm.cmd run seed
npm.cmd test
npm.cmd start
```

Open http://127.0.0.1:4000. Use Ctrl+C to stop the app. On later runs use npm start. Use npm run dev for automatic restarts during development. The form and API need Express, so opening the HTML file directly will not work.

The setup script generates a private session secret once. The database lives in store/ and is excluded from Git along with .env. Run the seed with the server stopped. It skips a database that already contains data. Only use the sample accounts and sample information locally. Sessions use the Express in-memory store and end on restart. Room and user records survive.

| Demo email | Demo password | Example property |
| --- | --- | --- |
| owner@mati.test | SampleRoom22! | Casa Dormitory |
| second@mati.test | SampleRoom22! | Seaview Boarding House |

## Verify the six activities

- Use the setup and demo walkthrough in docs/BoardingPoint-Documentation.pdf. The editable copy is next to it.
- Read docs/EXPLAIN.md while tracing the app. Compare commits with git log --oneline --decorate. Use git show activity-3:public/js/controller.js to see the exact code at a milestone.
- Run `npm.cmd test` (Windows PowerShell) or `npm test` (macOS/Linux/CMD). It uses a separate temporary database for the API checks. The manual REST Client examples in requests.http use a real local demo database. Keep cookies enabled and run the requests in order on a fresh seed.
- AI_LOG.md discloses the AI-assisted changes. docs/REVIEW.md records the review. All sample dates, properties, prices and illustrations are for practice.

## Restore history from the download

The ZIP contains runnable source and a Git bundle alongside that folder. Extract all files. From the directory containing the bundle, run the following to make a working Git clone with the activity tags. Use a new directory to avoid overwriting any files.

```sh
git clone BoardingPoint.bundle BoardingPoint-Git
cd BoardingPoint-Git
git tag --list
git log --oneline --decorate
```

The six tagged commits are AI-assisted checkpoints. Each team member should make and explain their own substantive changes under their own GitHub account. No remote has been configured. After the team creates an empty GitHub repository, the lead can connect it to the clone, push main and push tags. Check the repository URL and add links to the tagged commits in the report. Complete the section, remaining GitHub usernames, contributions and certification truthfully, re-export the PDF to docs/ and submit each peer evaluation separately.
