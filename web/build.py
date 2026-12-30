"""Monta a página do app (ios/Escala/Web/index.html) a partir dos arquivos de web/."""
from pathlib import Path

root = Path(__file__).resolve().parent


def ler(nome):
    return (root / nome).read_text(encoding="utf-8")


js = "\n".join(ler(n) for n in ["core.js", "store.js", "views.js", "actions.js"])
shell = ler("shell.html").replace("/*__CSS__*/", ler("styles.css")).replace("/*__JS__*/", js)
cabeca, corpo = shell.split('<div class="app">', 1)

pagina = (
    '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">'
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
    '<meta name="theme-color" content="#0b6f72">'
    "<style>:root{color-scheme:light}body{margin:0;font:14px system-ui,sans-serif}"
    "img{max-width:100%}[hidden]{display:none!important}</style>"
    + cabeca
    + '</head><body><div class="app">'
    + corpo
    + "</body></html>"
)

saida = root.parent / "ios" / "Escala" / "Web" / "index.html"
saida.parent.mkdir(parents=True, exist_ok=True)
saida.write_text(pagina, encoding="utf-8")
print(f"index.html gerado ({len(pagina)} caracteres)")
