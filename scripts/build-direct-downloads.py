#!/usr/bin/env python3
"""Build the public site plus byte-for-byte copies of official release assets."""
import hashlib,json,os,re,shutil,sys,urllib.request,subprocess,tarfile,zipfile
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime,timezone
from pathlib import Path
from html import escape

REPO='kafeevbogdan347-ui/asosh-timer'
SITE='https://kafeevbogdan347-ui.github.io/asosh-timer-site/'
ASSETS={'apk':('apk-latest','asosh-timer.apk'),'win':('desktop-latest','asosh-timer-win-x64.exe'),'mac':('desktop-latest','asosh-timer-mac-arm64.dmg'),'macIntel':('desktop-latest','asosh-timer-mac-x64.dmg'),'linux':('desktop-latest','asosh-timer-linux-x86_64.AppImage'),'linuxDeb':('desktop-latest','asosh-timer-linux-amd64.deb')}
ROOT=Path(__file__).resolve().parents[1]

def get_release(tag):
    headers={'Accept':'application/vnd.github+json','User-Agent':'asosh-site-downloads'}
    if os.getenv('GITHUB_TOKEN'):headers['Authorization']='Bearer '+os.environ['GITHUB_TOKEN']
    req=urllib.request.Request(f'https://api.github.com/repos/{REPO}/releases/tags/{tag}',headers=headers)
    with urllib.request.urlopen(req,timeout=60) as r: data=json.load(r)
    if data['tag_name'] != tag or data['draft']:
        raise ValueError(f'Unexpected release {tag}')
    return {a['name']:a for a in data['assets']}

def parse_embedded_version(data):
    if len(data)>4096: return None
    try: version=json.loads(data).get('version')
    except (ValueError,TypeError,AttributeError): return None
    return version if isinstance(version,str) and re.fullmatch(r'v?\d+\.\d+(?:\.\d+)?',version) else None


def read_embedded_version(path):
    # Inspect the bytes only; never execute or install a release package.
    try:
        if path.suffix=='.apk':
            with zipfile.ZipFile(path) as archive:
                info=archive.getinfo('assets/public/version.json')
                if info.file_size<=4096: return parse_embedded_version(archive.read(info))
        if path.suffix=='.deb':
            with subprocess.Popen(['dpkg-deb','--fsys-tarfile',str(path)],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL) as process:
                result=None
                try:
                    with tarfile.open(fileobj=process.stdout,mode='r|*') as archive:
                        for entry in archive:
                            if entry.isfile() and entry.name.endswith('/resources/app-dist/version.json') and entry.size<=4096:
                                result=parse_embedded_version(archive.extractfile(entry).read(4097))
                                break
                finally:
                    if process.poll() is None: process.terminate()
                return result
    except (KeyError,ValueError,OSError,zipfile.BadZipFile,tarfile.TarError):
        return None
    return None


def fetch_asset(pair,release,out):
    tag,name=pair
    a=release[tag][name]
    url=f'https://github.com/{REPO}/releases/download/{tag}/{name}'
    dig=a.get('digest','') or ''
    if a['browser_download_url']!=url or not re.fullmatch(r'sha256:[a-f0-9]{64}',dig) or a['size']<=0:raise ValueError(f'Untrusted metadata for {name}')
    target=out/'downloads'/name
    h=hashlib.sha256(); size=0
    with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'asosh-site-downloads'}),timeout=120) as r,target.open('wb') as f:
        while chunk:=r.read(1024*1024):
            size+=len(chunk)
            if size > a['size']:raise ValueError(f'Oversized {name}')
            h.update(chunk);f.write(chunk)
    if size!=a['size'] or h.hexdigest()!=dig.split(':',1)[1]:raise ValueError(f'Integrity check failed: {name}')
    print(f'Verified {name}: {size} bytes')
    metadata={'size':size,'at':a['updated_at'],'sha256':h.hexdigest()}
    version=read_embedded_version(target)
    if version: metadata['version']=version
    return name,metadata

def build(out):
    if out.exists():raise ValueError('Output directory must not exist')
    for key in ['index.html','style.css','main.js','icon.svg','privacy.html','presentation.html','promo.html','sitemap.xml','googledcac13267a747403.html','img','fonts','updates','promo']:
        src=ROOT/key;dest=out/key
        if src.is_dir():shutil.copytree(src,dest)
        else:dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(src,dest)
    (out/'downloads').mkdir()
    releases={tag:get_release(tag) for tag in {p[0] for p in ASSETS.values()}}
    total=sum(releases[tag][name]['size'] for tag,name in ASSETS.values())
    # Keep well under the 1 GB Pages site limit; do not partly publish.
    if total+sum(p.stat().st_size for p in out.rglob('*') if p.is_file())>900_000_000:raise ValueError('Pages size budget exceeded')
    with ThreadPoolExecutor(max_workers=3) as pool:
        results=dict(pool.map(lambda p:fetch_asset(p,releases,out),ASSETS.values()))
    old=json.loads((ROOT/'release.json').read_text())
    # The global version is a web version; installers get independently verified version fields.
    same=all(old.get('assets',{}).get(n,{}).get('size')==a['size'] and old.get('assets',{}).get(n,{}).get('at')==a['at'] for n,a in results.items())
    (out/'release.json').write_text(json.dumps({'version':old.get('version','') if same else '', 'updatedAt':datetime.now(timezone.utc).isoformat(),'assets':results},ensure_ascii=False,indent=2)+'\n')
    html=(out/'index.html').read_text()
    urls={key:'downloads/'+name for key,(_,name) in ASSETS.items()}
    # Replace the known release URLs only. Structured data keeps an absolute URL.
    for key,(tag,name) in ASSETS.items():
        remote=f'https://github.com/{REPO}/releases/download/{tag}/{name}'
        if remote not in html:raise ValueError(f'Missing original link {name}')
        html=html.replace("'"+remote+"'","'"+urls[key]+"'").replace(remote,SITE+urls[key])
    urls['app']='https://kafeevbogdan347-ui.github.io/asosh-timer/'
    def anchor(m):
        tag=m.group(0);key=re.search(r'\bdata-link="([^"]+)"',tag)
        if not key or key.group(1) not in urls:return tag
        k=key.group(1);href=escape(urls[k],quote=True)
        tag,n=re.subn(r'\bhref="[^"]*"',f'href="{href}"',tag,count=1)
        if n!=1:raise ValueError('Missing href for '+k)
        if k!='app' and not re.search(r'\bdownload(?:[\s=>]|$)',tag):tag=tag[:-1]+' download="'+ASSETS[k][1]+'">'
        return tag
    html=re.sub(r'<a\b[^>]*>',anchor,html)
    html=html.replace("if(id==='apk')a.download='';","if(id!=='app')a.download='';")
    (out/'index.html').write_text(html)
    js=(out/'main.js').read_text().replace("if (el.dataset.link === 'apk') el.setAttribute('download', '');","if (el.dataset.link !== 'app') el.setAttribute('download', '');")
    (out/'main.js').write_text(js)
    (out/'downloads'/'SHA256SUMS.txt').write_text(''.join(f'{results[n]["sha256"]}  {n}\n' for _,n in ASSETS.values()))
    print('Build complete,',sum(p.stat().st_size for p in out.rglob('*') if p.is_file()),'bytes')

if __name__=='__main__':build(Path(sys.argv[1]).resolve())
