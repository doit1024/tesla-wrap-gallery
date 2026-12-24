from pathlib import Path
from base64 import b64encode
import json,struct,re
out=Path('dist/Wrap-Lab.html')
s=Path('dist/index.html').read_text()
js=next(Path('dist/assets').glob('*.js')).read_text()
css=next(Path('dist/assets').glob('*.css')).read_text()
for model in ['highland','juniper']:
    src=Path('public/models')/model/'model.glb'
    raw=src.read_bytes()
    if model=='highland':
        n=struct.unpack_from('<I',raw,12)[0]
        gltf=json.loads(raw[20:20+n])
        for img in gltf['images']:
            img['uri']='data:image/png;base64,'+b64encode((src.parent/img['uri']).read_bytes()).decode()
        head=json.dumps(gltf,separators=(',',':')).encode()
        head+=b' '*(-len(head)%4)
        raw=raw[:8]+struct.pack('<II',len(raw)-n+len(head),len(head))+b'JSON'+head+raw[20+n:]
    key='"./models/'+model+'/model.glb"'
    assert js.count(key)==1
    js=js.replace(key,'offlineAsset("'+b64encode(raw).decode()+'")')
s=re.sub(r'    <link rel="preload".*','',s)
s=re.sub(r'    <link rel="stylesheet".*',lambda m:'<style>'+css+'</style>',s)
pre="""// Offline preview. Model 3 by RBLXSupercars / brandonleong28, CC BY 4.0.
// Model Y by BloxBloger (https://sketchfab.com/3d-models/2025-tesla-model-y-619601e7800d418da5922c4fa7833f74), CC BY-NC 4.0. Scaled and re-materialed.
// https://creativecommons.org/licenses/by-nc/4.0/ | https://creativecommons.org/licenses/by/4.0/
function offlineAsset(encoded){return URL.createObjectURL(new Blob([Uint8Array.from(atob(encoded), c=>c.charCodeAt(0))],{type:"model/gltf-binary"}))}
"""
s=re.sub(r'    <script type="module".*',lambda m:'<script type="module">'+pre+js+'</script>',s)
out.write_text(s)
