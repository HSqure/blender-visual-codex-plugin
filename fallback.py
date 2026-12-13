"""Command-line handoff for a chat without mounted plugin tools."""

import argparse
import base64
import json

from context import CACHE, Sheet, collect, load_review, make_context, refresh
from plasticity import refresh_signal


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("reference", nargs="?")
    parser.add_argument("--scope", action="append", default=[])
    parser.add_argument("--source", choices=("blender", "plasticity"), default="blender")
    parser.add_argument("--refresh", action="store_true")
    parser.add_argument("--body-id", type=int, action="append")
    args = parser.parse_args()
    if args.refresh:
        if args.source == "plasticity":
            refresh_signal()
        else:
            refresh()
        return
    if args.reference:
        data = load_review(args.reference)
    else:
        _, shot = collect(args.source, args.scope, "isolate", args.body_id)
        data = make_context(shot, Sheet(source=args.source, version=shot["version"]))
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
