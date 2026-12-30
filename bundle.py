"""Pack the offline studio into a single, shareable HTML file."""
from pathlib import Path
from base64 import b64encode

root = Path(__file__).parent
page = (root / 'index.html').read_text()
page = page.replace('  <script defer src="pageview.js"></script>\n', '')
style = (root / 'style.css').read_text()
for font in (root / 'fonts').glob('*.woff2'):
    data = b64encode(font.read_bytes()).decode()
    style = style.replace('fonts/'+font.name, 'data:font/woff2;base64,'+data)
page = page.replace('<link rel="stylesheet" href="style.css">', '<style>\n'+style+'</style>')
# Keep the interface font notices with the embedded WOFF2 files.
for notice in sorted((root / 'fonts').glob('*-OFL.txt')):
    page = page.replace('</head>', '<!-- '+notice.name+'\n'+notice.read_text()+'\n-->\n</head>')
logo = b64encode((root / 'mark.svg').read_bytes()).decode()
page = page.replace('mark.svg', 'data:image/svg+xml;base64,'+logo)
for name in ['model', 'sans', 'datasets', 'symbols', 'engine', 'renderer', 'formats', 'studio']:
    page = page.replace(f'<script defer src="{name}.js"></script>', '')
    page = page.replace('</body>', '<script>\n'+(root / (name+'.js')).read_text()+'</script>\n</body>')
(root / 'Lossy Memory.html').write_text(page)
