# SGT Stock Management v4
## Complete Setup Guide — Neon PostgreSQL + Vercel (Free)

---

## WHY VERCEL INSTEAD OF GITHUB PAGES?

Neon PostgreSQL is a **real database** that needs a **server** to talk to it securely
(your database password cannot be exposed in the browser).

Vercel provides a **free serverless backend** that:
- Hosts your HTML pages (same as GitHub Pages)
- Runs tiny server functions that talk to Neon securely
- Auto-deploys when you push to GitHub
- Free tier: 100GB bandwidth, unlimited deployments

**Architecture:**
```
Your Browser → Vercel (HTML pages + /api/data function) → Neon PostgreSQL
```

---

## STEP 1 — Create Neon PostgreSQL Database (Free, 5 minutes)

### 1.1 Sign Up for Neon
1. Go to **https://neon.tech**
2. Click **"Sign Up"** (use Google or GitHub — fastest)
3. You get a free account with 1 database, 512MB storage

### 1.2 Create Your Project
1. After login, click **"New Project"**
2. Fill in:
   - **Project name:** `sgt-stock`
   - **Database name:** `sgtdb`  (or any name)
   - **Region:** Choose closest to you (e.g. `ap-southeast-1` for Asia)
3. Click **"Create Project"**
4. Wait 10–15 seconds for provisioning

### 1.3 Get Your Connection String
1. You will see a screen with connection details
2. Click the **"Connection string"** tab
3. You will see something like:
   ```
   postgresql://sgtdb_owner:AbCdEfGh123@ep-cool-name-123456.ap-southeast-1.aws.neon.tech/sgtdb?sslmode=require
   ```
4. **Copy this entire string** — you will need it in Step 3

> **IMPORTANT:** Keep this string private. Never put it in your HTML files or commit it to GitHub.

---

## STEP 2 — Push Your Code to GitHub

### 2.1 Create GitHub Repository
1. Go to **https://github.com/new**
2. Repository name: `sgt-stock` (or any name)
3. Set to **Public** (required for free Vercel)
4. Click **"Create repository"**

### 2.2 Upload Files
Your project folder structure must look like this:
```
sgt-stock/
├── api/
│   ├── db.js          ← Database connection
│   └── data.js        ← API endpoint
├── public/
│   ├── css/
│   │   └── style.css
│   ├── js/
│   │   └── app.js
│   ├── index.html
│   ├── dashboard.html
│   ├── stockentry.html
│   ├── log.html
│   ├── varieties.html
│   ├── sizes.html
│   ├── summary.html
│   ├── liters.html
│   └── cleanup.html
├── package.json
└── vercel.json
```

Upload to GitHub:
- Click **"uploading an existing file"**
- Drag & drop ALL files maintaining the folder structure above
- Commit with message: `Initial SGT v4 deployment`

---

## STEP 3 — Deploy on Vercel (Free, 3 minutes)

### 3.1 Sign Up for Vercel
1. Go to **https://vercel.com**
2. Click **"Sign Up"** → choose **"Continue with GitHub"**
3. Authorize Vercel to access your GitHub

### 3.2 Import Your Repository
1. Click **"Add New Project"** (or "New Project")
2. You will see your GitHub repositories listed
3. Find `sgt-stock` → click **"Import"**
4. Vercel will auto-detect the settings from `vercel.json`
5. **Do NOT click Deploy yet** — add environment variable first

### 3.3 Add the Database Secret
This is the most important step:
1. In the project setup page, scroll down to **"Environment Variables"**
2. Click **"Add"**
3. Fill in:
   - **Name (Key):** `DATABASE_URL`
   - **Value:** Paste your Neon connection string from Step 1.3
   ```
   postgresql://sgtdb_owner:AbCdEfGh123@ep-cool-name.aws.neon.tech/sgtdb?sslmode=require
   ```
4. Click **"Add"** to save it
5. Now click **"Deploy"**

### 3.4 Wait for Deployment
- Vercel will install dependencies and deploy (~1-2 minutes)
- You will see a green "Ready" status
- Your site is live at: `https://sgt-stock-yourname.vercel.app`

---

## STEP 4 — First Time Use

1. Open your Vercel URL in browser
2. You should see the SGT Dashboard
3. The green dot (●) in the top-right means database is connected
4. Go to **Varieties** → Add your varieties (Paint, Oil, Thinner AP, Thinner NC)
5. Go to **Sizes & Boxes** → Add sizes for each variety
6. Go to **Stock Entry** → Start recording IN/OUT transactions

The database tables are created automatically on first API call.

---

## STEP 5 — Access on Any Device

Your site works on any device instantly:
- **Mobile:** Open `https://sgt-stock-yourname.vercel.app` in Chrome
- **Laptop:** Same URL
- **Another phone:** Same URL
- **All devices sync in real-time** — data is in PostgreSQL

To add to home screen on mobile (Android/iPhone):
- Chrome → Menu (three dots) → "Add to Home Screen"

---

## HOW TO UPDATE YOUR WEBSITE

When you want to make changes:
1. Edit your files on your computer
2. Upload the changed files to GitHub (or use git push)
3. Vercel automatically re-deploys in ~30 seconds

---

## TROUBLESHOOTING

### Red dot (●) — "Cannot reach database"
→ Your `DATABASE_URL` environment variable is wrong
→ Go to Vercel → Your Project → Settings → Environment Variables → check the value

### "500 Server Error" on API calls
→ Open Vercel → Your Project → Functions tab → click on `api/data` → check logs

### Tables not created / data not saving
→ The tables are auto-created on first load. If error persists, check Vercel function logs.

### Site shows blank page
→ Open browser console (F12) → check for errors
→ Make sure all files are in the correct folders

### Connection string format
Must be exactly this format:
```
postgresql://USERNAME:PASSWORD@HOST/DATABASE?sslmode=require
```

---

## NEON FREE TIER LIMITS

| Feature | Free Limit |
|---------|-----------|
| Storage | 512 MB |
| Compute | 0.25 vCPU (enough for this app) |
| Branches | 10 |
| Projects | 1 |
| Bandwidth | Unlimited |

512 MB is enough for **millions of transactions** — you will never hit this limit.

---

## VERCEL FREE TIER LIMITS

| Feature | Free Limit |
|---------|-----------|
| Deployments | Unlimited |
| Bandwidth | 100 GB/month |
| Function invocations | 100,000/month |
| Function duration | 10 seconds max |

100,000 function calls per month = ~3,333 per day = more than enough.

---

## HOW LITERS ARE CALCULATED

When adding a size, enter "Liters Per Piece":
- 500ml can → 0.5
- 1L can → 1
- 4L can → 4
- 20L drum → 20

```
Liters in stock = Current Boxes × Pieces per Box × Liters per Piece
Example: 10 boxes × 12 pcs × 1L = 120 Liters
```
