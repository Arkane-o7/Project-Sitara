"""The repeated detail texture must have no dark bands at its folded edges."""
import sys
from pathlib import Path
from statistics import mean,pstdev


def check(path):
    pixels=Path(path).read_bytes()
    assert len(pixels)==2048*1024
    rows=[mean(pixels[i:i+2048]) for i in range(0,len(pixels),2048)]
    level=mean(rows)
    deviation=pstdev(rows)
    # At both folds the actual mean and variance should be like the interior.
    ends=[mean(rows[:12]),mean(rows[-12:])]
    regions=[pstdev(pixels[:4096]),pstdev(pixels[-4096:])]
    print('Detail mean, row deviation, fold means and local contrast',
          *(round(n,2) for n in (level,deviation,*ends,*regions)))
    assert 70<level<110 and deviation<19
    assert all(abs(x-level)<.35*level for x in ends)
    assert all(x>43 for x in regions)


if __name__=='__main__':
    check(sys.argv[1] if len(sys.argv)>1 else 'build/ue-maps/clouds.bin')
