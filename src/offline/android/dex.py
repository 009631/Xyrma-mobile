"""Writes classes.dex for the Android app (no Android SDK needed): a small assembler and two classes.

In Java they would read:

  class MainActivity extends Activity {
    WebView web;
    onCreate: screen on, full screen; WebView with JavaScript and storage; web.setWebChromeClient(new Files(this));
              load file:///android_asset/index.html
    onWindowFocusChanged: hide the system bars     onPause / onResume: tell the page     onBackPressed: map or exit
    boolean allowed()  { SDK >= 30 ? Environment.isExternalStorageManager() : checkSelfPermission(WRITE) == 0 }
    void ask()         { SDK >= 30 ? open the "all files access" screen of this app : requestPermissions(WRITE) }
    File file(n)       { new File(new File(Environment.getExternalStoragePublicDirectory("Documents"), "Xyrma Saves"), n + ".json") }
    String read(n)     { the text of file(n), "" if there is none }
    String write(n, t) { write file(n) + ".tmp", rename over file(n); "ok" }
  }
  class Files extends WebChromeClient {          // the page talks to the app with prompt("xy:...")
    MainActivity app;
    onJsPrompt(view, url, message, value, result) {
      if (!message.startsWith("xy:")) return false;
      String reply = "";
      try { xy:status -> "1"/"0"; xy:ask; xy:read:NAME; xy:write:NAME with value } catch (Throwable t) { reply = "!"; }
      result.confirm(reply); return true; } }
"""
import hashlib, struct, zlib

ME = 'Lcom/xyrma/mobile/MainActivity;'
BR = 'Lcom/xyrma/mobile/Files;'
ACT = 'Landroid/app/Activity;'
WV = 'Landroid/webkit/WebView;'
WS = 'Landroid/webkit/WebSettings;'
WIN = 'Landroid/view/Window;'
VIEW = 'Landroid/view/View;'
BUNDLE = 'Landroid/os/Bundle;'
CTX = 'Landroid/content/Context;'
CLIENT = 'Landroid/webkit/WebViewClient;'
CHROME = 'Landroid/webkit/WebChromeClient;'
RESULT = 'Landroid/webkit/JsPromptResult;'
CB = 'Landroid/webkit/ValueCallback;'
STR = 'Ljava/lang/String;'
OBJ = 'Ljava/lang/Object;'
FILE = 'Ljava/io/File;'
SCAN = 'Ljava/util/Scanner;'
PW = 'Ljava/io/PrintWriter;'
ENVI = 'Landroid/os/Environment;'
VER = 'Landroid/os/Build$VERSION;'
INTENT = 'Landroid/content/Intent;'
URI = 'Landroid/net/Uri;'
PERM = 'android.permission.WRITE_EXTERNAL_STORAGE'


def M(cls, name, ret='V', *params):
    return ('m', cls, name, (ret, tuple(params)))


def F(cls, name, type_):
    return ('f', cls, name, type_)


WEB = F(ME, 'web', WV)
APP = F(BR, 'app', ME)
SDK = F(VER, 'SDK_INT', 'I')


# ---- instructions: lists of items; an item is a 16-bit unit, a symbolic reference, a label or a jump ----
def label(n): return [('label', n)]
def invoke(op, method, *regs):
    r = list(regs) + [0] * (5 - len(regs))
    return [op | ((len(regs) << 4 | r[4]) << 8), method, r[3] << 12 | r[2] << 8 | r[1] << 4 | r[0]]
def virtual(m, *r): return invoke(0x6e, m, *r)
def superc(m, *r): return invoke(0x6f, m, *r)
def direct(m, *r): return invoke(0x70, m, *r)
def static(m, *r): return invoke(0x71, m, *r)
def move_object(a): return [0x0c | a << 8]
def move_int(a): return [0x0a | a << 8]
def const4(a, v): return [0x12 | (((v & 15) << 4 | a) << 8)]
def const16(a, v): return [0x13 | a << 8, v & 0xffff]
def high16(a, v): return [0x15 | a << 8, v & 0xffff]
def const_string(a, s): return [0x1a | a << 8, ('s', s)]
def new_instance(a, t): return [0x22 | a << 8, ('t', t)]
def new_array(a, size, t): return [0x23 | ((size << 4 | a) << 8), ('t', t)]
def aput_object(v, arr, idx): return [0x4d | v << 8, idx << 8 | arr]
def iget_object(a, obj, f): return [0x54 | ((obj << 4 | a) << 8), f]
def iput_object(a, obj, f): return [0x5b | ((obj << 4 | a) << 8), f]
def sget(a, f): return [0x60 | a << 8, f]
def if_eqz(a, to): return [('if', 0x38 | a << 8, to)]
def if_nez(a, to): return [('if', 0x39 | a << 8, to)]
def if_lt(a, b, to): return [('if', 0x34 | ((b << 4 | a) << 8), to)]
def goto(to): return [('goto', to)]
def ret(a): return [0x0f | a << 8]
def ret_object(a): return [0x11 | a << 8]
RETURN = [0x000e]


def evaluate(web_reg, script_reg, null_reg, js):
    return (const_string(script_reg, js) + const4(null_reg, 0)
            + virtual(M(WV, 'evaluateJavascript', 'V', STR, CB), web_reg, script_reg, null_reg))


def method(cls, name, ret_, params, flags, regs, outs, code, catch=None):
    return dict(ref=M(cls, name, ret_, *params), flags=flags, regs=regs, outs=outs, code=code, catch=catch,
                ins=1 + len(params))


def activity_methods():
    out = [method(ME, '<init>', 'V', [], 0x10001, 1, 1, direct(M(ACT, '<init>'), 0) + RETURN)]

    p0, p1 = 3, 4
    c = superc(M(ACT, 'onCreate', 'V', BUNDLE), p0, p1)
    c += virtual(M(ACT, 'getWindow', WIN), p0) + move_object(0)
    c += const16(1, 0x480) + virtual(M(WIN, 'addFlags', 'V', 'I'), 0, 1)        # KEEP_SCREEN_ON | FULLSCREEN
    c += new_instance(0, WV) + direct(M(WV, '<init>', 'V', CTX), 0, p0) + iput_object(0, p0, WEB)
    c += virtual(M(WV, 'getSettings', WS), 0) + move_object(1)
    c += const4(2, 1)
    for n in ('setJavaScriptEnabled', 'setDomStorageEnabled', 'setAllowFileAccess'):
        c += virtual(M(WS, n, 'V', 'Z'), 1, 2)
    c += const4(2, 0) + virtual(M(WS, 'setMediaPlaybackRequiresUserGesture', 'V', 'Z'), 1, 2)
    c += const16(2, 100) + virtual(M(WS, 'setTextZoom', 'V', 'I'), 1, 2)        # the phone's font size must not break the HUD
    c += high16(2, 0xff00) + virtual(M(VIEW, 'setBackgroundColor', 'V', 'I'), 0, 2)
    c += new_instance(1, CLIENT) + direct(M(CLIENT, '<init>'), 1) + virtual(M(WV, 'setWebViewClient', 'V', CLIENT), 0, 1)
    c += new_instance(1, BR) + direct(M(BR, '<init>', 'V', ME), 1, p0) + virtual(M(WV, 'setWebChromeClient', 'V', CHROME), 0, 1)
    c += virtual(M(ACT, 'setContentView', 'V', VIEW), p0, 0)
    c += const_string(1, 'file:///android_asset/index.html') + virtual(M(WV, 'loadUrl', 'V', STR), 0, 1)
    out.append(method(ME, 'onCreate', 'V', [BUNDLE], 0x4, 5, 3, c + RETURN))

    p0, p1 = 2, 3
    c = superc(M(ACT, 'onWindowFocusChanged', 'V', 'Z'), p0, p1) + if_eqz(p1, 'end')
    c += virtual(M(ACT, 'getWindow', WIN), p0) + move_object(0)
    c += virtual(M(WIN, 'getDecorView', VIEW), 0) + move_object(0)
    c += const16(1, 0x1706) + virtual(M(VIEW, 'setSystemUiVisibility', 'V', 'I'), 0, 1)   # immersive, sticky
    out.append(method(ME, 'onWindowFocusChanged', 'V', ['Z'], 0x1, 4, 2, c + label('end') + RETURN))

    p0 = 3
    c = superc(M(ACT, 'onPause'), p0) + iget_object(0, p0, WEB) + if_eqz(0, 'end')
    c += evaluate(0, 1, 2, 'window.xyrmaPause&&xyrmaPause(true)') + virtual(M(WV, 'onPause'), 0)
    out.append(method(ME, 'onPause', 'V', [], 0x4, 4, 3, c + label('end') + RETURN))
    c = superc(M(ACT, 'onResume'), p0) + iget_object(0, p0, WEB) + if_eqz(0, 'end') + virtual(M(WV, 'onResume'), 0)
    c += evaluate(0, 1, 2, 'window.xyrmaPause&&xyrmaPause(false)')
    out.append(method(ME, 'onResume', 'V', [], 0x4, 4, 3, c + label('end') + RETURN))

    c = iget_object(0, p0, WEB) + virtual(M(WV, 'getTitle', STR), 0) + move_object(1)
    c += const_string(2, 'menu') + virtual(M(STR, 'equals', 'Z', OBJ), 2, 1) + move_int(1)
    c += if_eqz(1, 'game') + superc(M(ACT, 'onBackPressed'), p0) + RETURN
    c += label('game') + evaluate(0, 1, 2, 'window.xyrmaBack&&xyrmaBack()') + RETURN
    out.append(method(ME, 'onBackPressed', 'V', [], 0x1, 4, 3, c))

    # ---- storage ----
    p0 = 3
    c = sget(0, SDK) + const16(1, 30) + if_lt(0, 1, 'old')
    c += static(M(ENVI, 'isExternalStorageManager', 'Z')) + move_int(0) + ret(0)
    c += label('old') + const_string(0, PERM) + virtual(M(CTX, 'checkSelfPermission', 'I', STR), p0, 0) + move_int(0)
    c += if_nez(0, 'no') + const4(0, 1) + ret(0) + label('no') + const4(0, 0) + ret(0)
    out.append(method(ME, 'allowed', 'Z', [], 0x1, 4, 2, c))

    p0 = 4
    c = sget(0, SDK) + const16(1, 30) + if_lt(0, 1, 'old')
    c += const_string(0, 'package:com.xyrma.mobile') + static(M(URI, 'parse', URI, STR), 0) + move_object(0)
    c += new_instance(1, INTENT) + const_string(2, 'android.settings.MANAGE_APP_ALL_FILES_ACCESS_PERMISSION')
    c += direct(M(INTENT, '<init>', 'V', STR, URI), 1, 2, 0) + virtual(M(ACT, 'startActivity', 'V', INTENT), p0, 1) + RETURN
    c += label('old') + const4(0, 1) + new_array(1, 0, '[' + STR) + const4(2, 0) + const_string(3, PERM) + aput_object(3, 1, 2)
    c += virtual(M(ACT, 'requestPermissions', 'V', '[' + STR, 'I'), p0, 1, 0) + RETURN
    out.append(method(ME, 'ask', 'V', [], 0x1, 5, 3, c))

    p0, p1 = 3, 4
    c = const_string(0, 'Documents') + static(M(ENVI, 'getExternalStoragePublicDirectory', FILE, STR), 0) + move_object(0)
    c += new_instance(1, FILE) + const_string(2, 'Xyrma Saves') + direct(M(FILE, '<init>', 'V', FILE, STR), 1, 0, 2)
    c += const_string(2, '.json') + virtual(M(STR, 'concat', STR, STR), p1, 2) + move_object(2)
    c += new_instance(0, FILE) + direct(M(FILE, '<init>', 'V', FILE, STR), 0, 1, 2) + ret_object(0)
    out.append(method(ME, 'file', FILE, [STR], 0x1, 5, 3, c))

    p0, p1 = 3, 4
    c = virtual(M(ME, 'file', FILE, STR), p0, p1) + move_object(0)
    c += virtual(M(FILE, 'isFile', 'Z'), 0) + move_int(1) + if_nez(1, 'there') + const_string(0, '') + ret_object(0)
    c += label('there') + new_instance(1, SCAN) + const_string(2, 'UTF-8') + direct(M(SCAN, '<init>', 'V', FILE, STR), 1, 0, 2)
    c += const_string(2, '\\A') + virtual(M(SCAN, 'useDelimiter', SCAN, STR), 1, 2)
    c += const_string(0, '') + virtual(M(SCAN, 'hasNext', 'Z'), 1) + move_int(2) + if_eqz(2, 'done')
    c += virtual(M(SCAN, 'next', STR), 1) + move_object(0)
    c += label('done') + virtual(M(SCAN, 'close'), 1) + ret_object(0)
    out.append(method(ME, 'read', STR, [STR], 0x1, 5, 3, c))

    p0, p1, p2 = 4, 5, 6
    c = virtual(M(ME, 'file', FILE, STR), p0, p1) + move_object(0)
    c += virtual(M(FILE, 'getParentFile', FILE), 0) + move_object(1) + virtual(M(FILE, 'mkdirs', 'Z'), 1)
    c += virtual(M(FILE, 'getPath', STR), 0) + move_object(1) + const_string(2, '.tmp')
    c += virtual(M(STR, 'concat', STR, STR), 1, 2) + move_object(1)
    c += new_instance(2, FILE) + direct(M(FILE, '<init>', 'V', STR), 2, 1)
    c += new_instance(1, PW) + const_string(3, 'UTF-8') + direct(M(PW, '<init>', 'V', FILE, STR), 1, 2, 3)
    c += virtual(M(PW, 'write', 'V', STR), 1, p2) + virtual(M(PW, 'close'), 1)
    c += virtual(M(PW, 'checkError', 'Z'), 1) + move_int(3) + if_nez(3, 'bad')
    c += virtual(M(FILE, 'renameTo', 'Z', FILE), 2, 0) + move_int(3) + if_eqz(3, 'bad')
    c += const_string(0, 'ok') + ret_object(0) + label('bad') + const_string(0, '!') + ret_object(0)
    out.append(method(ME, 'write', STR, [STR, STR], 0x1, 7, 3, c))
    return out


def bridge_methods():
    c = direct(M(CHROME, '<init>'), 0) + iput_object(1, 0, APP) + RETURN
    out = [method(BR, '<init>', 'V', [ME], 0x10001, 2, 1, c)]
    # locals v0 reply, v1 v2 scratch; this v3, view v4, url v5, message v6, value v7, result v8
    this, msg, value, result = 3, 6, 7, 8
    c = const_string(1, 'xy:') + virtual(M(STR, 'startsWith', 'Z', STR), msg, 1) + move_int(1)
    c += if_nez(1, 'ours') + const4(0, 0) + ret(0)
    c += label('ours') + const_string(0, '') + label('try') + iget_object(2, this, APP)
    c += const_string(1, 'xy:status') + virtual(M(STR, 'equals', 'Z', OBJ), msg, 1) + move_int(1) + if_eqz(1, 'notstatus')
    c += virtual(M(ME, 'allowed', 'Z'), 2) + move_int(1) + const_string(0, '0') + if_eqz(1, 'send')
    c += const_string(0, '1') + goto('send')
    c += label('notstatus') + const_string(1, 'xy:ask') + virtual(M(STR, 'equals', 'Z', OBJ), msg, 1) + move_int(1)
    c += if_eqz(1, 'notask') + virtual(M(ME, 'ask'), 2) + goto('send')
    c += label('notask') + const_string(1, 'xy:read:') + virtual(M(STR, 'startsWith', 'Z', STR), msg, 1) + move_int(1)
    c += if_eqz(1, 'notread') + const16(1, 8) + virtual(M(STR, 'substring', STR, 'I'), msg, 1) + move_object(1)
    c += virtual(M(ME, 'read', STR, STR), 2, 1) + move_object(0) + goto('send')
    c += label('notread') + const_string(1, 'xy:write:') + virtual(M(STR, 'startsWith', 'Z', STR), msg, 1) + move_int(1)
    c += if_eqz(1, 'send') + const16(1, 9) + virtual(M(STR, 'substring', STR, 'I'), msg, 1) + move_object(1)
    c += virtual(M(ME, 'write', STR, STR, STR), 2, 1, value) + move_object(0)
    c += label('endtry') + label('send') + virtual(M(RESULT, 'confirm', 'V', STR), result, 0) + const4(0, 1) + ret(0)
    c += label('catch') + const_string(0, '!') + goto('send')
    out.append(method(BR, 'onJsPrompt', 'Z', [WV, STR, STR, STR, RESULT], 0x1, 9, 3, c, catch=('try', 'endtry', 'catch')))
    return out


CLASSES = [(ME, ACT, WEB, 0, activity_methods), (BR, CHROME, APP, 0, bridge_methods)]


def size_of(item):
    if isinstance(item, tuple):
        return {'label': 0, 'if': 2, 'goto': 1}.get(item[0], 1)
    return 1


def layout(code):
    """resolves labels: returns a list of units/symbols and the label addresses"""
    at, where = 0, {}
    for i in code:
        if isinstance(i, tuple) and i[0] == 'label':
            where[i[1]] = at
        at += size_of(i)
    out, at = [], 0
    for i in code:
        if isinstance(i, tuple) and i[0] == 'label':
            continue
        if isinstance(i, tuple) and i[0] == 'if':
            out += [i[1], (where[i[2]] - at) & 0xffff]
        elif isinstance(i, tuple) and i[0] == 'goto':
            off = where[i[1]] - at
            assert -128 <= off < 128 and off != 0
            out.append(0x28 | (off & 0xff) << 8)
        else:
            out.append(i)
        at += size_of(i)
    return out, where


def uleb(n):
    b = bytearray()
    while True:
        x, n = n & 0x7f, n >> 7
        b.append(x | (0x80 if n else 0))
        if not n:
            return bytes(b)


def shorty(t):
    return 'L' if t[0] in 'L[' else t


def build_dex():
    classes = [(cls, sup, field, make()) for cls, sup, field, _, make in CLASSES]
    refs_m, refs_f, strings, types = set(), set(), set(), set()
    for cls, sup, field, ms in classes:
        types.update([cls, sup])
        refs_f.add(field)
        for m in ms:
            refs_m.add(m['ref'])
            for u in m['code']:
                if isinstance(u, tuple):
                    if u[0] == 'm': refs_m.add(u)
                    elif u[0] == 'f': refs_f.add(u)
                    elif u[0] == 's': strings.add(u[1])
                    elif u[0] == 't': types.add(u[1])
    protos = {m[3] for m in refs_m}
    for _, cls, name, (ret_, params) in refs_m:
        types.update([cls, ret_, *params])
        strings.add(name)
        strings.add(shorty(ret_) + ''.join(shorty(p) for p in params))
    for _, cls, name, type_ in refs_f:
        types.update([cls, type_])
        strings.add(name)
    strings |= types
    strings = sorted(strings)                       # all ASCII: code point order
    sidx = {s: i for i, s in enumerate(strings)}
    types = sorted(types, key=sidx.get)
    tidx = {t: i for i, t in enumerate(types)}
    protos = sorted(protos, key=lambda p: (tidx[p[0]], [tidx[x] for x in p[1]]))
    pidx = {p: i for i, p in enumerate(protos)}
    refs_m = sorted(refs_m, key=lambda m: (tidx[m[1]], sidx[m[2]], pidx[m[3]]))
    midx = {m: i for i, m in enumerate(refs_m)}
    refs_f = sorted(refs_f, key=lambda f: (tidx[f[1]], sidx[f[2]], tidx[f[3]]))
    fidx = {f: i for i, f in enumerate(refs_f)}
    all_methods = [m for c in classes for m in c[3]]

    off_sid = 0x70
    off_tid = off_sid + 4 * len(strings)
    off_pid = off_tid + 4 * len(types)
    off_fid = off_pid + 12 * len(protos)
    off_mid = off_fid + 8 * len(refs_f)
    off_cls = off_mid + 8 * len(refs_m)
    data_off = off_cls + 32 * len(classes)
    data = bytearray()

    def here():
        return data_off + len(data)

    def align():
        while here() % 4:
            data.append(0)

    def resolve(u):
        if not isinstance(u, tuple):
            return u
        return {'m': lambda: midx[u], 'f': lambda: fidx[u], 's': lambda: sidx[u[1]], 't': lambda: tidx[u[1]]}[u[0]]()

    code_off = {}
    align()
    first_code = here()
    for m in all_methods:
        align()
        code_off[m['ref']] = here()
        items, where = layout(m['code'])
        units = [resolve(u) for u in items]
        data += struct.pack('<HHHHII', m['regs'], m['ins'], m['outs'], 1 if m['catch'] else 0, 0, len(units))
        data += struct.pack('<%dH' % len(units), *units)
        if m['catch']:
            start, end, handler = (where[x] for x in m['catch'])
            if len(units) % 2:
                data += b'\0\0'
            data += struct.pack('<IHH', start, end - start, 1)
            data += uleb(1) + b'\0' + uleb(handler)      # one handler: catches everything

    lists, list_off, first_list = sorted({p[1] for p in protos if p[1]}, key=lambda l: [tidx[x] for x in l]), {}, None
    for l in lists:
        align()
        first_list = first_list or here()
        list_off[l] = here()
        data += struct.pack('<I', len(l)) + struct.pack('<%dH' % len(l), *[tidx[x] for x in l])

    str_off = []
    for s in strings:
        str_off.append(here())
        data += uleb(len(s)) + s.encode() + b'\0'

    class_data, first_class_data = {}, here()
    for cls, sup, field, ms in classes:
        class_data[cls] = here()
        direct_m = sorted([x for x in ms if x['flags'] & 0x10000], key=lambda x: midx[x['ref']])
        virtual_m = sorted([x for x in ms if not x['flags'] & 0x10000], key=lambda x: midx[x['ref']])
        data += uleb(0) + uleb(1) + uleb(len(direct_m)) + uleb(len(virtual_m))
        data += uleb(fidx[field]) + uleb(0)
        for group in (direct_m, virtual_m):
            prev = 0
            for x in group:
                data += uleb(midx[x['ref']] - prev) + uleb(x['flags']) + uleb(code_off[x['ref']])
                prev = midx[x['ref']]

    align()
    map_off = here()
    items = [(0x0000, 1, 0), (0x0001, len(strings), off_sid), (0x0002, len(types), off_tid), (0x0003, len(protos), off_pid),
             (0x0004, len(refs_f), off_fid), (0x0005, len(refs_m), off_mid), (0x0006, len(classes), off_cls),
             (0x2001, len(all_methods), first_code), (0x1001, len(lists), first_list), (0x2002, len(strings), str_off[0]),
             (0x2000, len(classes), first_class_data), (0x1000, 1, map_off)]
    data += struct.pack('<I', len(items))
    for kind, n, off in sorted(items, key=lambda i: i[2]):
        data += struct.pack('<HHII', kind, 0, n, off)
    align()

    body = bytearray()
    body += b''.join(struct.pack('<I', o) for o in str_off)
    body += b''.join(struct.pack('<I', sidx[t]) for t in types)
    for ret_, params in protos:
        sh = shorty(ret_) + ''.join(shorty(p) for p in params)
        body += struct.pack('<III', sidx[sh], tidx[ret_], list_off.get(params, 0))
    for _, cls, name, type_ in refs_f:
        body += struct.pack('<HHI', tidx[cls], tidx[type_], sidx[name])
    for _, cls, name, proto in refs_m:
        body += struct.pack('<HHI', tidx[cls], pidx[proto], sidx[name])
    for cls, sup, field, ms in classes:
        body += struct.pack('<IIIIIIII', tidx[cls], 0x1, tidx[sup], 0, 0xffffffff, 0, class_data[cls], 0)

    size = data_off + len(data)
    head = struct.pack('<IIIIII', size, 0x70, 0x12345678, 0, 0, map_off)
    for n, off in ((len(strings), off_sid), (len(types), off_tid), (len(protos), off_pid), (len(refs_f), off_fid),
                   (len(refs_m), off_mid), (len(classes), off_cls)):
        head += struct.pack('<II', n, off)
    head += struct.pack('<II', len(data), data_off)
    rest = head + bytes(body) + bytes(data)
    sha = hashlib.sha1(rest).digest()
    return b'dex\n035\0' + struct.pack('<I', zlib.adler32(sha + rest)) + sha + rest
