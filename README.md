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

6. **Deploy karne ke liye (Vercel):**
   - Apna GitHub repo Vercel se connect karo
   - Vercel project settings mein `GEMINI_API_KEY` environment variable add karo
   - Deploy button dabao — bas!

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
   - Add the `GEMINI_API_KEY` environment variable in your Vercel project settings
   - Deploy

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
