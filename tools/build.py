"""Build the static pages of haleyschool.net.
Run from the repo root:  python3 tools/build.py
Edit data/games.json to add a game, then add its page text in GAME_TEXT below."""
import json, html, os, datetime
SITE = "https://haleyschool.net"
GA = "G-B13G80S09J"
games = json.load(open("data/games.json"))
E = html.escape

def PLAYV(g):
    import hashlib, os
    f=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..",g["url"].strip("/"),"play.html")
    try: return hashlib.md5(open(f,"rb").read()).hexdigest()[:8]
    except Exception: return "1"

def head(title, desc, path, image="/logo.png", extra="", icon="/assets/img/haley-happy.svg"):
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
<meta property="og:image" content="{SITE}{image}">
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#2b2233">
<link rel="icon" href="{icon}" type="image/svg+xml">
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
   <input id="q" name="q" type="search" placeholder="Find a game… try “gta 6”" aria-label="Find a game" autocomplete="off">
   <button type="submit" aria-label="Search">🔍</button>
  </form>
 </div>
</header>
"""

FOOT = """
<footer class="band">
 <div class="wrap">
  <a class="logo" href="/"><img src="/assets/img/haley-happy.svg" alt="">Haley <b>School</b></a>
  <nav aria-label="Footer"><a href="/about/">About</a><a href="/articles/">Articles</a><a href="/contact.html">Contact</a><a href="/privacy.html">Privacy Policy</a><a href="/terms.html">Terms</a><a href="/cookie.html">Cookies</a><a href="/dmca.html">DMCA</a></nav>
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
hh = hero.get("hero") or {"text":"Everyone's talking about the team that just can't win away from home. Haley joined them. She never misses… until the curse kicks in. Can you break it?","score":"AWAY CURSE","scoreSub":"ACTIVE","bubble":"Not my fault!"}
home = head("Haley School Games: free funny browser games about today's trends",
    "Haley School Games: quick, funny, free browser games starring Haley, the laziest gamer at Haley School. A new game every time America's news goes wild. Works on phones, no download.",
    "/", extra=ld({"@context":"https://schema.org","@type":"WebSite","name":"Haley School","alternateName":["Haley School Games","HaleySchool"],"url":SITE+"/",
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
   <p>{E(hh['text'])}</p>
   <a class="btn" href="{hero['url']}">▶ Play now</a>
   <div class="meta"><span>⏱ Quick rounds</span><span>📱 Works on phones</span><span>🆓 Free, no download</span></div>
  </div>
  <div class="stage" aria-hidden="true">
   <div class="court"></div>
   <div class="score">{E(hh['score'])}<span>{E(hh['scoreSub'])}</span></div>
   <img class="haley" src="{E(hero['img'])}" alt="">
   <div class="bubble">{E(hh['bubble'])}</div>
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
"snow-day-strike": {
 "title": "Snow Day Strike: bowl a giant snowball into school, a free 3D troll game",
 "desc": "Play Snow Day Strike free in your browser. Kentucky got snow, school is still open, and you are on top of a mountain with a giant snowball. Aim, read the wind, push. Hit the school and it is a snow day.",
 "body": """
<h2>How to play</h2>
<ol>
 <li>You are Haley, standing on top of a snowy mountain next to a giant snowball. Your friends, the principal and his cat are all screaming “DO IT”. Haley does not look impressed.</li>
 <li><b>Drag</b> left or right to aim. <b>Flick up</b> to push. A faster flick means a faster snowball. On a computer, aim with the arrow keys, hold SPACE and let go.</li>
 <li>The snowball grows as it rolls. Trees and rocks knock it off course, and the wind pushes it sideways, so aim for where the school will be, not where it is.</li>
 <li>Hit the middle of the school for a STRIKE. Hit the side and only half the school falls down. You get 3 snowballs per school.</li>
</ol>
<h2>Why is everyone searching "Kentucky school closings"?</h2>
<p>The first widespread snow of the season hit Kentucky on December 16. Some districts called a two-hour delay, others called an NTI day, which is Kentucky for "snow day, but you still do homework." We made a tiny cartoon version where you decide whether school is really closed.</p>
<p><a href="/articles/kentucky-nti-snow-day/">Read: Kentucky's snow day where you still have school</a></p>
<h2>Tips from Haley</h2>
<ul>
 <li>Check the wind before you push. The wind does not care about your plans.</li>
 <li>A small snowball bounces off trees. A big one eats them.</li>
 <li>Send the link to a friend who still has school tomorrow.</li>
</ul>
"""},
"snow-day": {
 "title": "Snow Day Run: outrun the giant snowball, a free 3D troll game",
 "desc": "Play Snow Day Run free in your browser. First snow of the year, a giant snowball is right behind you, and school is 260 m away. Swipe past sleds, snowmen and black ice. Trust nothing.",
 "body": """
<h2>How to play</h2>
<ol>
 <li>You are Haley, running to school on the first snowy morning of the year. A giant snowball is rolling right behind you, and it grows with everything it eats.</li>
 <li><b>Swipe</b> left or right to switch lanes, up to jump, down to look back. On a computer use the arrow keys or WASD.</li>
 <li>Every sled, snowman or trash can you bump slows you down, and the snowball gets a little closer.</li>
 <li>Reach the school gate before the snowball reaches you.</li>
</ol>
<h2>Trust nothing</h2>
<p>The sidewalk was salted. Probably. The cat principal is riding on top of the snowball and he looks very calm about all of this. And whoever was in charge of the last 20 meters before the gate clearly forgot something.</p>
<h2>Why is everyone searching "school closings"?</h2>
<p>The first big snow of the season hit Michigan and Ohio, and kids refreshed the school closings list all night hoping for a snow day. We made a tiny cartoon version where the snow takes care of it personally.</p>
<h2>Tips from Haley</h2>
<ul>
 <li>Look back once. Then never look back again.</li>
 <li>Jump the sleds, dodge the snowmen. Do not argue with the parked cars.</li>
 <li>Send the link to a friend who still has school tomorrow.</li>
</ul>
"""},
"58-seconds": {
 "title": "58 Seconds: a free 3D troll cage-fight game",
 "desc": "Play 58 Seconds free in your browser. Six months of training, one title fight: mash punch and kick to drain the champ's health before his one very slow punch lands.",
 "body": """
<h2>How to play</h2>
<ol>
 <li>Tap <b>PUNCH</b> and <b>KICK</b> as fast as you can. On a computer use J and K.</li>
 <li>Every hit drains the champ's health bar. It drops fast at first. Then it gets stubborn.</li>
 <li>The champ is winding up ONE punch the whole fight. Take him down before the clock hits <b>0:00</b>.</li>
</ol>
<h2>Why is the clock so fast?</h2>
<p>Because 58 seconds is never as long as you think. Ask anyone who trained for six months and spent less than a minute in the cage. The clock starts at 0:58 and somehow finishes before your popcorn does.</p>
<h2>Why is everyone searching "ufc results"?</h2>
<p>At UFC 335 the main event ended with a knockout in 58 seconds and a new BMF champion. Fans who paid for the whole night barely sat down. We made a cartoon version where you are the challenger. It is a parody: there are no real fighters, logos or league marks in the game, just Haley School's cartoon gang, a very large principal and a referee cat.</p>
<h2>Tips from Haley</h2>
<ul>
 <li>Kicks hit harder but take longer. Mix them in.</li>
 <li>When his health says 2%, keep going. (It won't help. Keep going anyway.)</li>
 <li>Stay for the replay. Look behind the cage.</li>
</ul>
"""},
"gta6-trophy": {
 "title": "Grand Theft Trophy: free GTA 6 awards parody game",
 "desc": "Play Grand Theft Trophy free in your browser: drive a bulletproof car, catch every Game of the Year trophy, let bullets bounce off, and dodge the 0/10 reviews. 30 seconds. You still get a five.",
 "body": """
<h2>How to play</h2>
<ol>
 <li><b>Drag left or right</b> to drive (arrow keys on a computer).</li>
 <li><b>Catch the trophies.</b> All of them. You deserve it. Probably.</li>
 <li><b>Bullets?</b> Ignore them. The car is bulletproof. <i>Ping.</i></li>
 <li><b>0/10 reviews?</b> Dodge those. Armor does nothing against people on the internet.</li>
 <li>Watch out for the <b>review bomb</b> and the hater who shows up halfway through.</li>
</ol>
<h2>Why is everyone searching “gta 6”?</h2>
<p>At The Game Awards 2026, GTA 6 won Game of the Year and a pile of other awards, including the Players' Voice. Critics gave it near-perfect scores. Then players hit Metacritic and the user score opened around 5 out of 10. Winning everything and getting a five in the same week is a very specific feeling, so we turned it into a game. It is a cartoon parody: no real people, no official logos, just Haley in a very shiny car.</p>
<h2>Tips from Haley</h2>
<ul>
 <li>Bullets are fine. Comments are not.</li>
 <li>When the screen says review bomb, drive like your rating depends on it. (It doesn't.)</li>
 <li>Ten or five? Send it to a friend and argue about it.</li>
</ul>
"""},
"army-navy": {
 "title": "Army vs Navy: free funny football game (no trophy edition)",
 "desc": "Play Army vs Navy free in your browser. Pick a side, hold on to the slippery ball, dodge the charging goat and mule, and score in 30 seconds. The trophy? Already gone.",
 "body": """
<h2>How to play</h2>
<ol>
 <li><b>Pick a side</b>: Army in black and gold, or Navy in navy and gold. You get 2 players, the computer gets 3. Welcome to college football.</li>
 <li><b>Drag anywhere</b> to run (arrow keys on a computer). Your buddy punches defenders out of the way.</li>
 <li>The ball is <b>slippery</b>. When it pops out, run over it before a defender does. Navy fans know this drill.</li>
 <li>Watch the <b>red line</b>: the other team's mascot is about to charge across the field. The goat does not brake. Neither does the mule.</li>
 <li>Score a touchdown and enjoy your trophy for about one second.</li>
</ol>
<h2>Why is everyone searching “army navy”?</h2>
<p>Army and Navy play every December, and it is one of the oldest rivalries in college football. This year there is a twist: the Commander-in-Chief's Trophy, the one the service academies usually fight over, already belongs to Air Force. So Army and Navy are going all out for pride, bragging rights and absolutely nothing else. We thought that deserved a game. It is a cartoon parody: no real players, team logos or league marks, just Haley School's gang in black, gold and navy.</p>
<h2>Tips from Haley</h2>
<ul>
 <li>Hold the ball like it owes you money.</li>
 <li>See a red line? Move. Now.</li>
 <li>Team goat or team mule? Send the link to a friend on the other side. Loser buys snacks.</li>
</ul>
"""},
"vikings-patriots": {
 "title": "Vikings vs Patriots: Last 10 Seconds, a free 3D troll football game",
 "desc": "Play Vikings vs Patriots: Last 10 Seconds free in your browser. Down by 4 with the ball, swipe past troll traps and score the game-winning touchdown before the clock hits zero.",
 "body": """
<h2>How to play</h2>
<ol>
 <li><b>Pick a team</b>: purple or navy. Either way you are down by 4 with 10 seconds left.</li>
 <li><b>Swipe</b> left or right to switch lanes, up to jump, down to slide. On a computer use the arrow keys.</li>
 <li>Haley runs on her own. Your only job is to not get wrecked by the field, which is very much trying to wreck you.</li>
 <li>Reach the end zone before the clock hits <b>0.00</b> for the game-winning touchdown.</li>
</ol>
<h2>Trust nothing</h2>
<p>That orange sled? It moves. That cooler? The cat principal lives in it. The banner up high? It drops. Near the goal line it gets worse: sometimes the principal jumps in to block you, sometimes a defender pops out of the grass, and sometimes nobody is there at all, which is the scariest one. The order changes every run, so read the field and react fast. Most people lose the first try. Almost everyone scores by try five.</p>
<h2>Why is everyone searching “vikings patriots”?</h2>
<p>Minnesota and New England met on Thursday Night Football, and millions of fans went straight to Google for the score and the jokes. We made a tiny cartoon version where the last 10 seconds are all that matter. It is a parody: there are no real players, team logos or league marks in the game, just Haley School's cartoon gang in purple and navy jerseys.</p>
<h2>Tips from Haley</h2>
<ul>
 <li>Do not swipe too early. The traps wait for you.</li>
 <li>If nobody is standing at the goal line, jump. Trust me.</li>
 <li>Send the link to a friend who likes the other team. Loser buys snacks.</li>
</ul>
"""},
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
    p = head(t["title"], t["desc"], g["url"], image=g.get("share","/logo.png"), icon=g.get("logo","/assets/img/haley-happy.svg"), extra=ld({"@context":"https://schema.org","@type":"VideoGame","name":g["title"],
        "url":SITE+g["url"],"description":t["desc"],"image":SITE+g.get("share","/logo.png"),"genre":["Sports","Arcade","Casual"],"gamePlatform":"Web browser",
        "applicationCategory":"Game","operatingSystem":"Any","isAccessibleForFree":True,
        "offers":{"@type":"Offer","price":"0","priceCurrency":"USD"},"publisher":{"@type":"Organization","name":"Haley School"}}))
    p += f"""
<section class="hero band gamepage">
 <div class="wrap">
  <div>
   <p class="crumb" style="color:#e4dcff"><a href="/" style="color:#fff">Home</a> › Games</p>
   <span class="tag"><span class="dot"></span>🔥 {E(g['trend'])}</span>
   <div class="gtitle"><img src="{E(g.get('logo',g['img']))}" alt="" width="96" height="96"><h1>{E(g['title'])}</h1></div>
   <p>{E(t['desc'])}</p>
   <div class="meta"><span>⏱ Quick rounds</span><span>📱 Works on phones</span><span>🆓 Free</span></div>
  </div>
  <div class="player">
   <div class="frame" id="frame"><iframe id="game" src="play.html?v={PLAYV(g)}" title="{E(g['title'])}" allow="autoplay; fullscreen" allowfullscreen loading="eager"></iframe>
    <button class="fs-exit" id="fsExit" type="button">✕ Exit full screen</button></div>
   <div class="controls"><button class="btn ghost" type="button" id="fsBtn">⛶ Full screen</button></div>
  </div>
 </div>
</section>
<script>
{{const fr=document.getElementById("frame"),gm=document.getElementById("game");
const start=()=>{{try{{const b=gm.contentDocument.getElementById("startBtn");const t=gm.contentDocument.getElementById("title");if(b&&t&&!t.classList.contains("hide"))b.click()}}catch(e){{}}gm.focus()}};
document.querySelectorAll("[data-play]").forEach(b=>b.addEventListener("click",()=>{{fr.scrollIntoView({{behavior:"smooth",block:"center"}});start()}}));
const exitFs=()=>{{fr.classList.remove("fs");document.body.classList.remove("fs-on");if(document.fullscreenElement)document.exitFullscreen().catch(()=>{{}})}};
document.getElementById("fsBtn").addEventListener("click",()=>{{fr.classList.add("fs");document.body.classList.add("fs-on");if(fr.requestFullscreen)fr.requestFullscreen().catch(()=>{{}});gm.focus()}});
document.getElementById("fsExit").addEventListener("click",exitFs);
document.addEventListener("fullscreenchange",()=>{{if(!document.fullscreenElement&&fr.classList.contains("fs"))exitFs()}});
document.addEventListener("keydown",e=>{{if(e.key==="Escape"&&fr.classList.contains("fs"))exitFs()}});}}
document.addEventListener("touchstart",()=>{{}},{{passive:true}});
</script>
<section class="paper band"><div class="wrap prose">{t['body']}
<h2>Search tags</h2><div class="kw">{kws}</div>
<p><a class="btn" href="/#trending">More silly games</a></p>
</div></section>
""" + FOOT
    write(g["url"].strip("/") + "/index.html", p)

# ---------- articles ----------
ARTICLES = [{
 "slug": "kentucky-nti-snow-day",
 "title": "Kentucky finally got a snow day. School is still on.",
 "desc": "Snow and ice closed Kentucky school buildings on December 16, but not school: hello, NTI day. A short, slightly mean explainer, plus a free game: Snow Day Strike.",
 "date": "2026-12-16",
 "img": "/games/snow-day-strike/img/hero.svg",
 "body": """
<p>On Wednesday, December 16, the first widespread snow of the season rolled into Northern Kentucky. Roads turned into ice rinks, the school closings lists lit up, and kids across the state woke up, checked their phones and screamed with joy.</p>
<p>Then they read the small print.</p>
<h2>Two-hour delay: school, but later</h2>
<p>Districts like <b>Bracken County</b> and <b>Pendleton County</b> went with a two-hour delay. That is not a snow day. That is the same school day, starting at the exact moment you finally fell back asleep.</p>
<h2>NTI day: snow day, but with homework</h2>
<p><b>Carroll County</b> and <b>Grant County</b> called an NTI day. NTI stands for Non-Traditional Instruction, which is a fancy way of saying "the building is closed, the school is not." No bus. No hallway. Still a math worksheet. You get all the snow and none of the freedom.</p>
<p>Somewhere in Kentucky right now, a kid is sitting in pajamas, looking out the window at perfect sledding snow, uploading a reading log. The snow is RIGHT THERE.</p>
<h2>What a real snow day looks like</h2>
<p>A real snow day needs commitment. Not a delay. Not a laptop. The school has to be actually, physically, unavailable. So we made a game about it.</p>
<p>In <a href="/games/snow-day-strike/">Snow Day Strike</a> you are Haley, standing on top of a snowy mountain next to a giant snowball. At the bottom of the hill: Kentucky High. Behind you: your friends, the principal and his cat, all screaming "DO IT." Haley looks like she would rather be asleep. Fair.</p>
<p>Drag to aim, flick up to push. The snowball gets bigger as it rolls, trees bump it off course, and the wind does whatever it wants. Hit the middle of the school for a STRIKE. Hit the side and only half the school falls down, which, honestly, is still a two-hour delay.</p>
<p><a class="btn" href="/games/snow-day-strike/">▶ Play Snow Day Strike</a></p>
<p>Is your school on NTI today? Then you have time for one round. Or three. No download, no sign-up, no worksheet.</p>
<p style="font-size:15px;color:var(--soft)">Haley School games are cartoon parodies; no real school is harmed. Stay safe on icy roads, and check your own district's official page for closings and NTI days.</p>
"""}, {
 "slug": "snow-day-refresh",
 "title": "Is school closed tomorrow? The snow day refresh, explained",
 "desc": "The first snow of the season closed schools across Michigan and Ohio. Here's the short, slightly mean guide to the night-before ritual, plus a free game: Snow Day Run.",
 "date": "2026-12-15",
 "img": "/games/snow-day/img/hero.svg",
 "body": """
<p>The first real snow of the season hit the Midwest on December 15, and school districts across <b>Michigan</b> and <b>Ohio</b> closed or pushed back the start of the day. Which means millions of students spent the night doing the most important homework of the year: refreshing the school closings list.</p>
<h2>The night-before ritual</h2>
<p>Every kid knows the routine. Pajamas inside out. Spoon under the pillow. One ice cube flushed down the toilet for luck. Check the forecast. Check the local news site. Check the school district's page. Check it again. It has been four minutes. Check it again.</p>
<p>Then the phone buzzes at 5:47 a.m. with the robocall. Either it's the best sound you have ever heard, or it's "two-hour delay," which is just school with extra steps.</p>
<h2>The adults are not okay either</h2>
<p>Parents get the same call and feel the exact opposite emotion. The kids are home. The roads are a skating rink. Work still starts at nine. Somewhere a dad is shoveling the driveway in slippers, very calmly, the way people stay calm in disaster movies.</p>
<h2>So we made a game about it</h2>
<p>In <a href="/games/snow-day/">Snow Day Run</a> you are Haley, running to school on the first snowy morning of the year. Right behind you is a giant snowball, and riding on top of it is the cat principal, looking extremely relaxed about the whole thing. The snowball eats everything you bump into: sleds, snowmen, trash cans. It keeps getting bigger.</p>
<p>Swipe left and right to switch lanes, swipe up to jump, swipe down to look back (do not look back). School is 260 meters away. You are fast. You can make it.</p>
<p>You will not make it. But don't worry: neither will the school. That is how a snow day is supposed to work.</p>
<p><a class="btn" href="/games/snow-day/">▶ Play Snow Day Run</a></p>
<p>Did your school close today? No download, no sign-up, no shoveling.</p>
<p style="font-size:15px;color:var(--soft)">Haley School games are cartoon parodies. Stay safe on icy roads, and check your own district's official page for closings.</p>
"""}, {
 "slug": "six-months-for-58-seconds",
 "title": "Six months of training, 58 seconds of fighting, and the popcorn isn't even done",
 "desc": "UFC 335's main event ended in a 58-second knockout. Fight camp took half a year. Fans barely sat down. A short, slightly mean recap, plus a free game: 58 Seconds.",
 "date": "2026-12-13",
 "img": "/games/58-seconds/img/hero.svg",
 "body": """
<p>Last night at UFC 335, Diego Lopes knocked out Charles Oliveira in <b>58 seconds</b> and took the BMF title. That's it. That was the main event.</p>
<h2>Six months for 58 seconds</h2>
<p>Think about what fight camp means. Five a.m. runs. No pizza. No sleep. A thousand rounds of sparring. Then the cage door closes, a minute goes by, and it's over. Half a year of work, and the fight was shorter than most TikToks.</p>
<h2>The fans had it worse</h2>
<p>People paid for the pay-per-view, ordered the wings and invited the whole group chat over. The fight ended before the microwave popcorn stopped popping. Some fans went to grab a drink and came back to the replay. Somewhere, a guy is still holding an unopened bag of chips.</p>
<h2>So we made a game about it</h2>
<p>In <a href="/games/58-seconds/">58 Seconds</a> you are Haley, the challenger. Across the cage is the champ: a very large principal with a shiny gold belt, winding up ONE punch. It is the slowest punch in history, and it is coming straight for your face.</p>
<p>You get two buttons, PUNCH and KICK, and 58 seconds on the clock. Mash them. His health drops fast at first: 80%, 50%, 20%... you're almost there. Then 5%. Then 3%. Then 2%. The clock is running a lot faster than it should. The fist is getting closer. You can do this.</p>
<p>You can't do this. Nobody has done this. Full knockout replay included, plus a referee cat and one very large surprise in the crowd.</p>
<p><a class="btn" href="/games/58-seconds/">▶ Play 58 Seconds</a></p>
<p>How long did you last? No download, no sign-up, no pay-per-view.</p>
<p style="font-size:15px;color:var(--soft)">Haley School games are cartoon parodies. We are not affiliated with the UFC or any fighter.</p>
"""}, {
 "slug": "gta6-wins-everything-still-five",
 "title": "GTA 6 won Game of the Year. Players gave it a 5. Both are somehow true.",
 "desc": "GTA 6 swept The Game Awards 2026, then got review-bombed to about 5/10 by players. A funny breakdown, plus a free parody game: Grand Theft Trophy.",
 "date": "2026-12-12",
 "img": "/games/gta6-trophy/img/hero.svg",
 "body": """
<p><b>How many awards did GTA 6 win?</b> Seven at The Game Awards 2026, on December 11: Game of the Year, Best Game Direction, Best Narrative, Best Score & Music, Best Audio Design, Best Action/Adventure, and the Players' Voice award. Its lead actress also took Best Performance. So yes, it won Game of the Year. It won basically the whole building.</p>
<h2>The plot twist nobody ordered</h2>
<p>Critics gave GTA 6 near-perfect scores, and it sits at the top of the all-time charts. Then the players arrived on Metacritic and the user score opened at roughly <b>5.2 out of 10</b>. Same game. Same week. One crowd hands it trophies, the other crowd hands it a participation sticker.</p>
<p>Some of that is classic review bombing, some of it is people who waited twelve years and expected the game to also do their taxes. Either way, "gta 6 losing metacritic record" is now a thing Americans are googling, right next to "gta 6 bulletproof car." Priorities.</p>
<h2>So we made the obvious game</h2>
<p><b>Grand Theft Trophy</b> is a 30-second parody game on Haley School. You drive a bulletproof car down the red carpet and catch every falling trophy. Bullets? They bounce right off. <i>Ping.</i> But the 0/10 reviews raining from the sky? Those go straight through the armor. Halfway in, a review bomb hits, and a hater shows up throwing more.</p>
<p>At the end you win Game of the Year. Every time. And then the players' score stamps down anyway. You can guess the number.</p>
<p>No real people, no logos, no actual cars harmed. Just a cartoon girl with antenna hair learning that you can win everything and still get a five.</p>
<p><a class="btn" href="/games/gta6-trophy/">▶ Play Grand Theft Trophy</a></p>
<h2>Quick answers</h2>
<ul>
 <li><b>Did GTA 6 win Game of the Year?</b> Yes, at The Game Awards 2026.</li>
 <li><b>How many awards did GTA 6 win?</b> Seven, plus Best Performance for its lead.</li>
 <li><b>What is the GTA 6 Metacritic user score?</b> It opened around 5.2/10 amid review-bombing claims, while critics scored it near-perfect.</li>
 <li><b>Is Grand Theft Trophy an official GTA game?</b> No. It's a free fan parody with original cartoon characters.</li>
</ul>
<p>So, be honest: is GTA 6 a ten or a five?</p>
<p style="font-size:15px;color:var(--soft)">Haley School games are cartoon parodies. We are not affiliated with Rockstar Games, Take-Two or The Game Awards.</p>
"""}, {
 "slug": "vikings-patriots-ten-nine",
 "title": "Vikings 10, Patriots 9: a thriller nobody wanted to watch twice",
 "desc": "Minnesota beat New England by one point on Thursday Night Football. Nine points, three field goals, five turnovers and a lot of punting. Here's the short, slightly mean recap.",
 "date": "2026-12-12",
 "img": "/games/vikings-patriots/img/hero.svg",
 "body": """
<p>Thursday Night Football promised Vikings vs Patriots under the lights. What it delivered was <b>10 to 9</b>. Yes, that's the final score. No, nobody forgot a digit.</p>
<h2>Nine points, zero touchdowns</h2>
<p>New England's kicker went 3 for 3 on field goals and scored every single Patriots point. That's great for the kicker. It's less great for everybody else on the roster. Minnesota found the end zone once, and in a game like this, once was plenty.</p>
<h2>The turnover party</h2>
<p>The two teams combined for five turnovers. Minnesota gave the ball away three times and still won, which tells you how the other side of the field was going. A late interception sealed it, and Patriots fans went to bed doing math on a one-point loss.</p>
<h2>Fun facts for your group chat</h2>
<ul>
 <li><b>Total points:</b> 19. Some basketball players score that in a quarter.</li>
 <li><b>Margin:</b> 1 point. One extra point. Literally.</li>
 <li><b>Best player on the Patriots' scoreboard:</b> the kicker. Again.</li>
</ul>
<h2>Play the version with more points</h2>
<p>We made a cartoon version where touchdowns actually happen. In <a href="/games/vikings-patriots/">Vikings vs Patriots: Last 10 Seconds</a> you get the ball, down by 4, with 10 seconds left. Swipe past a cat in a cooler, a falling banner and the principal himself to score the winner. It's still unfair. Just like real life.</p>
<p><a class="btn" href="/games/vikings-patriots/">▶ Play Vikings vs Patriots</a></p>
<p style="font-size:15px;color:var(--soft)">Haley School games are cartoon parodies. We are not affiliated with any team or league.</p>
"""}, {
 "slug": "army-navy-for-nothing",
 "title": "Army vs Navy: the biggest game of the year, for absolutely nothing",
 "desc": "Army and Navy go to war again, but the trophy they always fight for already went to Air Force. A short, slightly mean guide to the most pointless rivalry game of the year.",
 "date": "2026-12-12",
 "img": "/games/army-navy/img/hero.svg",
 "body": """
<p>Every December, Army and Navy line up and play like the world depends on it. This year there is one tiny problem. <b>The trophy is gone.</b></p>
<h2>Wait, where did the trophy go?</h2>
<p>The Commander-in-Chief's Trophy goes to the best of the three service academies: Army, Navy and Air Force. This season Air Force already locked it up. So when Army and Navy kick off, the big prize is already sitting on a shelf somewhere else. They are playing for pride, a goat, a mule and nothing else.</p>
<h2>A rivalry built on stubborn animals</h2>
<p>Navy's mascot is a goat. Army's mascot is a mule. If you wanted two animals famous for never backing down, you could not pick better. That might explain why this game never gets less intense, trophy or no trophy.</p>
<h2>Things to watch (and laugh at)</h2>
<ul>
 <li><b>The slippery ball.</b> Navy put the ball on the ground eleven times this season. Every snap is a little adventure.</li>
 <li><b>Fourth down.</b> Army goes for it on fourth down like punting is illegal, and it usually works.</li>
 <li><b>The winner's prize.</b> Bragging rights for a year. That's it. That's the prize.</li>
</ul>
<h2>Fight for nothing yourself</h2>
<p>We made a 30-second cartoon version. In <a href="/games/army-navy/">Army vs Navy</a> you pick a side and run the ball, but it keeps slipping out of your hands, the other team's goat or mule charges across the field to knock you flat, and when you finally score… well, you'll see what happens to your trophy.</p>
<p><a class="btn" href="/games/army-navy/">▶ Play Army vs Navy</a></p>
<p style="font-size:15px;color:var(--soft)">Haley School games are cartoon parodies. We are not affiliated with any team, school or league.</p>
"""}, { "slug": "road-trip-curse",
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


# ---------- about + legal pages (footer) ----------
EMAIL = "tranhuyhoang1426@gmail.com"
LEGAL = [
("about/index.html", "/about/", "About Haley School", "Haley School makes tiny, silly, free browser games about whatever America is talking about today, starring Haley, the laziest gamer at school.", f"""
<p>Haley School is a small studio that makes <b>quick, silly, free browser games</b> about whatever America is googling today. When a team can't stop losing, a holiday goes sideways or the internet finds a new obsession, we turn it into a game you can play in under a minute, on your phone, with no download.</p>
<h2>Who is Haley?</h2>
<p>Haley is the worst student at Haley School and the best gamer in it. Her antenna hair shows how the game is going, and when she loses it is never her fault. She shares the school with Principal the cat, Mr. Baldwin, Penny and Chad.</p>
<h2>What we promise</h2>
<ul>
 <li><b>Original games only.</b> Every game and character on this site is made by us.</li>
 <li><b>Cartoon parody.</b> Our games joke about trends, but we never use real people's photos, team logos or official names in the games. We are not affiliated with any team, league or brand.</li>
 <li><b>Family friendly.</b> No sign-up, no chat with strangers, no personal data needed to play.</li>
 <li><b>Free.</b> The site is paid for by a few ads and by people sharing our short videos.</li>
</ul>
<h2>Say hi</h2>
<p>Ideas for the next trend game, bugs or feedback: <a href="mailto:{EMAIL}">{EMAIL}</a>, or use our <a href="/contact.html">contact page</a>.</p>
"""),
("contact.html", "/contact.html", "Contact Haley School", "Questions, bug reports or an idea for the next trend game? Contact the Haley School team.", f"""
<p>Found a bug, have an idea for the next trend game, or just want to tell Haley it was her fault? We read every message.</p>
<h2>Email</h2>
<p><a class="btn" href="mailto:{EMAIL}">✉ {EMAIL}</a></p>
<p>We usually reply within 1 to 2 business days.</p>
<h2>Helpful things to include</h2>
<ul><li>The game name or page link.</li><li>Your phone or browser (for example iPhone Safari, Android Chrome).</li><li>What happened, and what you expected to happen.</li></ul>
<p>For copyright notices please see our <a href="/dmca.html">DMCA page</a>.</p>
"""),
("privacy.html", "/privacy.html", "Privacy Policy | Haley School", "How Haley School handles information, cookies, analytics and ads.", f"""
<p><i>Last updated: December 10, 2026</i></p>
<p>Haley School (“we”, “us”) runs haleyschool.net. This policy explains what information is collected when you visit and how it is used.</p>
<h2>1. No account needed</h2>
<p>You can play every game without signing up. We do not ask for your name, email or any other personal details to play.</p>
<h2>2. Information collected automatically</h2>
<p>Like most websites, we collect general, non-identifying information such as browser type, device type, language, approximate country or city, pages visited and time spent on the site. We use this to see which games people enjoy and to fix problems.</p>
<h2>3. Analytics</h2>
<p>We use <b>Google Analytics</b> to understand how visitors use the site. Google Analytics uses cookies and similar technologies. You can learn more at <a href="https://policies.google.com/technologies/partner-sites" rel="nofollow">How Google uses information from sites that use its services</a>, and you can opt out with the <a href="https://tools.google.com/dlpage/gaoptout" rel="nofollow">Google Analytics opt-out add-on</a>.</p>
<h2>4. Advertising</h2>
<p>We may show ads provided by third-party vendors, including <b>Google</b>. These vendors use cookies to serve ads based on your previous visits to this and other websites. Google's use of advertising cookies enables it and its partners to serve ads based on your visits to this site and/or other sites on the Internet. You can opt out of personalized advertising by visiting <a href="https://www.google.com/settings/ads" rel="nofollow">Google Ads Settings</a> or <a href="https://www.aboutads.info/choices/" rel="nofollow">www.aboutads.info</a>.</p>
<h2>5. Game data on your device</h2>
<p>Some games save small settings, such as sound on or off or your best score, in your own browser (local storage). This data stays on your device and is not sent to us.</p>
<h2>6. Children's privacy</h2>
<p>Our games are made to be family friendly. We do not knowingly collect personal information from children under 13. If you believe a child has sent us personal information, contact us and we will delete it.</p>
<h2>7. Changes</h2>
<p>We may update this policy. The date at the top shows the latest version.</p>
<h2>8. Contact</h2>
<p><a href="mailto:{EMAIL}">{EMAIL}</a></p>
"""),
("terms.html", "/terms.html", "Terms of Use | Haley School", "The rules for using haleyschool.net and its games.", f"""
<p><i>Last updated: December 10, 2026</i></p>
<p>By using haleyschool.net you agree to these terms. If you do not agree, please do not use the site.</p>
<h2>1. Free to play</h2>
<p>You may play our games for free, for personal and non-commercial use.</p>
<h2>2. Our content</h2>
<p>All games, characters (including Haley, Principal the cat, Mr. Baldwin, Penny and Chad), artwork and text on this site are original works of Haley School. Please do not copy or re-host them without permission. Sharing links and making your own reaction videos of our games is welcome.</p>
<h2>3. Parody and trends</h2>
<p>Our games are cartoon parodies inspired by news and trends. Mentions of real teams, events or public topics are for commentary and fun only. We are not affiliated with, sponsored by or endorsed by any team, league, company or person mentioned.</p>
<h2>4. No warranty</h2>
<p>The site and games are provided “as is”. We do our best to keep them working but cannot promise they will always be available or free of bugs.</p>
<h2>5. Limitation of liability</h2>
<p>To the extent allowed by law, Haley School is not liable for any damages arising from the use of, or inability to use, this website.</p>
<h2>6. Governing law</h2>
<p>These terms are governed by the laws of Vietnam.</p>
<h2>7. Contact</h2>
<p><a href="mailto:{EMAIL}">{EMAIL}</a></p>
"""),
("cookie.html", "/cookie.html", "Cookie Policy | Haley School", "How haleyschool.net uses cookies and local storage.", """
<p><i>Last updated: December 10, 2026</i></p>
<h2>What are cookies?</h2>
<p>Cookies are small files a website saves in your browser. Local storage is a similar way for a page to remember small settings on your device.</p>
<h2>How we use them</h2>
<ul>
 <li><b>Game settings:</b> games may remember things like sound on or off or your best score, in your own browser.</li>
 <li><b>Analytics:</b> Google Analytics cookies help us count visits and see which games people like.</li>
 <li><b>Advertising:</b> if ads are shown, Google and other ad partners may use cookies to show and measure ads. See our <a href="/privacy.html">Privacy Policy</a> for how to opt out.</li>
</ul>
<h2>Managing cookies</h2>
<p>You can block or delete cookies in your browser settings. The games will still work, but some settings may not be remembered.</p>
"""),
("dmca.html", "/dmca.html", "DMCA & Copyright | Haley School", "How to report a copyright concern to Haley School.", f"""
<p>Haley School only publishes original games and artwork. We respect the rights of others and respond to notices under the Digital Millennium Copyright Act (DMCA).</p>
<h2>Report a concern</h2>
<p>If you believe something on this site infringes your copyright, email us with:</p>
<ul>
 <li>A description of your copyrighted work.</li>
 <li>The page link (URL) where the material appears.</li>
 <li>Your name, address, phone number and email.</li>
 <li>A statement that you believe in good faith the use is not authorized by the owner, and that the information in your notice is accurate.</li>
 <li>Your physical or electronic signature.</li>
</ul>
<p><a class="btn" href="mailto:{EMAIL}">✉ {EMAIL}</a></p>
<p>We review valid notices within 72 hours.</p>
"""),
]
for path, url, title, desc, body in LEGAL:
    h1 = title.split(" | ")[0]
    write(path, head(title, desc, url) + f"""
<section class="paper band"><article class="wrap prose">
<p class="crumb"><a href="/">Home</a> › {E(h1)}</p>
<h1 style="font-size:clamp(34px,5vw,52px)">{E(h1)}</h1>
{body}
</article></section>
""" + FOOT)

# ---------- sitemap + robots ----------
today = datetime.date.today().isoformat()
urls = ["/", "/articles/", "/about/"] + [g["url"] for g in games] + [f"/articles/{a['slug']}/" for a in ARTICLES] + ["/privacy.html", "/terms.html", "/contact.html"]
write("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      "".join(f"  <url><loc>{SITE}{u}</loc><lastmod>{today}</lastmod></url>\n" for u in urls) + "</urlset>\n")
write("robots.txt", f"User-agent: *\nAllow: /\n\nSitemap: {SITE}/sitemap.xml\n")
