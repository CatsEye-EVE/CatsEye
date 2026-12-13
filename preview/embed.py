import base64, sys
enc, tpl, dest = sys.argv[1:4]
html = open(tpl, encoding='utf-8').read().replace('/*ENC*/', base64.b64encode(open(enc, 'rb').read()).decode())
open(dest, 'w', encoding='utf-8').write(html)
