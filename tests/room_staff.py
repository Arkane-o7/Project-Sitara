"""Seat, posture, reach, camera and varying clearance on the exported room."""
from math import cos,sin,dist
from pathlib import Path
from profile import bounds,read
import struct,json,sys


def verify(folder):
    parts={p['id']:p['sockets'] for p in json.loads((folder/'hall.json').read_text())['parts']}
    station=parts['MCC.Console']
    for name in ('hall.glb','hall-low.glb'):
        file=folder/name
        raw=file.read_bytes()
        table=json.loads(raw[20:20+struct.unpack_from('<I',raw,12)[0]])
        data=read(file)
        assert not any(m['name']=='finish.cap' for m in table['materials']),'pressure cap on controller'
        seat=bounds(data['MCC.Seat','seat'])[2][1]
        assert .40<=seat<=.4722,seat
        deck=bounds(data['MCC.Console','deck'])
        for i in range(3):
            body,head='MCC.OP'+str(i),'MCC.Head'+str(i)
            hip=bounds(data[body,'lap'])
            assert abs(hip[2][0])<.0002
            hand=bounds(data[body,'glove'])
            assert hand[2][0]>=.771 and hand[2][0]<.791,hand
            assert hand[2][0]>deck[2][1]
            x,y,z=parts[body]['Neck']
            _,_,dz=parts[head]['Eyes']
            eye=z+dz-seat
            # F31 is a comparison population. The station height is an estimate.
            assert ((.5827<=eye<=.7312) if i==1 else (.6736<=eye<=.8023)),eye
            for marker in ('ChairL','ChairR'):
                u,v,_=station[marker]
                for side in (-1,1):
                    xs=[p for p in data[body,'glove'] if p[0]*side>0]
                    key=[p for p in xs if -.866<=p[1]+v<=-.73 and abs(p[0])<=.176]
                    assert key and min(p[2] for p in key)<.79
                # Conservative swept envelope around the seated head. Cover
                # the chair back, either arm, neighbour and console hood.
                skin=data[head,'crew']
                box=bounds(skin)
                extent=max(dist(q,(0,0,0)) for q in skin)
                assert abs(x+u)+extent<.985
                assert v+y+extent<deck[1][0]
                assert z+box[2][0]>.98
                assert hip[2][1]<.665
            # Sweep actual extremes rather than a single ideal pose.
            for pitch in (-.167,0,.025):
                for yaw in (-.41,0,.41):
                    for a,b,c in skin:
                        dy=b*cos(pitch)-c*sin(pitch)
                        px=x+a*cos(yaw)-dy*sin(yaw)
                        py=y+a*sin(yaw)+dy*cos(yaw)
                        pz=z+c*cos(pitch)+b*sin(pitch)
                        assert abs(px)<.226 and py>-.20 and pz>.96,(px,py,pz)
            print(name,i,'eye above pan, mm',round(1000*eye),'lowest hand, mm',round(hand[2][0]*1000))


if __name__=='__main__':verify(Path(sys.argv[1]))
