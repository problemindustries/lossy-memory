"""Public training inputs. Read only the ISGL online character images via ZIP ranges."""
from pathlib import Path
import io
import sys
import zipfile
import zlib
import requests

ROOT = Path(__file__).parent / 'data'
ROOT.mkdir(exist_ok=True)
ISGL = 'https://data.mendeley.com/public-api/zip/n7kmd7t7yx/download/1'
ARCHIVES = {
    'uci': 'https://archive.ics.uci.edu/static/public/417/character+font+images.zip',
    'az': 'https://www.kaggle.com/api/v1/datasets/download/sachinpatel21/az-handwritten-alphabets-in-csv-format',
}


def region(spec):
    r = requests.get(ISGL, headers={'Range': 'bytes='+spec}, timeout=90)
    r.raise_for_status()
    if r.status_code != 206:
        raise ValueError('ISGL archive server did not support range reads')
    return r.content, int(r.headers['Content-Range'].split()[1].split('-')[0])


def tablet():
    tail, start = region('-20000')
    index = zipfile.ZipFile(io.BytesIO(tail))
    for member in index.infolist():
        name = member.filename
        if '/ONLINE/CHARACTERS/' not in name or not name.endswith('.rar') or 'info' in name:
            continue
        out = ROOT / ('isgl-'+name.split('/')[3].lower()+'.rar')
        if out.exists() and zlib.crc32(out.read_bytes()) == member.CRC:
            continue
        offset = member.header_offset + start
        chunk, pos = region(f'{offset}-{offset+member.compress_size+1024}')
        assert pos == offset and chunk[:4] == b'PK\x03\x04'
        first = 30 + sum(int.from_bytes(chunk[k:k+2], 'little') for k in (26,28))
        data = zlib.decompress(chunk[first:first+member.compress_size], -15)
        assert zlib.crc32(data) == member.CRC
        out.write_bytes(data)
        print(out.name, len(data), flush=True)


def fetch(key):
    if key == 'isgl':
        return tablet()
    out = ROOT / (key+'.zip')
    if not zipfile.is_zipfile(out):
        with requests.get(ARCHIVES[key], stream=True, timeout=100) as response:
            response.raise_for_status()
            with out.open('wb') as sink:
                for part in response.iter_content(2**18):
                    sink.write(part)
    with zipfile.ZipFile(out) as z:
        assert z.testzip() is None


if __name__ == '__main__':
    for dataset in sys.argv[1:] or ['isgl','uci','az']:
        fetch(dataset)
