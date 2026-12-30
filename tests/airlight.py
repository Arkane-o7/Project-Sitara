"""Compare two matched runs of web/test/site-light.mjs, including the lens."""
from pathlib import Path
import json
import sys
from PIL import Image, ImageStat


def light(directory, tier, box):
    with Image.open(directory / (tier + "-all.png")) as image:
        assert image.size == (1280, 720)
        values = ImageStat.Stat(image.crop(box).convert("L"))
        return values.mean[0], values.stddev[0]


def poses(directory, tier):
    return [{key: shot[key] for key in ("name", "tick", "eye", "optics")}
            for shot in json.loads((directory / (tier + ".json")).read_text())]


if __name__ == "__main__":
    if sys.argv[1] == "--native":
        # Offscreen cabin probe 10 looks straight into the attached shroud.
        # Measure the central window, excluding the bezel and lower HUD.
        values = []
        for folder in ("cabin", "cabin-low"):
            with Image.open(Path(sys.argv[2]) / folder / "cabin-10.png") as image:
                w, h = image.size
                crop = image.crop((w*3//8, h//4, w*5//8, h*3//4))
                values.append(ImageStat.Stat(crop.convert("L")).mean[0])
        print("Covered window, High and Low", values)
        assert max(values) < 65 and abs(values[0] - values[1]) < 8
        sys.exit()
    before, after = map(Path, sys.argv[1:])
    for tier in ("gpu", "gl"):
        assert poses(before, tier) == poses(after, tier)
        # Perceptual thresholds for the predawn grade, not a radiometric fit.
        trees = (34, 352, 495, 592)
        plain = (15, 222, 475, 303)
        shell = (625, 224, 650, 422)
        old, _ = light(before, tier, trees)
        close, detail = light(after, tier, trees)
        far, _ = light(after, tier, plain)
        rocket = light(after, tier, shell)[0] - light(before, tier, shell)[0]
        print(tier, f"trees {old:.2f} -> {close:.2f}, detail {detail:.2f}, "
              f"far {far:.2f}, shell change {rocket:.2f}")
        assert old + 3 < close < 36 and detail > 3, "lost shaded canopy detail"
        assert close + 2 < far < 60, "missing aerial depth or washed-out plain"
        assert abs(rocket) < 5, "clear air on the foreground vehicle"
