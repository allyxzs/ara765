#!/usr/bin/env python3
"""Gera assets/print.png e assets/demo.gif (820x460): cartão de segurança
de cabine com painéis pictograma numerados; o GIF destaca os painéis em
sequência, como a tripulação apontando cada instrução."""
from PIL import Image, ImageDraw, ImageFont
import os

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
W, H = 820, 460
VERMELHO = (179, 38, 30)
AZUL = (20, 80, 158)
TINTA = (28, 39, 51)
CINZA = (90, 107, 122)
LARANJA = (217, 119, 6)

# (titulo, selo, cor do selo, rodape)
PAINEIS = [
    ("Confirmar que o\nprimário caiu", "CRÍTICO", AZUL, "5 min · há 14 dias"),
    ("Isolar o primário\n(split-brain)", "VENCIDO", LARANJA, "10 min · há 158 dias"),
    ("Promover a\nréplica", "RISCO ALTO", VERMELHO, "15 min · nunca executado"),
    ("Redirecionar\na aplicação", "SEM ESPERADO", LARANJA, "8 min · há 25 dias"),
    ("Validar leitura\ne escrita", "CRÍTICO", AZUL, "6 min · há 5 dias"),
    ("Comunicar status\ne post-mortem", "VENCIDO", LARANJA, "4 min · há 105 dias"),
]


def fonte(tam, negrito=False):
    nomes = ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if negrito
             else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
             "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"]
    for n in nomes:
        if os.path.exists(n):
            return ImageFont.truetype(n, tam)
    return ImageFont.load_default()


def cena(destacado=2):
    img = Image.new("RGB", (W, H), (49, 70, 92))  # parede da cabine
    d = ImageDraw.Draw(img)
    # cartão branco plastificado
    d.rounded_rectangle([28, 16, 792, 444], radius=18, fill=(253, 253, 248),
                        outline=(216, 216, 206), width=2)
    # borda perfurada nas laterais
    for x in (40, 780):
        for y in range(36, 436, 30):
            d.ellipse([x - 5, y - 5, x + 5, y + 5], fill=(49, 70, 92))
    # faixas vermelho/azul
    d.rounded_rectangle([28, 16, 792, 74], radius=18, fill=VERMELHO)
    d.rectangle([28, 52, 792, 74], fill=VERMELHO)
    d.rectangle([28, 74, 792, 96], fill=AZUL)
    d.text((410, 45), "EM CASO DE INCIDENTE", font=fonte(29, True),
           fill=(255, 255, 255), anchor="mm")
    d.text((410, 85), "ARA 765 · RUNBOOKS VIVOS — BANCO PRIMÁRIO FORA DO AR",
           font=fonte(14, True), fill=(255, 255, 255), anchor="mm")
    # painéis pictograma numerados (3 x 2)
    for i, (titulo, selo, cor_selo, rodape) in enumerate(PAINEIS):
        col, lin = i % 3, i // 3
        x0, y0 = 66 + col * 236, 116 + lin * 146
        x1, y1 = x0 + 216, y0 + 128
        ativo = i == destacado
        d.rounded_rectangle([x0, y0, x1, y1], radius=12, fill=(255, 244, 242) if ativo else (255, 255, 255),
                            outline=VERMELHO if ativo else TINTA, width=5 if ativo else 3)
        # círculo numerado
        d.ellipse([x0 + 10, y0 + 10, x0 + 48, y0 + 48],
                  fill=VERMELHO if selo == "RISCO ALTO" else AZUL)
        d.text((x0 + 29, y0 + 29), str(i + 1), font=fonte(21, True),
               fill=(255, 255, 255), anchor="mm")
        d.multiline_text((x0 + 58, y0 + 14), titulo, font=fonte(16, True),
                         fill=TINTA, spacing=3)
        # selo
        larg = d.textlength(selo, font=fonte(12, True)) + 16
        d.rounded_rectangle([x0 + 14, y0 + 76, x0 + 14 + larg, y0 + 98], radius=4, fill=cor_selo)
        d.text((x0 + 14 + larg / 2, y0 + 87), selo, font=fonte(12, True),
               fill=(255, 255, 255), anchor="mm")
        d.line([x0 + 14, y0 + 106, x1 - 14, y0 + 106], fill=(185, 196, 206), width=1)
        d.text((x0 + 14, y0 + 116), rodape, font=fonte(12), fill=CINZA, anchor="lm")
    # carimbo do veredito + nota
    d.text((66, 424), "Nota de prontidão: 39/100 · 6 passos · 48 min estimados",
           font=fonte(15, True), fill=TINTA, anchor="lm")
    carimbo = Image.new("RGBA", (210, 44), (0, 0, 0, 0))
    cd = ImageDraw.Draw(carimbo)
    cd.rounded_rectangle([2, 2, 208, 42], radius=6, outline=VERMELHO + (255,), width=4)
    cd.rounded_rectangle([7, 7, 203, 37], radius=4, outline=VERMELHO + (255,), width=1)
    cd.text((105, 22), "ARRISCADO", font=fonte(22, True), fill=VERMELHO + (255,), anchor="mm")
    img.paste(carimbo.rotate(4, expand=True, resample=Image.BICUBIC), (545, 398),
              carimbo.rotate(4, expand=True, resample=Image.BICUBIC))
    return img


def main():
    os.makedirs(os.path.join(RAIZ, "assets"), exist_ok=True)
    cena().save(os.path.join(RAIZ, "assets", "print.png"))
    quadros = [cena(i % 6) for i in range(12)]
    quadros[0].save(os.path.join(RAIZ, "assets", "demo.gif"), save_all=True,
                    append_images=quadros[1:], duration=420, loop=0)
    print("print.png e demo.gif gerados")


if __name__ == "__main__":
    main()
