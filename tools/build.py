"""Build the static pages of haleyschool.net.
Run from the repo root:  python3 tools/build.py
Edit data/games.json to add a game, then add its page text in GAME_TEXT below."""
import json, html, os, datetime
SITE = "https://haleyschool.net"
GA = "G-B13G80S09J"
games = json.load(open("data/games.json"))
E = html.escape

def head(title, desc, path, image="/assets/img/haley-happy.svg", extra=""):
    url = SITE + path
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<script async src="https://www.googletagmanager.com/gtag/js?id={GA}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){{dataLayer.push(arguments);}}gtag('js',new Date());gtag('config','{GA}');</script>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{E(title)}</title>
<meta name="description" content="{E(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Haley School">
<meta property="og:title" content="{E(title)}">
<meta property="og:description" content="{E(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/logo.png">
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#2b2233">
<link rel="icon" href="/assets/img/haley-happy.svg" type="image/svg+xml">
<link rel="icon" href="/logo.png" type="image/png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;800&family=Nunito:wght@500;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/site.css">
{extra}</head>
<body>
<header class="top">
 <div class="wrap">
  <a class="logo" href="/"><img src="/assets/img/haley-happy.svg" alt="">Haley <b>School</b></a>
  <nav class="nav" aria-label="Main"><a href="/#trending">Games</a><a href="/articles/">Articles</a><a href="/#gang">The gang</a></nav>
  <form class="search" id="searchForm" action="/" method="get" role="search">
   <input id="q" name="q" type="search" placeholder="Find a game… try “warriors fail”" aria-label="Find a game" autocomplete="off">
   <button type="submit" aria-label="Search">🔍</button>
  </form>
 </div>
</header>
"""

FOOT = """
<footer class="band">
 <div class="wrap">
  <a class="logo" href="/"><img src="/assets/img/haley-happy.svg" alt="">Haley <b>School</b></a>
  <nav aria-label="Footer"><a href="/#gang">About</a><a href="/articles/">Articles</a><a href="/contact.html">Contact</a><a href="/privacy.html">Privacy Policy</a><a href="/terms.html">Terms</a><a href="/cookie.html">Cookies</a><a href="/dmca.html">DMCA</a></nav>
  <small>© 2026 Haley School. Original games. Cartoon characters only. Not affiliated with any team or league.</small>
 </div>
</footer>
<script src="/assets/site.js"></script>
</body>
</html>
"""

def write(path, s):
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    open(path, "w").write(s)
    print("wrote", path, len(s))

def ld(obj):
    return '<script type="application/ld+json">' + json.dumps(obj, ensure_ascii=False) + "</script>\n"

# ---------- homepage ----------
hero = games[0]
home = head("Haley School: free silly games about today's trends",
    "Quick, funny, free browser games starring Haley, the laziest gamer at Haley School. A new game every time America's news goes wild. Works on phones, no download.",
    "/", extra=ld({"@context":"https://schema.org","@type":"WebSite","name":"Haley School","url":SITE+"/",
        "potentialAction":{"@type":"SearchAction","target":SITE+"/?q={search_term_string}","query-input":"required name=search_term_string"}}))
home += f"""
<section class="paper band results" id="results" aria-live="polite">
 <div class="wrap"><div class="head"><div><h2>Results</h2></div></div><div class="grid"></div></div>
</section>
<section class="hero band" id="top">
 <div class="wrap">
  <div>
   <span class="tag"><span class="dot"></span>Today's trend game</span>
   <h1>{E(hero['title'])}</h1>
   <p>Everyone's talking about the team that just can't win away from home. Haley joined them. She never misses… until the curse kicks in. Can you break it?</p>
   <a class="btn" href="{hero['url']}">▶ Play now</a>
   <div class="meta"><span>⏱ Quick rounds</span><span>📱 Works on phones</span><span>🆓 Free, no download</span></div>
  </div>
  <div class="stage" aria-hidden="true">
   <div class="court"></div>
   <div class="score">AWAY CURSE<span>ACTIVE</span></div>
   <img class="haley" src="/games/haleys-road-trip-curse/img/shock.svg" alt="">
   <div class="bubble">Not my fault!</div>
  </div>
 </div>
</section>


<section class="paper band" id="trending">
 <div class="wrap">
  <div class="head">
   <div><h2>Trending now</h2><p>Quick, silly games about whatever America is googling today.</p></div>
   <div class="chips" role="group" aria-label="Filter games" id="chips"></div>
  </div>
  <div class="grid" id="grid"></div>
 </div>
</section>

<section class="gang band" id="gang">
 <div class="wrap">
  <div class="meet">
   <div class="mood">
    <img id="moodImg" src="/assets/img/haley-happy.svg" alt="Haley, happy, antenna hair standing straight up">
    <q id="moodQ">Too easy.</q>
    <div class="moods" role="group" aria-label="Haley's mood" id="moods"></div>
   </div>
   <div>
    <h2>Meet Haley</h2>
    <p>Haley is the worst student at Haley School and the best gamer in it. She'd rather beat a boss level than do homework, and her antenna hair always tells you how the game is going. When she loses? It's never her fault.</p>
    <div class="facts">
     <div><b>Favourite subject</b>Recess</div>
     <div><b>Superpower</b>Speed-running homework excuses</div>
     <div><b>Catchphrase</b>"Not my fault!"</div>
    </div>
   </div>
  </div>
  <div class="cast">
   <div class="who"><img src="/assets/img/cat.svg" alt="" loading="lazy"><h3>Principal the cat</h3><p>Fat, grumpy, wears a tie. Ruins every game on purpose.</p></div>
   <div class="who"><img src="/assets/img/principal.svg" alt="" loading="lazy"><h3>Mr. Baldwin</h3><p>The strict headmaster. Has never smiled. Confiscates controllers.</p></div>
   <div class="who"><img src="/assets/img/penny.svg" alt="" loading="lazy"><h3>Penny</h3><p>Haley's best friend. Straight A's. Secretly better at games.</p></div>
   <div class="who"><img src="/assets/img/chad.svg" alt="" loading="lazy"><h3>Chad</h3><p>Has the newest phone. Brags. Loses to Haley every time.</p></div>
  </div>
 </div>
</section>
<script>
{{const moods=[["Winning","haley-happy","Too easy.","antenna hair standing straight up"],["Homework","haley-annoyed","Five more minutes…","antenna hair in a grumpy curl"],["Losing","haley-angry","Not my fault!","antenna hair on fire"],["Boss level","haley-focus","Focus mode.","swim goggles pulled down"]];
const mb=document.getElementById("moods"),mi=document.getElementById("moodImg"),mq=document.getElementById("moodQ");let m=0;
const draw=()=>{{mb.innerHTML=moods.map((x,i)=>`<button class="chip" aria-pressed="${{i===m}}" data-m="${{i}}">${{x[0]}}</button>`).join("")}};
mb.addEventListener("click",e=>{{const b=e.target.closest("[data-m]");if(!b)return;m=+b.dataset.m;const x=moods[m];mi.src="/assets/img/"+x[1]+".svg";mi.alt="Haley, "+x[3];mq.textContent=x[2];mi.classList.add("pop");setTimeout(()=>mi.classList.remove("pop"),250);draw()}});draw();}}
</script>
""" + FOOT
write("index.html", home)

# ---------- game pages ----------
GAME_TEXT = {
"haleys-road-trip-curse": {
 "title": "Haley's Road Trip Curse: free basketball game (warriors fail edition)",
 "desc": "Play Haley's Road Trip Curse free in your browser. Down by 1, zero seconds left: Haley never misses, but the away curse always finds a way. Can you win one road game?",
 "body": """
<h2>How to play</h2>
<ol>
 <li><b>Swipe up</b> on the ball (or drag up with your mouse) to shoot.</li>
 <li>Your shot is always perfect. That's the problem: the <b>away curse</b> will stop it in a silly new way every time.</li>
 <li>Keep shooting. Somewhere in there is one lucky road win. Find it.</li>
</ol>
<h2>What is the road trip curse?</h2>
<p>Some seasons a basketball team looks unbeatable at home and then forgets how to play the moment the bus leaves town. Fans call it a curse. Haley calls it a challenge. In this game she pulls on the jersey, takes the last shot of a road game, and finds out what happens when the whole arena (plus a bird, a runaway hoop and a very rude lid) is against you.</p>
<h2>Why is everyone searching “warriors fail”?</h2>
<p>When a famous team drops a few road games in a row, the internet turns it into memes within minutes. We made this game for every fan who needs to laugh instead of yell at the TV. It is a cartoon parody: there are no real players, logos or team names in the game.</p>
<h2>Tips from Haley</h2>
<ul>
 <li>Don't blame yourself. It's never your fault. (Her words.)</li>
 <li>Count how many different ways the curse beats you. Can you see them all?</li>
 <li>Challenge a friend and send them the link: whoever wins a road game first gets bragging rights.</li>
</ul>
"""}}

for g in games:
    t = GAME_TEXT[g["slug"]]
    kws = "".join(f'<a href="/?q={E(k.replace(" ","+"))}">{E(k)}</a>' for k in g["keywords"][:8])
    p = head(t["title"], t["desc"], g["url"], extra=ld({"@context":"https://schema.org","@type":"VideoGame","name":g["title"],
        "url":SITE+g["url"],"description":t["desc"],"genre":["Sports","Arcade","Casual"],"gamePlatform":"Web browser",
        "applicationCategory":"Game","operatingSystem":"Any","isAccessibleForFree":True,
        "offers":{"@type":"Offer","price":"0","priceCurrency":"USD"},"publisher":{"@type":"Organization","name":"Haley School"}}))
    p += f"""
<section class="hero band gamepage">
 <div class="wrap">
  <div>
   <p class="crumb" style="color:#e4dcff"><a href="/" style="color:#fff">Home</a> › Games</p>
   <span class="tag"><span class="dot"></span>🔥 {E(g['trend'])}</span>
   <h1>{E(g['title'])}</h1>
   <p>{E(t['desc'])}</p>
   <div class="meta"><span>⏱ Quick rounds</span><span>📱 Works on phones</span><span>🆓 Free</span></div>
   <p style="margin-top:18px"><a class="btn ghost" href="play.html">⛶ Open full screen</a></p>
  </div>
  <div class="frame"><iframe src="play.html" title="{E(g['title'])}" allow="autoplay; fullscreen" loading="eager"></iframe></div>
 </div>
</section>
<section class="paper band"><div class="wrap prose">{t['body']}
<h2>Search tags</h2><div class="kw">{kws}</div>
<p><a class="btn" href="/#trending">More silly games</a></p>
</div></section>
""" + FOOT
    write(g["url"].strip("/") + "/index.html", p)

# ---------- articles ----------
ARTICLES = [{
 "slug": "road-trip-curse",
 "title": "The road trip curse: why some teams can't win away from home",
 "desc": "Home-court advantage is real, but some teams take it to a whole new level. Here's why road games are so hard, and the silly game we made about it.",
 "date": "2026-12-10",
 "img": "/games/haleys-road-trip-curse/img/shock.svg",
 "body": """
<p>Every basketball season has one: a team that looks like a champion at home and then can't buy a win the moment it gets on a plane. Fans start using one word for it. <b>Curse.</b></p>
<h2>Home court is a real thing</h2>
<p>Across the history of pro basketball, home teams have won a little more than half of their games. That edge comes from a few boring but real things: sleeping in your own bed, no long flights between games, knowing exactly how your own gym looks and sounds, and thousands of fans cheering every shot you make.</p>
<h2>So why does it feel like a curse?</h2>
<p>A losing streak on the road feeds on itself. Players press, shots that went in at home start rattling out, and every close finish becomes a story. After three or four losses in a row the internet does the rest: memes, “fail” compilations and jokes about lucky socks.</p>
<h2>What actually breaks a streak</h2>
<ul>
 <li><b>Rest.</b> Tired legs miss late shots. Teams that manage minutes on long trips usually finish better.</li>
 <li><b>Simple plays late in games.</b> Fancy is fun at home. On the road, the easy shot wins.</li>
 <li><b>One weird win.</b> Most curses end with an ugly, lucky game nobody expected. Then everyone pretends it never existed.</li>
</ul>
<h2>Try it yourself</h2>
<p>We turned the feeling into a tiny game. In <a href="/games/haleys-road-trip-curse/">Haley's Road Trip Curse</a>, Haley takes the last shot of a road game. Her shot is perfect every time. The curse doesn't care. A bird steals the ball, the hoop runs away, a lid slams shut on the rim. Your job: win just one road game.</p>
<p><a class="btn" href="/games/haleys-road-trip-curse/">▶ Play Haley's Road Trip Curse</a></p>
<p style="font-size:15px;color:var(--soft)">Haley School games are cartoon parodies. We are not affiliated with any team or league.</p>
"""}]
for a in ARTICLES:
    path = f"/articles/{a['slug']}/"
    p = head(a["title"] + " | Haley School", a["desc"], path, extra=ld({"@context":"https://schema.org","@type":"Article","headline":a["title"],
        "description":a["desc"],"datePublished":a["date"],"author":{"@type":"Organization","name":"Haley School"},
        "publisher":{"@type":"Organization","name":"Haley School"},"mainEntityOfPage":SITE+path}))
    p += f"""
<section class="paper band"><article class="wrap prose">
<p class="crumb"><a href="/">Home</a> › <a href="/articles/">Articles</a></p>
<h1 style="font-size:clamp(34px,5vw,52px)">{E(a['title'])}</h1>
<p class="crumb">{a['date']} · by Haley School</p>
{a['body']}
</article></section>
""" + FOOT
    write(path.strip("/") + "/index.html", p)

idx = head("Articles | Haley School", "Short, funny reads about the trends behind Haley School's games.", "/articles/")
idx += '<section class="paper band"><div class="wrap"><div class="head"><div><h1 style="font-size:clamp(34px,5vw,52px)">Articles</h1><p>The trends behind our games, explained in two minutes.</p></div></div><div class="grid">'
for a in ARTICLES:
    idx += f'<a class="card" href="/articles/{a["slug"]}/" style="text-decoration:none"><div class="thumb" style="background:linear-gradient(#7b5cf0,#5b3fd0)"><span class="t">{E(a["title"])}</span><img src="{a["img"]}" alt="" loading="lazy"></div><div class="body"><span class="trend">{a["date"]}</span><p>{E(a["desc"])}</p></div></a>'
idx += "</div></div></section>" + FOOT
write("articles/index.html", idx)

# ---------- 404 ----------
write("404.html", head("Page not found | Haley School", "This page skipped class.", "/404.html") + """
<section class="hero band"><div class="wrap"><div><span class="tag">404</span><h1>This page skipped class.</h1>
<p>Not Haley's fault. Probably. Try searching for a game above, or go back to the homepage.</p>
<a class="btn" href="/">Back to games</a></div><div class="stage" aria-hidden="true"><img class="haley" src="/assets/img/haley-angry.svg" alt=""></div></div></section>
""" + FOOT)

# ---------- sitemap + robots ----------
today = datetime.date.today().isoformat()
urls = ["/", "/articles/"] + [g["url"] for g in games] + [f"/articles/{a['slug']}/" for a in ARTICLES] + ["/privacy.html", "/terms.html", "/contact.html"]
write("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      "".join(f"  <url><loc>{SITE}{u}</loc><lastmod>{today}</lastmod></url>\n" for u in urls) + "</urlset>\n")
write("robots.txt", f"User-agent: *\nAllow: /\n\nSitemap: {SITE}/sitemap.xml\n")
