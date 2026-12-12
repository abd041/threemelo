import json, hashlib, zipfile
from pathlib import Path
root=Path('.audit/stl-to-obj')
p=root/'browser-million.obj'
digest=hashlib.sha256()
vertices=faces=0
with p.open('rb') as src:
    for line in src:
        digest.update(line)
        if line.startswith(b'v '):
            triangle,corner=divmod(vertices,3)
            x=triangle%1000
            y=triangle//1000
            assert tuple(map(float,line.split()[1:]))==(x+(corner==1),y+(corner==2),0)
            vertices+=1
        elif line.startswith(b'f '):
            start=faces*3+1
            assert tuple(map(int,line.split()[1:]))==(start,start+1,start+2)
            faces+=1
assert vertices==3000000 and faces==1000000
report=dict(vertices=vertices,faces=faces,bytes=p.stat().st_size,sha256=digest.hexdigest(),coordinateErrors=0,indexErrors=0,zip={})
with zipfile.ZipFile(root/'browser-batch.zip') as z:
    assert z.testzip() is None
    assert z.namelist()==['same.obj','same-2.obj']
    for name in z.namelist():
        lines=z.read(name).splitlines()
        corners=[tuple(map(float,l.split()[1:])) for l in lines if l.startswith(b'v ')]
        faces=[tuple(map(int,l.split()[1:])) for l in lines if l.startswith(b'f ')]
        assert len(faces)==12 and len(set(corners))==8
        assert all(len(f)==3 and all(1<=i<=len(corners) for i in f) for f in faces)
        report['zip'][name]=dict(faces=len(faces),vertices=len(corners),crc='PASS')
(root/'independent-download-check.json').write_text(json.dumps(report,indent=2))
print(report)
