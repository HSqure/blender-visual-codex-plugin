"""Command-line handoff for a chat without mounted plugin tools."""

import argparse
import base64
import json

from context import CACHE, Sheet, load_review, make_context, refresh
from review import capture


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("reference", nargs="?")
    parser.add_argument("--scope", action="append", default=[])
    args = parser.parse_args()
    if args.reference:
        data = load_review(args.reference)
    else:
        shot = capture(args.scope)
        data = make_context(shot, Sheet(version=shot["version"]))
        refresh()
    path = CACHE / (args.reference or "latest")
    path.mkdir(exist_ok=True, parents=True)
    files = []
    for number, image in enumerate(data.pop("images").values()):
        dest = path / f"{number + 1}.png"
        dest.write_bytes(base64.b64decode(image))
        files.append(str(dest))
    print(json.dumps({**data, "files": files}, ensure_ascii=False))


if __name__ == "__main__":
    main()
