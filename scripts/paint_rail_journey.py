"""Paint one continuous rail panorama and the material plates for its moving train.

Run with Python, Pillow and NumPy. No image processing runs on Vercel.
"""
from pathlib import Path
from math import cos, sin, pi, exp
import random

import numpy as np
from PIL import Image, ImageColor, ImageDraw, ImageFont, ImageOps

OUT = Path(__file__).resolve().parents[1] / "src/assets/rail-panorama"
OUT.mkdir(exist_ok=True, parents=True)
W, H, TILE = 10240, 720, 1024
# These camera centres correspond to the eight evenly spaced stops in tripData.
CENTRES = np.linspace(800, W - 800, 8)
rng = random.Random(2027)
noise = np.random.default_rng(714)
rgb = ImageColor.getrgb


def palette(x, colours):
    return np.array([np.interp(x, CENTRES, channel) for channel in zip(*map(rgb, colours))]).T


def tone(c, value):
    return tuple(int(np.clip(v + value, 0, 255)) for v in c)


x = np.arange(W)
sky = palette(x, ['#89b6ba','#c0b8b1','#b0b7b2','#9eb4c0','#aebdcb','#708fa9','#87aaaa','#99b8b0'])
haze = palette(x, ['#fff0cc','#ffe3bb','#f2d8b7','#ffe0aa','#f2d7be','#e0dee2','#d6e2d6','#f9dfbd'])
ink = palette(x, ['#34605e','#837b68','#9e7459','#a7724a','#777d80','#43596b','#3c6864','#496f6a'])
land = palette(x, ['#6e9d91','#aaa18b','#bd9d75','#d5ac75','#919a90','#849ba2','#76a49c','#80a8a0'])
alpine = np.exp(-((x - CENTRES[5]) / 950)**2) + .74*np.exp(-((x - CENTRES[6]) / 680)**2)


def ridges(seed, scale):
    """Nested ridgelines share world coordinates, including at tile boundaries."""
    out = np.zeros(W)
    for spacing, strength in ((390, 1), (148, .42), (57,.19), (18,.07), (6,.024)):
        step = int(spacing * scale)
        nodes = np.arange(-step, W+step*2, step)
        out += np.interp(x, nodes, np.random.default_rng(seed+spacing).uniform(-1,1,len(nodes))) * strength
    return out


def draw_landscape():
    paper = np.empty((H,W,3), dtype=np.uint8)
    for y in range(H):
        t = min(1,y/360)**.78
        paper[y] = sky*(1-t) + haze*t
    # A low sun and long, thin clouds unify the light across the journey.
    im = Image.fromarray(paper)
    d = ImageDraw.Draw(im, 'RGBA')
    for cx in [360, 4230, 9370]:
        for r in range(62, 32, -4):
            d.ellipse((cx-r,144-r,cx+r,144+r),fill=(255,242,198,5))
        d.ellipse((cx-31,113,cx+31,175),fill=(255,239,199,226))
    for _ in range(490):
        cx,cy = rng.uniform(0,W),rng.triangular(35,300,190)
        length = rng.uniform(12,155)
        d.polygon([(cx,cy),(cx+length*.35,cy-1.7),(cx+length,cy),(cx+length*.25,cy+1.2)],fill=(255,246,218,rng.randrange(15,62)))
    pixels = np.array(im)
    for level in range(4):
        line = (291+level*19 + ridges(220+level, 1.8-level*.22)*(24+13*level)
                - alpine*(126-level*18 + ridges(98+level, 1.18)*(81-level*11)))
        base = (ink*(.23+.14*level) + haze*(.77-.14*level))
        slope = np.gradient(line)
        for y in range(85,H):
            depth = y-line
            lit = np.clip(slope*11,-15,14)*np.exp(-np.maximum(0,depth)/41)
            snow = np.clip((211 - y + 17*np.sin(x*.016) + slope*14)/44,0,1)*np.clip(alpine,0,1)
            col = base + lit[:,None] + np.minimum(1,np.maximum(0,depth)/98)[:,None]*5
            col = col*(1-snow[:,None]) + (haze*.88+22)*snow[:,None]
            pixels[y,depth>=0] = np.clip(col[depth>=0],0,255)
    im = Image.fromarray(pixels)
    d = ImageDraw.Draw(im,'RGBA')

    # Print real terrain into the painted horizon. Local masks dissolve each
    # plate into the same underlying ridgeline instead of changing the whole sky.
    def terrain_plate(source, centre, top, size, tint, opacity):
        path=OUT.parents[2]/'public/assets'/f'{source}.webp'
        original=Image.open(path).convert('RGB')
        plate=ImageOps.fit(original,size,centering=(.5,.5))
        grey=ImageOps.autocontrast(ImageOps.grayscale(plate),cutoff=1)
        print_colour=ImageOps.colorize(grey,black=tint,white='#f6e5c8',mid='#a7a698')
        art=Image.blend(print_colour,plate,.19)
        w,h=size
        yy,xx=np.mgrid[0:h,0:w]
        edge=np.clip(np.minimum(xx,w-1-xx)/(w*.24),0,1)
        top_fade=np.clip(yy/(h*.26),0,1)
        foot=np.clip((h-1-yy)/(h*.15),0,1)
        # Retain the shape of the high-key sky and its existing atmospheric light.
        val=np.asarray(grey).astype(float)/255
        density=(1-.84*val**3)*(1-.28*(1-yy/h))
        mask=opacity*edge*top_fade*foot*density
        mask=np.uint8(255*np.clip(mask,0,1))
        im.paste(art,(round(centre-w/2),top),Image.fromarray(mask))

    terrain_plate('agra-fort',CENTRES[1]-280,202,(680,177),'#865c48',.86)
    terrain_plate('sam',CENTRES[2]+555,161,(1130,222),'#886241',.82)
    terrain_plate('jaisalmer',CENTRES[3]-140,141,(1370,235),'#82553d',.97)
    terrain_plate('delhi',CENTRES[4]-253,122,(708,245),'#735e54',.88)
    terrain_plate('himalaya',CENTRES[5]+50,48,(1550,326),'#455b6e',.94)
    terrain_plate('kasol',CENTRES[6]-60,67,(1400,323),'#375759',.91)

    def palm(cx,cy,h,col):
        lean = h*rng.uniform(-.28,.28)
        tx,ty = cx+lean,cy-h
        d.polygon([(cx-h*.035,cy),(cx+h*.032,cy),(tx+2,ty),(tx-1,ty)],fill=col)
        for k in range(9):
            a = k*2*pi/9 + rng.uniform(-.18,.18)
            ex,ey = cos(a)*h*.49, sin(a)*h*.25
            curve = [(tx+ex*t,ty+ey*t-h*.63*t*(1-t)) for t in np.linspace(0,1,12)]
            d.line(curve,fill=col,width=max(1,int(h*.017)))
            for j in range(1,11):
                t = j/12
                u,v = curve[j]
                drop = h*.14*sin(pi*t)
                d.polygon([(u,v),(u+ex*.075,v+drop),(u+ex*.09,v+1)],fill=col)

    def pine(cx,cy,h,col):
        d.line((cx,cy,cx,cy-h),fill=col,width=2)
        for i in range(6):
            t = (i+2)/8
            hw = h*t*.22
            y = cy-h+h*t*.86
            d.polygon([(cx,y-h*(.19+t*.16)),(cx+hw,y),(cx+hw*.3,y-1),(cx,y+2),(cx-hw,y+1)],fill=col)

    def buildings(cx,base,count,col):
        for _ in range(count):
            px = cx+rng.gauss(0,110)
            w,h = rng.uniform(8,33),rng.uniform(8,35)
            d.rectangle((px,base-h,px+w,base+10),fill=col)
            d.rectangle((px-1,base-h,px+w+1,base-h+2),fill=tone(col,16))
            for wx in np.arange(px+3,px+w-2,5):
                d.rectangle((wx,base-h+5,wx+2,base-h+8),fill=tone(col,-21))

    def taj(cx,b):
        stone=(219,195,168)
        for dx in [-94,-65,65,94]:
            px=cx+dx
            ht=61 if abs(dx)>70 else 49
            d.polygon([(px-4,b),(px-2,b-ht),(px+2,b-ht),(px+4,b)],fill=stone)
            for n in [12,28,ht-2]: d.rectangle((px-4,b-n,px+4,b-n+2),fill=tone(stone,-33))
            d.polygon([(px-4,b-ht),(px,b-ht-8),(px+4,b-ht)],fill=stone)
        d.rectangle((cx-59,b-31,cx+59,b),fill=stone)
        d.rectangle((cx-21,b-46,cx+21,b),fill=stone)
        for off,r,base in [(-40,10,b-32),(40,10,b-32),(0,25,b-48)]:
            pts=[(cx+off-r,base)]
            for t in np.linspace(0,pi,61):
                pts.append((cx+off-r*cos(t)*(1+.34*sin(t)),base-r*(sin(t)**.7+.35*sin(t)**10)))
            d.polygon(pts+[(cx+off+r,base)],fill=stone)
            d.line((cx+off,base-r*1.28,cx+off,base-r*1.65),fill=tone(stone,-28),width=2)
        for off in [-49,-39,-30,0,30,39,49]:
            size=9 if not off else 3
            d.polygon([(cx+off-size,b),(cx+off-size,b-size*2),(cx+off,b-size*3),(cx+off+size,b-size*2),(cx+off+size,b)],fill=tone(stone,-51))
        d.line((cx-101,b,cx+101,b),fill=tone(stone,-25),width=4)

    def fort(cx,b):
        stone=(191,139,91)
        wall=[(cx-151,b),(cx-151,b-21),(cx-105,b-34),(cx-44,b-30),(cx+29,b-51),(cx+138,b-29),(cx+138,b)]
        d.polygon(wall,fill=stone)
        for off,h in [(-137,30),(-92,46),(-55,41),(-20,49),(9,63),(34,71),(61,55),(86,46),(133,38)]:
            px=cx+off
            d.rectangle((px-8,b-h,px+8,b),fill=tone(stone,8))
            d.ellipse((px-9,b-h-4,px+9,b-h+4),fill=tone(stone,16))
            d.line((px+6,b-h+3,px+6,b),fill=tone(stone,-22),width=3)
            for wx in [px-4,px,px+4]: d.rectangle((wx,b-h+7,wx+1,b-h+11),fill=tone(stone,-50))

    def gate(cx,b):
        stone=(187,153,130)
        for side in [-1,1]:
            left=cx+side*18-8
            d.rectangle((left,b-55,left+16,b),fill=stone)
            d.rectangle((left-3,b-5,left+19,b),fill=tone(stone,-18))
        d.polygon([(cx-27,b-56),(cx+27,b-56),(cx+27,b-29),(cx+10,b-23),(cx+8,b-31),(cx,b-35),(cx-8,b-31),(cx-10,b-23),(cx-27,b-29)],fill=stone)
        for w,dy in [(60,56),(49,61),(40,66),(25,71)]:
            d.rectangle((cx-w/2,b-dy,cx+w/2,b-dy+5),fill=tone(stone,dy-61))

    # Village roofs and trees sit behind the riverbank, so none end at a tile edge.
    for j in range(80):
        pos=rng.randrange(W)
        buildings(pos,350+rng.randint(-8,12),rng.randrange(4,12),tone(ink[pos]*.68+haze[pos]*.32,7))
    def landmark(paint, pos, baseline, scale):
        nonlocal d
        layer=Image.new('RGBA',(360,145))
        d=ImageDraw.Draw(layer)
        paint(180,139)
        layer=layer.resize((round(360*scale),round(145*scale)),Image.Resampling.LANCZOS)
        im.paste(layer,(round(pos-180*scale),round(baseline-139*scale)),layer)
        d=ImageDraw.Draw(im,'RGBA')

    landmark(taj,CENTRES[1]+120,322,1.42)
    landmark(fort,CENTRES[2]-90,328,1.55)
    landmark(gate,CENTRES[4]+105,329,1.72)

    bank = 375+ridges(44,.8)*14+10*np.sin(x/210)
    for dx in range(W):
        d.line((dx,bank[dx],dx,H),fill=tuple(land[dx].astype(int)))
    # Water glints become long dune contours in the desert and stream riffles in Kasol.
    for _ in range(19300):
        px=rng.randrange(W); py=rng.uniform(bank[px]+2,H)
        length=rng.expovariate(.092)*(1+(py-370)/330)
        d.line((px,py,px+length,py+rng.uniform(-.6,.6)),fill=(*tone(land[px],rng.choice([-29,43,64])),rng.randrange(45,142)))
    for px in sorted(rng.sample(range(W),1050)):
        py=bank[px]+rng.uniform(-4,3)
        col=tone(ink[px],rng.randrange(-7,15))
        if px<1350 or px>W-1570:
            if rng.random()<.52: palm(px,py,rng.triangular(14,86,33),col)
        elif alpine[px]>.25:
            pine(px,py,rng.uniform(10,42),col)
        else:
            r=rng.uniform(3,12)
            d.ellipse((px-r,py-r,px+r,py+1),fill=col)
    for cx in [CENTRES[0]-425,CENTRES[0]-375,CENTRES[0]+365,CENTRES[7]-485]:
        palm(cx,391,rng.uniform(107,163),(52,87,81))
    # A covered backwater boat close to the departure bank.
    bx,by=CENTRES[0]-183,409
    d.polygon([(bx-70,by-6),(bx-58,by),(bx+53,by),(bx+73,by-8),
               (bx+58,by+5),(bx-54,by+5)],fill=(60,70,60))
    d.pieslice((bx-44,by-28,bx+43,by+20),180,360,fill=(190,161,116))
    for dx in range(-26,35,13):
        d.rectangle((bx+dx,by-13,bx+dx+9,by-3),fill=(68,81,70))
    for j in range(4):
        d.line((bx-45+j*2,by+8+j*2,bx+56-j*5,by+8+j*2),fill=(74,87,73,85))
    # Cantilevered Chinese fishing nets mark the harbour on the return to Kerala.
    for dx,ht in [(-110,54),(105,76),(238,54)]:
        cx=CENTRES[-1]+dx; b=401; col=(64,80,74)
        d.line((cx,b,cx,b-ht),fill=col,width=3)
        d.line((cx-ht,b-15,cx+ht*.6,b-ht-9),fill=col,width=3)
        for i in range(7):
            t=i/6
            d.line((cx-ht+t*ht,b-15-t*ht*.64,cx-ht*.67+t*ht*.47,b+5+8*sin(pi*t)),fill=(*col,155))
        d.line((cx,b-ht,cx+ht*.37,b),fill=col,width=2)
    for i in range(95):
        px=rng.uniform(0,W); py=rng.uniform(60,268); s=rng.uniform(2,6)
        d.line([(px-s,py-1),(px,py+1),(px+s,py-2)],fill=(49,70,76,125),width=1)
    # Subtle grain ties gradients, painted landmarks and silhouettes to one print surface.
    arr=np.array(im)
    for start in range(0,W,TILE):
        tile=arr[:,start:start+TILE].astype(np.int16)
        grain=noise.normal(0,1.45,(H,TILE,1))
        Image.fromarray(np.clip(tile+grain,0,255).astype('uint8')).save(OUT/f'land-{start//TILE:02}.webp',quality=83,method=6)


def paint_stock(kind):
    """Longitudinal artwork wraps around the projected carriage and cab faces."""
    width, height = (320 if kind=='cab' else 1120), 224
    base = (40,80,84) if kind!='coach' else (51,80,103)
    sand = (231,205,160)
    mat=Image.new('RGB',(width,height))
    d=ImageDraw.Draw(mat)
    font='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
    for y in range(height):
        d.line((0,y,width,y),fill=tone(base,19-39*y/height+2*cos(y/8)))
    d.rectangle((0,119,width,143),fill=sand)
    d.line((0,146,width,146),fill=(183,121,75),width=4)
    d.rectangle((0,height-14,width,height),fill=(35,47,48))
    for i in range(10,width,44):
        d.line((i,5,i,height-16),fill=tone(base,-8))
        for j in [8,111,201]:
            d.ellipse((i+2,j,i+4,j+2),fill=tone(base,37))

    def window(x,y,w,h):
        d.rounded_rectangle((x-4,y-4,x+w+4,y+h+4),5,fill=(25,44,48),outline=(163,169,157),width=2)
        for row in range(h):
            t=row/h
            d.line((x,y+row,x+w,y+row),fill=(int(135-95*t),int(163-93*t),int(166-91*t)))
        d.polygon([(x+1,y),(x+w*.57,y),(x+w*.25,y+h),(x+1,y+h)],fill=(104,136,141))
        d.line((x+1,y+h-2,x+w,y+h-2),fill=(181,187,168),width=2)

    def label(x,y,text,size,fill):
        d.text((x,y),text,font=ImageFont.truetype(font,size),fill=fill,anchor='mm')

    if kind=='cab':
        for xx in [18,169]:
            window(xx,29,130,66)
            d.line((xx+15,89,xx+104,49),fill=(35,49,49),width=4)
        d.polygon([(0,103),(160,138),(320,103),(320,129),(160,159),(0,129)],fill=sand)
        for cx in [33,287]:
            d.ellipse((cx-13,152,cx+13,178),fill=(33,46,46),outline=(183,180,150),width=2)
            d.ellipse((cx-7,158,cx+7,172),fill=(255,232,172))
        d.rectangle((123,163,197,188),fill=(41,56,54),outline=sand)
        label(160,175,'16317',15,sand)
        d.rectangle((0,198,width,210),fill=(142,83,58))
    elif kind=='engine':
        for xx in [43,958]:
            window(xx,25,93,61)
            d.rectangle((xx-11,14,xx+108,201),outline=tone(base,35),width=2)
            d.line((xx+98,109,xx+98,124),fill=sand,width=3)
        for i in range(7):
            xx=213+i*89
            d.rectangle((xx,28,xx+75,97),fill=(26,55,59),outline=tone(base,41),width=3)
            for y in range(36,95,6):
                d.line((xx+4,y,xx+70,y),fill=(72,99,97),width=2)
        label(560,131,'INDIAN RAILWAYS',21,(49,68,64))
        label(827,171,'16317',22,sand)
        for xx in [168,918]:
            d.line((xx,48,xx,188),fill=(204,193,156),width=3)
    else:
        for i in range(12):
            xx=74+i*83
            window(xx,37,56,55)
            d.line((xx+28,38,xx+28,91),fill=(51,72,76),width=2)
        for xx in [8,1060]:
            d.rectangle((xx,18,xx+49,200),outline=tone(base,36),width=2)
            window(xx+8,32,31,48)
        d.rectangle((483,103,640,120),fill=sand)
        label(561,111,'HIMSAGAR EXPRESS',12,(60,70,63))
    mat.save(OUT/f'{kind}.webp',quality=90,method=6)


if __name__=='__main__':
    draw_landscape()
    overview=Image.new('RGB',(1600,112))
    for i in range(W//TILE):
        with Image.open(OUT/f'land-{i:02}.webp') as tile:
            overview.paste(tile.resize((160,112),Image.Resampling.LANCZOS),(i*160,0))
    overview.save(OUT/'overview.webp',quality=81)
    for kind in ['cab','engine','coach']:
        paint_stock(kind)
