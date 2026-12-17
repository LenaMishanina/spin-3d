"""Local read-only UI for the five lanes of new2_traffic3_45_30_5.pml."""
from pathlib import Path
import atexit, json, os, re, secrets, shutil, subprocess, sys
import socket
import tempfile, time, threading, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HOME = Path(__file__).resolve().parent
MODEL = HOME.parent/'new2_traffic3_45_30_5.pml'
ROOT = HOME/'web'
SPIN = Path(os.environ.get('LOCALAPPDATA', ''))/'Programs/Spin/spin.exe'
if not SPIN.is_file():
    SPIN = shutil.which('spin') or 'spin'
STEP = re.compile(r'^\s*(\d+):\s+proc\s+(\d+)\s+\((\w+):\d+\).*?\.pml:(\d+) \(state \d+\)\s+\[(.*)\]$')
CREATE = re.compile(r'creates proc\s+(\d+) \((Traffic|Controller|Zone45Controller)\)')
RUN = re.compile(r'\[\(run (?:Traffic|Controller|Zone45Controller)\((\d)')
VALUE = re.compile(r'^\s+(LIGHT|SENSE|TURN45|ZONE45_LOCK|WD_RESERVED|passage_parity)(?:\[(\d)\])? = (GREEN|RED|[01])\s*$')
sessions = {}
guard = threading.Lock()

class Trace:
    def __init__(self, seed):
        self.last = time.monotonic()
        self.lock = threading.Lock()
        self.tmp = tempfile.TemporaryDirectory(prefix='spin_3d_')
        shutil.copyfile(MODEL, Path(self.tmp.name)/MODEL.name)
        self.err = tempfile.TemporaryFile()
        self.proc = subprocess.Popen([str(SPIN), '-p', '-g', '-n'+str(seed), MODEL.name],
            cwd=self.tmp.name, stdout=subprocess.PIPE, stderr=self.err, stdin=subprocess.DEVNULL,
            creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
        self.frames = self.read()
    def close(self):
        with self.lock:
            if self.proc.poll() is None:
                self.proc.kill()
            self.proc.wait()
            self.proc.stdout.close()
            self.err.close()
            self.tmp.cleanup()
    def read(self):
        # Associate pids with their actual run(...) arguments. Read the globals
        # printed *after* each transition, up to the next numbered statement.
        lanes, frame, pending = {}, None, None
        light, sense = [0]*5, [0]*5
        owner, turn, parity, reserved = -1, 0, 0, 0
        recent = []
        for raw in self.proc.stdout:
            s = raw.decode('ascii','replace').rstrip()
            recent = recent[-5:] + [s]
            m = CREATE.search(s)
            if m:
                pending = int(m[1])
            m = RUN.search(s)
            if m and pending is not None:
                lanes[pending] = int(m[1])
                pending = None
                if len(lanes)==10:
                    if sorted(lanes.values()) != sorted(list(range(5))*2):
                        raise ValueError('Неожиданные номера траекторий.')
                    frame = dict(step=int(s.split(':')[0]),lane=-1,line=0,proc='init',cmd='init')
                continue
            m = STEP.match(s)
            if m:
                if frame is None:
                    raise ValueError('Нужны пять пар Traffic и Controller. Проверьте модель.')
                yield dict(**frame,light=light.copy(),sense=sense.copy(),owner=owner,turn=turn,parity=parity,reserved=reserved)
                frame = dict(step=int(m[1]),lane=lanes[int(m[2])],line=int(m[4]),proc=m[3],cmd=m[5])
                continue
            v = VALUE.match(s)
            if not v or not frame:
                continue
            key, i, val = v.groups()
            if key=='LIGHT': light[int(i)] = int(val=='GREEN')
            elif key=='SENSE': sense[int(i)] = int(val)
            elif key=='ZONE45_LOCK': owner = frame['lane'] if val=='1' else -1
            elif key=='WD_RESERVED': reserved = int(val)
            elif key=='TURN45': turn = int(val)
            else: parity = int(val)
        self.err.seek(0)
        error=self.err.read(500).decode('ascii','replace')
        raise RuntimeError('SPIN остановился. Проверьте модель и gcc. '+' '.join(recent)[-350:]+error[-200:])
    def batch(self):
        with self.lock:
            self.last = time.monotonic()
            return [next(self.frames) for _ in range(24)]

def remove(sid):
    with guard: t = sessions.pop(sid, None)
    if t: t.close()

@atexit.register
def cleanup():
    for k in list(sessions): remove(k)

class Server(ThreadingHTTPServer):
    # Windows otherwise allows two servers to share an active address.
    allow_reuse_address = False

    def server_bind(self):
        if hasattr(socket, 'SO_EXCLUSIVEADDRUSE'):
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()

    def service_actions(self):
        with guard:
            expired=[k for k,t in sessions.items() if time.monotonic()-t.last>100]
        for k in expired: remove(k)

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*a): pass
    def reply(self, body, mime='application/json', status=200):
        if not isinstance(body,bytes): body=json.dumps(body).encode()
        self.send_response(status)
        self.send_header('Content-Type',mime+'; charset=utf-8')
        self.send_header('Content-Length',str(len(body)))
        self.send_header('Cache-Control','no-store' if mime=='application/json' else 'no-cache')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'")
        self.end_headers()
        try: self.wfile.write(body)
        except OSError: pass
    def do_GET(self):
        name=self.path.split('?')[0][1:] or 'index.html'
        if name not in ('index.html','ui.css','app.js','scene.js','three.module.min.js','LICENSE'):
            return self.send_error(404)
        body=(ROOT/name).read_bytes()
        if name=='index.html':
            body=body.replace(b' data-wasm',b'',1)
        self.reply(body,{'html':'text/html','css':'text/css','js':'text/javascript'}.get(name.split('.')[-1],'text/plain'))
    def do_POST(self):
        if self.headers.get('Origin')!=url or self.headers.get('Host')!=url[7:]:
            return self.send_error(403)
        sid=''
        try:
            n=int(self.headers.get('Content-Length','0'))
            if not 0<n<512: return self.send_error(400)
            req=json.loads(self.rfile.read(n))
            sid=str(req.get('id',''))
            if self.path=='/stop':
                remove(sid)
                return self.reply({})
            if self.path=='/start':
                seed=int(req['seed'])
                if not 1<=seed<=2147483646: raise ValueError('Недопустимый номер запуска')
                remove(sid)
                sid=secrets.token_hex(16)
                with guard:
                    if len(sessions)>=6: raise ValueError('Закройте лишние вкладки симуляции.')
                    sessions[sid]=Trace(seed)
            with guard: t=sessions.get(sid)
            if not t: raise ValueError('Сеанс завершён. Запустите симуляцию заново.')
            t.last=time.monotonic()
            if self.path=='/ping': return self.reply({})
            if self.path not in ('/start','/read'):return self.send_error(404)
            self.reply(dict(model=MODEL.name,id=sid,pid=t.proc.pid,frames=t.batch()))
        except Exception as e:
            remove(sid)
            self.reply({'error':str(e)},status=400)

if __name__=='__main__':
    if not MODEL.exists():sys.exit('Не найден '+str(MODEL))
    if not shutil.which(str(SPIN)) or not shutil.which('gcc'):
        sys.exit('Требуются SPIN 6 и GCC в PATH. Проверьте установку.')
    try: httpd=Server(('127.0.0.1',8765),Handler)
    except OSError: httpd=Server(('127.0.0.1',0),Handler)
    url='http://127.0.0.1:'+str(httpd.server_port)
    print('SPIN 3D  |  '+url+'   (Ctrl+C для завершения)',flush=True)
    if '--no-browser' not in sys.argv: webbrowser.open(url)
    try: httpd.serve_forever()
    except KeyboardInterrupt: pass
    finally:
        httpd.server_close()
        cleanup()
