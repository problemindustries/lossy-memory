"""Fit compact models from ISGL tablet images, A-Z CSV and UCI font rasters."""
from collections import defaultdict
import io
import json
from pathlib import Path
import string
import subprocess
import sys
import zipfile

import numpy as np
from PIL import Image, ImageFilter, ImageOps

from train import W, H, RANK, hand, features_and_preview, fit

ROOT = Path(__file__).parent
DATA = ROOT / 'data'
CAPS = string.ascii_uppercase
LETTERS = string.ascii_letters + string.digits
# Approximate baseline and proportions lost when individual glyphs were cropped.
SYMBOLS = {'.':(4,4,24), ',':(4,7,27), ':':(4,14,24), ';':(4,17,27),
           "'":(4,7,10), '"':(8,7,10), '-':(10,3,17), '_':(16,3,27),
           '+':(15,15,22), '=':(15,9,20), '*':(11,11,14),
           '/':(10,22,25), chr(92):(10,22,25), '(':(7,24,28), ')':(7,24,28)}


def align(image, c, source, aspect=None):
    bbox = image.point(lambda p: 255 if p>85 else 0).getbbox()
    if not bbox:
        return None
    patch = image.crop(bbox)
    if min(patch.size)<1:
        return None
    # Retain aspect differences within each class while limiting stray marks.
    height, bottom = 20, 24
    if c.islower():
        height = 20 if c in 'bdfhiklt' else 14
        if c in 'gjpqy':
            height, bottom = (25 if c=='j' else 19),29
    target = 16 if c.isupper() else 14
    if c in 'mwMW@%': target = 19
    if c in '1ftr': target = 10
    if c in 'ijlI!': target = 5
    width = round(.62*target+.38*min(21,height*(aspect or patch.width/patch.height)))
    width = min(width,19)
    width,height,bottom = SYMBOLS.get(c,(width,height,bottom))
    if source=='isgl':
        # The tablet traces are hairlines. Thicken at 3x before reducing them.
        patch = ImageOps.expand(patch.resize((width*3,height*3),Image.Resampling.LANCZOS),4)
        patch = patch.filter(ImageFilter.MaxFilter(7)).resize((width+2,height+2),Image.Resampling.LANCZOS)
    else:
        patch = patch.resize((width,height),Image.Resampling.LANCZOS)
    out = Image.new('L',(W,H))
    out.paste(patch,((W-patch.width)//2,bottom-height-(patch.height-height)//2))
    # Reinforce fine strokes so the low-frequency representation retains them.
    boost = {'az':.37, 'isgl':.26, 'uci':.33}[source]
    out = Image.blend(out,out.filter(ImageFilter.MaxFilter(3)),boost)
    return np.asarray(out.filter(ImageFilter.GaussianBlur(.42)))


def isgl():
    groups = defaultdict(list)
    for group in ('capital','lower','number'):
        path = DATA / ('isgl-'+group+'.rar')
        # Stream to memory instead of extracting untrusted file paths.
        names = subprocess.check_output(['bsdtar','-tf',path]).decode().splitlines()
        with subprocess.Popen(['bsdtar','-xOf',path],stdout=subprocess.PIPE) as archive:
            for name in names:
                header = archive.stdout.read(6)
                assert header[:2]==b'BM'
                size = int.from_bytes(header[2:6],'little')
                assert 54<=size<=2000000
                im = Image.open(io.BytesIO(header+archive.stdout.read(size-6))).convert('L')
                c = name.split('_')[2]
                assert c in LETTERS
                arr = align(ImageOps.invert(im),c,'isgl')
                if arr is not None:
                    groups[c].append((arr,''))
            assert archive.stdout.read()==b'' and archive.wait()==0
    return groups


def az():
    # The ZIP includes the same CSV twice. Keep one seeded reservoir per letter.
    groups = defaultdict(list)
    seen = defaultdict(int)
    rng = np.random.default_rng(411)
    with zipfile.ZipFile(DATA/'az.zip') as archive, archive.open('A_Z Handwritten Data.csv') as rows:
        for row in rows:
            c = CAPS[int(row.partition(b',')[0])]
            seen[c]+=1
            j = seen[c]-1 if seen[c]<=1024 else int(rng.integers(seen[c]))
            if j<1024:
                if j==len(groups[c]): groups[c].append(row)
                else: groups[c][j]=row
    print('A-Z rows:',sum(seen.values()),'smallest class:',min(seen.values()),flush=True)
    for c,rows in groups.items():
        images = []
        for row in rows:
            pixels = np.fromstring(row.partition(b',')[2],dtype=np.uint8,sep=',').reshape(28,28)
            arr = align(Image.fromarray(pixels),c,'az')
            if arr is not None: images.append((arr,''))
        groups[c]=images
    return groups


def uci():
    groups = defaultdict(list)
    rng = np.random.default_rng(417)
    with zipfile.ZipFile(DATA/'uci.zip') as archive:
        for name in sorted(archive.namelist()):
            if not name.lower().endswith('.csv'): continue
            # Bound the influence of families with thousands of redundant scans.
            pools = defaultdict(list)
            with archive.open(name) as rows:
                next(rows)
                for row in rows:
                    parts = row.split(b',',3)
                    if len(parts)<4 or not parts[2].isdigit(): continue
                    label = int(parts[2])
                    if label>127 or chr(label) not in hand: continue
                    pools[chr(label),parts[1].lower()==b'scanned'].append(row)
            for (c,scan),rows in pools.items():
                for j in rng.choice(len(rows),size=min(4,len(rows)),replace=False):
                    values = rows[j].split(b',',12)
                    pixels = np.fromstring(values[-1].strip(),dtype=np.uint8,sep=',')
                    if pixels.size!=400: continue
                    ratio = float(values[9])/max(1,float(values[8]))
                    arr = align(Image.fromarray(pixels.reshape(20,20)),c,'uci',ratio)
                    if arr is not None:
                        desc = values[0].decode('latin1')+' scan' if scan else values[1].decode('latin1')
                        groups[c].append((arr,desc))
    return groups


def train(key):
    groups = {'az':az,'isgl':isgl,'uci':uci}[key]()
    expected = {'az':CAPS,'isgl':LETTERS,'uci':hand}[key]
    assert set(groups)==set(expected),set(expected)-set(groups)
    rng = np.random.default_rng(901)
    classes, previews, counts, labels = {}, {}, {}, {}
    for c in hand:
        if c not in groups: continue
        batch = groups[c]
        rng.shuffle(batch)
        counts[c] = len(batch)
        assert len(batch)>RANK
        classes[c],previews[c] = fit(*features_and_preview([im for im,_ in batch]))
        if key=='uci': labels[c]=[s for _,s in batch[:6]]
    model = dict(width=W,height=H,rank=RANK,classes=classes,previews=previews,
                 counts=counts,previewFonts=labels)
    print(key,len(classes),sum(counts.values()),min(counts.values()),max(counts.values()),flush=True)
    (DATA/(key+'.json')).write_text(json.dumps(model,separators=(',',':')))


if __name__=='__main__':
    keys = ['az','isgl','uci']
    for key in sys.argv[1:] or keys:
        train(key)
    if all((DATA/(k+'.json')).exists() for k in keys):
        models = {k:json.loads((DATA/(k+'.json')).read_text()) for k in keys}
        (ROOT.parent/'datasets.js').write_text('// Generated by training/train_datasets.py\nconst datasetModels = '+
            json.dumps(models,separators=(',',':'))+';\n')
