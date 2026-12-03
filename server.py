import json, sqlite3, threading, webbrowser, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import urlopen
from urllib.parse import urlparse
from xml.etree import ElementTree
from model import titles, train, features

ROOT = Path(__file__).parent
DB = Path.home() / "cinematch-browser.sqlite"
cache = []
expiry = 0

def news():
    global cache, expiry
    if time.time() >= expiry:
        try:
            with urlopen("https://variety.com/v/film/news/feed/", timeout=5) as feed:
                items = ElementTree.fromstring(feed.read(2000000)).findall("./channel/item")
            cache = [dict(title=i.findtext("title"), link=i.findtext("link"), date=i.findtext("pubDate","")[:16])
                     for i in items if urlparse(i.findtext("link","")).scheme=="https"][:4]
            expiry = time.time()+900
        except Exception:
            expiry = time.time()+60
    return cache

def library(db):
    return {i:dict(state=s,stars=r) for i,s,r in db.execute("select * from library")}

def suggest(data, prefs):
    weights = train({i:r["stars"] for i,r in data.items() if r["stars"]})
    def score(i):
        movie = titles[i]
        tags = features(movie)
        return (sum(weights.get(t,0) for t in tags) +
                2*int(prefs.get("mood") in movie["moods"]) +
                2*int(prefs.get("genre") in movie["genres"]) + movie["rating"]/20)
    eligible = [i for i,m in enumerate(titles) if data.get(i,{}).get("state")!="watched"
                and all(not prefs.get(k) or prefs[k]==m[k] for k in ("language","type"))]
    return sorted(eligible,key=score,reverse=True)

class App(BaseHTTPRequestHandler):
    def send(self, value, mime="application/json"):
        body = json.dumps(value).encode() if mime=="application/json" else value
        self.send_response(200)
        self.send_header("Content-Type",mime+"; charset=utf-8")
        self.send_header("Content-Length",str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path=="/news":
            return self.send(news())
        if self.path=="/catalog":
            return self.send(titles)
        files={"/":("index.html","text/html"),"/app.js":("app.js","text/javascript"),"/style.css":("style.css","text/css")}
        if self.path not in files:
            return self.send_error(404)
        name,mime=files[self.path]
        self.send((ROOT/"web"/name).read_bytes(),mime)

    def do_POST(self):
        if self.path!="/dashboard" or self.headers.get_content_type()!="application/json":
            return self.send_error(400)
        try:
            req=json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            with sqlite3.connect(DB) as db:
                if "id" in req:
                    i,s,r=req["id"],req["state"],req["stars"]
                    if type(i)!=int or not 0<=i<len(titles) or s not in ("watched","saved","") or type(r)!=int or not 0<=r<=5:
                        raise ValueError
                    if s:
                        db.execute("insert or replace into library values(?,?,?)",(i,s,r if s=="watched" else 0))
                    else:
                        db.execute("delete from library where id=?",(i,))
                data=library(db)
            self.send(dict(library=data,order=suggest(data,req.get("prefs",{}))))
        except (KeyError,ValueError,TypeError,AttributeError):
            self.send_error(400)

if __name__=="__main__":
    with sqlite3.connect(DB) as db:
        db.execute("create table if not exists library(id integer primary key,state text,stars integer)")
    server=ThreadingHTTPServer(("127.0.0.1",0),App)
    url="http://127.0.0.1:"+str(server.server_port)
    print(url,flush=True)
    threading.Timer(.5,webbrowser.open,args=(url,)).start()
    server.serve_forever()
