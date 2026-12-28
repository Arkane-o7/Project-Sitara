"""Black-box checks on projected world features in the Mac game survey."""
from math import tan,asin,radians
from pathlib import Path
from statistics import mean,median
import subprocess
import sys


def frame(folder,index):
    path=folder/f'survey-{index:02}.png'
    width,height=map(int,subprocess.check_output(
        ['magick','identify','-format','%w %h',path]).split())
    assert width>=1024 and width*9==height*16,(width,height)
    b=subprocess.check_output(['magick',path,'-depth','8','rgb:-'])
    assert len(b)==width*height*3
    # Survey landmarks are expressed in 1280 x 720 coordinates. Read native
    # pixel centres directly, preserving contrasts and angular thresholds.
    def sample(x,y):
        i=int((x+.5)*width/1280)
        j=int((y+.5)*height/720)
        pos=(j*width+i)*3
        return tuple(b[pos:pos+3])
    return sample


def edge_errors(read,idx):
    # Paired side boundaries in the F11 stills. Work from the clear sky
    # towards the body. A missing shot must fail even against a blue sky.
    marks={22:[(345,199,499),(440,197,502),(520,195,505),(610,192,508)],
           23:[(263,128,385),(348,122,386),(445,115,388),(515,110,389)],
           24:[(393,210,493),(463,208,496),(536,206,499),(611,205,500),(688,203,501)]}
    h=837 if idx==23 else 1032
    span=708 if idx==23 else 855
    scale=720/h
    errors=[]
    for row,left,right in marks[idx]:
        for col,d in ((left,1),(right,-1)):
            x=round(640+(col-h/3)*scale)
            y=round(row*scale)
            offsets=[]
            for j in range(y-2,y+3):
                clear=read(x-d*21,j)
                def delta(k):
                    rgb=read(x+k*d,j)
                    return sum(abs(a-b) for a,b in zip(rgb,clear))
                # Estimate local sky variation at that height. Require a
                # sustained colour step rather than a single glint.
                threshold=max(12,4*max(delta(k) for k in range(-21,-16)))
                offsets.append(next((k for k in range(-16,18)
                    if delta(k)>threshold and delta(k+1)>threshold),30))
            errors.append(abs(median(offsets))*100/(span*scale))
    print('Mobile',idx,'edge errors %',round(median(errors),2),round(max(errors),2),
          'at',len(errors),'landmarks')
    return errors


def mobile(folder):
    # F11/2 shutter field and the shaded service gap. Keep the central lane
    # free of a second rocket. Require contrast, not campaign-specific paint
    # or a simulated Sun at the photographer's unmeasured exact azimuth.
    sample=frame(folder,22)
    sky=0
    for x in list(range(421,538))+list(range(752,862)):
        for y in range(1,76):
            a,b,c=(sum(sample(x,y+j)) for j in (-1,0,1))
            sky+=int(a+c-2*b>6*15)
    def band(x0,y0,x1,y1):
        pixels=[sample(round(640+(x-344)*720/1032),round(y*720/1032))
                for x in range(x0,x1,2) for y in range(y0,y1,2)]
        return [median(ch) for ch in zip(*pixels)]
    sides=[band(208,417,299,546),band(397,416,489,547)]
    middle=band(321,339,370,412)
    print('Mobile service tower, cladding RGB',sides,'gap',middle,'sky flecks',sky)
    assert sky<=3,'Thin spans at steep angles'
    for r,g,b in sides:
        assert r<215 and b-r>=24 and b>g>r and g>124,'Lost the blue shutters'
        assert g>middle[1]+30,'Bright flat interior'
    for idx in (22,23,24):
        errors=edge_errors(sample if idx==22 else frame(folder,idx),idx)
        assert median(errors)<=1 and max(errors)<=2,'Check tower framing and cladding edges'
    for idx in (23,24):
        read=frame(folder,idx)
        # The other two portraits have a blue tower centred on green steel.
        # Check for shed colour over the photographed vertical range.
        colours=[read(x,y) for x in range(515,760,3) for y in range(124,565,3)]
        frac=mean(b-r>=22 and g>r and b>g for r,g,b in colours)
        print('Mobile',idx,'blue fraction',round(frac,3))
        assert frac>.22


def support(folder):
    # F21 images 23 and 24. Keep the central braces readable on the
    # opposite sight lines. Empty space with a solid rear panel failed on
    # both renderers, with <0.2 mean vertical green step at this distance.
    for index,x,y in ((26,749,286),(27,538,334)):
        sample=frame(folder,index)
        slope=mean(abs(sample(i,j+1)[1]-sample(i,j)[1])
                   for i in range(x-9,x+9) for j in range(y-59,y+57))
        print('Parked tower',index,'vertical contrast',round(slope,2))
        assert slope>4.,'Check the rear transfer frame'
    read=frame(folder,25)
    # Six ports in the side of the unloaded launch support. Count contiguous
    # dark runs over multiple heights, keeping the sunlit sill on each side.
    runs=[]
    for y in range(556,568):
        lum=[sum(read(x,y))/3 for x in range(601,655)]
        runs.append(sum(a>87>=b for a,b in zip(lum,lum[1:])))
    print('Port cuts',runs)
    assert sum(n==6 for n in runs)>=3,'Check pedestal apertures'


def first_pad(folder):
    # C56 P9 at 1280 x 720. The rear wall behind the galleries receives
    # less direct illumination than the ivory return on the front wall.
    read=frame(folder,19)
    def band(x0,x1):
        return mean(sum(read(x,y))/3 for x in range(x0,x1,2) for y in range(233,365,3))
    cheek,opening,right=band(541,550),band(594,618),band(637,665)
    print('First Pad, returning wall, inside and right leaf',
          *(round(v,2) for v in (cheek,opening,right)))
    # A daylight patch between the two east mast tips at the native
    # sampling rate. At this range the thin cables previously broke up
    # into isolated dark pixels on the browser renderers.
    high=frame(folder,20)
    flecks=0
    for x in range(1002,1138):
        for y in range(164,204):
            above,here,below=(sum(high(x,r)) for r in (y-1,y,y+1))
            if (above+below-2*here)>6*15:
                flecks+=1
    print('First Pad inter-mast sky, isolated dark samples',flecks)
    assert flecks<=2,'Check subpixel wire aliasing'
    # Daylight ground picks in the original C56 and C60 crops. Compare
    # the near rail strip with the shoulders on both sides of the curve.
    for i,row in ((20,462),(21,482)):
        view=frame(folder,i)
        def strip(offset):
            return mean(sum(view(x,y))/3 for x in range(555,716,3)
                        for y in range(row+offset-1,row+offset+2))
        route=strip(0)
        near,far=strip(19),strip(-19)
        print('First Pad, approach',i,'contrasts',round(route-near,2),round(route-far,2))
        assert min(route-near,route-far)>15,'Lost track against one verge'
    assert cheek-right>36,'Missing blue door or ivory panel'
    assert cheek-opening>35,'Rear galleries receiving exterior illumination'
    # Approximate reference ratio 56/154 in C56 P9. Different daylight and
    # tone curves. Detect a missing shadow cascade or crushed rear detail.
    assert .18<opening/cheek<.55,('Hall return relative to facade',opening/cheek)


def check(folder):
    f=640/tan(radians(36))
    for i in (3,7):
        rgb=frame(folder,i)
        # Compare along the actual projected extent of the old 10 m patch.
        errors=[]
        for y in range(68,647,2):
            n=1000+(360-y)*26500/f
            x=round(640+(-16828.3875-.003186*n+5400)*f/26500)
            errors.extend(abs(a-b) for a,b in zip(rgb(x-4,y),rgb(x+4,y)))
        delta=mean(errors)
        print('Survey',i,'mean step at west edge',round(delta,2),'RGB code levels')
        assert delta<15,'Visible edge of the local raster'
    # Image-space limb radius from the known 19,000 km eye radius and 76° HFOV.
    # Use the lit east edge to include only a small contribution from the air.
    expected=640/tan(radians(38))*tan(asin(6378.1366/19000))
    for i in (5,8):
        rgb=frame(folder,i)
        edge=max(x for x in range(640,1280) if max(rgb(x,360))>65)-640
        print('Survey',i,'apparent limb',edge,'vs geometric disc',round(expected,2),'px')
        assert -4<edge-expected<8
    dark=frame(folder,2)
    light=frame(folder,6)
    for x in (44,813,1170):
        first=mean(sum(dark(x,y))/3 for y in range(64,670,10))
        later=mean(sum(light(x,y))/3 for y in range(64,670,10))
        print('Column',x,'dawn to day',round(first,1),round(later,1))
        assert 3<first<later-10
    # Independent eastern shore test at the SLP northing, held-out December
    # proxy 902 m from pad. Detect wet sand by its high RGB sum.
    focal=640/tan(radians(34))
    y=round(360+724.67*focal/2480)
    beach=640+(902-248.76)*focal/2480
    peaks=[]
    for row in range(y-14,y+15):
        profile=[(sum(light(x,row)),x) for x in range(809,990)]
        peaks.append(max(profile)[1])
    peak=sorted(peaks)[len(peaks)//2]
    residual=abs(beach-peak)*2480/focal
    print('Median bright surf',peak,'vs held-out',round(beach,2),'px, residual',round(residual,1),'m')
    assert residual<65
    # The survey holds either edge of a 0.53° disc in a 12.09° field.
    # Near eye positions use the registered G34 and G15 lenses. Guard
    # against missing ground passes at large camera-relative coordinates,
    # a return of the blue fog shelf or replacement by a blank frame.
    for i in range(9,12):
        dawn,day=frame(folder,i),frame(folder,i+3)
        def average(read):
            return mean(sum(read(x,y))/3 for y in range(55,682,9) for x in range(8,1270,16))
        dark_level,day_level=average(dawn),average(day)
        assert 1<dark_level<day_level-12 and day_level<244,(i,dark_level,day_level)
        if i<11:
            top,bottom=(270,400) if i==9 else (356,432)
            samples=[day(x,y) for y in range(top,bottom,3) for x in range(26,340,3)]
            fraction=mean(g-r>max(1.4,r*.025) and g>.967*b for r,g,b in samples)
            print('Local lens',i,round(dark_level,1),round(day_level,1),'left verge',round(fraction,2))
            assert fraction>(.52 if i==9 else .32),fraction
    # On the registered changeover view the straight pavement runs near
    # x+y=1107. Compare its central strip to both verges and both rail beds.
    # A rounded orbital translation submerged the entire road in WebGPU/GL.
    crossing=frame(folder,17)
    def level(x,y):
        return sum(crossing(x,y))/3
    contrasts=[]
    edges=[]
    for y in range(422,562,3):
        x=1107-y
        centre=mean(level(x+j,y) for j in range(-6,7))
        shoulder=mean(level(x+j,y) for j in (-55,-49,49,55))
        contrasts.append(centre-shoulder)
        for s in (-1,1):
            edges.append(centre-min(level(x+s*j,y) for j in range(13,36)))
    print('Changeover contrast, rail and verge',round(mean(edges),1),round(mean(contrasts),1))
    assert mean(contrasts)>15 and mean(edges)>30,'Check rail and ground depth at the changeover'
    first_pad(folder)
    mobile(folder)
    support(folder)
    from first_exposure import inspect
    inspect(folder,frame)
    sky=frame(folder,4)
    assert min(sky(640,350))>150 and max(sky(640,32))<75


if __name__=='__main__':
    for folder in sys.argv[1:]:
        check(Path(folder))
