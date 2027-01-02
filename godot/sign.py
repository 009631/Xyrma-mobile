import sys, struct
sys.path.insert(0, sys.argv[1])
import apk
d = open(sys.argv[2], 'rb').read()
e = d.rfind(b'PK\5\6'); size, off = struct.unpack_from('<II', d, e + 12)
open(sys.argv[3], 'wb').write(apk.sign(d[:off], d[off:off + size], d[e:], sys.argv[1] + '/xyrma-key.pem'))
