# The Watchlist

Find something to watch tonight, see where it's streaming in your country, and keep your own list. An installable web app for films and series, powered by TMDB.

![Home](public/screenshots/home.webp)

| | | |
| --- | --- | --- |
| ![Home on a phone](public/screenshots/phone-home.webp) | ![A title page](public/screenshots/phone-title.webp) | ![The watchlist](public/screenshots/phone-watchlist.webp) |

## What it does

- **Where to watch.** Pick your streaming services once. Every title shows whether it's included, and Home gets a row of what you can already play.
- **Your list.** Save, mark as watched, rate, and keep your place in a series episode by episode. It all stays on your device, with backup and restore in Settings.
- **Discover.** Moods, genres, eras, length, language and score. Filters live in the URL, so any result can be shared.
- **Pick for me.** Can't decide? It picks one title from your list or from the current results.
- **Search.** Films, series and people. Press `/` or `Ctrl/⌘ K` anywhere.
- **Charades.** Face-down cards, a round timer and two-team scoring.
- **Works offline.** The app opens without a connection, along with your list and any page you've visited.

## Run it locally

You need Node 22.19 or newer and a free [TMDB API key](https://www.themoviedb.org/settings/api).

```bash
npm install
cp .dev.vars.example .dev.vars   # then put your key in it
npm run dev                      # http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server, with the Worker running locally |
| `npm run typecheck` | Type-checks the app and the Worker |
| `npm run build` | Builds to `dist/` |
| `npm run preview` | Serves the build on Cloudflare's runtime, locally |
| `npm run deploy` | Builds and deploys to Cloudflare |

## Deploy to Cloudflare

```bash
npx wrangler login
npm run deploy
npx wrangler secret put TMDB_API_KEY
```

A v4 read token works too: set `TMDB_READ_TOKEN` instead. The key stays on the server and never reaches the browser.

To deploy on every push, connect the repository under **Workers & Pages** with build command `npm run build` and deploy command `npx wrangler deploy`.

Use a custom domain if you can. Cloudflare only documents its edge cache as working there, and the cache is what keeps TMDB traffic low. Once you know the address, make `og:image` in `index.html` an absolute URL so link previews show the picture.

### Moving from the old Netlify address

Browsers don't share saved data between domains, so the old address needs to hand people's lists over. `moved/` is a one-page site that does it.

1. Deploy to Cloudflare and check that it works.
2. Set `NEW_HOME` in `moved/index.html` to the new address.
3. Push. `netlify.toml` tells Netlify to publish `moved/`, which redirects old links and brings each visitor's list along.

Until `NEW_HOME` is set, Netlify skips its builds and the old site stays as it is.

## How it's built

[Preact](https://preactjs.com) is the only runtime dependency. The router, data cache and styles are written for this app.

```
src/
  main.tsx     routes and startup
  App.tsx      the frame around every page
  app.css      all styles
  data/        TMDB queries, the cache, genres and moods
  lib/         router, library, settings, device tiers, install and updates
  pages/       one file per page
  ui/          shared components
worker/        the server: TMDB proxy and image fallback
sw/            service worker template, filled in by vite.config.ts
moved/         redirect page for the old Netlify address
```

**Data.** Every request goes through one cache: memory, then IndexedDB, then the network. Saved data shows at once and refreshes behind the scenes. If the network fails, the saved copy stays on screen.

**Server.** The Worker allows only the TMDB endpoints the app uses, trims title data to what's shown, and caches it at the edge. If TMDB's main host fails or is slow, it races the official alternative. Where a network blocks TMDB's image host, artwork comes through the Worker too.

**Every device.** Low-power devices get the same design without page transitions and parallax, plus smaller images. The app decides from hardware hints and from real frame times while you scroll. You can override it in Settings. It also respects reduced motion and Data Saver.

## Troubleshooting

- **"The film database isn't connected":** the Worker has no key, or TMDB rejected it. Set `TMDB_API_KEY` in `.dev.vars` locally, or with `npx wrangler secret put TMDB_API_KEY` in production.
- **"Can't reach the film database":** open `/api/tmdb/movie/popular` on your deployment. It should return JSON.
- **A deploy doesn't show up:** open tabs keep their version until you tap **Update** in the message that appears.

## Attribution

This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming availability comes from JustWatch. Icons are from [Lucide](https://lucide.dev), and the typeface is Schibsted Grotesk.

---

## 👨‍💻 **Meet The Creator**

<img src="https://github.com/sharmaram25.png" width="100" height="100" style="border-radius: 50%; border: 3px solid #d4af37;"/>

### **Ram Sharma**
*Full-Stack Developer & Cinema Enthusiast*

**🚀 Passionate about creating exceptional user experiences**  
**🎬 Combining technology with entertainment magic**  
**✨ Building the future of movie discovery**

<div align="center">

[![GitHub](https://img.shields.io/badge/GitHub-100000?style=for-the-badge&logo=github&logoColor=white)](https://github.com/sharmaram25)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-0077B5?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/ram-sharma-20rs02)
[![Instagram](https://img.shields.io/badge/Instagram-E4405F?style=for-the-badge&logo=instagram&logoColor=white)](https://www.instagram.com/ramsharma.25)
[![Email](https://img.shields.io/badge/Email-D14836?style=for-the-badge&logo=gmail&logoColor=white)](mailto:sharmaram2504@gmail.com)


- Portfolio: https://portfolio-ram-sharma.netlify.app/
- Email: sharmaram2504@gmail.com

</div>

---

## 🌟 **Show Your Support**

If The WatchList has enhanced your movie discovery journey, please consider:

<div align="center">

**⭐ Star this repository**  
**🐛 Report issues to help us improve**  
**💡 Suggest features in discussions**  
**📢 Share with fellow movie lovers**  
**🤝 Contribute to the codebase**

</div>



---

<div align="center">

### 🎬 **Happy Watching! 🍿**

<img src="https://media.giphy.com/media/3o7TKSjRrfIPjeiVyM/giphy.gif" width="100"/>

**Built with ❤️ for movie and TV show enthusiasts everywhere**

*"Every great film begins with a single frame. Every great app begins with a single commit."*  
**— Ram Sharma, Creator of The WatchList**

---

**🌟 Made with passion, precision, and popcorn 🍿**

</div>
