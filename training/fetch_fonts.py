"""Download the upright variable faces and licenses from Google Fonts for offline training."""
import hashlib
import json
from pathlib import Path
import re
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import quote

import requests

ROOT = Path(__file__).parent
LOCK = ROOT / 'sources.json'
CACHE = ROOT / 'fonts'
FAMILIES = ('inter', 'oswald', 'nunito', 'montserrat', 'opensans', 'roboto',
            'worksans', 'sourcesans3', 'spacegrotesk', 'dmsans', 'manrope', 'archivo')


def fetch(family):
    base = f'https://raw.githubusercontent.com/google/fonts/main/ofl/{family}/'

    def read(name):
        response = requests.get(base + quote(name), timeout=40)
        response.raise_for_status()
        return response.content

    meta = read('METADATA.pb').decode()
    assert 'license: "OFL"' in meta and 'category: "SANS_SERIF"' in meta
    name = re.search('name: "([^"]+)"', meta)[1]
    filename = next(f for f in re.findall('filename: "([^"]+)"', meta)
                    if 'wght' in f and 'Italic' not in f)
    license_text = read('OFL.txt')
    assert b'SIL OPEN FONT LICENSE' in license_text.upper()
    font = read(filename)
    assert font.startswith(b'\x00\x01\x00\x00')
    info = dict(name=name, file=filename, sha256=hashlib.sha256(font).hexdigest(),
                url=base + quote(filename), copyright=license_text.decode('utf-8-sig').splitlines()[0])
    if LOCK.exists() and info['sha256'] != json.loads(LOCK.read_text())[family]['sha256']:
        raise ValueError(f'{name} has changed upstream. Check sources.json before refreshing.')
    (CACHE / f'{family}.ttf').write_bytes(font)
    (CACHE / f'{family}-OFL.txt').write_bytes(license_text)
    print(name, filename, len(font), flush=True)
    return info


if __name__ == '__main__':
    CACHE.mkdir(exist_ok=True)
    with ThreadPoolExecutor(5) as pool:
        records = dict(zip(FAMILIES, pool.map(fetch, FAMILIES)))
    LOCK.write_text(json.dumps(records, indent=2)+'\n')
