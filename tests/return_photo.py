"""The player's PNG must match the same map frame with the HUD hidden."""
from argparse import ArgumentParser
from pathlib import Path

from PIL import Image, ImageChops


def compare(folder,tag,size):
    def frame(role):
        with Image.open(folder/f'{tag}-{role}.png') as photo:
            assert photo.size==size
            return photo.convert('RGB')
    hidden,photo,preview=map(frame,('hud-free','clean','photo'))
    delta=ImageChops.difference(hidden,photo)
    ui=ImageChops.difference(photo,preview)
    print(tag,'HUD-free vs download',delta.getbbox(),delta.getextrema(),'preview',ui.getbbox())
    assert delta.getbbox() is None
    assert ui.getbbox()==(0,0,*size)
    # The preview’s top and bottom gradients finish at 18% and 72%.
    # Also compare the part of the preview clear of its editing UI.
    width,height=size
    assert ui.crop((0,round(height*.2),width,round(height*.7))).getbbox() is None
    assert all(hi-lo>80 for lo,hi in hidden.getextrema()),'Blank or dark image'


if __name__=='__main__':
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('folder',type=Path)
    args=parser.parse_args()
    compare(args.folder,'gl',(1280,720))
    compare(args.folder,'gpu',(1920,1080))
