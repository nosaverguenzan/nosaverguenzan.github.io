"""Genera el rótulo de la portada con fontTools y Brotli. No se usa al servir la web."""
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.svgLib.path import parse_path
from fontTools.pens.cu2quPen import Cu2QuPen
from pathlib import Path
from fontTools.pens.transformPen import TransformPen
base=Path(__file__).resolve().parents[1]
# Alfabeto de rótulo · altura de mayúscula 700 · solo el título.
D={}
def letra(ch,w,d):
 D[ch]=(w,d)
letra('A',756,'M0 0 L290 700 H466 L756 0 H560 L511 129 H238 L190 0 Z M294 272 H457 L376 482 Z')
letra('V',754,'M0 700 H202 L380 239 L558 700 H754 L462 -4 H292 Z')
letra('E',582,'M0 0 V700 H577 V548 H179 V431 H540 V282 H179 V152 H582 V0 Z')
letra('T',650,'M0 700 H650 V538 H418 V0 H232 V538 H0 Z')
letra('Z',622,'M0 0 V132 L360 545 H13 V700 H620 V567 L261 155 H622 V0 Z')
letra('N',670,'M0 0 V700 H168 L488 315 V700 H670 V0 H511 L181 398 V0 Z')
letra('O',752,'M376 -13 C160 -13 0 142 0 348 C0 555 163 713 377 713 C593 713 752 558 752 352 C752 146 590 -13 376 -13 Z M377 151 C484 151 563 234 563 349 C563 462 482 549 375 549 C267 549 189 467 189 351 C189 238 270 151 377 151 Z')
letra('G',710,'M710 93 Q578 -13 383 -13 C160 -13 0 134 0 348 C0 552 161 713 378 713 Q568 713 693 600 L580 463 Q492 549 380 549 C273 549 189 463 189 350 C189 228 269 146 389 146 Q479 146 535 182 V268 H369 V405 H710 Z')
letra('D',694,'M0 0 V700 H285 C542 700 694 562 694 354 C694 139 538 0 280 0 Z M185 162 H280 C422 162 505 229 505 350 C505 471 425 538 280 538 H185 Z')
letra('R',662,'M0 0 V700 H329 C535 700 641 613 641 461 Q641 303 490 245 L662 0 H446 L302 211 H185 V0 Z M185 358 H322 Q456 358 456 454 Q456 547 325 547 H185 Z')
letra('U',665,'M0 700 H187 V311 Q187 154 333 154 Q478 154 478 306 V700 H665 V313 Q665 -13 331 -13 Q0 -13 0 308 Z')
letra('Ü',665,D['U'][1]+' M144 770 V904 H286 V770 Z M380 770 V904 H522 V770 Z')
letra('S',622,'M0 104 L102 232 Q214 143 347 143 Q442 143 442 199 C442 245 397 253 261 287 C124 320 37 365 37 495 C37 623 148 712 315 712 Q491 712 605 620 L514 488 Q413 558 309 558 Q220 558 220 508 C220 469 262 457 397 424 C546 388 622 332 622 218 C622 75 510 -12 336 -12 Q134 -12 0 104 Z')
# Nombres estándar para los glifos y una sola variante con interletraje manual.
def key(c):return 'Udieresis' if c=='Ü' else c
order=['.notdef','space']+[key(k) for k in D]
fb=FontBuilder(1000,isTTF=True)
fb.setupGlyphOrder(order)
fb.setupCharacterMap({32:'space',**{ord(c):key(c) for c in D}})
G={};M={}
for k,(w,d) in {'.notdef':(500,''),'space':(285,''),**D}.items():
 p=TTGlyphPen(None)
 if d:
  parse_path(d,Cu2QuPen(TransformPen(p,(1,0,0,1,39,0)),max_err=0.8))
 G[key(k)]=p.glyph()
 M[key(k)]=(w+78 if d else w,39 if d else 0)
fb.setupGlyf(G)
fb.setupHorizontalMetrics(M)
fb.setupHorizontalHeader(ascent=915,descent=-85,lineGap=0)
fb.setupNameTable({'familyName':'Rotulo Plaza','styleName':'Black','uniqueFontIdentifier':'Rotulo Plaza Black 1.0','fullName':'Rotulo Plaza Black','psName':'RotuloPlaza-Black','version':'Version 1.000','licenseDescription':'CC0 1.0 Universal','licenseInfoURL':'https://creativecommons.org/publicdomain/zero/1.0/'})
fb.setupOS2(sTypoAscender=915,sTypoDescender=-85,sTypoLineGap=0,usWinAscent=915,usWinDescent=85,usWeightClass=900,sCapHeight=700,sxHeight=500)
fb.setupPost()
fb.setupMaxp()
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
addOpenTypeFeaturesFromString(fb.font,'feature kern { pos A V -95; pos V E -20; pos R G -18; pos S T -18; pos E S -8; pos Z A -10; pos A N -12; pos E N 5; } kern;')
fb.font['head'].created=fb.font['head'].modified=3881520000
fb.font.recalcTimestamp=False
fb.font.flavor='woff2'
fb.font.save(base/'assets/fonts/rotulo.woff2')
