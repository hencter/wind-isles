"""Bundle the playable files and the edit-ready source separately."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from hashlib import sha256

base=Path(__file__).resolve().parents[2]
src=base/'src/wind'
out=base/'output'
game=out/'WindIsles'
share=out/'WindIsles.zip'
project=out/'WindIsles-source.zip'

def make(dest, files, root):
    with ZipFile(dest,'w',ZIP_DEFLATED,compresslevel=8) as z:
        for file in sorted(files):
            z.write(file,file.relative_to(root))
    with ZipFile(dest) as z:
        assert z.testzip() is None
        print(dest.name, len(z.namelist()), dest.stat().st_size, 'bytes')

make(share,[game/name for name in ('index.html','README.md','封面.jpg','Three-LICENSE.txt')],out)
make(project,[p for p in src.iterdir() if p.is_file()] + list((src/'assets').glob('*.glb'))+
     [base/'Play-WindIsles.cmd',game/'README.md',game/'封面.jpg',game/'Three-LICENSE.txt'],base)
print('HTML SHA256',sha256((game/'index.html').read_bytes()).hexdigest())
