# PakHelper AI 🇵🇰

Pakistan ka pehla AI assistant — Jobs dhundo, forms bharo, CV banao — sab AI se.

---

## 🇵🇰 Roman Urdu mein Setup

### Zaroori cheezein (Prerequisites)
- Node.js 18+ install hona chahiye
- npm (Node ke saath aata hai)
- Google Gemini API key ([aistudio.google.com/apikey](https://aistudio.google.com/apikey) se mil jayegi)

### Steps

1. **Repository clone/download karo** aur project folder mein jao:
   ```bash
   cd pakhelper
   ```

2. **Dependencies install karo:**
   ```bash
   npm install
   ```

3. **`.env.local` file banao** project ke root mein aur apni API key dalo:
   ```
   GEMINI_API_KEY=your_key_yahan_dalo
   NEXT_PUBLIC_APP_NAME=PakHelper
   ```

4. **Development server chalao:**
   ```bash
   npm run dev
   ```
   Browser mein `http://localhost:3000` khol lo.

5. **Production build banane ke liye:**
   ```bash
   npm run build
   npm start
   ```

6. **Vercel deploy karne ke liye:**
   - Apna GitHub repo Vercel se connect karo
   - **Vercel dashboard mein sab environment variables manually daalna zaroori hai** — `vercel.json` mein `@secret_name` syntax nahi hai kyunke wo sirf Vercel ke andar kaam karta hai. Deploy karne se pehle ye variables add karo:
     - `GEMINI_API_KEY` (zaroori)
     - `OPENROUTER_API_KEY` (zaroori)
     - `YOUCOM_API_KEY` (zaroori agar search feature chahiye)
     - `RESEND_API_KEY` (email bhejne ke liye)
     - `JWT_SECRET` (auth ke liye — `openssl rand -base64 32` se generate karo)
     - `DATABASE_URL` aur `DIRECT_URL` (agar database chahiye)
     - `NEXT_PUBLIC_BASE_URL` (production URL)
   - Project Settings → Environment Variables mein jaa kar ye sab dalo
   - Phir deploy karo

### Mobile pe "Add to Home Screen"
App PWA hai — Android Chrome mein site khol kar "Add to Home Screen" option automatically aa jayega (production build mein, dev mode mein nahi).

### Koi masla ho to
- Agar `npm run build` mein error aaye, to error message copy kar ke dekho ke kaunsi file mein masla hai
- API key sahi se `.env.local` mein set hai ya nahi, zaroor check karo
- Node version 18 se kam ho to upgrade karo

---

## 🇬🇧 Setup in English

### Prerequisites
- Node.js 18+
- npm
- A Google Gemini API key ([aistudio.google.com/apikey](https://aistudio.google.com/apikey))

### Steps

1. **Navigate to the project folder:**
   ```bash
   cd pakhelper
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Create a `.env.local` file** at the project root:
   ```
   GEMINI_API_KEY=your_key_here
   NEXT_PUBLIC_APP_NAME=PakHelper
   ```

4. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

5. **Build for production:**
   ```bash
   npm run build
   npm start
   ```

6. **Deploy to Vercel:**
   - Connect your GitHub repo to Vercel
   - **All environment variables must be manually configured in the Vercel dashboard** — the `vercel.json` no longer uses the Vercel-specific `@secret_name` syntax (which only works inside Vercel's encrypted secret store). Add these in Project Settings → Environment Variables before deploying:
     - `GEMINI_API_KEY` (required — primary AI provider)
     - `OPENROUTER_API_KEY` (required — fallback AI provider)
     - `YOUCOM_API_KEY` (required for web search)
     - `RESEND_API_KEY` (required for email sending)
     - `JWT_SECRET` (required for auth — generate with `openssl rand -base64 32`)
     - `DATABASE_URL` and `DIRECT_URL` (required for database features)
     - `NEXT_PUBLIC_BASE_URL` (your production URL, e.g. `https://pakhelper.vercel.app`)
   - See `.env.example` for descriptions of all variables
   - Then deploy

### Progressive Web App (PWA)
This app is configured as a PWA via `next-pwa`. In production builds, Android Chrome users will see an "Add to Home Screen" prompt automatically. The service worker is disabled in development mode.

### Tech Stack
- Next.js 14 (App Router)
- TypeScript
- Tailwind CSS
- Google Gemini API (via `@google/generative-ai`) — free tier: ~1,500 requests/day
- Framer Motion
- Lucide React Icons

### Project Structure
```
app/            → Pages and API routes (App Router)
components/     → Reusable UI components
lib/            → AI chat (Gemini), web search, job scraping, notifications, utils
types/          → Shared TypeScript types
public/         → Static assets, PWA manifest, icons
```

### Troubleshooting
- If `npm run build` throws TypeScript errors, check the file/line referenced in the error output
- Make sure `GEMINI_API_KEY` is correctly set in `.env.local` (get one at https://aistudio.google.com/apikey)
- Use Node.js 18 or higher

---

Made with ❤️ in Pakistan 🇵🇰
