"""Binary manifest, resource table, zip and APK Signature Scheme v2."""
import datetime, hashlib, os, struct, zlib
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.x509.oid import NameOID

PACKAGE, ICON_ID = 'com.xyrma.mobile', 0x7f010000


def chunk(kind, head, body=b''):
    return struct.pack('<HHI', kind, 8 + len(head), 8 + len(head) + len(body)) + head + body


def pool(strings):
    data, offs = bytearray(), []
    for s in strings:
        offs.append(len(data))
        u = s.encode('utf-16-le')
        data += struct.pack('<H', len(u) // 2) + u + b'\0\0'
    while len(data) % 4:
        data.append(0)
    head = struct.pack('<IIIII', len(strings), 0, 0, 28 + 4 * len(strings), 0)
    return chunk(0x0001, head, struct.pack('<%dI' % len(offs), *offs) + bytes(data))


# ---- AndroidManifest.xml ----
ATTR = {'theme': 0x01010000, 'label': 0x01010001, 'icon': 0x01010002, 'name': 0x01010003, 'exported': 0x01010010,
        'launchMode': 0x0101001d, 'screenOrientation': 0x0101001e, 'configChanges': 0x0101001f, 'minSdkVersion': 0x0101020c,
        'versionCode': 0x0101021b, 'versionName': 0x0101021c, 'targetSdkVersion': 0x01010270, 'allowBackup': 0x01010280,
        'hardwareAccelerated': 0x010102d3,
        'maxSdkVersion': 0x01010271, 'requestLegacyExternalStorage': 0x01010603}
NS = 'http://schemas.android.com/apk/res/android'


def manifest(code, version):
    ref, st, num, hexa, boo = 0x01, 0x03, 0x10, 0x11, 0x12
    tree = ('manifest', [('versionCode', num, code), ('versionName', st, version), ('package', st, PACKAGE)], [
        ('uses-sdk', [('minSdkVersion', num, 24), ('targetSdkVersion', num, 34)], []),
        ('uses-permission', [('name', st, 'android.permission.MANAGE_EXTERNAL_STORAGE')], []),
        ('uses-permission', [('name', st, 'android.permission.READ_EXTERNAL_STORAGE'), ('maxSdkVersion', num, 29)], []),
        ('uses-permission', [('name', st, 'android.permission.WRITE_EXTERNAL_STORAGE'), ('maxSdkVersion', num, 29)], []),
        ('application', [('theme', ref, 0x0103000a), ('label', st, 'Xyrma Mobile'), ('icon', ref, ICON_ID),
                         ('allowBackup', boo, 0xffffffff), ('hardwareAccelerated', boo, 0xffffffff),
                         ('requestLegacyExternalStorage', boo, 0xffffffff)], [
            ('activity', [('name', st, PACKAGE + '.MainActivity'), ('exported', boo, 0xffffffff), ('launchMode', num, 2),
                          ('screenOrientation', num, 6), ('configChanges', hexa, 0xff0)], [
                ('intent-filter', [], [
                    ('action', [('name', st, 'android.intent.action.MAIN')], []),
                    ('category', [('name', st, 'android.intent.category.LAUNCHER')], [])])])])])
    names = sorted(ATTR, key=ATTR.get)           # attribute names come first, in step with the resource map
    strings = list(names)

    def sid(s):
        if s not in strings:
            strings.append(s)
        return strings.index(s)

    for s in ('android', NS, 'package'):
        sid(s)
    node = struct.pack('<II', 1, 0xffffffff)
    body = bytearray()

    def element(tag, attrs, kids):
        raw = b''
        for name, kind, value in attrs:
            ns = 0xffffffff if name == 'package' else sid(NS)
            text = sid(value) if kind == st else 0xffffffff
            raw += struct.pack('<IIIHBBI', ns, sid(name), text, 8, 0, kind, text if kind == st else value)
        body.extend(chunk(0x0102, node, struct.pack('<IIHHHHHH', 0xffffffff, sid(tag), 20, 20, len(attrs), 0, 0, 0) + raw))
        for k in kids:
            element(*k)
        body.extend(chunk(0x0103, node, struct.pack('<II', 0xffffffff, sid(tag))))

    body.extend(chunk(0x0100, node, struct.pack('<II', sid('android'), sid(NS))))
    element(*tree)
    body.extend(chunk(0x0101, node, struct.pack('<II', sid('android'), sid(NS))))
    res_map = chunk(0x0180, b'', struct.pack('<%dI' % len(names), *[ATTR[n] for n in names]))
    return chunk(0x0003, b'', pool(strings) + res_map + bytes(body))


# ---- resources.arsc: one resource, the launcher icon ----
def resources():
    types, keys = pool(['mipmap']), pool(['ic_launcher'])
    spec = chunk(0x0202, struct.pack('<BBHI', 1, 0, 0, 1), struct.pack('<I', 0))
    config = struct.pack('<IHH2s2sBBH', 64, 0, 0, b'\0\0', b'\0\0', 0, 0, 640).ljust(64, b'\0')
    entry = struct.pack('<HHI', 8, 0, 0) + struct.pack('<HBBI', 8, 0, 0x03, 0)
    head_size = 8 + 12 + len(config)
    kind = chunk(0x0201, struct.pack('<BBHII', 1, 0, 0, 1, head_size + 4) + config, struct.pack('<I', 0) + entry)
    name = PACKAGE.encode('utf-16-le').ljust(256, b'\0')
    head_len = 8 + 4 + 256 + 20
    head = struct.pack('<I', 0x7f) + name + struct.pack('<IIIII', head_len, 1, head_len + len(types), 1, 0)
    package = chunk(0x0200, head, types + keys + spec + kind)
    return chunk(0x0002, struct.pack('<I', 1), pool(['res/icon.png']) + package)


# ---- zip: stored entries are 4-byte aligned (Android requires it for resources.arsc) ----
def make_zip(entries):
    """entries: (name, bytes, compress) -> (local part, central directory, end record)"""
    local, central = bytearray(), bytearray()
    for name, data, compress in entries:
        n = name.encode()
        if compress:
            c = zlib.compressobj(9, zlib.DEFLATED, -15)
            packed, method = c.compress(data) + c.flush(), 8
        else:
            packed, method = data, 0
        extra = b'' if compress else b'\0' * (-(len(local) + 30 + len(n)) % 4)
        crc, off = zlib.crc32(data), len(local)
        fields = (0, method, 0, 0x5999, crc, len(packed), len(data), len(n))   # fixed date: 2024-12-25
        local += struct.pack('<IHHHHHIIIHH', 0x04034b50, 20, *fields, len(extra)) + n + extra + packed
        central += struct.pack('<IHHHHHHIIIHHHHHII', 0x02014b50, 20, 20, *fields, 0, 0, 0, 0, 0, off) + n
    end = struct.pack('<IHHHHIIH', 0x06054b50, 0, 0, len(entries), len(entries), len(central), len(local), 0)
    return bytes(local), bytes(central), end


# ---- signing ----
def load_key(path):
    """The same key must sign every new version, otherwise Android refuses to install it over the old one."""
    if not os.path.exists(path):
        key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        who = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, 'Xyrma Mobile')])
        cert = (x509.CertificateBuilder().subject_name(who).issuer_name(who).public_key(key.public_key())
                .serial_number(x509.random_serial_number()).not_valid_before(datetime.datetime(2026, 1, 1))
                .not_valid_after(datetime.datetime(2056, 1, 1)).sign(key, hashes.SHA256()))
        with open(path, 'wb') as f:
            f.write(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
            f.write(cert.public_bytes(serialization.Encoding.PEM))
    pem = open(path, 'rb').read()
    return serialization.load_pem_private_key(pem, None), x509.load_pem_x509_certificate(pem[pem.index(b'-----BEGIN CERT'):])


def lp(b):
    return struct.pack('<I', len(b)) + b


def content_digest(parts):
    digests = []
    for part in parts:
        for i in range(0, len(part), 1 << 20):
            piece = part[i:i + (1 << 20)]
            digests.append(hashlib.sha256(b'\xa5' + struct.pack('<I', len(piece)) + piece).digest())
    return hashlib.sha256(b'\x5a' + struct.pack('<I', len(digests)) + b''.join(digests)).digest()


def sign(local, central, end, keyfile):
    key, cert = load_key(keyfile)
    alg = 0x0103                                    # RSASSA-PKCS1-v1_5 with SHA2-256
    der = cert.public_bytes(serialization.Encoding.DER)
    public = key.public_key().public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)
    digest = content_digest([local, central, end])  # "end" still points where the signing block will start
    signed = lp(lp(struct.pack('<I', alg) + lp(digest))) + lp(lp(der)) + lp(b'')
    signature = key.sign(signed, padding.PKCS1v15(), hashes.SHA256())
    signer = lp(signed) + lp(lp(struct.pack('<I', alg) + lp(signature))) + lp(public)
    value = lp(lp(signer))
    pair = struct.pack('<QI', 4 + len(value), 0x7109871a) + value
    size = len(pair) + 8 + 16
    block = struct.pack('<Q', size) + pair + struct.pack('<Q', size) + b'APK Sig Block 42'
    end = end[:16] + struct.pack('<I', len(local) + len(block)) + end[20:]
    return local + block + central + end
