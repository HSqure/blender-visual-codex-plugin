"""Read-only Codex app-server discovery probe. Only print Blender entries."""

import json
import subprocess
import sys

with subprocess.Popen(
    ["codex", "app-server"],
    stdin=subprocess.PIPE,
    stdout=subprocess.PIPE,
    stderr=subprocess.DEVNULL,
    encoding="utf8",
) as proc:

    def request(method, params, number=None):
        msg = {"method": method, "params": params}
        if number:
            msg["id"] = number
        proc.stdin.write(json.dumps(msg) + "\n")
        proc.stdin.flush()
        if number:
            for line in proc.stdout:
                reply = json.loads(line)
                if reply.get("id") == number:
                    if "error" in reply:
                        raise RuntimeError(reply["error"])
                    return reply["result"]
            raise RuntimeError("app-server disconnected")

    try:
        request(
            "initialize",
            {
                "clientInfo": {"name": "review-probe", "version": "1"},
                "capabilities": {"experimentalApi": True},
            },
            1,
        )
        request("initialized", {})
        result = request("mcpServerStatus/list", {"limit": 100}, 2)
        for server in result["data"]:
            if "blender" in server["name"]:
                print(server["name"], list(server["tools"]), server["resources"])
        if "--capture" in sys.argv or "--plasticity" in sys.argv:
            thread = request("thread/start", {"ephemeral": True}, 3)["thread"]["id"]
            target = {"threadId": thread, "server": "blender-visual"}
            resource = request(
                "mcpServer/resource/read", {**target, "uri": "ui://blender-visual/review-v4"}, 4
            )
            print("App HTML bytes:", len(resource["contents"][0]["text"].encode()))
            args = {"source": "plasticity"} if "--plasticity" in sys.argv else {}
            result = request(
                "mcpServer/tool/call", {**target, "tool": "inspect_review", "arguments": args}, 5
            )
            if result.get("isError"):
                raise RuntimeError(result["content"][0])
            print(
                "Images:",
                sum(c["type"] == "image" for c in result["content"]),
                "Metadata:",
                list(result.get("_meta") or {}),
            )
    finally:
        proc.stdin.close()
