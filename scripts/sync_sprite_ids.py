"""把「已产出实车图」的车型 sprite_id 自动指到自己的图，避免出完图前端却不引用。

背景：`scripts/build_cars.py` 切出的 WebP 以 **文件名 = sprite_id** 的方式被
`resolveCarAsset()` 命中。`art_gap_priority.csv` 里 20 款待补车型当前的
`sprite_id` 仍是通用剪影模板（`tpl_*`）。若出图后只登记资源、不改 `sprite_id`，
新图会永远躺在 `public/assets/cars/` 里没人引用。

本脚本只做一件事：当 `public/assets/cars/{模型id}.webp` 已登记进
`src/data/assetManifest.json`、而该模型的 `sprite_id` 还指向别处时，
把 `sprite_id` 改写为模型自己的 id。重复运行安全（幂等）；没有新图时是空操作。

用法：
    python scripts/sync_sprite_ids.py           # 只看报告，不写文件（默认）
    python scripts/sync_sprite_ids.py --write   # 实际写回 10 个分片
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MODELS_DIR = ROOT / "src" / "data" / "models"
ASSET_MANIFEST = ROOT / "src" / "data" / "assetManifest.json"


def dump_shard(items: list[dict]) -> str:
    """分片原始格式：顶层数组、无缩进、`:` 后无空格、中文不转义。"""
    return json.dumps(items, ensure_ascii=False, separators=(",", ":"))


def main() -> int:
    parser = argparse.ArgumentParser(description="把已有实车图的车型 sprite_id 指到自己的 id")
    parser.add_argument("--write", action="store_true", help="实际写回分片（默认只报告）")
    args = parser.parse_args()

    manifest = json.loads(ASSET_MANIFEST.read_text(encoding="utf-8"))
    cars = set(manifest.get("cars") or [])
    if not cars:
        print("assetManifest.json 中没有 cars，先跑 scripts/build_packs_and_bgs.py")
        return 1

    total = 0
    changed_files = 0
    for shard in sorted(MODELS_DIR.glob("*.json")):
        if shard.name == "manifest.json":
            continue
        original = shard.read_text(encoding="utf-8")
        items = json.loads(original)
        if not isinstance(items, list):
            print(f"[SKIP] {shard.name}: 顶层不是数组")
            continue

        rewired: list[str] = []
        for model in items:
            mid = model.get("id")
            sprite = (model.get("sprite_id") or "").strip()
            if not mid or sprite in cars:
                continue
            if mid in cars:
                model["sprite_id"] = mid
                rewired.append(mid)

        if not rewired:
            continue
        total += len(rewired)
        changed_files += 1
        action = "WRITE" if args.write else "DRY-RUN"
        print(f"[{action}] {shard.name}: {len(rewired)} 款 -> {', '.join(rewired)}")
        if args.write:
            text = dump_shard(items)
            # 未改动时应与原文件逐字节一致；改动后仅 sprite_id 值变化。
            if text == original:
                print(f"  [WARN] {shard.name} 内容未变化，跳过写入")
                continue
            shard.write_text(text, encoding="utf-8", newline="\n")

    if total == 0:
        print("没有需要改写的 sprite_id：所有已有实车图的车型都已正确指向。")
    elif not args.write:
        print(f"\n共 {total} 款待改写（{changed_files} 个分片）。确认无误后加 --write 执行。")
    else:
        print(f"\n已改写 {total} 款（{changed_files} 个分片）。请重跑 python scripts/validate_models.py 校验。")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
